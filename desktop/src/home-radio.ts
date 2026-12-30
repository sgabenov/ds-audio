import "./home-radio.css";
import {t} from "./i18n";
import {homeTitle} from "./home-editor";
import {playerIcon,stationGlyph} from "./station-icons";
import {Service,type Song} from "./mygo";
import type {StationContext} from "./main";
import type {Block} from "./home-layout";

export const lastStation="station.lastFavoriteRadio";
function stationFavorites(ctx:StationContext){
 return ctx.favoriteSongs().filter(song=>song.profileID==="radio");
}

type Metadata=Record<string,string>;
function description(station:Song,info:Metadata,quality:boolean,showTrack:boolean){
 const genre=station.genre||info.genre;
 const rate=station.bitrate||Number(info.bitrate);
 const codec=station.codec||info.codec;
 const track=showTrack&&info.title;
 const line=track||station.artist||genre||t("Internet radio");
 const meta=[genre!==line&&genre,quality&&codec?.toUpperCase(),quality&&rate>0&&rate+" kbps"].filter(Boolean).join(" · ");
 return {line,meta};
}

export function homeRadio(ctx:StationContext,b:Block,preview:boolean){
 const {h,icon,cover,queue,current,state}=ctx;
 const stations=stationFavorites(ctx);
 const heading=(actions:string)=>homeTitle(b,t("Favorite stations"),icon,preview||ctx.previewHome,actions);
 if(!stations.length)return heading(`<button data-view="radio">${t("Stations")}${icon("chevron-right")}</button>`)+
  `<p class="home-empty">${t("No favorites yet")}</p>`;
 const playing=queue[current];
 const live=!!playing&&(!ctx.audio.paused||!!ctx.loadingTrack);
 const id=live?playing.id:"";
 const selected=stations.find(s=>s.id===id)??stations.find(s=>s.id===state.settings[lastStation])??stations[0];
 const index=stations.indexOf(selected);
 const active=id===selected.id;
 const loading=active&&!!ctx.loadingTrack;
 const compact=b.view==="Compact",icons=!b.hidden.includes("stationIcons");
 const stationArt=(s:Song)=>`<span class="fr-art">${s.artwork?`<img loading="lazy" src="${h(cover(s))}" data-cover="${h(s.title)}" alt="">`:icon("radio")}</span>`;
 const meter='<span class="fr-meter" aria-hidden="true"><i></i><i></i><i></i></span>';
 const picker=compact?"":`<div class="fr-switch" role="group" aria-label="${t("View")}">${["List","Icons"].map((name,i)=>
  `<button data-fr-mode="${name}" aria-pressed="${icons===!!i}" aria-label="${t(name)}" title="${t(name)}">${stationGlyph(i?"grid-2x2":"list")||icon(i?"grid-2x2":"list")}</button>`).join("")}</div>`;
 const header=heading(`<div class="fr-tools"><span>${index+1} / ${stations.length}</span>
  <button data-fr-info aria-label="${t("Station information")}" title="${t("Station information")}">${icon("info")}</button>${picker}</div>`);
 const switcher=compact?`${icon("chevron-down")}<select aria-label="${t("Favorite stations")}">${stations.map((s,i)=>
  `<option value="${i}" ${i===index?"selected":""}>${h(s.title)}</option>`).join("")}</select>`:"";
 const list=compact?"":`<div class="fr-rack"><div class="fr-stations ${icons?"fr-icons":""}" role="group" aria-label="${t("Favorite stations")}">
  ${stations.map((s,i)=>`<button data-fr-station="${i}" title="${h(s.title)}" aria-pressed="${i===index}">
   ${icons?stationArt(s):""}<span class="fr-label"><strong>${h(s.title)}</strong><small>${h(s.genre||s.artist)}</small></span>
   ${i===index?active&&!loading?meter:icon("check"):""}</button>`).join("")}</div></div>`;
 const step=(delta:number,name:string,label:string)=>`<button data-fr-step="${delta}" aria-label="${t(label)}" title="${t(label)}" ${stations.length<2?"disabled":""}>${playerIcon(name)}</button>`;
 const {line,meta}=description(selected,{},b.detail,false);
 return header+`<div class="fr-body" data-fr-index="${index}" data-active="${active}" data-title="${!b.hidden.includes("nowPlaying")}">
  <div class="fr-player">${stationArt(selected)}<div class="fr-copy">
   <div class="fr-top"><div class="fr-name" title="${h(selected.title)}"><strong>${h(selected.title)}</strong>${switcher}</div>
   ${active?`<span class="fr-live">${loading?t("Loading…"):meter+t("Live")}</span>`:""}</div>
   <div class="fr-description" aria-live="polite" title="${h(line)}">${h(line)}</div><div class="fr-quality">${h(meta)}</div>
   <div class="fr-transport">${step(-1,"previous","Previous station")}
    <button data-fr-play>${playerIcon(active?"stop":"play")}${t(loading?"Cancel":active?"Stop":"Play")}</button>
    ${step(1,"next","Next station")}</div></div></div>${list}</div>`;
}

type RadioHost={
 refresh:()=>void;select:(id:string)=>void;mode:(icons:boolean)=>void;
 play:(list:Song[],index:number)=>void;stop:()=>void;modal:(content:string)=>void;
};
let timer=0;
export function bindHomeRadio(app:HTMLElement,context:()=>StationContext,host:RadioHost){
 window.clearTimeout(timer);
 const root=app.querySelector<HTMLElement>(".library-home [data-home-id=stations]");
 const body=root?.querySelector<HTMLElement>(".fr-body");
 if(!root||!body)return;
 const ctx=context(),stations=stationFavorites(ctx);
 const index=Number(body.dataset.frIndex),selected=stations[index];
 const active=body.dataset.active==="true";
 const {h}=ctx;
 let info:Metadata={};
 function choose(i:number){
  if(i===index||!stations[i])return;
  host.select(stations[i].id);
  if(active)host.play(stations,i);else host.refresh();
 }
 for(const btn of root.querySelectorAll<HTMLButtonElement>("[data-fr-mode]")){
  btn.onclick=()=>{if(btn.getAttribute("aria-pressed")!=="true")host.mode(btn.dataset.frMode==="Icons");};
 }
 const picker=body.querySelector("select");
 if(picker)picker.onchange=()=>choose(Number(picker.value));
 for(const btn of body.querySelectorAll<HTMLButtonElement>("[data-fr-station]"))btn.onclick=()=>choose(Number(btn.dataset.frStation));
 for(const btn of body.querySelectorAll<HTMLButtonElement>("[data-fr-step]"))btn.onclick=()=>choose((index+Number(btn.dataset.frStep)+stations.length)%stations.length);
 body.querySelector<HTMLButtonElement>("[data-fr-play]")!.onclick=()=>{
  if(active){host.stop();return;}
  host.select(selected.id);
  host.play(stations,index);
 };
 root.querySelector<HTMLButtonElement>("[data-fr-info]")!.onclick=()=>{
  const rate=selected.bitrate||Number(info.bitrate);
  const fields=[["Station name",selected.title],["Description",selected.artist],["Genre",selected.genre||info.genre],
   ["Now playing",info.title],["Codec",selected.codec||info.codec],["Bitrate",rate>0?rate+" kbps":""]];
  host.modal(`<h2>${t("Station information")}</h2><dl class="track-information">${fields.filter(([,v])=>v).map(([k,v])=>
   `<div><dt>${t(k)}</dt><dd>${h(v)}</dd></div>`).join("")}</dl><button class="button" data-action="close-modal">${t("Close")}</button>`);
 };
 const strip=body.querySelector<HTMLElement>(".fr-stations");
 if(strip){
  const target=strip.querySelector<HTMLElement>('[aria-pressed=true]')!;
  // Scroll only the presets, never the parent Home page.
  if(strip.classList.contains("fr-icons")){
   strip.scrollLeft=Math.max(0,target.offsetLeft-(strip.clientWidth-target.offsetWidth)/2);
   strip.onwheel=e=>{
    if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
    const before=strip.scrollLeft;
    strip.scrollLeft+=e.deltaY*(e.deltaMode===1?24:1);
    if(before!==strip.scrollLeft)e.preventDefault();
   };
  }else strip.scrollTop=Math.max(0,target.offsetTop-(strip.clientHeight-target.offsetHeight)/2);
 }
 const address=ctx.audio.src;
 const showQuality=!root.hasAttribute("data-simple"),showTitle=body.dataset.title==="true";
 const row=body.querySelector<HTMLElement>(".fr-description")!;
 const quality=body.querySelector<HTMLElement>(".fr-quality")!;
 async function update(){
  if(!row.isConnected)return;
  try{
   info=await Service.radioMetadata(address);
   if(!row.isConnected)return;
   const {line,meta}=description(selected,info,showQuality,showTitle);
   if(row.textContent!==line)row.textContent=row.title=line;
   if(quality.textContent!==meta)quality.textContent=meta;
  }catch{/* Keep directory details if the stream is no longer available. */}
  if(row.isConnected)timer=window.setTimeout(update,4000);
 }
 if(active&&!ctx.loadingTrack&&!ctx.castName&&address)void update();
}
