import {infoNote} from "./info-note";
import type {PreferencesDraft} from "./preferences-draft";
import {dialogHeading, dialogFooter} from "./dialogs";
import {countLabel,getLanguage,t} from "./i18n";
import {Service,type LibraryUsage,type Song,type State} from "./mygo";

type Escape=(text:string)=>string;
type Action="sync"|"downloads"|"artwork"|"lyrics"|"rebuild"|"restore";
let latestBinding=0;
let working:Action|undefined;
let example:LibraryUsage|undefined;

function size(value:number){
 const units=["B","KB","MB","GB","TB"];
 const i=Math.min(4,Math.floor(Math.log10(Math.max(1,value))/3));
 return (value/1000**i).toLocaleString(getLanguage(),{maximumFractionDigits:i>=3?2:1})+" "+units[i];
}
function date(value:number){
 return value?new Date(value).toLocaleString(getLanguage(),{dateStyle:"medium",timeStyle:"medium"}):"—";
}

export function libraryPreferences(state:State,source:string,icon:Escape,h:Escape){
 const local=source==="local",offline=state.settings.libraryOffline==="true";
 const name=local?t("Local music"):state.profiles.find(p=>p.id===source)?.name||t("Server");
 const button=(key:Action,label:string)=>`<button type="button" class="button ${key==="sync"?"primary":""}" data-maintain="${key}" disabled>${key==="sync"?icon("refresh-cw"):""}${t(working===key?"Syncing…":label)}</button>`;
 const storage=(key:Action,label:string)=>`<div class="setting-row" data-preference="${label}">
  <i class="swatch ${key}"></i><span>${key==="downloads"?`<strong>${t(label)}</strong><small id="download-count"></small>`:t(label)}</span>
  <small id="${key}-bytes">—</small>${button(key,key==="downloads"?"Manage":"Clear")}</div>`;
 return `<div class="library-preferences" aria-busy="${!!working}">
 <section><h2>${t("Library Sync")}<small role="status" ${local?"":"data-connection-status"}>${offline?t("Offline"):local?t("Local music"):t("Checking connection…")}</small></h2>
 <div class="setting-row" data-preference="Sync now">${icon(local?"folder":"server")}<span><strong>${h(name)}</strong><small>${t("Last successful sync")} · <time id="library-date">—</time></small></span>${button("sync","Sync Now")}</div>
 <label class="setting-row" data-preference="Offline mode">${icon("wifi-off")}<span>${t("Offline mode")}<small>${t("Play only Local Music and downloads until you reconnect.")}</small></span><input type="checkbox" role="switch" id="library-offline" data-setting="libraryOffline" ${offline?"checked":""} ${working?"disabled":""}></label></section>
 <section><h2>${t("Downloads")}</h2>
 <div class="setting-row" data-preference="Download folder">${icon("folder-open")}
  <span><strong>${t("Download folder")}</strong><small id="download-path" aria-live="polite">—</small></span>
  <button type="button" class="button" id="reset-download-folder" disabled>${t("Reset")}</button>
  <button type="button" class="button" id="choose-download-folder" disabled>${t("Choose folder…")}</button>
 </div>
 ${infoNote("Changing the folder only affects new downloads.")}</section>
 <section><h2>${t("Local Storage Usage")}<small id="library-used">—</small></h2>
 <div class="usage-bar" aria-hidden="true"><i class="downloads"></i><i class="artwork"></i><i class="lyrics"></i></div>
 ${storage("downloads","Downloaded music")}${storage("artwork","Artwork cache")}${storage("lyrics","Lyrics cache")}</section>
 <section><h2>${t("Recovery")}</h2>
 <div class="setting-row" data-preference="Rebuild library index">${icon("list-restart")}<span>${t("Rebuild library index")}<small>${t("Rescan your sources if tracks are missing or listed twice.")}</small></span>${button("rebuild","Rebuild")}</div>
 <div class="setting-row" data-preference="Restore previous index">${icon("history")}<span>${t("Restore previous index")}<small id="backup-details">—</small></span>${button("restore","Restore")}</div></section>
 </div>`;
}

type Controls={
 draft:PreferencesDraft;changed:()=>void;
 demo:boolean;source:string;offline:boolean;songs:Song[];h:Escape;
 modal:(html:string)=>void;close:()=>void;
 run:(fn:()=>Promise<unknown>)=>Promise<void>;
 change:(action:Action,ids:string[])=>Promise<void>;
 refresh:()=>void;
};

export async function bindLibraryPreferences(app:HTMLElement,c:Controls){
 const root=app.querySelector<HTMLElement>(".library-preferences");
 if(!root)return;
 const {demo,source,h,modal,close}=c;
 const request=String(++latestBinding);
 root.dataset.request=request;
 const field=root.querySelector<HTMLInputElement>("#library-offline")!;
 function perform(key:Action,ids:string[]=[]){
  if(working)return;
  working=key;
  field.disabled=true;
  root!.querySelectorAll("button").forEach(b=>b.disabled=true);
  const target=root!.querySelector(`[data-maintain="${key}"]`);
  if(target&&["sync","rebuild","restore"].includes(key))target.textContent=t("Syncing…");
  void c.run(async()=>{
   try{
    await c.change(key,ids);
    if(example&&demo){
     if(key==="artwork"||key==="lyrics")example[key]=0;
     if(key==="downloads")for(const id of ids)delete example.downloads[id];
     if(key==="rebuild"){example.saved=Date.now();example.tracks=c.songs.length;}
     if(key==="restore")example.saved=0;
     if(key==="sync"||key==="rebuild")example.lastSync=Date.now();
    }
   }finally{working=undefined;c.refresh();}
  });
 }

 const choose=root.querySelector<HTMLButtonElement>("#choose-download-folder")!;
 const reset=root.querySelector<HTMLButtonElement>("#reset-download-folder")!;
 async function location(){
  const folder=c.draft.folder??(demo?{path:"~/Music/DS Station",custom:false}:await Service.downloadFolderSettings());
  if(!root?.isConnected||root.dataset.request!==request)return;
  root.querySelector("#download-path")!.textContent=folder.path;
  choose.disabled=!!working||demo;
  reset.disabled=choose.disabled||!folder.custom;
 }
 for(const control of [choose,reset])control.onclick=()=>void c.run(async()=>{
  choose.disabled=reset.disabled=true;
  try{
   const current=await Service.downloadFolderSettings();
   const next=await Service.chooseDownloadFolder(control===reset);
   if(next&&root.isConnected){
    c.draft.folder=next.path===current.path&&next.custom===current.custom?undefined:next;
    c.changed();
   }
  }
  finally{await location();}
 });
 void c.run(location);
 if(demo)example??={lastSync:Date.now()-3600000,saved:Date.now()-86400000,tracks:c.songs.length,
  downloads:Object.fromEntries(c.songs.slice(0,12).map((song,i)=>[song.id,248000000+i*4000000])),artwork:482000000,lyrics:58000000};
 const [usage,folders]=await Promise.all([demo?example!:Service.libraryStorage(source),
  !demo?Service.musicFolderSettings():null]);
 if(!root.isConnected||root.dataset.request!==request)return;
 const {downloads,artwork,lyrics,saved,tracks}=usage;
 const entries=Object.keys(downloads);
 const music=Object.values(downloads).reduce((a,b)=>a+b,0);
 const total=music+artwork+lyrics;
 function set(id:string,text:string){root!.querySelector("#"+id)!.textContent=text;}
 set("library-date",date(usage.lastSync));
 set("download-count",countLabel(entries.length,"Tracks")+" · "+t("Available offline"));
 set("library-used",t("{size} used").replace("{size}",size(total)));
 set("backup-details",saved?date(saved)+" · "+countLabel(tracks,"Tracks"):t("A copy is saved when you rebuild the index."));
 const values={downloads:music,artwork,lyrics};
 for(const [key,n] of Object.entries(values)){
  set(key+"-bytes",size(n));
  const bar=root.querySelector<HTMLElement>(".usage-bar ."+key)!;
  bar.style.flexGrow=String(total?n/total:0);
  bar.hidden=!n;
 }

 function confirmAction(key:Action,title:string,text:string,ok:string,ids:string[]=[]){
  modal(`<div class="library-dialog">${dialogHeading(h(title))}<p>${h(text)}</p>
   ${dialogFooter(`<button id="library-confirm" class="button ${key==="rebuild"||key==="restore"?"primary":"destructive"}">${t(ok)}</button>`)}</div>`);
  document.querySelector<HTMLButtonElement>("#library-confirm")!.onclick=()=>{close();perform(key,ids);};
 }
 function manage(){
  const groups=new Map<string,Song[]>();
  for(const song of c.songs){
   if(!downloads[song.id])continue;
   const key=JSON.stringify([song.profileID,song.albumArtist||song.artist,song.album||song.title]);
   const list=groups.get(key)||[];
   list.push(song);groups.set(key,list);
  }
  const albums=Array.from(groups.values());
  const bytes=(list:Song[])=>size(list.reduce((sum,item)=>sum+downloads[item.id],0));
  modal(`<div class="library-dialog">${dialogHeading(t("Downloaded music"))}<div class="download-picker">${albums.map((list,i)=>{
   const song=list[0];
   return `<label><input type="checkbox" value="${i}"><span><strong>${h(song.album||song.title)}</strong><small>${h(song.albumArtist||song.artist)} · ${countLabel(list.length,"Tracks")}</small></span>${bytes(list)}</label>`;
  }).join("")}</div>${dialogFooter(`<button class="button destructive" id="remove-downloads" disabled>${t("Remove")}</button>`)}</div>`);
  const picker=document.querySelector<HTMLElement>(".download-picker")!;
  const remove=document.querySelector<HTMLButtonElement>("#remove-downloads")!;
  let selected:Song[]=[];
  picker.onchange=()=>{
   selected=Array.from(picker.querySelectorAll<HTMLInputElement>("input:checked")).flatMap(el=>albums[Number(el.value)]);
   remove.disabled=!selected.length;remove.textContent=t("Remove")+(selected.length?" · "+bytes(selected):"");
  };
  remove.onclick=()=>confirmAction("downloads",t("Remove downloaded music?"),countLabel(selected.length,"Tracks")+" · "+bytes(selected)+". "+t("Only offline copies will be removed. Original files are kept."),"Remove",selected.map(s=>s.id));
 }
 const disabled={sync:c.offline||source==="local"&&!!folders&&(!folders.folders.length||folders.running),rebuild:c.offline||folders?.running,restore:!saved||folders?.running,
  artwork:!artwork,lyrics:!lyrics,downloads:!music};
 for(const button of root.querySelectorAll<HTMLButtonElement>("[data-maintain]")){
  const key=button.dataset.maintain as keyof typeof disabled;
  button.disabled=!!working||!!disabled[key];
  button.onclick=()=>{
   switch(key){
    case "downloads":manage();break;
    case "artwork":case "lyrics":confirmAction(key,t(key==="artwork"?"Artwork cache":"Lyrics cache")+" · "+size(values[key]),t("Clear cached files? Downloads and edited lyrics will be kept."),"Clear");break;
    case "rebuild":confirmAction(key,t("Rebuild library index"),t("The current index stays in use until the scan finishes.")+" "+t("Music files, downloads, playlists and favorites are kept."),"Rebuild");break;
    case "restore":confirmAction(key,t("Restore previous index"),date(saved)+" · "+countLabel(tracks,"Tracks")+". "+t("Replace the current index with this copy?")+" "+t("Music files, downloads, playlists and favorites are kept."),"Restore");break;
    default:perform(key);
   }
  };
 }
}
