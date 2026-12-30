// Only the handle starts a drag. Artwork, column resizing and the links remain independent.
export function bindHomeDrag(root:HTMLElement,scroller:HTMLElement,move:(from:string,to:string)=>void){
 const items=Array.from(root.querySelectorAll<HTMLElement>("[data-home-id]"));
 for(const [index,item] of items.entries()){
  const handle=item.querySelector<HTMLElement>(".home-grip")!;
  const id=item.dataset.homeId!;
  handle.onkeydown=e=>{
   const step=["ArrowUp","ArrowLeft"].includes(e.key)?-1:["ArrowDown","ArrowRight"].includes(e.key)?1:0;
   if(!step)return;
   e.preventDefault();
   const to=items[index+step];
   if(to)move(id,to.dataset.homeId!);
  };
  handle.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return;
   const {pointerId,clientX:startX,clientY:startY}=e;
   let x=startX,y=startY,frame=0,target=item;
   const ghost=document.createElement("div");
   ghost.className="home-ghost";
   ghost.textContent=item.querySelector("[data-home-title]")!.textContent;
   function locate(){
    const bounds=scroller.getBoundingClientRect();
    const py=Math.max(bounds.top+1,Math.min(bounds.bottom-1,y));
    let distance=Infinity;
    delete target.dataset.drop;
    for(const node of items){
     const r=node.getBoundingClientRect();
     const d=Math.hypot(Math.max(0,r.left-x,x-r.right),Math.max(0,r.top-py,py-r.bottom));
     if(d<distance){target=node;distance=d;}
    }
    if(target!==item){
     const after=items.indexOf(target)>index;
     const side=target.parentElement===item.parentElement&&target.offsetTop===item.offsetTop;
     target.dataset.drop=side?(after?"right":"left"):(after?"bottom":"top");
    }
    ghost.style.left=Math.min(x+10,innerWidth-ghost.offsetWidth-5)+"px";
    ghost.style.top=Math.min(y+10,innerHeight-ghost.offsetHeight-5)+"px";
    return bounds;
   }
   function scroll(){
    frame=0;
    if(!handle.isConnected){finish();return;}
    const rect=locate();
    const delta=Math.min(0,y-rect.top-34)+Math.max(0,y-rect.bottom+34);
    const before=scroller.scrollTop;
    if(delta)scroller.scrollTop+=Math.sign(delta)*Math.min(18,Math.ceil(Math.abs(delta)/2));
    if(scroller.scrollTop!==before)frame=requestAnimationFrame(scroll);
   }
   function escape(event:KeyboardEvent){
    if(event.key==="Escape"){event.preventDefault();event.stopPropagation();finish();}
   }
   function finish(){
    cancelAnimationFrame(frame);
    document.removeEventListener("keydown",escape,true);
    ghost.remove();
    delete target.dataset.drop;
    item.classList.remove("home-dragging");
    handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null;
    if(handle.hasPointerCapture(pointerId))handle.releasePointerCapture(pointerId);
   }
   handle.setPointerCapture(pointerId);
   document.addEventListener("keydown",escape,true);
   handle.onlostpointercapture=handle.onpointercancel=finish;
   handle.onpointermove=event=>{
    if(event.pointerId!==pointerId)return;
    x=event.clientX;y=event.clientY;
    if(!ghost.isConnected){
     if(Math.hypot(x-startX,y-startY)<4)return;
     item.classList.add("home-dragging");
     document.body.append(ghost);
    }
    if(!frame)scroll();
   };
   handle.onpointerup=event=>{
    if(event.pointerId!==pointerId)return;
    const dragging=ghost.isConnected;
    x=event.clientX;y=event.clientY;
    const rect=locate();
    finish();
    if(dragging&&target!==item&&x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)
     move(id,target.dataset.homeId!);
   };
  };
 }
}
