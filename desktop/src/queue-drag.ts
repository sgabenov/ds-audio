// Capture on the list: virtualized rows are recycled while edge-scrolling.
export function bindQueueDrag(list:HTMLElement,move:(from:number,to:number)=>void){
 list.ondragstart=()=>false;
 list.onpointerdown=e=>{
  const target=e.target as Element;
  const row=target.closest<HTMLElement>("[data-queue-row]");
  if(!row||e.button!==0||e.ctrlKey||target.closest("input,.np-menu,.np-transport,[data-queue-edit],.station-control-slot,.station-stars,.table-jump"))return;
  const from=Number(row.dataset.queueRow);
  const {pointerId,clientX:startX,clientY:startY}=e;
  let dragging=false,frame=0,x=startX,y=startY,to=from;
  let marker:HTMLElement|null=null;
  function locate(){
   const bounds=list.getBoundingClientRect();
   const hit=document.elementFromPoint(x,Math.max(bounds.top+10,Math.min(y,bounds.bottom-12)))?.closest<HTMLElement>("[data-queue-row]");
   marker?.classList.remove("drop-before","drop-after");
   marker=hit&&list.contains(hit)?hit:null;
   to=marker?Number(marker.dataset.queueRow):from;
   if(marker&&to!==from)marker.classList.add(to<from?"drop-before":"drop-after");
   return bounds;
  }
  function scroll(){
   frame=0;
   if(!list.isConnected)return;
   const bounds=locate();
   const delta=Math.min(0,y-bounds.top-30)+Math.max(0,y-bounds.bottom+30);
   if(delta){
    const before=list.scrollTop;
    list.scrollTop+=Math.sign(delta)*Math.min(18,Math.ceil(Math.abs(delta)/2));
    if(before!==list.scrollTop)frame=requestAnimationFrame(scroll);
   }
  }
  function finish(){
   cancelAnimationFrame(frame);
   marker?.classList.remove("drop-before","drop-after");
   list.classList.remove("queue-dragging");
   list.onpointermove=list.onpointerup=list.onpointercancel=list.onlostpointercapture=null;
   if(list.hasPointerCapture(pointerId))list.releasePointerCapture(pointerId);
  }
  list.onpointermove=event=>{
   if(event.pointerId!==pointerId||!(event.buttons&1))return;
   x=event.clientX;y=event.clientY;
   if(!dragging){
    if(Math.hypot(x-startX,y-startY)<5)return;
    dragging=true;
    list.setPointerCapture(pointerId);
    list.classList.add("queue-dragging");
    list.onlostpointercapture=finish;
   }
   if(!frame)scroll();
  };
  list.onpointerup=event=>{
   if(event.pointerId!==pointerId)return;
   if(dragging){x=event.clientX;y=event.clientY;locate();}
   finish();
   if(dragging&&to!==from)move(from,to);
  };
  list.onpointercancel=finish;
 };
}
