import {t} from "./i18n";
import {moduleLabel as label,moveBlock,readHome,writeHome,type Block,type Layout} from "./home-layout";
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

export function homeTitle(b:Block,title:string,icon:EditorHost["icon"],preview:boolean,action=""){
 const name=t("Settings")+" · "+label(b.id),text=t("Reorder")+" · "+label(b.id);
 return `<div class="home-heading">
  ${preview?"":`<button class="home-grip" aria-label="${text}" title="${text}" aria-keyshortcuts="ArrowUp ArrowDown">${icon("grip-vertical")}</button>`}
  <h2 data-home-title>${title}</h2>
  ${preview?"":`<button class="home-settings" aria-label="${name}" title="${name}">${icon("ellipsis")}</button>`}
  ${action}</div>`;
}

export function bindHomeEditor(app:HTMLElement,settings:Settings,refresh:()=>void,host:EditorHost){
 const customize=app.querySelector<HTMLButtonElement>("button.customize-home");
 if(!customize)return;
 function save(layout:Layout){
  rememberHome(settings);
  writeHome(settings,layout);
  refresh();
 }
 const layout=readHome(settings);
 customize.onclick=()=>{
  // Reuse the editor's Undo button. Cancel must leave saved history intact.
  const draft=readHome(settings);
  const history=undo.map(snapshot=>readHome(snapshot,draft.disabled));
  openStudio(draft,host,save,{history});
 };
 const root=app.querySelector<HTMLElement>(".workspace .library-home");
 if(!root||!root.querySelector(".home-grip"))return;
 bindHomeDrag(root,root.closest<HTMLElement>(".content")!,(from,to)=>{
  if(!moveBlock(layout,from,to))return;
  save(layout);
  app.querySelector<HTMLElement>(`.library-home [data-home-id="${from}"] .home-grip`)?.focus();
 });
 for(const btn of root.querySelectorAll<HTMLButtonElement>(".home-settings")){
  const id=btn.closest<HTMLElement>("[data-home-id]")!.dataset.homeId!;
  btn.onclick=()=>openStudio(readHome(settings),host,save,{id});
 }
}
