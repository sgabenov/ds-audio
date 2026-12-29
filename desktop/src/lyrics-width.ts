// An unset preference leaves the skin's responsive widths in control.
const key="dsaudio.lyricsWidth";
let preferred=0;
try{preferred=Number(localStorage.getItem(key))||0}catch{/* Session only. */}
let observer:ResizeObserver|undefined;

export function bindLyricsWidth(app:HTMLElement){
 observer?.disconnect();
 const panel=app.querySelector<HTMLElement>(".lyrics-panel");
 const grip=panel?.querySelector<HTMLElement>(".lyrics-divider");
 if(!panel||!grip)return;
 const split=panel.parentElement!;
 const min=230;
 let max=0;
 const layout=()=>{
  // Reserve space for both the artwork column and the track list.
  const reserve=app.classList.contains("station-queue")?540:360;
  max=Math.max(min,Math.min(640,split.clientWidth-reserve));
  const width=preferred?Math.min(max,Math.max(min,preferred))+"px":"";
  if(panel.style.width!==width)panel.style.width=panel.style.minWidth=width;
  grip.setAttribute("aria-valuemax",String(Math.max(max,panel.offsetWidth)));
  grip.setAttribute("aria-valuenow",String(panel.offsetWidth));
 }
 function save(){
  try{
   if(preferred)localStorage.setItem(key,String(preferred));
   else localStorage.removeItem(key);
  }catch{/* Session only. */}
 }
 function resize(width:number){
  preferred=Math.max(min,Math.min(max,Math.round(width)));
  layout();
 }
 function reset(){preferred=0;layout();save()}
 grip.setAttribute("aria-valuemin",String(min));
 let origin=0;
 grip.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  origin=e.clientX+panel.offsetWidth;
  grip.setPointerCapture(e.pointerId);
 };
 grip.onpointermove=e=>{
  if(grip.hasPointerCapture(e.pointerId))resize(origin-e.clientX);
 };
 grip.onlostpointercapture=save;
 grip.ondblclick=reset;
 grip.onkeydown=e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==="Enter"){e.preventDefault();reset();return}
  if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;
  e.preventDefault();e.stopPropagation();
  resize(panel.offsetWidth+(e.key==="ArrowLeft"?10:-10));save();
 };
 layout();
 observer=new ResizeObserver(layout);
 observer.observe(split);
}
