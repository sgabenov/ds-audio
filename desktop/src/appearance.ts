import {publisher,version} from "../package.json";
import {t} from "./i18n";
import {previewStyle,selectedScheme,selectedSkin,skins,type Skin} from "./skins";

type Icon=(name:string)=>string;
type Preferences=Record<string,string>;

function preview(skin:Skin,prefs:Preferences,icon:Icon,small=false){
 const classic=skin.id==="classic";
 const links=[["house","Home"],["heart","Favorites"],["music","All Music"],["disc-3","By Album"],["mic-vocal","By Artist"],["folder","By Folder"]];
 const side=links.map(([glyph,label])=>{
  const heading=label==="All Music"?`<small>${small?"":t("My music")}</small>`:"";
  let text=t(label);
  if(text.length>9&&label==="By Artist")text=t("Artists");
  if(text.length>9&&label==="By Album")text=t("Albums");
  return `${heading}<span class="${label==="By Album"?"current":""}">${small?"":icon(glyph)}<span>${small?"":text}</span></span>`;
 }).join("");
 const transport=["skip-back","pause","skip-forward"].map(icon).join("");
 return `<div class="skin-demo ${classic?"classic-demo":""} ${small?"skin-thumb":""}" aria-hidden="true" data-skin-preview="${skin.key}" style="${previewStyle(skin,prefs)}">
  <div class="demo-title"><i></i><i></i><i></i><b></b>${small?"":icon("server")+icon("settings")}</div>
  <div class="demo-library">
   <div class="demo-sidebar"><span>${small?"":icon("search")}<b></b></span>${side}</div>
   <div class="demo-albums">
    <div class="demo-toolbar">${small?"<b></b><i></i>":`${icon("chevron-left")}${icon("chevron-right")}<strong>${t("By Album")}</strong><em>${icon("play")}${t("Play all")}</em>${icon("shuffle")}${icon("layout-grid")}`}</div>
    <div class="demo-covers"><b></b><b></b><b></b><b></b></div>
    ${[0,1,2].map(n=>`<div class="demo-track">${small?"":icon(n?"music":"audio-lines")}<b></b><b></b><b></b></div>`).join("")}
   </div>
  </div>
  <div class="demo-player">${small?"<i></i><i></i><i></i>":classic?"":transport+icon("square")}<b></b><em></em>
   ${small?"<i></i>":(classic?transport:"")+icon("list-music")+icon("volume-2")+icon("repeat")+icon("shuffle")+icon("maximize-2")}
  </div>
 </div>`;
}

export function appearance(prefs:Preferences,icon:Icon,h:(s:string)=>string){
 const active=selectedSkin(prefs.skin);
 const current=selectedScheme(active,prefs);
 const builtIn=active.key==="station";
 const description=builtIn?t("Based on the original skin of the Audio Station web app."):active.description;
 const designer=builtIn?publisher:active.designer;
 const options=skins.map(skin=>{
  const by=skin.key==="station"?publisher:skin.designer;
  return `<button type="button" data-choose-skin="${skin.key}" aria-pressed="${skin===active}">
    ${preview(skin,prefs,icon,true)}
    <span>${h(skin.name)}<small>${h([by,skin.version||version].filter(Boolean).join(" · "))}</small></span>${icon("circle-check")}
   </button>`;
 }).join("");
 return `<section class="skin-settings">
  <div class="skin-overview">
   <div class="skin-details">
    <h2 id="skin-heading">${t("Skin")}</h2>
    <div class="skin-actions">
     <button id="skin-picker" type="button" data-preference="Skins" aria-expanded="false" aria-labelledby="skin-heading skin-name" aria-controls="skin-options"><span id="skin-name">${h(active.name)}</span>${icon("chevron-down")}</button>
     <div id="skin-options" role="group" aria-labelledby="skin-heading" hidden>${options}</div>
     <button class="button" type="button" data-preference="Add skin" id="add-skin">${icon("plus")}${t("Add skin")}</button>
     <input type="file" id="skin-file" accept=".dsplugin,.zip" hidden>
    </div>
    ${description?`<p>${h(description)}</p>`:""}
    <dl>${designer?`<dt>${t("Designer")}</dt><dd>${h(designer)}</dd>`:""}
     <dt>${t("Version")}</dt><dd>${h(active.version||version)}</dd>
     <dt>${t("Source")}</dt><dd>${t(builtIn?"Built-in":"Installed")}</dd>
    </dl>
   </div>
   ${preview(active,prefs,icon)}
  </div>
  <div class="skin-row" data-preference="Theme">
   <h2 id="tone-heading">${t("Theme")}</h2>
   <div class="scheme-grid" role="radiogroup" aria-labelledby="tone-heading">
    ${[["system","monitor","System"],["light","sun","Light"],["dark","moon","Dark"]].map(([mode,glyph,label])=>`<label class="scheme-option tone-option">
     <input type="radio" name="appearance" data-setting="appearance" value="${mode}" ${(prefs.appearance||"system")===mode?"checked":""}>${icon(glyph)}${t(label)}
    </label>`).join("")}
   </div>
  </div>
  <div class="skin-row" data-preference="Color scheme">
   <h2 id="scheme-heading">${t("Color scheme")}</h2>
   <div class="scheme-grid" role="radiogroup" aria-labelledby="scheme-heading">
    ${active.schemes.map(scheme=>`<label class="scheme-option">
     <input type="radio" name="scheme" value="${scheme.id}" ${scheme===current?"checked":""}>
     <span class="swatch" aria-hidden="true" data-skin-preview="${active.key}" data-swatch="${scheme.id}" style="${previewStyle(active,prefs,scheme)}"></span>
     <span>${h(t(scheme.name))}</span>${icon("check")}
    </label>`).join("")}
   </div>
  </div>
  <div class="skin-row" data-preference="Now Playing background">
   <h2 id="np-heading">${t("Now Playing background")}</h2>
   <div class="scheme-grid np-options" role="radiogroup" aria-labelledby="np-heading">
    ${[["artwork","Album artwork"],["default","Default"]].map(([mode,label])=>`<label class="scheme-option">
     <input type="radio" name="nowPlayingBackground" data-setting="nowPlayingBackground" value="${mode}" ${(prefs.nowPlayingBackground||"artwork")===mode?"checked":""}>
     <span class="swatch np-${mode}" aria-hidden="true"></span>${t(label)}${icon("check")}
    </label>`).join("")}
   </div>
  </div>
 </section>`;
}

export function bindSkinPicker(root:HTMLElement,select:(key:string)=>void){
 const trigger=root.querySelector<HTMLButtonElement>("#skin-picker")!;
 const menu=root.querySelector<HTMLElement>("#skin-options")!;
 const buttons=Array.from(menu.querySelectorAll<HTMLButtonElement>("[data-choose-skin]"));
 function close(focus=false){
  menu.hidden=true;
  trigger.setAttribute("aria-expanded","false");
  if(focus)trigger.focus({preventScroll:true});
 }
 function focus(button:HTMLButtonElement){
  button.focus({preventScroll:true});
  button.scrollIntoView({block:"nearest"});
 }
 function open(){
  menu.hidden=false;
  trigger.setAttribute("aria-expanded","true");
  focus(buttons.find(b=>b.getAttribute("aria-pressed")==="true")||buttons[0]);
 }
 trigger.onmousedown=e=>e.preventDefault();
 trigger.onclick=()=>menu.hidden?open():close(true);
 trigger.onkeydown=e=>{
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();open();}
 };
 menu.onmousedown=e=>{if((e.target as Element).closest("button"))e.preventDefault();};
 menu.addEventListener("focusout",e=>{if(!menu.contains(e.relatedTarget as Node|null))close();});
 menu.onkeydown=e=>{
  const i=buttons.indexOf(document.activeElement as HTMLButtonElement);
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close(true);return;}
  if(!["ArrowUp","ArrowDown","Home","End"].includes(e.key))return;
  e.preventDefault();
  const next=e.key==="Home"?0:e.key==="End"?buttons.length-1:(i+buttons.length+(e.key==="ArrowDown"?1:-1))%buttons.length;
  focus(buttons[next]);
 };
 for(const button of buttons)button.onclick=()=>{
  close(true);
  if(button.getAttribute("aria-pressed")!=="true")select(button.dataset.chooseSkin!);
 };
}
