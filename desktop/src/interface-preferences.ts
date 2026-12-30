import "./interface-preferences.css";
import {t} from "./i18n";
import {homeSections,homeVisible,readHome,setHomeVisible,available,moduleLabel} from "./home-layout";
import {homeCommands,rememberHome} from "./home-editor";
import type {State} from "./mygo";
import {itemIcon,sidebarGroups,visibilityKey,type InterfaceGroup} from "./station-navigation";

type Area="sidebar"|"home";
let tab:Area="sidebar";
export function selectHomeTab(){tab="home";}

function visibilityField(settings:State["settings"],area:Area,id:string){
 const key=visibilityKey(area,id);
 const checked=area==="home"?homeVisible(settings,id):settings[key]!=="false";
 return `<input type="checkbox" data-visibility="${key}" ${checked?"checked":""}>`;
}

function updateVisibility(settings:State["settings"],field:HTMLInputElement){
 const key=field.dataset.visibility!;
 if(key.startsWith("station.home."))return setHomeVisible(settings,key.slice("station.home.".length),field.checked);
 if(field.checked)delete settings[key];
 else settings[key]="false";
}

export function homeMenu(settings:State["settings"]){
 const layout=readHome(settings);
 const order=[...layout.rows.flat().map(c=>c.id).filter(Boolean),...available(layout)];
 return `<details class="track-menu customize-home">
  <summary>${t("Customize Home")}</summary>
  <div role="group" aria-label="${t("Home sections")}">
   ${homeCommands()}
   ${order.map(id=>`<label>${visibilityField(settings,"home",id)}${moduleLabel(id)}</label>`).join("")}
   <hr><button data-action="home-settings">${t("Interface")}…</button>
  </div>
 </details>`;
}

export function bindHomeMenu(app:HTMLElement,settings:State["settings"],refresh:()=>void){
 const menu=app.querySelector<HTMLDetailsElement>(".customize-home");
 if(!menu)return;
 menu.onchange=event=>{
  const field=event.target;
  if(!(field instanceof HTMLInputElement))return;
  rememberHome(settings);
  updateVisibility(settings,field);
  // The toolbar is rebuilt with the results. Keep the menu open for multiple changes.
  const position=menu.querySelector("div")!.style.cssText;
  refresh();
  const next=app.querySelector<HTMLDetailsElement>(".customize-home")!;
  next.querySelector("div")!.style.cssText=position;
  next.open=true;
  next.querySelector<HTMLInputElement>(`[data-visibility="${field.dataset.visibility}"]`)?.focus({preventScroll:true});
 };
}

export function interfacePreferences(state:State,source:string,icon:(name:string)=>string,h:(s:string)=>string){
 const groups=sidebarGroups(state,source);
 function group({label,items}:InterfaceGroup,area:Area){
  return `<section class="interface-group">
   <label class="interface-heading" data-preference="${label}"><span>${t(label)}</span><input type="checkbox" data-group></label>
   ${items.map(item=>`<label data-preference="${h(item.label)}">${itemIcon(item,icon)}<span>${area==="home"?moduleLabel(item.id):h(item.text??t(item.label))}</span>
     ${visibilityField(state.settings,area,item.id)}</label>`).join("")}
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
  <div data-panel="home" ${tab==="home"?"":"hidden"}>${group(homeSections,"home")}<button class="button" style="margin-top:14px" data-action="home-modules">${icon("folder-open")}${t("Open modules folder")}</button></div>
 </div>`;
}

export function bindInterface(app:HTMLElement,settings:State["settings"],save:()=>void){
 const root=app.querySelector<HTMLElement>("#interface-preferences")!;
 const tabs=root.querySelectorAll<HTMLButtonElement>("[data-tab]");
 for(const button of tabs)button.onclick=()=>{
  tab=button.dataset.tab as Area;
  tabs.forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
  root.querySelectorAll<HTMLElement>("[data-panel]").forEach(panel=>panel.hidden=panel.dataset.panel!==tab);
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
   if(fields[0]?.dataset.visibility?.startsWith("station.home."))rememberHome(settings);
   for(const field of fields){
    if(event.target===master)field.checked=master.checked;
    updateVisibility(settings,field);
   }
   sync();
   save();
  };
 }
}
