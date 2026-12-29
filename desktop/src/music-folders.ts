import {countLabel,getLanguage,t} from "./i18n";
import {Service,type MusicFolders} from "./mygo";

type Icon=(name:string)=>string;
const intervals=[[0,"Manual"],[-1,"At startup"],[15,"Every 15 minutes"],[60,"Every hour"]] as const;
const access="Adding a folder grants access and scans it immediately. Later scans read only new and changed files.";

export function musicFolderPanel(icon:Icon,platform:string){
 return `<section id="music-folders" aria-labelledby="folders-title">
  <div class="setting-row" data-preference="Local music">
   <h2 id="folders-title">${t("Local music")}</h2>
   <div class="actions">
    <button class="button" id="add-folder" data-preference="Add folder">${icon("plus")}${t("Add folder")}</button>
    <button class="button" id="scan-folders" data-preference="Scan now" disabled>${t("Scan now")}</button>
   </div>
  </div>
  <p class="setting-note">${t(access)}</p>
  ${platform==="darwin"?`<div class="setting-row" data-preference="File access">
   <span>${t("File access")}<small>${t("Allow access to an existing folder without adding it to the scan.")}</small></span>
   <button class="button" id="grant-folder" data-preference="Grant access">${t("Grant access")}</button>
  </div>`:""}
  <div id="folder-list" aria-live="polite"></div>
  <label class="setting-row" data-preference="Background indexing"><span>${t("Background indexing")}</span>
   <select id="scan-interval">${intervals.map(([n,key])=>`<option value="${n}">${t(key)}</option>`).join("")}</select>
  </label>
  <label class="setting-row" data-preference="Include subfolders"><span>${t("Include subfolders")}</span>
   <input type="checkbox" id="scan-recursive">
  </label>
 </section>`;
}

const example:MusicFolders={folders:[{path:"~/Music/Albums",tracks:124,checked:Date.now(),status:"ok"}],interval:15,recursive:true};
let revision=0;

export async function bindMusicFolders(app:HTMLElement,demo:boolean,icon:Icon,h:(s:string)=>string,run:(fn:()=>Promise<unknown>)=>Promise<void>,mountIcons:(node:ParentNode)=>void){
 const panel=app.querySelector<HTMLElement>("#music-folders");
 if(!panel)return;
 const request=++revision;
 const model=demo?example:await Service.musicFolderSettings();
 if(!panel.isConnected||request!==revision)return;
 const add=panel.querySelector<HTMLButtonElement>("#add-folder")!;
 const grant=panel.querySelector<HTMLButtonElement>("#grant-folder");
 const scan=panel.querySelector<HTMLButtonElement>("#scan-folders")!;
 const interval=panel.querySelector<HTMLSelectElement>("#scan-interval")!;
 const recursive=panel.querySelector<HTMLInputElement>("#scan-recursive")!;
 const list=panel.querySelector<HTMLElement>("#folder-list")!;
 const busy=!!model.running;
 interval.value=String(model.interval);
 recursive.checked=model.recursive;
 interval.disabled=recursive.disabled=busy;
 add.disabled=busy||demo;
 if(grant)grant.disabled=busy||demo;
 scan.disabled=!model.folders.length;
 scan.textContent=t(busy?"Stop":"Scan now");
 list.innerHTML=(model.failed?`<p>${t("Could not save or load folder settings.")}</p>`:"")+model.folders.map((f,i)=>{
  const warning=f.status==="partial"?"Some files could not be read":f.status==="denied"?"Access denied":f.status==="unavailable"?"Folder unavailable":"";
  const status=busy?t("Indexing…"):warning?t(warning):f.checked?countLabel(f.tracks,"Tracks")+" · "+new Date(f.checked).toLocaleString(getLanguage(),{dateStyle:"short",timeStyle:"short"}):"";
  return `<div class="setting-row">${icon("folder-open")}<span><strong>${h(f.path)}</strong><small>${h(status)}</small></span>
   <button class="button subtle" data-forget="${i}" title="${t("Stop indexing")}" aria-label="${t("Stop indexing")} · ${h(f.path)}" ${busy?"disabled":""}>${icon("x")}</button></div>`;
 }).join("");
 mountIcons(list);
 const change=(task:()=>Promise<void>)=>void run(async()=>{
  if(grant)grant.disabled=true;
  add.disabled=scan.disabled=interval.disabled=recursive.disabled=true;
  try{await task()}finally{await bindMusicFolders(app,demo,icon,h,run,mountIcons)}
 });
 add.onclick=()=>change(async()=>{await Service.chooseMusicFolders(true)});
 if(grant)grant.onclick=()=>change(async()=>{
  if(await Service.chooseMusicFolders(false)){
   grant.textContent=t("Access granted");
   setTimeout(()=>grant.textContent=t("Grant access"),2500);
  }
 });
 scan.onclick=()=>change(async()=>{
  if(demo){for(const f of model.folders)f.checked=Date.now();return;}
  if(busy)await Service.stopMusicScan();else await Service.scanMusicFolders();
 });
 interval.onchange=recursive.onchange=()=>change(async()=>{
  if(demo){model.interval=Number(interval.value);model.recursive=recursive.checked;return;}
  await Service.setMusicIndexing(Number(interval.value),recursive.checked);
 });
 for(const button of list.querySelectorAll<HTMLButtonElement>("[data-forget]")){
  button.onclick=()=>{
   const index=Number(button.dataset.forget);
   if(!confirm(t("Stop indexing this folder? Imported tracks and original files will be kept.")))return;
   change(async()=>{
    if(demo){model.folders.splice(index,1);return;}
    await Service.removeMusicFolder(model.folders[index].path);
   });
  };
 }
}
