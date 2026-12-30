import type {Album} from "./plugins/package";
import {getLanguage,t} from "./i18n";
import {Service,type Discography,type Song} from "./mygo";
import {enabledTypes,releaseTypes} from "./release-types";
import {compareReleases,type Row} from "./release-matching";
type Escape=(v:unknown)=>string;
type Icon=(s:string)=>string;
type View={artist:string;mode:number;open:Set<string>;images:Map<string,HTMLImageElement>;fallbacks:Map<string,string>;result?:Discography;failed?:boolean};
// Keep opt-outs when automatic loading is enabled. A manual lookup is one-time.
const excluded=new Set<string>();
try{for(const name of JSON.parse(localStorage.getItem("discography.excluded")||"[]"))excluded.add(name)}catch{/* Session only. */}
let active:View|undefined;
export function resetDiscography(){active=undefined}
export function releaseFallback(src:string){return active?.fallbacks.get(src)}
export function onlineArtist(name:string){return active?.artist===name}
export function artistAlbums(artist:string,local:Song[],library:()=>Song[],card:(s:Song)=>string,order:string,settings:Record<string,string>,icon:Icon,h:Escape,mediaURL:(url:string)=>string,station:boolean){
 const v=active?.artist===artist?active:undefined;
 const toggle=artist?`<label class="online-toggle"><input type="checkbox" role="switch" id="online-discography" ${v?"checked":""}>${t("Online discography")}</label>`:"";
 v?.fallbacks.clear();
 const catalog=v?.result;
 const updated=catalog?.updatedAt?new Date(catalog.updatedAt).toLocaleString(getLanguage(),{dateStyle:"medium",timeStyle:"short"}):"";
 const tooltip=updated?` title="${h(t("Last updated")+" · "+updated)}"`:"";
 const source=catalog?.source?`<span class="disc-source"${tooltip}>${icon("globe")}${h(catalog.source)}</span>`:"";
 const heading=`<div class="section-title artist-album-heading"><h2>${t("Albums")}</h2><div class="disc-controls">${toggle}${source}</div>${order}</div>`;
 const grid=()=>`<div class="album-grid">${local.map(card).join("")}</div>`;
 if(!v)return heading+grid();
 const message=(text:string)=>`<div class="discography-message" role="status">${text}</div>`;
 const retry=`<button class="button" data-disc-retry>${icon("refresh-cw")}${t("Retry")}</button>`;
 if(!catalog)return heading+message(v.failed?t("Discography unavailable")+" "+retry:t("Loading…"))+grid();
 if(catalog.candidates?.length)return heading+message(`${t("Choose artist")}
  ${catalog.candidates.map(c=>`<button class="button" data-disc-id="${h(c.id)}">${h(c.name)} ${h(c.detail)}</button>`).join("")}`)+grid();
 const details=catalog.details?`<details class="artist-info"><summary>${icon("chevron-right")}${t("Artist details")} · ${h(catalog.detailsSource||"")}</summary><p>${h(catalog.details)}</p></details>`:"";
 if(!catalog.releases?.length)return heading+details+(details?"":message(t("No results")+" "+retry))+grid();
 const enabled=enabledTypes(settings);
 const groups:readonly (readonly string[])[]=enabled.length===releaseTypes.length?[...enabled,["local","Library only"]]:enabled;
 const rows=compareReleases(catalog,library()).filter(r=>groups.some(([id])=>id===r.release.kind));
 const matches=(r:Row,i:number)=>i===0||Boolean(r.local)===(i===1);
 const tabs=["All releases","In library","Missing"].map((label,i)=>
  `<button data-availability="${i}" aria-pressed="${v.mode===i}">${t(label)} <small>${rows.filter(r=>matches(r,i)).length}</small></button>`).join("");
 const visible=rows.filter(r=>matches(r,v.mode)).sort(({release:a},{release:b})=>
  (!a.year||!b.year?Number(!a.year)-Number(!b.year):(a.year-b.year)*(settings.artistAlbumYear==="desc"?-1:1))||a.title.localeCompare(b.title));
 const filters=`<div class="discography-bar"><div class="section-tabs" role="group">${tabs}</div><button data-disc-settings>${icon("sliders-horizontal")}${enabled.length===releaseTypes.length?t("All types"):enabled.length+" / "+releaseTypes.length}</button></div>`;
 function tile({local,release:r}:Row){
  const art=settings["first.covers"]==="off"?"":(r.art||"music://localhost/catalog/lookup")+"?"+new URLSearchParams({artist,album:r.title});
  if(local){
   if(!art)return card(local);
   if(!local.artwork)return card({...local,artwork:art});
   v?.fallbacks.set(mediaURL(local.artwork),mediaURL(art));
   return card(local);
  }
  const title=`<strong>${h(r.title)}</strong>`;
  const info=`<span>${h(artist)}</span>${r.year?`<time>${r.year}</time>`:""}`;
  return `<button class="album-card music-album missing-release" data-release-link="${h(r.link)}" data-release-title="${h(r.title)}" data-release-year="${r.year||0}" data-release-kind="${h(r.kind)}" title="${h(r.title)} · ${h(catalog?.source)}">
    <div class="album-cover missing-art">${icon("disc-3")}${art?`<img loading="lazy" alt="" data-release-art="${h(mediaURL(art))}">`:""}
     <span>${icon("cloud")}${t("Missing")}</span></div>
    ${station?`<div class="album-caption">${title}${info}</div>`:`${title}<span class="album-caption">${info}</span>`}
   </button>`;
 }
 let html="";
 for(const [id,label] of groups){
  const list=visible.filter(r=>r.release.kind===id);
  if(!list.length)continue;
  if(!html&&v.open.has("first")){v.open.delete("first");v.open.add(id)}
  const missing=list.filter(r=>!r.local).length,opened=v.open.has(id);
  const count=v.mode===0&&id!=="local"?`<span>${missing?missing+" · "+t("Missing"):t("Complete")}</span>`:"";
  html+=`<section class="discography-group"><button class="release-heading" data-release-group="${id}" aria-expanded="${opened}">
    ${icon(opened?"chevron-down":"chevron-right")}${t(label)}<small>${list.length}</small>${count}</button>
    ${opened?`<div class="album-grid">${list.map(tile).join("")}</div>`:""}</section>`;
 }
 return heading+details+`<div class="discography">${filters}${html||message(t("No results"))}</div>`;
}

export function bindDiscography(root:HTMLElement,artist:string,settings:Record<string,string>,render:()=>void,preferences:()=>void,open:(album:Album,url:string)=>void){
 const toggle=root.querySelector<HTMLInputElement>("#online-discography");
 if(!toggle)return;
 async function load(provider=settings.discographySource||"auto",id=""){
  const v:View={artist,mode:0,open:new Set(["first"]),images:new Map(),fallbacks:new Map()};
  active=v;
  render();
  try{
   v.result=await Service.artistDiscography(artist,provider,id);
  }catch{v.failed=true}
  if(active===v)render();
 }
 toggle.onchange=()=>{
  if(toggle.checked)excluded.delete(artist);
  else if(settings.autoArtist==="true")excluded.add(artist);
  try{localStorage.setItem("discography.excluded",JSON.stringify([...excluded]))}catch{/* Session only. */}
  if(toggle.checked)void load();else{active=undefined;render()}
  root.querySelector<HTMLInputElement>("#online-discography")?.focus({preventScroll:true});
 };
 if(!active&&!excluded.has(artist)&&settings.autoArtist==="true"&&settings.libraryOffline!=="true"){
  queueMicrotask(()=>{if(toggle.isConnected&&!active&&!excluded.has(artist))void load()});
 }
 const v=active;
 if(!v)return;
 // The player rebuilds its DOM on track changes. Keep the same image nodes,
 // including in-flight loads and known misses, while this artist is open.
 root.querySelectorAll<HTMLImageElement>("img[data-release-art]").forEach(img=>{
  const url=img.dataset.releaseArt!;
  const key=img.closest<HTMLButtonElement>("[data-release-link]")!.dataset.releaseLink||url;
  const existing=v.images.get(key);
  if(existing){
   if(existing.hidden)img.remove();
   else img.replaceWith(existing);
   return;
  }
  v.images.set(key,img);
  img.onerror=()=>{img.hidden=true;img.remove()};
  img.src=url;
 });
 root.querySelectorAll<HTMLButtonElement>("[data-disc-id],[data-disc-retry],[data-disc-settings],[data-release-link],[data-availability],[data-release-group]").forEach(b=>b.onclick=()=>{
  const d=b.dataset;
  if(d.discId)return void load(v.result!.source,d.discId);
  if(d.discRetry!==undefined)return void load();
  if(d.discSettings!==undefined)return preferences();
  if(d.releaseLink!==undefined)return open({artist,album:d.releaseTitle!,year:Number(d.releaseYear),kind:d.releaseKind!},d.releaseLink);
  if(d.availability!==undefined){v.mode=Number(d.availability);v.open=new Set(["first"])}
  if(d.releaseGroup){if(v.open.has(d.releaseGroup))v.open.delete(d.releaseGroup);else v.open.add(d.releaseGroup)}
  render();
  root.querySelector<HTMLButtonElement>(d.availability?`[data-availability="${d.availability}"]`:`[data-release-group="${d.releaseGroup}"]`)?.focus({preventScroll:true});
 });
}
