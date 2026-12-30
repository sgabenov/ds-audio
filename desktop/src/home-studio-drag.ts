import {fits,type Cell} from "./home-layout";

type Actions={
 start:()=>string;finish:(before:string)=>void;restore:(before:string)=>void;
 cell:(key:string)=>Cell|undefined;place:(id:string,key:string,src?:string)=>void;
 moveRow:(from:number,to:number)=>void;remove:(key:string)=>void;
 resize:(key:string,axis:string,delta:number,before:string)=>void;
};

// Capture on the stable dialog, so the ruler and inspector can redraw during a drag.
export function bindStudioDrag(root:HTMLElement,actions:Actions){
 root.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  const btn=(e.target as Element).closest<HTMLButtonElement>("[data-op]");
  const op=btn?.dataset.op;
  if(!btn||btn.disabled||!op||!["row","choose","pick","width","height"].includes(op))return;
  const key=btn.closest<HTMLElement>("[data-cell]")?.dataset.cell??btn.dataset.origin;
  const id=key?actions.cell(key)?.id:btn.dataset.key;
  const row=Number(btn.closest<HTMLElement>("[data-row]")?.dataset.row);
  if(op==="pick"&&!id)return;
  const start=actions.start(),{clientX,clientY,pointerId}=e;
  const unit=(btn.closest(".hs-slots")?.clientWidth||0)/12;
  const ghost=document.createElement("div");
  ghost.className="home-ghost";
  ghost.textContent=btn.querySelector("strong")?.textContent||btn.textContent;
  const sizing=op==="width"||op==="height";
  let dragging=false,delta=0,frame=0,x=clientX,y=clientY;
  let target:HTMLElement|null=null;
  function locate(){
   target?.removeAttribute("data-over");
   const el=document.elementFromPoint(x,y);
   const selector=op==="row"?".hs-band":key?".hs-bin,.hs-slot":".hs-slot";
   target=el?.closest<HTMLElement>(selector)??null;
   if(!target||!root.contains(target)){target=null;return;}
   const dest=target.dataset.cell&&actions.cell(target.dataset.cell);
   const ok=!dest||fits(id!,dest.width)&&(!key||fits(dest.id,actions.cell(key)!.width));
   target.dataset.over=ok?"yes":"no";
  }
  function scroll(){
   frame=0;
   if(!root.isConnected){cleanup();return;}
   const list=root.querySelector(".hs-scroll")!,rect=list.getBoundingClientRect();
   if(x<rect.left||x>rect.right||y<rect.top-15||y>rect.bottom+15)return;
   const d=Math.min(0,y-rect.top-28)+Math.max(0,y-rect.bottom+28);
   const top=list.scrollTop;
   list.scrollTop+=Math.sign(d)*Math.min(12,Math.ceil(Math.abs(d)/2));
   if(top!==list.scrollTop){locate();frame=requestAnimationFrame(scroll);}
  }
  function escape(ev:KeyboardEvent){
   if(ev.key==="Escape"){ev.stopPropagation();ev.preventDefault();cancel();}
  }
  function cleanup(){
   cancelAnimationFrame(frame);
   ghost.remove();
   target?.removeAttribute("data-over");
   document.removeEventListener("keydown",escape,true);
   root.onpointermove=root.onpointerup=root.onpointercancel=root.onlostpointercapture=null;
   if(root.hasPointerCapture(pointerId))root.releasePointerCapture(pointerId);
  }
  function cancel(){cleanup();if(sizing&&dragging)actions.restore(start);}
  document.addEventListener("keydown",escape,true);
  root.onpointercancel=cancel;
  root.onlostpointercapture=ev=>{if(ev.target===root)cancel();};
  root.onpointermove=event=>{
   x=event.clientX;y=event.clientY;
   if(!dragging){
    if(Math.hypot(x-clientX,y-clientY)<4)return;
    dragging=true;
    if(!sizing)document.body.append(ghost);
   }
   if(sizing){
    const d=Math.round(op==="width"?(x-clientX)/unit:(y-clientY)/22);
    if(d!==delta){delta=d;actions.resize(key!,op!,d,start);}
   }else{
    ghost.style.left=Math.min(x+10,innerWidth-ghost.offsetWidth-6)+"px";
    ghost.style.top=Math.min(y+10,innerHeight-ghost.offsetHeight-6)+"px";
    locate();
    if(!frame)scroll();
   }
  };
  root.onpointerup=event=>{
   if(event.pointerId!==pointerId)return;
   if(!dragging){
    cleanup();
    if(document.elementFromPoint(event.clientX,event.clientY)?.closest("button")===btn)btn.click();
    return;
   }
   if(!sizing){
    x=event.clientX;y=event.clientY;
    locate();
    if(target?.dataset.over==="yes"){
     if(op==="row")actions.moveRow(row,Number(target.dataset.row));
     else if(target.matches(".hs-bin"))actions.remove(key!);
     else actions.place(id!,target.dataset.cell!,key);
    }
   }
   cleanup();actions.finish(start);
  };
  root.setPointerCapture(pointerId);
 };
}
