import "./interface-preferences.css";
import {t} from "./i18n";
import {artwork} from "./artwork";
import {selectedSkin} from "./skins";
import {iconSizes,libraryIconSize} from "./skins/station/icon-size";
import {modules,moduleEnabled,setModuleEnabled,homeVisible,readHome,writeHome,setHomeVisible,moduleLabel} from "./home-layout";
import {openStudio,type EditorHost} from "./home-studio";
import type {State} from "./mygo";
import {itemIcon,sidebarGroups,visibilityKey,type InterfaceGroup} from "./station-navigation";

let tab:"sidebar"|"home"|"behavior"="sidebar";

export function interfacePreferences(state:State,source:string,icon:(name:string)=>string,h:(s:string)=>string){
 const groups=sidebarGroups(state,source);
 function behavior(key:string,label:string){
  return `<label class="setting-row" data-preference="${label}"><span>${t(label)}</span>
   <input type="checkbox" role="switch" data-setting="${key}" ${state.settings[key]!=="false"?"checked":""}></label>`;
 }
 function iconSizeControl(){
  if(selectedSkin(state.settings.skin).id!=="station")return "";
  const size=libraryIconSize(state.settings);
  return `<div class="library-icon-size" data-preference="Icon size">
   <div class="setting-row preference-row">
    <label for="library-icon-size">${t("Icon size")}</label>
    <div class="actions">
     <input id="library-icon-size" type="range" min="${iconSizes.min}" max="${iconSizes.max}" step="${iconSizes.step}" value="${size}" data-setting="station.iconSize">
     <output for="library-icon-size">${size} px</output>
     <button type="button" class="button" data-default-icons>${t("Default")}</button>
    </div>
   </div>
   <div class="library-icon-sample" aria-hidden="true" style="--station-icon-size:${size}px">
    ${["Quiet Architecture","The Blue Hour","Soft Focus"].map(title=>`<img alt="" src="${artwork(title)}">`).join("")}
   </div>
  </div>`;
 }
 const catalog=Object.values(modules);
 function moduleList(custom:boolean){
  const items=catalog.filter(item=>!!item.query===custom);
  const title=custom?"Custom modules":"Built-in modules";
  return `<section class="module-list">
   <div class="module-columns interface-heading">
    <strong>${t(title)}</strong>
    <span>${t("Enabled")}</span>
    <label class="module-visible">${t("Show on Home")}
     ${items.length>1?`<input type="checkbox" data-all-home aria-label="${t("Show all")} · ${t(title)}">`:""}
    </label>
   </div>
   ${items.map(item=>{
    const label=moduleLabel(item.id);
    const name=t("Module settings")+" · "+label;
    return `<div class="module-columns module-row" data-preference="${h(item.label)}" data-module-id="${item.id}">
     <label class="module-name" for="enable-${item.id}">${itemIcon(item,icon)}<span>${label}${custom?`<small>${item.id}.json</small>`:""}</span></label>
     <label class="online-toggle"><input type="checkbox" role="switch" id="enable-${item.id}" aria-label="${t("Enabled")} · ${label}" data-module="${item.id}" ${moduleEnabled(state.settings,item.id)?"checked":""}></label>
     <label class="module-visible"><input type="checkbox" role="switch" data-show-home aria-label="${t("Show on Home")} · ${label}"></label>
     <button class="home-settings" data-edit-module aria-label="${name}" title="${name}">${icon("ellipsis")}</button>
    </div>`;
   }).join("")||`<p class="setting-note">${t("No custom modules found")}</p>`}
  </section>`;
 }
 function group({label,items}:InterfaceGroup){
  return `<section class="interface-group">
   <label class="interface-heading" data-preference="${label}"><span>${t(label)}</span><input type="checkbox" data-group></label>
   ${items.map(item=>{
    const key=visibilityKey("sidebar",item.id);
    return `<label data-preference="${h(item.label)}">${itemIcon(item,icon)}<span>${h(item.text??t(item.label))}</span>
     <input type="checkbox" role="switch" data-visibility="${key}" ${state.settings[key]!=="false"?"checked":""}></label>`;
   }).join("")}
  </section>`;
 }
 const column=(indices:number[])=>`<div>${indices.map(index=>group(groups[index])).join("")}</div>`;
 return `<div id="interface-preferences">
  <div class="interface-tools">
   <div class="section-tabs" role="group" aria-label="${t("Interface")}">
    <button data-tab="sidebar" data-preference="Sidebar" aria-pressed="${tab==="sidebar"}">${t("Sidebar")}</button>
    <button data-tab="home" data-preference="Home" aria-pressed="${tab==="home"}">${t("Home")}</button>
    <button data-tab="behavior" data-preference="Behavior" aria-pressed="${tab==="behavior"}">${t("Behavior")}</button>
   </div>
   <div class="interface-actions">
    <button class="button" data-action="preview-home" ${tab==="behavior"?"hidden":""}>${icon("eye")}${t("Home preview")}</button>
    <button class="button" data-edit-layout ${tab==="home"?"":"hidden"}>${icon("layout-grid")}${t("Edit layout")}</button>
   </div>
  </div>
  <div data-panel="sidebar" ${tab==="sidebar"?"":"hidden"}>
   <label class="setting-row preference-row" data-preference="Always use compact sidebar">
    <span>${t("Always use compact sidebar")}<small>${t("When off, the sidebar collapses to icons below 1100 px.")}</small></span>
    <input type="checkbox" role="switch" data-setting="station.compactSidebar" ${state.settings["station.compactSidebar"]==="true"?"checked":""}>
   </label>
   ${column([0,1,3])}${column([2,4,5])}
  </div>
  <div data-panel="behavior" ${tab==="behavior"?"":"hidden"}>
   ${behavior("station.selectionMarks","Show check marks on selected rows")}
   ${behavior("station.coverHearts","Show favorite hearts when hovering over covers")}
   ${iconSizeControl()}
  </div>
  <div data-panel="home" ${tab==="home"?"":"hidden"}>
   ${moduleList(false)}${moduleList(true)}
   <div class="interface-actions">
    <button class="button" data-preference="Open modules folder" data-action="home-modules">${icon("folder-open")}${t("Open modules folder")}</button>
    <button class="button" data-action="refresh-home-modules">${icon("refresh-cw")}${t("Refresh")}</button>
   </div>
  </div>
 </div>`;
}

export function bindInterface(app:HTMLElement,settings:State["settings"],save:()=>void,host:EditorHost){
 const root=app.querySelector<HTMLElement>("#interface-preferences")!;
 const size=root.querySelector<HTMLInputElement>("#library-icon-size");
 if(size){
  const sample=root.querySelector<HTMLElement>(".library-icon-sample")!;
  const output=root.querySelector<HTMLOutputElement>(".library-icon-size output")!;
  const updateSize=()=>{
   const percent=(size.valueAsNumber-iconSizes.min)*100/(iconSizes.max-iconSizes.min);
   size.style.setProperty("--level",percent+"%");
   sample.style.setProperty("--station-icon-size",size.value+"px");
   output.value=size.value+" px";
  };
  updateSize();
  size.addEventListener("input",updateSize);
  root.querySelector<HTMLButtonElement>("[data-default-icons]")!.onclick=()=>{
   size.value=String(iconSizes.standard);
   size.dispatchEvent(new Event("input",{bubbles:true}));
  };
 }
 const tabs=root.querySelectorAll<HTMLButtonElement>("[data-tab]");
 const edit=root.querySelector<HTMLButtonElement>("[data-edit-layout]")!;
 const preview=root.querySelector<HTMLButtonElement>('[data-action="preview-home"]')!;
 for(const button of tabs)button.onclick=()=>{
  tab=button.dataset.tab as typeof tab;
  tabs.forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
  root.querySelectorAll<HTMLElement>("[data-panel]").forEach(panel=>panel.hidden=panel.dataset.panel!==tab);
  preview.hidden=tab==="behavior";
  edit.hidden=tab!=="home";
 };
 for(const group of root.querySelectorAll<HTMLElement>(".interface-group")){
  const master=group.querySelector<HTMLInputElement>("[data-group]")!;
  const fields=Array.from(group.querySelectorAll<HTMLInputElement>("[data-visibility]"));
  function sync(){
   const count=fields.filter(field=>field.checked).length;
   master.checked=count===fields.length;
   master.indeterminate=count>0&&count<fields.length;
  }
  sync();
  group.onchange=event=>{
   for(const field of fields){
    if(event.target===master)field.checked=master.checked;
    const key=field.dataset.visibility!;
    if(field.checked)delete settings[key];
    else settings[key]="false";
   }
   sync();
   save();
  };
 }

 const rows=Array.from(root.querySelectorAll<HTMLElement>("[data-module-id]"),row=>({
  group:row.closest(".module-list")!.querySelector<HTMLInputElement>("[data-all-home]"),
  id:row.dataset.moduleId!,
  toggle:row.querySelector<HTMLInputElement>("[data-module]")!,
  show:row.querySelector<HTMLInputElement>("[data-show-home]")!,
  edit:row.querySelector<HTMLButtonElement>("[data-edit-module]")!
 }));
 const masters=root.querySelectorAll<HTMLInputElement>("[data-all-home]");
 function syncHome(){
  for(const {id,toggle,show} of rows){
   toggle.checked=moduleEnabled(settings,id);
   show.disabled=!toggle.checked;
   show.checked=homeVisible(settings,id);
  }
  for(const master of masters){
   const active=rows.filter(row=>row.group===master&&row.toggle.checked);
   const count=active.filter(row=>row.show.checked).length;
   master.disabled=!active.length;
   master.checked=!!count&&count===active.length;
   master.indeterminate=count>0&&count<active.length;
  }
 }
 function studio(id=""){
  openStudio(readHome(settings),host,layout=>{
   writeHome(settings,layout);
   syncHome();
   save();
  },{id});
 }
 edit.onclick=()=>studio();
 for(const master of masters)master.onchange=()=>{
  for(const row of rows)if(row.group===master&&row.toggle.checked)setHomeVisible(settings,row.id,master.checked);
  syncHome();
  save();
 };
 for(const row of rows){
  row.toggle.onchange=()=>{
   setModuleEnabled(settings,row.id,row.toggle.checked);
   syncHome();
   save();
  };
  row.show.onchange=()=>{
   setHomeVisible(settings,row.id,row.show.checked);
   syncHome();
   save();
  };
  row.edit.onclick=()=>studio(row.id);
 }
 syncHome();
}
