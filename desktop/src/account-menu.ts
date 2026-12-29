import appIcon from "./icon.svg";
import {bindFlyouts} from "./music-actions";
import { getLanguage, t } from "./i18n";
import type { Profile, Song } from "./mygo";
import {stationRoot} from "./folders";

export const musicServices=new Map([
 ["synologyAudioStation","Synology Audio Station"],["plex","Plex"],["jellyfin","Jellyfin"],
 ["emby","Emby"],["webDAV","WebDAV"],["smb","SMB"]
]);

function serverAddress(p:Profile):string {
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

export function accountStrip(profiles:Profile[],source:string, icon:(name:string)=>string, escape:(value:string)=>string, songs:Song[]):string {
 const profile=profiles.find(p=>p.id===source);
 const local=getLanguage()==="en"?"Local Music":t("Local music");
 const name=(p:Profile)=>p.name||p.host;
 const server=profile?name(profile):local;
 const choice=(id:string,label:string)=>`<button type="button" role="menuitemradio" aria-checked="${id===source}" data-switch-source="${escape(id)}">
  ${icon(id==="local"?"folder":"server")}<span>${escape(label)}</span>${icon("check")}</button>`;
 const choices=profiles.map(p=>{
  const label=name(p);
  const duplicate=profiles.some(other=>p.id!==other.id&&name(other)===label);
  return choice(p.id,duplicate?[label,p.username,p.host!==label?p.host:""].filter(Boolean).join(" · "):label);
 }).join("");
 const user=profile?.username?.trim();
 const service=profile?musicServices.get(profile.providerType)||profile.providerType:t("Connect");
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
   <button type="button" id="connection-info" class="station-connection" ${profile?'aria-haspopup="dialog" aria-controls="connection-stats" aria-expanded="false"':'data-action="manage-servers"'}>
    <i class="source-icon" aria-hidden="true">${icon("server")}</i>
    <strong>${escape(service)}</strong>
   </button>
  </div>
  <div class="window-tools preferences">
   <button type="button" class="icon-button" id="preferences-btn" aria-controls="preferences-menu" aria-expanded="false" aria-label="${escape(t("Settings"))}">${icon("settings")}</button>
   <div id="preferences-menu" hidden>
    ${menuItem("show-settings","settings-2","Settings",icon,escape)}
    <button type="button" data-action="show-updates">${icon("arrow-down-circle")}<span data-update-label>${t("Check for updates")}</span></button>
    <section class="station-branch">
     <button type="button" id="connections-btn" aria-haspopup="menu" aria-controls="connection-choices" aria-expanded="false">${icon("server")}${escape(t("Connections"))}</button>
     <div id="connection-choices" class="station-submenu" role="menu" aria-labelledby="connections-btn" hidden>
      ${choices}
      <button type="button" role="menuitem" data-switch-source="local" aria-pressed="true">${icon("folder-open")}<span>${escape(local)}</span>${icon("check")}</button>
      <hr>
      ${menuItem("manage-servers","settings-2","Manage connections…",icon,escape)}
     </div>
    </section>
    ${menuItem("shortcuts","keyboard","Keyboard shortcuts",icon,escape)}
    <hr>
    ${menuItem("help","circle-help","Help",icon,escape)}
    ${menuItem("about","info","About DS Audio",icon,escape)}
   </div>
  </div>
 </div>
 ${profile?`<section id="connection-stats" role="dialog" aria-labelledby="connection-title" hidden>
  <header><strong id="connection-title">${escape(server)}</strong>${profile?'<span role="status"></span>':""}</header>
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
  </dl><button type="button" class="button">${icon("refresh-cw")}${t("Check again")}</button>`:""}
 </section>`:""}`;
}

function menuItem(action:string,glyph:string,label:string,icon:(name:string)=>string,escape:(value:string)=>string){
 return `<button type="button" data-action="${action}">${icon(glyph)}${escape(t(label))}</button>`;
}

export function userMenu(profile:Profile|undefined,icon:(name:string)=>string,escape:(value:string)=>string){
 const label=profile?.username?.trim()||profile?.name||t("Menu");
 return `<div class="account">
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
 const closeSubmenu=menu.id==="preferences-menu"?bindFlyouts(menu):undefined;
 function show(open:boolean){
  clearTimeout(timer);
  if(open&&menu.hidden)dismissAccountMenu();
  menu.hidden=!open;
  trigger.setAttribute("aria-expanded",String(open));
  if(!open){pinned=false;closeSubmenu?.();}
 }
 if(trigger.id==="user-btn")area.onpointerenter=e=>{if(e.pointerType==="mouse")show(true);};
 area.onpointerleave=()=>{
  if(!pinned&&!menu.contains(document.activeElement))timer=window.setTimeout(()=>show(false),150);
 };
 trigger.onclick=()=>{pinned=!pinned;show(pinned);};
 area.addEventListener("focusout",e=>{if(!area.contains(e.relatedTarget as Node|null))show(false);});
 menu.addEventListener("click",e=>{
  if((e.target as Element).closest("button:not([aria-haspopup])")){show(false);trigger.focus({preventScroll:true});}
 },true);
 area.onkeydown=e=>{
  if(!["ArrowUp","ArrowDown","Home","End"].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  pinned=true;show(true);
  const items=Array.from(menu.querySelectorAll<HTMLButtonElement>(":scope > button,:scope > section > button"));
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
