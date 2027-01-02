import {t} from "./i18n";
import {artwork} from "./artwork";
import {duration,frames,part,preset,presets,separators,trackFields,trackIcons,trackLayout,trackLines} from "./track-caption";
import type {Field,Layout,Part} from "./track-caption";
import "./track-display.css";

const examples=[
 {title:"First Light",artist:"DS Audio Studio",album:"Quiet Architecture",year:2025,genre:"Ambient",composer:"Lena West",trackNumber:1,duration:184,bpm:96},
 {title:"Somewhere, Slowly",artist:"The Quiet Ensemble",album:"The Blue Hour",year:2024,genre:"Jazz",trackNumber:6,duration:215,bpm:83},
 {title:"Home Again",artist:"North Window",album:"Soft Focus",genre:"Folk",trackNumber:3,duration:246}
].map(song=>({...song,albumArtist:song.artist,discNumber:1,cover:artwork(song.album)}));
const keys=<T extends object>(obj:T)=>Object.keys(obj) as (keyof T)[];
let row=1,index=1,preview="mini";

export function trackDisplay(settings:Record<string,string>,icon:(name:string)=>string,h:(value:string)=>string){
 const layout=trackLayout(settings);
 const n=layout[row][index]?row:0,i=layout[row][index]?index:0;
 const selected=layout[n][i];
 const type=keys(presets).find(name=>JSON.stringify(preset(name))===JSON.stringify(layout))||"custom";
 const options=(items:Record<string,string>,current:string)=>Object.entries(items).map(([key,label])=>
  `<option value="${h(key)}" ${key===current?"selected":""} ${key==="custom"?"disabled":""}>${h(t(label))}</option>`).join("");
 const label=(key:string)=>`aria-label="${h(t(key))}" title="${h(t(key))}"`;
 function line(fields:Part[],n:number){
  const available=keys(trackFields).filter(key=>!fields.some(p=>p.field===key));
  const title=t(n?"Line 2":"Line 1");
  return `<div class="td-line" role="group" aria-label="${h(title)}"><span>${title}</span><div class="td-fields" data-line="${n}">
   ${fields.map((p,i)=>`${i&&p.before.trim()?`<span aria-hidden="true">${h(p.before.trim())}</span>`:""}
    <button type="button" draggable="true" data-part="${i}" aria-pressed="${p===selected}">${icon("grip-vertical")}${p.icon==="none"?"":icon(p.icon)}${p.frame[0]||""}${h(t(trackFields[p.field]))}${p.frame[1]||""}</button>`).join("")}
   ${available.length?`<label class="td-add">${icon("plus")}${t("Add field")}<select data-add="${n}" aria-label="${h(title+" · "+t("Add field"))}"><option selected disabled value="">${t("Add field")}</option>${available.map(key=>`<option value="${key}">${h(t(trackFields[key]))}</option>`).join("")}</select></label>`:""}
  </div></div>`;
 }
 const action=(cmd:string,glyph:string,name:string,disabled:boolean)=>`<button type="button" data-command="${cmd}" ${label(name)} ${disabled?"disabled":""}>${icon(glyph)}</button>`;
 function sample(){
  const mini=preview==="mini";
  const songs=mini?examples.slice(0,1):examples;
  const lines=songs.map(song=>{
   const {first,second,tooltip}=trackLines(song,layout,h,icon);
   return `<div class="td-sample"><img src="${song.cover}" alt="" draggable="false"><div title="${tooltip}">
    <strong class="track-line">${first.html}</strong><small class="track-line">${second.html}</small>
    ${mini?`<div class="td-progress">1:03<i></i>−2:01</div><div class="td-transport" aria-hidden="true">${icon("skip-back")}${icon("pause")}${icon("skip-forward")}${icon("square")}${icon("repeat")}${icon("shuffle")}${icon("volume-2")}${icon("list-music")}</div>`:""}</div>
    ${mini?"":`<time>${duration(song.duration)}</time>`}</div>`;
  }).join("");
  return `<div class="td-preview" aria-live="polite"><div class="${mini?"td-mini":"td-queue"}">
   ${mini?`<div class="td-strip" aria-hidden="true">${icon("headphones")} DS Audio ${icon("pin")}${icon("chevron-down")}${icon("move-diagonal")}${icon("x")}</div>`:""}${lines}
  </div></div>`;
 }
 return `<section class="track-display" data-preference="Track display">
  <div class="td-head"><h2>${t("Track information")}</h2><label>${t("Preset")}<select data-preset>${options({...presets,custom:"Custom"},type)}</select></label></div>
  ${line(layout[0],0)}${line(layout[1],1)}
  <div class="td-tools" role="group" aria-label="${h(t(trackFields[selected.field]))}">
   <div class="td-icons"><span>${t("Icon")}</span>${keys(trackIcons).map(key=>`<button type="button" data-glyph="${key}" ${label(trackIcons[key])} aria-pressed="${key===selected.icon}">${icon(key==="none"?"ban":key)}</button>`).join("")}</div>
   <label>${t("Before")}<select data-format="before" ${i?"":"disabled"}>${options(separators,i?selected.before:"")}</select></label>
   <label>${t("Wrap")}<select data-format="frame">${options(frames,selected.frame)}</select></label>
   <div class="td-actions">${action("left","chevron-left","Move left",i===0)}${action("right","chevron-right","Move right",i===layout[n].length-1)}${action("remove","trash-2","Remove",n===0&&layout[0].length===1)}</div>
  </div>
  <div class="td-head td-preview-head"><h3>${t("Track display preview")}</h3><div class="section-tabs" role="group" aria-label="${t("Track display preview")}">${["mini","queue"].map(key=>`<button type="button" data-preview="${key}" aria-pressed="${key===preview}">${t(key==="mini"?"Mini player":"Queue")}</button>`).join("")}</div></div>
  ${sample()}
 </section>`;
}

export function bindTrackDisplay(app:HTMLElement,settings:Record<string,string>,redraw:()=>void,save:()=>void){
 const root=app.querySelector<HTMLElement>(".track-display");
 if(!root)return;
 // Never mutate the cached layout used to render the player and virtual lists.
 const layout:Layout=structuredClone(trackLayout(settings));
 if(!layout[row][index])row=index=0;
 const selected=layout[row][index];
 function update(changed=true,focus=""){
  if(changed){
   settings.trackDisplay=JSON.stringify(layout);
   delete settings.showAlbumYear;
   save();
  }
  redraw();
  app.querySelector<HTMLElement>(".track-display "+(focus||'[data-part][aria-pressed="true"]'))?.focus({preventScroll:true});
 }
 function move(from:number,start:number,to:number,end:number){
  const p=layout[from][start];
  if(from!==to&&((!from&&layout[from].length===1)||layout[to].some(f=>f.field===p.field)))return;
  layout[from].splice(start,1);
  row=to;index=Math.min(end,layout[to].length);
  layout[row].splice(index,0,p);
  update();
 }
 root.onclick=e=>{
  const button=(e.target as Element).closest("button");
  if(!button||button.disabled)return;
  const {part,glyph,command,preview:mode}=button.dataset;
  if(part!==undefined){
   row=Number(button.closest<HTMLElement>("[data-line]")!.dataset.line);index=Number(part);update(false);
  }else if(mode){
   preview=mode;update(false,`[data-preview="${mode}"]`);
  }else if(glyph){
   selected.icon=glyph as Part["icon"];update(true,`[data-glyph="${glyph}"]`);
  }else if(command==="remove"){
   layout[row].splice(index,1);
   if(!layout[row].length)row=0;
   index=Math.min(index,layout[row].length-1);update();
  }else if(command){
   move(row,index,row,index+(command==="left"?-1:1));
  }
 };
 root.onchange=e=>{
  const el=e.target as HTMLSelectElement;
  if(el.hasAttribute("data-preset")){
   [layout[0],layout[1]]=preset(el.value as keyof typeof presets);
   row=1;index=Math.min(1,layout[1].length-1);update(true,"[data-preset]");
  }else if(el.dataset.add!==undefined){
   row=Number(el.dataset.add);index=layout[row].push(part(el.value as Field))-1;update();
  }else{
   if(el.dataset.format==="frame")selected.frame=el.value as Part["frame"];
   else selected.before=el.value as Part["before"];
   update(true,`[data-format="${el.dataset.format}"]`);
  }
 };
 let drag:HTMLElement|null=null;
 const clear=()=>root.querySelectorAll(".td-over").forEach(node=>node.classList.remove("td-over"));
 root.ondragstart=e=>{
  drag=(e.target as Element).closest("[data-part]");
  if(!drag||!e.dataTransfer)return;
  e.dataTransfer.effectAllowed="move";
  e.dataTransfer.setData("text/plain",drag.textContent||"");
 };
 root.ondragover=e=>{
  if(!drag)return;
  const target=(e.target as Element).closest("[data-part],[data-line]");
  clear();
  if(target){e.preventDefault();target.classList.add("td-over");}
 };
 root.ondragend=()=>{drag=null;clear();};
 root.ondrop=e=>{
  const target=e.target as Element,line=target.closest<HTMLElement>("[data-line]");
  if(!drag||!line)return;
  e.preventDefault();clear();
  const from=Number(drag.closest<HTMLElement>("[data-line]")!.dataset.line),to=Number(line.dataset.line);
  move(from,Number(drag.dataset.part),to,Number(target.closest<HTMLElement>("[data-part]")?.dataset.part??layout[to].length));
  drag=null;
 };
}
