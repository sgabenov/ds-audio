import {t} from "./i18n";
import type {Song} from "./mygo";
import {includesSource} from "./library-sources";
import type {StationContext} from "./main";

// Persist references only. Artwork and metadata come from the active library.
export type StationPin={target:string;name:string;songID?:string;remoteID?:string};
export function songPin(song:Song):StationPin {
 return {target:"song:"+song.id,name:song.title,songID:song.id};
}
export function albumPin(song:Song,albumID:StationContext["albumID"]):StationPin {
 return {target:"album:"+albumID(song),name:song.album||song.title,songID:song.id};
}
const kinds:Record<string,[string,string]>={
 song:["Song","music"],album:["Album","disc-3"],artist:["Artist","mic-vocal"],
 playlist:["Playlist","list-music"],"server-playlist":["Server playlists","list-music"],
 mix:["Smart mixes","shuffle"],folder:["Folder","folder"],genre:["Genre","tags"],composer:["Composer","pen-line"]
};

function card(pin:StationPin,song:Song|undefined,ctx:StationContext,picker=false){
 const {h,icon,cover}=ctx;
 const kind=pin.target.split(":",1)[0];
 const [label,glyph]=kinds[kind]||["My Pins","pin"];
 const title=kind==="song"&&song?song.title:pin.name;
 const extra=kind==="song"?song?.artist:kind==="album"?song?.albumArtist||song?.artist:"";
 const local=!picker&&!pin.remoteID&&ctx.state.profiles.some(p=>p.id===ctx.source&&p.providerType==="synologyAudioStation");
 const subtitle=[t(label),local?t("Local"):"",extra].filter(Boolean).join(" · ");
 const art=kind==="artist"&&song?ctx.artistImage(song,pin.target.slice(7)):song?`<img loading="lazy" src="${h(cover(song))}" data-cover="${h(song.album)}" alt="">`:icon(glyph);
 const action=picker?"":kind==="song"?`data-listen="${h(pin.target.slice(5))}" ${song?"":"disabled"}`:`data-view="${h(pin.target)}"`;
 return `<button class="pin-open" ${action} title="${h([title,subtitle].join(" · "))}">
  <span class="pin-art ${kind==="artist"?"round":""}">${art}</span>
  <span class="pin-copy"><strong>${h(title)}</strong><small>${h(subtitle)}</small></span>
 </button>`;
}

export function homePins(ctx:StationContext,albums:Song[]){
 const {pins,icon,h,songs,state}=ctx;
 const entries=pins();
 const byID=new Map<string,Song>();
 if(entries.length){
  const ids=new Set(entries.map(p=>p.songID).filter(Boolean));
  for(const song of songs)if(ids.has(song.id))byID.set(song.id,song);
 }
 const cards=entries.map((pin,i)=>{
  const playlist=pin.target.startsWith("playlist:")?state.playlists.find(p=>p.id===pin.target.slice(9)):undefined;
  const song=byID.get(pin.songID||"")||playlist?.songs[0]||
   (pin.target.startsWith("album:")?albums.find(s=>ctx.albumID(s)===pin.target.slice(6)):undefined);
  const unpin=h(t("Unpin")+" · "+pin.name);
  return `<div class="pin-item">${card(playlist?{...pin,name:playlist.name}:pin,song,ctx)}
   <button class="pin-remove" data-unpin="${i}" title="${unpin}" aria-label="${unpin}">${icon("x")}</button></div>`;
 }).join("");
 return `<section class="station-pins" aria-labelledby="pins-title">
  <div class="section-title"><h2 id="pins-title">${t("My Pins")}</h2>
   <button data-action="add-pin">${icon("plus")}${t("Add pin")}</button></div>
  ${cards?`<div class="pin-rail">${cards}</div>`:""}
 </section>`;
}

export function pinPicker(ctx:StationContext,modal:(html:string)=>void,add:(pin:StationPin)=>void,bindCovers:(root:ParentNode)=>void){
 const {songs,albumID,h,pins,state,source,queue,current}=ctx;
 const types=["All songs","Albums","Artists","Playlists"];
 modal(`<h2>${t("Add pin")}</h2><div class="pin-search">
  <input type="search" placeholder="${h(t("Search your library"))}" aria-label="${h(t("Search your library"))}">
  <select aria-label="${h(t("Type"))}">${types.map((name,i)=>`<option value="${i}">${t(name)}</option>`).join("")}</select>
 </div><div class="pin-results"></div><div class="actions"><button class="button" data-action="close-modal">${t("Cancel")}</button></div>`);
 const root=document.querySelector<HTMLElement>(".pin-search")!;
 const search=root.querySelector("input")!,type=root.querySelector("select")!;
 const results=root.nextElementSibling as HTMLElement;
 const existing=new Set(pins().map(p=>p.target));
 const recent=[queue[current],...state.history].filter(s=>s&&includesSource(s.profileID,source));
 const library=new Map(songs.map(s=>[s.id,s]));
 const ordered=[...new Set([...recent.map(s=>library.get(s.id)).filter((s):s is Song=>!!s),...songs])];
 function update(){
  const query=search.value.trim().toLocaleLowerCase();
  const seen=new Set(existing);
  function* matches():Generator<[StationPin,Song?]>{
   if(type.value==="3"){
    for(const list of state.playlists){
     const target="playlist:"+list.id;
     if(!seen.has(target)&&(!list.smart||includesSource(list.smart.sourceID,source))&&list.name.toLocaleLowerCase().includes(query))
      yield [{name:list.name,target},list.songs[0]];
    }
    return;
   }
   for(const s of ordered){
    const artist=s.artist||s.albumArtist||"";
    if(type.value==="2"){
     for(const name of [artist,s.albumArtist]){
      if(!name||!name.toLocaleLowerCase().includes(query)||seen.has("artist:"+name))continue;
      seen.add("artist:"+name);
      yield [{name,target:"artist:"+name,songID:s.id},s];
     }
     continue;
    }
    if(query&&![s.album,artist,s.albumArtist,type.value==="0"?s.title:""].some(text=>text?.toLocaleLowerCase().includes(query)))continue;
    const pin=type.value==="1"?albumPin(s,albumID):songPin(s);
    if(seen.has(pin.target))continue;
    seen.add(pin.target);
    yield [pin,s];
   }
  }
  results.replaceChildren();
  results.scrollTop=0;
  const items=matches();
  function more(){
   const batch=document.createElement("div");
   for(let i=0;i<30;i++){
    const next=items.next();
    if(next.done){results.onscroll=null;break;}
    const [pin,song]=next.value;
    batch.insertAdjacentHTML("beforeend",card(pin,song,ctx,true));
    (batch.lastElementChild as HTMLButtonElement).onclick=()=>add(pin);
   }
   if(batch.childElementCount){bindCovers(batch);results.append(batch);}
   else if(!results.childElementCount)results.textContent=t("No results");
  }
  results.onscroll=()=>{if(results.scrollHeight-results.scrollTop-results.clientHeight<160)more();};
  more();
 }
 search.oninput=type.onchange=update;
 update();
}
