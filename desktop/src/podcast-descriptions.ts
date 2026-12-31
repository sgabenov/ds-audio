import type {Podcast} from "./mygo";
import {podcastMetadata} from "./podcasts";
import {t} from "./i18n";

// Keep requests shared across layout switches. Only visible shows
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
 preview.setAttribute("role","dialog");
 preview.setAttribute("aria-labelledby","podcast-info-title");
 preview.id="podcast-info";
 let active:HTMLButtonElement|undefined;
 function close(restore=false){
  if(!active)return;
  active.setAttribute("aria-expanded","false");
  active.removeAttribute("aria-controls");
  if(restore)active.focus({preventScroll:true});
  active=undefined;
  preview.remove();
 }
 function toggle(button:HTMLButtonElement,show:Podcast){
  const same=active===button;
  close();
  if(same||!show.description)return;
  active=button;
  button.setAttribute("aria-expanded","true");
  button.setAttribute("aria-controls",preview.id);
  const head=document.createElement("div");
  const cover=button.closest(".podcast-card")?.querySelector("img");
  if(cover)head.append(cover.cloneNode());
  const byline=document.createElement("div"),title=document.createElement("strong");
  title.id="podcast-info-title";
  title.textContent=show.title;
  byline.append(title,podcastMetadata(show));
  const dismiss=document.createElement("button");
  dismiss.className="icon-button";
  dismiss.setAttribute("aria-label",t("Close"));
  dismiss.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8"/></svg>';
  dismiss.onclick=()=>close(true);
  head.append(byline,dismiss);
  const description=document.createElement("p");
  description.textContent=show.description;
  description.tabIndex=0;
  preview.replaceChildren(head,description);
  document.body.append(preview);
  const rect=button.getBoundingClientRect(),gap=10;
  const content=button.closest(".content")!.getBoundingClientRect();
  const above=rect.top-content.top>content.bottom-rect.bottom;
  const space=above?rect.top-content.top:content.bottom-rect.bottom;
  const center=rect.left+rect.width/2;
  const left=Math.max(content.left+10,Math.min(center-48,content.right-preview.offsetWidth-10));
  preview.style.maxWidth=Math.max(180,content.width-20)+"px";
  preview.classList.toggle("above",above);
  preview.style.maxHeight=Math.max(100,space-gap-6)+"px";
  preview.style.setProperty("--pointer",center-left-7+"px");
  preview.style.left=left+"px";
  preview.style.top=(above?rect.top-preview.offsetHeight-gap:rect.bottom+gap)+"px";
  dismiss.focus({preventScroll:true});
 }
 document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&active){close(true);e.preventDefault();e.stopPropagation()}
 },{capture:true,signal});
 const outside=(e:Event)=>{
  if(active&&!active.contains(e.target as Node)&&!preview.contains(e.target as Node))close();
 };
 document.addEventListener("pointerdown",outside,{capture:true,signal});
 document.addEventListener("focusin",outside,{signal});
 root.addEventListener("scroll",()=>close(),{capture:true,signal});
 window.addEventListener("resize",()=>close(),{signal});

 function display(field:HTMLElement,show:Podcast){
  field.textContent=show.description||"";
  const info=field.closest(".podcast-card")?.querySelector<HTMLButtonElement>(".podcast-info");
  if(!info)return;
  info.disabled=!show.description;
  info.onclick=()=>toggle(info,show);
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
  const row=field.closest<HTMLElement>(".podcast-card,.podcast-row")!;
  const id=row.querySelector<HTMLElement>("[data-podcast]")?.dataset.podcast;
  const show=id&&shows.get(id);
  if(!show)return;
  if(!load||show.description!==undefined){display(field,show);return}
  fields.set(field,show);
  field.textContent=t("Loading…");
  observer.observe(field);
 });
 dispose=()=>{events.abort();observer.disconnect();visible.clear();close()};
}
