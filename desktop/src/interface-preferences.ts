import "./interface-preferences.css";
import {t} from "./i18n";
import type {State} from "./mygo";
import {homeSections,itemIcon,sidebarGroups,visibilityKey,type InterfaceGroup} from "./station-navigation";

type Area="sidebar"|"home";
let tab:Area="sidebar";
export function selectHomeTab(){tab="home";}

export function interfacePreferences(state:State,source:string,icon:(name:string)=>string,h:(s:string)=>string){
 const groups=sidebarGroups(state,source);
 function group({label,items}:InterfaceGroup,area:Area){
  return `<section class="interface-group">
   <label class="interface-heading" data-preference="${label}"><span>${t(label)}</span><input type="checkbox" data-group></label>
   ${items.map(item=>{
    const key=visibilityKey(area,item.id);
    return `<label data-preference="${item.label}">${itemIcon(item,icon)}<span>${h(item.text??t(item.label))}</span>
     <input type="checkbox" data-visibility="${key}" ${state.settings[key]==="false"?"":"checked"}></label>`;
   }).join("")}
  </section>`;
 }
 const column=(indices:number[])=>`<div>${indices.map(index=>group(groups[index],"sidebar")).join("")}</div>`;
 return `<div id="interface-preferences">
  <div class="interface-tools">
   <div role="group" aria-label="${t("Interface")}">
    <button data-tab="sidebar" data-preference="Sidebar" aria-pressed="${tab==="sidebar"}">${t("Sidebar")}</button>
    <button data-tab="home" data-preference="Home" aria-pressed="${tab==="home"}">${t("Home")}</button>
   </div>
   <button class="button" data-action="preview-home">${icon("eye")}${t("Home preview")}</button>
  </div>
  <div data-panel="sidebar" ${tab==="sidebar"?"":"hidden"}>${column([0,1,3])}${column([2,4,5])}</div>
  <div data-panel="home" ${tab==="home"?"":"hidden"}>${group(homeSections,"home")}</div>
 </div>`;
}

export function bindInterface(app:HTMLElement,settings:State["settings"],save:()=>Promise<void>){
 const root=app.querySelector<HTMLElement>("#interface-preferences")!;
 const tabs=root.querySelectorAll<HTMLButtonElement>("[data-tab]");
 for(const button of tabs)button.onclick=()=>{
  tab=button.dataset.tab as Area;
  tabs.forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
  root.querySelectorAll<HTMLElement>("[data-panel]").forEach(panel=>panel.hidden=panel.dataset.panel!==tab);
 };
 let pending=Promise.resolve();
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
   pending=pending.then(save);
  };
 }
}
