import {t} from "./i18n";
import {moduleLabel as label,moveBlock,defaultHome,readHome,writeHome,available,type Block,type Layout} from "./home-layout";
import {bindHomeDrag} from "./home-drag";
import {openStudio,type EditorHost} from "./home-studio";

type Settings=Record<string,string>;
// Keep layout history independent of changes to the installed module catalog.
const undo:Settings[]=[];
const homeKeys=(settings:Settings)=>Object.keys(settings).filter(key=>key.startsWith("station.home.")||key==="layout.library");
export function rememberHome(settings:Settings){
 undo.push(Object.fromEntries(homeKeys(settings).map(key=>[key,settings[key]])));
 if(undo.length>20)undo.shift();
}
export function homeCommands(){
 return `<button data-home-command="edit">${t("Edit layout")}…</button>
  <button data-home-command="add">${t("Add block")}…</button>
  ${undo.length?`<button data-home-command="undo">${t("Undo")}</button>`:""}
  <button data-home-command="reset">${t("Restore defaults")}…</button><hr>`;
}

export function homeTitle(b:Block,title:string,icon:EditorHost["icon"],preview:boolean,action=""){
 const name=t("Settings")+" · "+label(b.id),text=t("Reorder")+" · "+label(b.id);
 return `<div class="home-heading">
  ${preview?"":`<button class="home-grip" aria-label="${text}" title="${text}" aria-keyshortcuts="ArrowUp ArrowDown">${icon("grip-vertical")}</button>`}
  <h2 data-home-title>${title}</h2>
  ${preview?"":`<button class="home-settings" aria-label="${name}" title="${name}">${icon("ellipsis")}</button>`}
  ${action}</div>`;
}

export function bindHomeEditor(app:HTMLElement,settings:Settings,refresh:()=>void,host:EditorHost){
 const menu=app.querySelector(".customize-home");
 if(!menu)return;
 function save(layout:Layout){
  rememberHome(settings);
  writeHome(settings,layout);
  refresh();
 }
 const layout=readHome(settings);
 for(const btn of menu.querySelectorAll<HTMLButtonElement>("[data-home-command]")){
  const mode=btn.dataset.homeCommand!;
  if(mode==="add"&&!available(layout).length){btn.remove();continue;}
  if(mode==="reset"&&JSON.stringify(layout)===JSON.stringify(defaultHome(layout.disabled))){btn.remove();continue;}
  btn.onclick=()=>{
   menu.removeAttribute("open");
   if(mode==="undo"){
    const previous=undo.pop();
    if(previous){
     for(const key of homeKeys(settings))delete settings[key];
     Object.assign(settings,previous);
     refresh();
    }
   }else openStudio(readHome(settings),mode,host,save);
  };
 }
 const root=app.querySelector<HTMLElement>(".workspace .library-home");
 if(!root||!root.querySelector(".home-grip"))return;
 bindHomeDrag(root,root.closest<HTMLElement>(".content")!,(from,to)=>{
  if(!moveBlock(layout,from,to))return;
  save(layout);
  app.querySelector<HTMLElement>(`.library-home [data-home-id="${from}"] .home-grip`)?.focus();
 });
 for(const btn of root.querySelectorAll<HTMLButtonElement>(".home-settings")){
  const id=btn.closest<HTMLElement>("[data-home-id]")!.dataset.homeId!;
  btn.onclick=()=>openStudio(readHome(settings),"module",host,save,id);
 }
}
