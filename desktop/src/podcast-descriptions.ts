import type {Podcast} from "./mygo";
import {t} from "./i18n";

// Keep requests shared across layout switches. Only visible search results
// missing a directory summary need to contact the publisher.
const pending=new Map<string,Promise<string>>();
let dispose:(()=>void)|undefined;
export function bindPodcastDescriptions(root:HTMLElement,items:Podcast[]|undefined,load?: (url:string)=>Promise<string>){
 dispose?.();
 dispose=undefined;
 if(!items?.length)return;
 const shows=new Map(items.map(p=>[p.id,p]));
 const visible=new Map<HTMLElement,Podcast>();
 const fields=new Map<HTMLElement,Podcast>();
 const events=new AbortController();
 const {signal}=events;
 const preview=document.createElement("aside");
 preview.className="podcast-preview";
 preview.setAttribute("role","tooltip");
 let active:HTMLElement|undefined;
 let timer:number|undefined;
 function close(){
  clearTimeout(timer);
  active=undefined;
  preview.remove();
 }
 function open(field:HTMLElement,show:Podcast){
  close();
  if(!show.description||!field.isConnected)return;
  active=field;
  const title=document.createElement("strong");
  title.textContent=show.title;
  preview.replaceChildren(title,show.description);
  document.body.append(preview);
  preview.scrollTop=0;
  const rect=field.getBoundingClientRect(),gap=6;
  const width=preview.offsetWidth,height=preview.offsetHeight;
  // Keep the active cover and its controls clear, even in the last column.
  const card=field.closest(".podcast-card")?.getBoundingClientRect();
  const content=field.closest(".content")!.getBoundingClientRect();
  let left=rect.left,top=rect.bottom+gap;
  if(card&&(card.right+gap+width<=innerWidth-12||card.left>=width+gap+12)){
   left=card.right+gap+width<=innerWidth-12?card.right+gap:card.left-width-gap;
   top=rect.bottom-height;
  }else if(card||top+height>content.bottom){
   top=rect.top-gap-height;
  }
  preview.style.left=Math.max(12,Math.min(left,innerWidth-width-12))+"px";
  preview.style.top=Math.max(12,Math.min(top,content.bottom-height-6))+"px";
 }
 function leave(){
  clearTimeout(timer);
  timer=window.setTimeout(close,160);
 }
 preview.onmouseenter=()=>clearTimeout(timer);
 preview.onmouseleave=leave;
 document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&active){close();e.preventDefault();e.stopPropagation()}
 },{capture:true,signal});
 root.addEventListener("scroll",close,{capture:true,signal});
 window.addEventListener("resize",close,{signal});

 function display(field:HTMLElement,show:Podcast){
  const row=field.closest<HTMLElement>(".podcast-card,.catalog-open")!;
  field.textContent=show.description||(field.classList.contains("catalog-cell")?"—":"");
  if(!show.description)return;
  field.tabIndex=0;
  row.removeAttribute("title");
  row.querySelectorAll("h3[title],.catalog-cell[title]").forEach(el=>el.removeAttribute("title"));
  field.onfocus=()=>requestAnimationFrame(()=>{
   // Tabbing to an offscreen row scrolls the list before the next frame.
   if(!signal.aborted&&field===document.activeElement)open(field,show);
  });
  field.onblur=close;
  field.onkeydown=e=>{
   if(e.key==="Enter"||e.key===" "){
    e.preventDefault();e.stopPropagation();open(field,show);
   }else if(active===field&&["ArrowUp","ArrowDown","PageUp","PageDown"].includes(e.key)){
    e.preventDefault();e.stopPropagation();
    preview.scrollTop+=(e.key.endsWith("Down")?1:-1)*(e.key.startsWith("Page")?preview.clientHeight:32);
   }
  };
  // A cover or row offers the same preview as its clipped text.
  const enter=()=>{
   clearTimeout(timer);
   timer=window.setTimeout(()=>open(field,show),400);
  };
  row.onmouseenter=enter;
  row.onmouseleave=leave;
  if(row.matches(":hover"))enter();
 }
 function pump(){
  if(signal.aborted||!load)return;
  for(const [field,show] of visible){
   const feed=show.feedURL;
   let request=pending.get(feed);
   if(show.description!==undefined){
    visible.delete(field);
    display(field,show);
    continue;
   }
   if(!request&&pending.size>=3)continue;
   visible.delete(field);
   observer.unobserve(field);
   if(!request){
    request=load(feed).catch(()=>"").finally(()=>pending.delete(feed));
    pending.set(feed,request);
   }
   request.then(text=>{
    show.description=text;
    if(!signal.aborted){display(field,show);pump()}
   });
  }
 }
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const field=entry.target as HTMLElement;
   if(!entry.isIntersecting){visible.delete(field);continue}
   const show=fields.get(field)!;
   visible.set(field,show);
  }
  pump();
 });
 // Requests started in a previous view can occupy all three slots.
 for(const task of pending.values())task.then(pump);
 root.querySelectorAll<HTMLElement>(".podcast-description").forEach(field=>{
  const row=field.closest<HTMLElement>(".podcast-card,.catalog-open")!;
  const id=row.dataset.podcast??row.querySelector<HTMLElement>("[data-podcast]")?.dataset.podcast;
  const show=id&&shows.get(id);
  if(!show)return;
  if(!load||show.description!==undefined){display(field,show);return}
  fields.set(field,show);
  field.textContent=t("Loading…");
  observer.observe(field);
 });
 dispose=()=>{events.abort();observer.disconnect();visible.clear();close()};
}
