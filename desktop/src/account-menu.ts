import appIcon from "./icon.svg";
import { settingsKey, shortcutLabel } from "./shortcuts";
import { getLanguage, t } from "./i18n";
import type { Profile, Song } from "./mygo";
import {stationRoot} from "./folders";

export const musicServices=new Map([
 ["synologyAudioStation","Synology Audio Station"],["plex","Plex"],["jellyfin","Jellyfin"],
 ["emby","Emby"],["webDAV","WebDAV"],["smb","SMB"]
]);

export function serverAddress(p:Profile):string {
 if(p.isQuickConnect||p.quickConnectID)return "QuickConnect";
 const host=p.host.trim();
 if(!host)return "";
 try{
  const scheme=p.providerType==="smb"?"smb":p.scheme||"https";
  const address=host.includes(":")&&!host.startsWith("[")&&host.split(":").length>2?"["+host+"]":host;
  const url=new URL(host.includes("://")?host:scheme+"://"+address);
  if(!["http:","https:","smb:"].includes(url.protocol)||url.username||url.password)return "";
  if(p.port&&!url.port)url.port=String(p.port);
  if(url.pathname==="/"&&p.basePath)url.pathname=p.basePath;
  return url.protocol+"//"+url.host+url.pathname.replace(/\/$/,"");
 }catch{return "";}
}

function updateButton(icon:(name:string)=>string){
 return `<button type="button" class="icon-button" id="update-button" data-action="update-details" aria-haspopup="dialog" hidden>${icon("circle-arrow-down")}</button>`;
}

export function accountStrip(profiles:Profile[],source:string, icon:(name:string)=>string, escape:(value:string)=>string, songs:Song[],platform:string):string {
 const profile=profiles.find(p=>p.id===source);
 const server=profile?.name||profile?.host||"";
 const shortcut=shortcutLabel(settingsKey,platform).replace("⌘ ","⌘");
 const user=profile?.username?.trim();
 const service=profile?musicServices.get(profile.providerType)||profile.providerType:t("Local music");
 const address=profile?serverAddress(profile):"";
 const station=profile?.providerType==="synologyAudioStation";
 const library=station?t("Shared"):profile?.providerType==="webDAV"?"":profile?.musicLibraryID;
 const root=station?stationRoot(songs):profile?.providerType==="webDAV"?profile.musicLibraryID:profile?.folder;
 const canProbe=profile&&profile.providerType!=="smb";
 return `<div class="window-strip">
  <div class="station-brand">
   <span class="brand"><img class="brand-mark" src="${appIcon}" alt="">DS Audio</span>
   <button type="button" class="icon-button" id="toggle-sidebar" aria-controls="station-sidebar">${icon("panel-left")}</button>
  </div>
  <div class="window-tools connection-tools">
   <button type="button" id="connection-info" class="station-connection" data-service="${escape(service)}" aria-label="${escape(service)}" title="${escape(service)}" aria-haspopup="dialog" aria-controls="connection-stats" aria-expanded="false">
    <i class="source-icon" aria-hidden="true">${icon(profile?"server":"folder")}</i>
   </button>
  </div>
  <div class="window-tools preferences">
   ${updateButton(icon)}
   <button type="button" class="icon-button" id="preferences-btn" aria-controls="preferences-menu" aria-expanded="false" aria-label="${escape(t("Settings"))}">${icon("settings")}</button>
   <div id="preferences-menu" hidden>
    <button type="button" data-action="show-settings" data-shortcut-label="${escape(shortcut)}">${escape(t("Settings"))}</button>
    <button type="button" data-action="manage-servers">${escape(t("Connections"))}</button>
    <button type="button" data-action="shortcuts">${escape(t("Keyboard shortcuts"))}</button>
    <hr>
    <button type="button" data-action="show-updates" data-update-label>${escape(t("Check for updates"))}</button>
    <hr>
    <button type="button" data-action="help">${escape(t("Help"))}</button>
    <button type="button" data-action="about">${escape(t("About"))}</button>
   </div>
  </div>
 </div>
 ${profile?`<section id="connection-stats" role="dialog" aria-labelledby="connection-title" hidden>
  <header><strong id="connection-title">${escape(service)}${server&&server!==service?`<small>${escape(server)}</small>`:""}</strong><span role="status"></span></header>
  <dl>
   ${address?`<dt>${t("Server")}</dt><dd>${escape(address)}</dd>`:""}
   ${user?`<dt>${t("Username")}</dt><dd>${escape(user)}</dd>`:""}
   ${library?`<dt>${t("Library")}</dt><dd>${escape(library)}</dd>`:""}
   ${root?`<dt>${t("Root folder")}</dt><dd>${icon("folder")}${escape("/"+root.replace(/^\/+/,""))}</dd>`:""}
   <dt>${t("Tracks")}</dt><dd>${songs.length.toLocaleString(getLanguage())}</dd>
  </dl>
  ${canProbe?`<dl class="connection-probe">
   <dt>${t("Response time")}</dt><dd data-latency></dd>
   <dt>${t("Last check")}</dt><dd data-last-check></dd>
  </dl><button type="button" class="button" data-probe>${icon("refresh-cw")}${t("Check again")}</button>`:""}
 </section>`:`<section id="connection-stats" role="dialog" aria-labelledby="connection-title" hidden>
  <header><strong id="connection-title">${escape(service)}</strong><small id="local-count"></small></header>
  <div id="local-folders" aria-live="polite"></div>
  <div class="local-actions">
   <button type="button" class="button" data-action="manage-folders">${t("Manage folders")}</button>
   <button type="button" class="button primary" data-action="choose-service">${icon("plus")}${t("Add connection")}</button>
  </div>
 </section>`}`;
}

function menuItem(action:string,glyph:string,label:string,icon:(name:string)=>string,escape:(value:string)=>string){
 return `<button type="button" data-action="${action}">${icon(glyph)}${escape(t(label))}</button>`;
}

export function userMenu(profile:Profile|undefined,icon:(name:string)=>string,escape:(value:string)=>string){
 const label=profile?.username?.trim()||profile?.name||t("Menu");
 return `${updateButton(icon)}<div class="account">
  <button type="button" id="user-btn" aria-controls="user-menu" aria-expanded="false">
   <span>${escape(label)}</span>${icon("chevron-down")}
  </button>
  <div id="user-menu" hidden>
   ${menuItem("show-settings","settings","Settings",icon,escape)}
    <button type="button" data-action="show-updates">${icon("arrow-down-circle")}<span data-update-label>${t("Check for updates")}</span></button>
   ${menuItem("shortcuts","keyboard","Keyboard shortcuts",icon,escape)}
   ${menuItem("help","circle-help","Help",icon,escape)}
   ${menuItem("about","info","About DS Audio",icon,escape)}
   ${profile?`<hr>${menuItem("sign-out","log-out","Sign out",icon,escape)}`:""}
  </div>
 </div>`;
}

const areas=".account, .window-strip .preferences";
export function bindAccountMenu(root:HTMLElement):void {
 root.querySelectorAll<HTMLElement>(areas).forEach(area=>{
  const trigger=area.querySelector<HTMLButtonElement>("button[aria-controls]");
  const menu=area.querySelector<HTMLElement>("div[hidden]");
  if(trigger&&menu)bindDisclosure(area,trigger,menu);
 });
}
function bindDisclosure(area:HTMLElement,trigger:HTMLButtonElement,menu:HTMLElement){
 let timer=0, pinned=false;
 function show(open:boolean){
  clearTimeout(timer);
  if(open&&menu.hidden)dismissAccountMenu();
  menu.hidden=!open;
  trigger.setAttribute("aria-expanded",String(open));
  if(!open)pinned=false;
 }
 if(trigger.id==="user-btn")area.onpointerenter=e=>{if(e.pointerType==="mouse")show(true);};
 area.onpointerleave=()=>{
  if(!pinned&&!menu.contains(document.activeElement))timer=window.setTimeout(()=>show(false),150);
 };
 trigger.onclick=()=>{pinned=!pinned;show(pinned);};
 area.addEventListener("focusout",e=>{if(!area.contains(e.relatedTarget as Node|null))show(false);});
 menu.addEventListener("click",e=>{
  if((e.target as Element).closest("button")){show(false);trigger.focus({preventScroll:true});}
 },true);
 area.onkeydown=e=>{
  if(!["ArrowUp","ArrowDown","Home","End"].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  pinned=true;show(true);
  const items=Array.from(menu.querySelectorAll<HTMLButtonElement>(":scope > button"));
  const i=items.indexOf(document.activeElement as HTMLButtonElement);
  const last=items.length-1;
  const next=e.key==="Home"?0:e.key==="End"?last:e.key==="ArrowDown"?(i+1)%items.length:i<=0?last:i-1;
  items[next].focus();
 };
 area.addEventListener("dismiss",()=>show(false));
}

export function dismissAccountMenu(restoreFocus=false):boolean {
 for(const area of document.querySelectorAll<HTMLElement>(areas)){
  const trigger=area.querySelector<HTMLButtonElement>('[aria-expanded="true"]');
  if(!trigger)continue;
  area.dispatchEvent(new Event("dismiss"));
  if(restoreFocus)trigger.focus();
  return true;
 }
 return false;
}
