// The scrollbar represents the entire collection. Only the visible range and
// an overscan buffer need the relatively expensive track controls.
type RowList = { length:number; row:(index:number)=>string };
const lists:RowList[]=[];
const revealers=new WeakMap<Element,(index:number)=>HTMLElement|undefined>();

// Jump directly to an item even when it is outside the rendered window.
export function centerItem(container:HTMLElement,index:number){
 container=container.querySelector<HTMLElement>(":scope > .table-scroll")||container;
 // Now Playing has two independent virtual lists and one variable-height card.
 if(container.classList.contains("np-list")){
  const card=container.querySelector<HTMLElement>(".np-card");
  const current=Number(card?.dataset.queueRow??-1);
  if(card&&current===index){
   if(!container.querySelector<HTMLDetailsElement>(".np-history")?.open)container.scrollTop=0;
   else card.scrollIntoView({block:"center",behavior:"instant"});
   return card;
  }
  if(index<current){
   const previous=container.querySelector<HTMLDetailsElement>(".np-history");
   if(previous)previous.open=true;
  }
  const offset=index<current?0:current+1;
  const section=container.querySelector<HTMLElement>(`[data-queue-start="${offset}"]`);
  if(!section)return;
  container=section;
  index-=offset;
 }
 const virtual=container.querySelector(":scope > .continuous");
 if(virtual)return revealers.get(virtual)?.(index);
 const row=container.querySelectorAll<HTMLElement>(":scope > [data-song-id], :scope > [data-folder-id], :scope > [data-mini-index], :scope > [data-queue-row]")[index];
 if(!row)return;
 const host=container.closest<HTMLElement>(".mini-queue, .table-scroll, .content, .queue-list")!;
 const offset=row.getBoundingClientRect().top-host.getBoundingClientRect().top;
 host.scrollTo({top:host.scrollTop+offset+(row.offsetHeight-host.clientHeight)/2,behavior:"instant"});
 return row;
}
const cleanup:(()=>void)[]=[];
export function resetLists(){
 for(const dispose of cleanup)dispose();
 cleanup.length=lists.length=0;
}

function html(list:RowList,start:number,end:number){
 let result="";
 for(let i=start;i<end;i++)result+=list.row(i);
 return result;
}

export function continuous<T>(items:T[],render:(item:T,index:number)=>string){
 const list={length:items.length,row:(i:number)=>render(items[i],i)};
 if(items.length<=120)return html(list,0,list.length);
 const index=lists.push(list)-1;
 return `<div class="continuous" data-list="${index}">${html(list,0,40)}</div>`;
}

export function mountLists(app:HTMLElement,bind:(node:HTMLElement)=>void){
 const refresh:(()=>void)[]=[];
 for(const node of app.querySelectorAll<HTMLElement>(".continuous")){
  const list=lists[Number(node.dataset.list)];
  const host=node.closest<HTMLElement>(".table-scroll, .mini-queue, .content, .station-queue .queue-list, .detail-panel")!;
  const header=node.parentElement!.querySelector<HTMLElement>(":scope > .table-header");
  const tiles=node.parentElement!.matches(".track-tiles,.album-grid,.folders");
  let first=0,last=40,columns=0,step=0,gap=0,frame=0;
  function update(){
   if(!node.isConnected||!host.clientHeight||!node.clientWidth)return;
   const box=node.getBoundingClientRect();
   const style=getComputedStyle(node);
   const count=tiles?style.gridTemplateColumns.split(" ").length:1;
   gap=tiles?parseFloat(style.rowGap):0;
   const height=node.firstElementChild!.getBoundingClientRect().height+gap;
   if(!height)return;
   // Fractional grid rounding can vary slightly between rendered windows.
   // Keep the stride stable so a distant target doesn't move after mounting.
   const resized=columns!==count||Math.abs(step-height)>.1;
   columns=count;
   if(resized)step=height;
   const delta=host.getBoundingClientRect().top-box.top;
   // The horizontal table scroller would trap position:sticky. Offset only
   // the header, so its column controls stay aligned with the visible rows.
   if(header)header.style.top=Math.max(0,Math.min(box.height,delta+header.offsetHeight))+"px";
   const top=Math.max(0,delta);
   const rows=Math.ceil(list.length/columns);
   const visible=Math.ceil(host.clientHeight/step)+1;
   const start=Math.min(Math.floor(top/step),Math.max(0,rows-visible));
   const buffer=Math.max(2,Math.ceil(18/columns));
   if(!resized&&(first===0||start*columns>=first+buffer*columns)&&
     (last===list.length||(start+visible+buffer)*columns<=last))return;
   const from=Math.max(0,start-2*buffer),to=Math.min(rows,start+visible+2*buffer);
   node.style.paddingBlockStart=from*step+"px";
   node.style.paddingBlockEnd=(rows-to)*step+"px";
   if(first===from*columns&&last===Math.min(list.length,to*columns))return;
   const active=document.activeElement;
   const focusedRow=active&&node.contains(active)?Array.from(node.children).findIndex(row=>row.contains(active)):-1;
   const controls="button,input,summary";
   const focusedControl=focusedRow<0?-1:Array.from(node.children[focusedRow].querySelectorAll(controls)).indexOf(active!);
   const target=first+focusedRow-from*columns;
   first=from*columns;
   last=Math.min(list.length,to*columns);
   node.innerHTML=html(list,first,last);
   bind(node);
   if(focusedControl>=0)node.children[target]?.querySelectorAll<HTMLElement>(controls)[focusedControl]?.focus({preventScroll:true});
  }
  revealers.set(node,index=>{
   update();
   if(!columns||!step||index<0||index>=list.length)return;
   const offset=node.getBoundingClientRect().top-host.getBoundingClientRect().top;
   const center=(Math.floor(index/columns)+.5)*step-gap/2;
   const top=host.scrollTop+offset+center-(host.clientHeight+(header?.offsetHeight||0))/2;
   host.scrollTo({top,behavior:"instant"});
   update();
   return node.children[index-first] as HTMLElement|undefined;
  });
  function schedule(){
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;update();});
  }
  const observer=new ResizeObserver(schedule);
  observer.observe(host);
  observer.observe(node);
  host.addEventListener("scroll",schedule,{passive:true});
  cleanup.push(()=>{observer.disconnect();cancelAnimationFrame(frame);host.removeEventListener("scroll",schedule);});
  update();
  refresh.push(update);
 }
 return ()=>refresh.forEach(update=>update());
}
