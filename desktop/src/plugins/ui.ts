import {t} from "../i18n";
import {Service,type Song} from "../mygo";
import {permissions,pickTracks,type Album,type Extension} from "./package";
import {broken,commandsFor,enablePlugin,inspect,installed,invoke,refreshPlugins} from "./registry";
import "./plugins.css";

type Escape=(s:string)=>string;
type Icon=(s:string)=>string;
type Host={
 h:Escape;icon:Icon;modal:(html:string)=>void;close:()=>void;
 run:(fn:()=>Promise<unknown>)=>Promise<void>;changed:()=>Promise<void>;
 selection:()=>Song[];play:(songs:Song[])=>Promise<void>;enqueue:(songs:Song[],next:boolean)=>void;
};
function info(p:Extension,h:Escape){
 const access=p.permissions.map(key=>t(permissions[key]));
 if(p.skin)access.unshift(t("Skins"));
 return `<span class="plugin-info"><strong>${h(p.name)} <small>v${p.version}</small></strong>
  ${p.description?`<span>${h(p.description)}</span>`:""}
  <small>${access.join(" · ")}</small></span>`;
}
export function pluginSettings(icon:Icon,h:Escape){
 const rows=installed.map(p=>`<div class="setting-row">
  ${icon(p.skin?"palette":"puzzle")}${info(p,h)}
  <label class="online-toggle"><input type="checkbox" role="switch" aria-label="${h(p.name)}" data-plugin-toggle="${p.id}" ${p.enabled?"checked":""}></label>
  <button class="button subtle" data-plugin-remove="${p.id}" aria-label="${t("Remove")} · ${h(p.name)}">${icon("trash-2")}</button>
 </div>`).join("");
 return `<section class="plugin-manager">
  <div class="skin-settings-heading"><h2>${t("Plugins")}</h2>
   <div class="actions"><button class="button" data-preference="Open folder" data-plugins-folder>${icon("folder-open")}${t("Open folder")}</button>
   <button class="button" aria-label="${t("Refresh")}" title="${t("Refresh")}" data-plugins-refresh>${icon("refresh-cw")}</button></div>
  </div>
  <div class="plugin-drop">
   <input type="file" accept=".dsplugin,.zip" hidden>
   <button class="button primary" data-preference="Add plugin" data-plugin-add>${icon("plus")}${t("Add plugin")}</button>
   <span>${t("Drop a plugin or skin here")} · .dsplugin / .zip</span>
  </div>
  ${rows}
  ${broken.map(id=>`<p role="alert">${t("Invalid plugin package")} · ${h(id)}.dsplugin</p>`).join("")}
  <p class="setting-note">${t("New plugins are off by default. Choose enabled skins in Appearance.")}</p>
 </section>`;
}
function ask(host:Host,title:string,body:string,action:string,commit:()=>Promise<void>){
 host.modal(`<h2>${title}</h2>${body}<div class="actions">
  <button class="button" data-action="close-modal">${t("Cancel")}</button>
  <button class="button primary" data-plugin-accept>${action}</button></div>`);
 const ok=document.querySelector<HTMLButtonElement>("[data-plugin-accept]")!;
 ok.onclick=()=>void host.run(async()=>{
  ok.disabled=true;
  try{await commit();if(ok.isConnected)host.close()}finally{ok.disabled=false}
 });
}
export function bindSkinImport(root:HTMLElement,host:Host,select:(key:string)=>Promise<void>){
 const picker=root.querySelector<HTMLInputElement>("#skin-file")!;
 root.querySelector<HTMLButtonElement>("#add-skin")!.onclick=()=>picker.click();
 picker.onchange=()=>{
  const file=picker.files?.[0];
  picker.value="";
  if(!file)return;
  void host.run(async()=>{
   const preview=await inspect(file);
   const {plugin,old}=preview;
   if(!plugin.skin)throw Error("This package does not contain a skin.");
   // Only declarative skins can be enabled directly from Appearance.
   if(plugin.script)throw Error("Install skins with scripts in Plugins.");
   const previous=old?`<p>${host.h(old.name)} v${old.version} →</p>`:"";
   ask(host,t(old?"Replace skin":"Add skin"),previous+info(plugin,host.h)+`<p class="setting-note">${plugin.id}</p>`,t("Install and apply"),async()=>{
    await preview.install();
    const item=installed.find(p=>p.digest===plugin.digest&&p.id===plugin.id);
    if(!item?.skin)throw Error("Plugins changed. Refresh the list.");
    enablePlugin(item.id,true);
    await select(item.skin.key);
   });
  });
 };
}

export function bindManager(root:HTMLElement,host:Host){
 const manager=root.querySelector<HTMLElement>(".plugin-manager");
 if(!manager)return;
 const picker=manager.querySelector("input[type=file]") as HTMLInputElement;
 const drop=manager.querySelector<HTMLElement>(".plugin-drop")!;
 const install=async(file:File)=>{
  const preview=await inspect(file);
  const title=t(preview.old?"Replace plugin":"Add plugin");
  const old=preview.old?`<p>${host.h(preview.old.name)} v${preview.old.version} →</p>`:"";
  ask(host,title,old+info(preview.plugin,host.h)+`<p class="setting-note">${preview.plugin.id}</p>`,title,async()=>{
   await preview.install();await host.changed();
  });
 };
 manager.querySelector<HTMLButtonElement>("[data-plugin-add]")!.onclick=()=>picker.click();
 picker.onchange=()=>{const file=picker.files?.[0];picker.value="";if(file)void host.run(()=>install(file))};
 drop.ondragover=e=>{e.preventDefault();drop.classList.add("over")};
 drop.ondragleave=()=>drop.classList.remove("over");
 drop.ondrop=e=>{
  e.preventDefault();e.stopPropagation();drop.classList.remove("over");
  const files=e.dataTransfer?.files;
  void host.run(async()=>{if(files?.length!==1)throw Error("Invalid plugin package");await install(files[0])});
 };
 manager.querySelector<HTMLButtonElement>("[data-plugins-folder]")!.onclick=()=>void host.run(()=>Service.openPluginFolder());
 manager.querySelector<HTMLButtonElement>("[data-plugins-refresh]")!.onclick=()=>void host.run(async()=>{await refreshPlugins();await host.changed()});
 manager.querySelectorAll<HTMLInputElement>("[data-plugin-toggle]").forEach(box=>box.onchange=()=>void host.run(async()=>{
  try{enablePlugin(box.dataset.pluginToggle!,box.checked)}catch(err){box.checked=!box.checked;throw err}
  await host.changed();
 }));
 manager.querySelectorAll<HTMLButtonElement>("[data-plugin-remove]").forEach(button=>button.onclick=()=>{
  const p=installed.find(item=>item.id===button.dataset.pluginRemove)!;
  ask(host,t("Remove")+"?",info(p,host.h),t("Remove"),async()=>{
   await Service.removePlugin(p.id,p.digest);await refreshPlugins();await host.changed();
  });
 });
}

export function showCommands(host:Host,album?:Album,link?:string){
 const choices=commandsFor(album?"missingAlbum":"tracks");
 if(album&&!choices.length){if(link)void host.run(()=>Service.openLink(link));return}
 const {h,icon}=host;
 const songs=album?[]:host.selection();
 const subtitle=album?h(album.artist+" · "+album.album):songs.length+" · "+t("Tracks");
 host.modal(`<h2>${t("Plugins")}</h2><p class="setting-note">${subtitle}</p>
  <div class="plugin-choices">${choices.map(({plugin,command},i)=>`<button data-extension="${i}">${icon("puzzle")}<strong>${h(command.title)}</strong><small>${h(plugin.name)}</small></button>`).join("")}
  ${link?`<button data-catalog-link>${icon("external-link")}${t("Online discography")}</button>`:""}</div>
  <div class="actions"><button class="button" data-action="close-modal">${t("Close")}</button></div>`);
 const catalog=document.querySelector<HTMLButtonElement>("[data-catalog-link]");
 if(catalog)catalog.onclick=()=>void host.run(async()=>{await Service.openLink(link!);host.close()});
 document.querySelectorAll<HTMLButtonElement>("[data-extension]").forEach(button=>button.onclick=()=>void host.run(async()=>{
  const {plugin,command}=choices[Number(button.dataset.extension)];
  const buttons=button.parentElement!.querySelectorAll("button");
  buttons.forEach(b=>b.disabled=true);
  try{
   const result=await invoke(plugin,command.id,songs,album);
   if(!button.isConnected||button.closest("[inert]"))return;
   const name=h(plugin.name);
   if(result.type==="message"&&typeof result.text==="string"){
    host.modal(`<h2>${name}</h2><div class="plugin-output">${h(result.text)}</div><div class="actions"><button class="button" data-action="close-modal">${t("Close")}</button></div>`);
   }else if(result.type==="link"&&plugin.permissions.includes("links.open")&&typeof result.url==="string"&&/^https:\/\//.test(result.url)){
    const url=new URL(result.url);
    if(url.protocol!=="https:"||url.username||url.password)throw Error("Plugin failed");
    ask(host,name,`<strong>${h(url.host)}</strong><p class="plugin-output">${h(url.href)}</p>`,t("Open link"),()=>Service.openLink(url.href));
   }else if(result.type==="queue"&&plugin.permissions.includes("queue.write")&&["play","append","next"].includes(result.mode)){
    const list=pickTracks(songs,result.indices);
    const label=result.mode==="play"?"Play all":result.mode==="next"?"Play next":"Add to queue";
    ask(host,name,`<p>${list.length} · ${t("Tracks")}</p>`,t(label),async()=>{
     if(result.mode==="play")await host.play(list);else host.enqueue(list,result.mode==="next");
    });
   }else throw Error("Plugin failed");
  }finally{buttons.forEach(b=>b.disabled=false)}
 }));
}
export function bindPluginButton(app:HTMLElement,host:Host){
 if(!commandsFor("tracks").length)return;
 const bar=app.querySelector(".workspace .toolbar");
 if(!bar||app.querySelector(".settings-body"))return;
 const button=document.createElement("button");
 button.className="icon-button plugin-tools";
 button.title=t("Plugins");
 button.setAttribute("aria-label",button.title);
 button.innerHTML=host.icon("puzzle");
 button.onclick=()=>showCommands(host);
 (bar.querySelector(".music-actions")||bar).append(button);
}
