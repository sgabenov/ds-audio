import {musicServices,serverAddress} from "./account-menu";
import {countLabel,t} from "./i18n";
import {musicFolderPanel} from "./music-folders";
import type {Profile,State} from "./mygo";

type Icon=(name:string)=>string;
const serviceName=(id:string)=>id==="synologyAudioStation"?"Synology":musicServices.get(id)||id;
const expanded=new Map<string,boolean>();

export function servicePicker(icon:Icon){
 return `<h2>${t("Add connection")}</h2><div class="service-picker">
  ${[...musicServices.keys()].map(id=>`<button class="button" data-add-provider="${id}">${icon(id==="smb"?"folder-open":id==="webDAV"?"cloud":"server")}${serviceName(id)}</button>`).join("")}
 </div><div class="actions"><button class="button" data-action="close-modal">${t("Cancel")}</button></div>`;
}

export function connectionsPage(state:State,source:string,platform:string,icon:Icon,h:(s:string)=>string,station:boolean){
 const active=state.profiles.find(p=>p.id===source);
 const providers=[...musicServices.keys()];
 const groups=new Map<string,Profile[]>(providers.map(id=>[id,[]]));
 for(const p of state.profiles){
  if(!groups.has(p.providerType))groups.set(p.providerType,[]);
  groups.get(p.providerType)!.push(p);
 }
 function row(p:Profile){
  const id=h(p.id),current=p===active;
  const address=serverAddress(p).replace(/^\w+:\/\//,"");
  const details=[address,p.providerType==="synologyAudioStation"?"Audio Station":p.folder].filter(Boolean).join(" · ");
  const status=station?`<span data-connection-status role="status">${t("Checking connection…")}</span>`:`<small>${t("Current source")}</small>`;
  return `<div class="setting-row">
   ${icon("server")}<span><strong>${h(p.name)}</strong><small>${h(details)}</small></span>
   ${current?status:`<button class="connection-link" data-switch-source="${id}">${t("Connect")}</button>`}
   <button class="connection-icon" data-edit-server="${id}" aria-label="${h(t("Edit server"))}">${icon("pencil")}</button>
   <details class="track-menu">
    <summary class="connection-icon" aria-label="${h(t("More actions"))}" ${current&&station?'data-preference="Sign out"':""}>${icon("ellipsis")}</summary>
    <div>${current&&station?`<button data-action="sign-out">${t("Sign out")}</button>`:""}
     <button data-remove-server="${id}">${t("Remove server")}</button></div>
   </details>
  </div>`;
 }
 const sections=[...groups].filter(([,items])=>items.length).map(([id,items])=>{
  const count=countLabel(items.length,id==="webDAV"||id==="smb"?"Connections":"Servers");
  return `<details class="connection-group" data-provider="${h(id)}" ${(expanded.get(id)??(active?.providerType===id))?"open":""}>
   <summary>${icon("chevron-right")}${h(serviceName(id))}<small>${count}</small></summary>
   <div>${items.map(row).join("")}
    ${musicServices.has(id)?`<div class="connection-actions"><button class="connection-link" data-add-provider="${h(id)}">${icon("plus")}${t("Add connection")}</button></div>`:""}
   </div>
  </details>`;
 }).join("");
 return `<div class="connections">
  <header>
   <div class="actions">
    <button class="button primary" data-preference="Add connection" data-action="choose-service">${icon("plus")}${t("Add connection")}</button>
    <span aria-hidden="true"></span>
    <button class="button" data-preference="Export servers" data-action="export">${icon("upload")}${t("Export servers")}</button>
    <button class="button" data-preference="Import servers" data-action="import-profiles">${icon("download")}${t("Import servers")}</button>
   </div>
   <div class="supported-services">${t("Supported services")}:
    ${providers.map(id=>`<button class="connection-link" data-preference="${serviceName(id)}" data-add-provider="${id}">${serviceName(id)}</button>`).join(" · ")}
   </div>
  </header>
  ${musicFolderPanel(icon,platform,expanded.get("local")??!active)}
  ${sections}
 </div>`;
}

export function bindConnectionGroups(app:HTMLElement){
 for(const group of app.querySelectorAll<HTMLDetailsElement>(".connection-group")){
  // Ignore the initial toggle event emitted when rendering an open details element.
  let previous=group.open;
  group.ontoggle=()=>{
   if(!group.isConnected||group.open===previous)return;
   previous=group.open;
   expanded.set(group.dataset.provider!,group.open);
  };
 }
}
