import {setConnectionExpanded} from "./connections";
import {t} from "./i18n";
import type {SettingsSection} from "./settings";

type Result={section:SettingsSection;title:string;label:string;target?:string;audio?:string;aliases:string[]};
const audioOptions={
 replayGain:"ReplayGain",preamp:"Preamp",balance:"Balance",playbackSpeed:"Playback speed",
 preservePitch:"Preserve pitch",preventClipping:"Prevent clipping",visualizer:"Audio visualizer"
};
const normalize=(s:string)=>s.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim();

// Index translated labels, never account values, paths or field contents.
// Templates stay inert: searching must not start a service or bind its controls.
function buildIndex(nav:HTMLElement,page:(id:SettingsSection)=>string){
 const results:Result[]=[];
 for(const button of nav.querySelectorAll<HTMLButtonElement>("[data-section]")){
  const section=button.dataset.section as SettingsSection,title=button.textContent!.trim();
  const add=(label:string,target?:string,aliases:string[]=[])=>results.push({section,title,label,target,aliases});
  add(title,undefined,[button.dataset.sectionLabel||""]);
  const template=document.createElement("template");
  template.innerHTML=page(section);
  for(const item of template.content.querySelectorAll<HTMLElement>("[data-preference]")){
   const label=item.dataset.preference!;
   const aliases=[label];
   if(section==="interface"&&label==="Home")aliases.push("Modules",t("Modules"),t("Home sections"),t("Show on Home"),t("Edit layout"));
   if(label==="Icon size")aliases.push("Icons",t("Icons"),"Artwork",t("Artwork"));
   if(label==="Sleep timer")aliases.push("Stop playback",t("Stop playback"));
   if(label==="Track display")aliases.push(t("Track information"),...["Year","Artist","Album","Track title","Icon","Preset","Mini player","Queue"].flatMap(key=>[key,t(key)]));
   if(label==="Audio settings"){
    aliases.push(t("Customize audio"));
    for(const [audio,key] of Object.entries(audioOptions)){
     results.push({section,title:t(label),label:t(key),audio,aliases:[key]});
    }
   }
   if(label==="Skins")aliases.push("Skin",t("Skin"));
   if(label==="Theme")aliases.push("System",t("System"),"Light",t("Light"),"Dark",t("Dark"));
   if(label==="Add folder")aliases.push(t("Access"),t("Folders"),t("Manage folders"));
   if(label==="Grant access")aliases.push("File access",t("File access"));
   if(section==="library"){
    if(label==="Sync now")aliases.push(t("Library Sync"),t("Last successful sync"));
    if(label==="Download folder")aliases.push(t("Downloads"),t("Choose folder…"));
    if(label==="Downloaded music")aliases.push(t("Downloads"),t("Manage"));
    if(label.endsWith("cache"))aliases.push(t("Clear"));
    if(label.endsWith("index"))aliases.push(t("Recovery"));
    if(label==="Downloaded music"||label.endsWith("cache"))aliases.push("Local Storage Usage",t("Local Storage Usage"));
   }
   if(label==="Diagnostics")aliases.push(t("Preview report"),t("Export report"));
   if(label==="Output device")aliases.push(t("Sound settings"),t("macOS Sound…"),t("System default"),t("Audio output"));
   const area=section==="interface"&&item.closest<HTMLElement>("[data-panel]")?.dataset.panel;
   if(area){
    const caption=area==="home"?"Home":area==="behavior"?"Behavior":"Sidebar";
    const id=item.dataset.moduleId;
    const target=id?`[data-module-id="${id}"]`:`[data-preference="${CSS.escape(label)}"]`;
    add(t(caption)+" · "+(id?.startsWith("custom.")?label:t(label)),`[data-panel="${area}"] ${target}`,[...aliases,caption,id||""]);
   }else if(section==="online"){
    const panel=item.closest<HTMLElement>("[data-panel]");
    if(label==="Source priority")aliases.push(t("Fallback"),t("First choice"));
    if(label==="Library update")aliases.push(t("Check library"),t("What to update"));
    const prefix=panel?`[data-panel="${panel.dataset.panel}"] `:"";
    const group=panel?.querySelector(".online-matrix")?t("Source priority")+" · ":"";
    add(group+t(label),`${prefix}[data-preference="${label}"]`,aliases);
   }else add(t(label),`[data-preference="${label}"]`,aliases);
  }
  if(section==="online")add(t("All release types"),"#release-types");
  if(section==="remote")add(t("Access"),"#remote-panel",[t("Start remote control"),t("Pairing code")]);
 }
 return results;
}

export function bindPreferencesSearch(app:HTMLElement,page:(id:SettingsSection)=>string,open:(id:SettingsSection,tab?:string)=>Promise<boolean>,openAudio:()=>void){
 const field=app.querySelector<HTMLInputElement>("#settings-search");
 if(!field)return;
 const input=field;
 const nav=app.querySelector<HTMLElement>(".settings-navigation:not(#settings-results)")!;
 const list=app.querySelector<HTMLElement>("#settings-results")!;
 let index:Result[]|undefined;

 async function choose(result:Result){
  const field=result.target?app.querySelector<HTMLElement>(`.settings-body ${result.target}`):null;
  const tab=field?.dataset.tab??field?.closest<HTMLElement>("[data-panel]")?.dataset.panel;
  if(!await open(result.section,tab))return;
  const current=app.querySelector<HTMLInputElement>("#settings-search")!;
  current.value="";
  current.dispatchEvent(new Event("input"));
  app.querySelector(".preference-match")?.classList.remove("preference-match");
  if(result.audio){
   openAudio();
   document.querySelector<HTMLElement>(`#audio-settings [name="${result.audio}"]`)?.focus();
   return;
  }
  const body=app.querySelector<HTMLElement>(".settings-body")!;
  const target=result.target?body.querySelector<HTMLElement>(result.target):null;
  const panel=target?.closest<HTMLElement>("[data-panel]");
  if(panel)body.querySelector<HTMLButtonElement>(`[data-tab="${panel.dataset.panel}"]`)?.click();
  if(target?.hasAttribute("data-tab"))target.click();
  const group=target?.closest<HTMLElement>(".connection-group");
  if(group)setConnectionExpanded(group,true);
  const control=target?.matches("button,summary")?target:target?.querySelector<HTMLElement>("input:not([type=hidden]),select:enabled,button:not([hidden])")||app.querySelector<HTMLElement>(".settings-navigation [aria-current]");
  control?.focus({preventScroll:true});
  if(!target)return;
  target.scrollIntoView({block:"nearest"});
  target.classList.add("preference-match");
  setTimeout(()=>target.classList.remove("preference-match"),2200);
 }
 function filter(){
  const query=normalize(input.value);

  list.replaceChildren();nav.hidden=!!query;list.hidden=!query;
  if(!query)return;
  index??=buildIndex(nav,page);
  const words=query.split(/\s+/);
  for(const result of index){
   const text=normalize([result.label,...result.aliases].join(" "));
   const context=normalize(result.title);
   if(!words.some(word=>text.includes(word))||!words.every(word=>text.includes(word)||context.includes(word)))continue;
   const hit=document.createElement("button");
   hit.type="button";hit.className="nav-item";
   const name=document.createElement("span");name.textContent=result.label;
   hit.append(name);
   if(result.target||result.audio){const sub=document.createElement("small");sub.textContent=result.title;hit.append(sub);}
   hit.onclick=()=>choose(result);
   list.append(hit);
  }
  if(!list.childElementCount)list.textContent=t("No results");
  list.scrollTop=0;
 }
 function keys(e:KeyboardEvent){
  if(e.isComposing||list.hidden)return;
  const rows=list.querySelectorAll("button");
  if(e.key==="Escape"){e.preventDefault();input.value="";filter();input.focus();return;}
  if(!rows.length)return;
  if(e.key==="Enter"&&e.target===input){e.preventDefault();rows[0].click();return;}
  if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
  e.preventDefault();
  let active=Array.from(rows).indexOf(e.target as HTMLButtonElement);
  active=e.key==="ArrowDown"?active+1:active<0?rows.length-1:active-1;
  if(active>=rows.length||active<0)input.focus();else rows[active].focus();
 }
 input.oninput=filter;input.onkeydown=keys;list.onkeydown=keys;
 if(input.value)filter();
}
