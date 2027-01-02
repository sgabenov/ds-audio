import {infoNote} from "./info-note";
import type {PreferencesDraft} from "./preferences-draft";
import {confirmChange} from "./dialogs";
import {countLabel,getLanguage,t} from "./i18n";
import {Service,type MusicFolders} from "./mygo";

type Icon=(name:string)=>string;
const intervals=[[0,"Manual"],[-1,"At startup"],[15,"Every 15 minutes"],[60,"Every hour"]] as const;
const access="Adding a folder grants access and scans it immediately. Later scans read only new and changed files.";

export function musicFolderPanel(icon:Icon,platform:string){
 return `<div id="folder-list" aria-live="polite"></div>
  ${infoNote(access,true)}
  <label class="setting-row" data-preference="Background indexing"><span>${t("Background indexing")}</span>
   <select id="scan-interval">${intervals.map(([n,key])=>`<option value="${n}">${t(key)}</option>`).join("")}</select>
  </label>
  <label class="setting-row" data-preference="Include subfolders"><span>${t("Include subfolders")}</span>
   <input type="checkbox" role="switch" id="scan-recursive">
  </label>
  <div class="connection-actions">
   <button class="connection-link" id="scan-folders" data-preference="Scan now" disabled>${icon("refresh-cw")}<span>${t("Scan now")}</span></button>
   <button class="connection-link" id="add-folder" data-preference="Add folder" title="${t(access)}" disabled>${icon("plus")}${t("Add folder")}</button>
   ${platform==="darwin"?`<button class="connection-link" id="grant-folder" data-preference="Grant access" title="${t("Allow access to an existing folder without adding it to the scan.")}" disabled>${icon("key-round")}<span>${t("Grant access")}</span></button>`:""}
  </div>`;
}

const example:MusicFolders={folders:[{path:"~/Music/Albums",tracks:124,checked:Date.now(),status:"ok"}],interval:15,recursive:true};
let revision=0;

function folderStatus(f:MusicFolders["folders"][number],busy:boolean){
 const warning=f.status==="partial"?"Some files could not be read":f.status==="denied"?"Access denied":f.status==="unavailable"?"Folder unavailable":"";
 return busy?t("Indexing…"):warning?t(warning):f.checked?countLabel(f.tracks,"Tracks")+" · "+new Date(f.checked).toLocaleString(getLanguage(),{dateStyle:"short",timeStyle:"short"}):"";
}

export async function showLocalFolders(panel:HTMLElement,demo:boolean){
 const list=panel.querySelector<HTMLElement>("#local-folders")!;
 const count=panel.querySelector<HTMLElement>("#local-count")!;
 count.textContent="";
 list.textContent=t("Loading…");
 const model=demo?example:await Service.musicFolderSettings().catch(()=>null);
 if(!panel.isConnected||panel.hidden)return;
 if(!model||model.failed){
  list.textContent=t("Could not save or load folder settings.");
  return;
 }
 count.textContent=countLabel(model.folders.length,"Folders");
 list.textContent=model.folders.length?"":t("No folders added.");
 for(const folder of model.folders){
  const row=document.createElement("div");
  row.textContent=folder.path;
  const status=document.createElement("small");
  status.textContent=folderStatus(folder,!!model.running);
  row.append(status);
  list.append(row);
 }
}

export async function saveIndexing(options:NonNullable<PreferencesDraft["indexing"]>,demo:boolean){
 if(demo)Object.assign(example,options);
 else await Service.setMusicIndexing(options.interval,options.recursive);
}

export async function bindMusicFolders(app:HTMLElement,draft:PreferencesDraft,changed:()=>void,demo:boolean,icon:Icon,h:(s:string)=>string,run:(fn:()=>Promise<unknown>)=>Promise<void>,mountIcons:(node:ParentNode)=>void){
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
 interval.value=String(draft.indexing?.interval??model.interval);
 recursive.checked=draft.indexing?.recursive??model.recursive;
 interval.disabled=recursive.disabled=busy;
 add.disabled=busy||demo;
 if(grant)grant.disabled=busy||demo;
 scan.disabled=!model.folders.length;
 panel.querySelector("#folder-count")!.textContent=countLabel(model.folders.length,"Folders");
 panel.querySelector<HTMLElement>(".info-note")!.hidden=!!model.folders.length;
 scan.querySelector("span")!.textContent=t(busy?"Stop":"Scan now");
 list.innerHTML=(model.failed?`<p>${t("Could not save or load folder settings.")}</p>`:"")+model.folders.map((f,i)=>{
  const status=folderStatus(f,busy);
  return `<div class="setting-row">${icon("folder-open")}<span><strong>${h(f.path)}</strong><small>${h(status)}</small></span>
   <button class="connection-icon" data-forget="${i}" title="${t("Stop indexing")}" aria-label="${t("Stop indexing")} · ${h(f.path)}" ${busy?"disabled":""}>${icon("x")}</button></div>`;
 }).join("");
 mountIcons(list);
 const change=(task:()=>Promise<void>)=>void run(async()=>{
  if(grant)grant.disabled=true;
  add.disabled=scan.disabled=interval.disabled=recursive.disabled=true;
  try{await task()}finally{await bindMusicFolders(app,draft,changed,demo,icon,h,run,mountIcons)}
 });
 add.onclick=()=>change(async()=>{await Service.chooseMusicFolders(true)});
 if(grant)grant.onclick=()=>change(async()=>{
  if(await Service.chooseMusicFolders(false)){
   grant.querySelector("span")!.textContent=t("Access granted");
   setTimeout(()=>grant.querySelector("span")!.textContent=t("Grant access"),2500);
  }
 });
 scan.onclick=()=>change(async()=>{
  if(demo){for(const f of model.folders)f.checked=Date.now();return;}
  if(busy)await Service.stopMusicScan();else await Service.scanMusicFolders();
 });
 interval.onchange=recursive.onchange=()=>{
  const next={interval:Number(interval.value),recursive:recursive.checked};
  draft.indexing=next.interval===model.interval&&next.recursive===model.recursive?undefined:next;
  changed();
 };
 for(const button of list.querySelectorAll<HTMLButtonElement>("[data-forget]")){
  button.onclick=async()=>{
   const folder=model.folders[Number(button.dataset.forget)];
   if(!folder||!await confirmChange("Stop indexing this folder?",t("Stop scanning {path}. Imported tracks and original files will be kept.").replace("{path}",()=>folder.path),"Stop indexing"))return;
   if(!button.isConnected||!model.folders.includes(folder))return;
   change(async()=>{
    if(demo){model.folders.splice(model.folders.indexOf(folder),1);return;}
    await Service.removeMusicFolder(folder.path);
   });
  };
 }
}
