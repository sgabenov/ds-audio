import {t,countLabel} from "./i18n";
import {mostPlayed,smartSongs} from "./collection";
import {listeningSummary} from "./listening-view";
import {compactMetadata} from "./track-caption";
import {defaultGenres} from "./genres";
import {combinedSource,includesSource} from "./library-sources";
import {homePins} from "./station-pins";
import {homeTitle} from "./home-editor";
import {homeRadio} from "./home-radio";
import {modules,rowCount,itemCount,type Block,type Layout} from "./home-layout";
import type {StationContext} from "./main";
import type {Song} from "./mygo";

type HomeParts={
 albumCard:(song:Song)=>string;
 albumTable:(limit:number)=>string;
 songTable:(tracks:Song[])=>string;
 lines:{first:{html:string;text:string};second:{html:string;text:string}};
};

export function homeContent(ctx:StationContext,layout:Layout,albums:Song[],song:Song,parts:HomeParts,preview?:Block){
 const {state,source,queue,current,icon,h,duration,cover,albumID}=ctx;
 const {blocks}=layout;
 const recent=state.history.filter(item=>includesSource(item.profileID,source));
 const history=recent.filter(item=>item.id!==song.id);
 const empty=(text:string)=>`<p class="home-empty">${t(text)}</p>`;
 function title(b:Block,text:string,target="",action=""){
  const more=target?`<button data-view="${target}">${t("See all")}${icon("chevron-right")}</button>`:action;
  return homeTitle(b,modules[b.id].query?h(text):t(text),icon,!!preview||ctx.previewHome,more);
 }
 function playing(b:Block){
  const active=queue[current]?.id===song.id,playing=active&&!ctx.audio.paused;
  const name=active?t(playing?"Now playing":"Continue listening"):t(recent.length?"Continue listening":"From your library");
  const action=`data-listen="${h(song.id)}"`;
  const play=icon(playing?"pause":"play"),verb=t(playing?"Pause":"Play");
  const image=b.view==="Text only"?"":`<button class="session-art" ${action} aria-label="${h(verb+" · "+song.title)}">
   <img src="${h(cover(song))}" data-cover="${h(song.album)}" alt="${h(song.album||song.title)}"><span>${play}</span></button>`;
  return `<div class="session-feature">${image}<div class="session-copy">
   ${homeTitle(b,name,icon,!!preview||ctx.previewHome)}
   <h2 class="track-line" title="${h(parts.lines.first.text)}">${parts.lines.first.html}</h2>
   ${b.hidden.includes("metadata")?"":`<div class="session-meta track-line" title="${h(parts.lines.second.text)}">${parts.lines.second.html}</div>`}
   <div class="session-bottom">${b.hidden.includes("play")?"":`<button class="button session-play" ${action} aria-label="${h(verb)}" title="${h(verb)}">${play}<span>${verb}</span></button>`}
    <span class="session-format">${b.detail&&song.codec?`<span>${h(song.codec.toUpperCase())}</span>`:""}${b.hidden.includes("duration")?"":`<span>${duration(song.duration)}</span>`}</span>
   </div></div></div>`;
 }
 function tracks(b:Block,items:Song[]){
  return `<div class="home-items">${items.map(item=>{
   const favorite=b.id==="favorites";
   const meta=favorite&&!b.detail?`<span><strong>${h(item.title)}</strong></span>`:compactMetadata(item,state.settings,h,icon);
   return `<button class="session-track" data-${favorite?"play":"listen"}="${h(item.id)}" title="${h([item.title,item.artist,item.album].filter(Boolean).join(" — "))}">
    <span class="session-track-art"><img loading="lazy" src="${h(cover(item))}" data-cover="${h(item.album)}" alt="">${icon("play")}</span>
    ${meta}${(favorite||b.detail&&modules[b.id].detail)&&item.duration?`<time>${duration(item.duration)}</time>`:""}</button>`;
  }).join("")}</div>`;
 }
 function playlists(b:Block,n:number){
  const lists=[
   ...state.playlists.map(p=>({target:"playlist:"+p.id,name:p.name,artwork:p.artwork,art:p.songs[0],count:p.smart?undefined:p.songs.length,glyph:p.smart?"sparkles":"list-music"})),
   ...ctx.serverPlaylists.map(p=>({target:"server-playlist:"+p.id,name:ctx.serverPlaylistName(p.name),artwork:undefined,art:undefined,count:p.count,glyph:"server"}))
  ];
  if(!lists.length)return empty(ctx.playlistStatus==="loading"?"Fetching your music…":ctx.playlistStatus==="failed"?"Server unavailable":"No results");
  return `<div class="home-items">${lists.slice(0,n).map(p=>`<button class="session-track" data-view="${h(p.target)}" title="${h(p.name)}">
   <span class="home-list-art">${p.artwork?`<img src="${h(p.artwork)}" alt="">`:p.art?`<img src="${h(cover(p.art))}" data-cover="${h(p.art.album)}" alt="">`:icon(p.glyph)}</span>
   <span><strong>${h(p.name)}</strong>${b.detail?`<small>${p.count===undefined?t("Smart playlist"):countLabel(p.count,"Tracks")}</small>`:""}</span>
   </button>`).join("")}</div>`;
 }
 function section(b:Block){
  const n=itemCount(b);
  const {label,query}=modules[b.id];
  if(query){
   const list=smartSongs(ctx.songs,{...query,sourceID:combinedSource,limit:n},state.stats,state.favorites,new Set(ctx.cachedSongs.map(s=>s.id)));
   return title(b,label)+(list.length?tracks(b,list):empty("No results"));
  }
  switch(b.id){
   case "stations":return homeRadio(ctx,b,!!preview);
   case "playing":return playing(b);
   case "recent":{
    const items=history.length?history.slice(0,n):albums.slice(0,n+1).filter(item=>albumID(item)!==albumID(song)).slice(0,n);
    return title(b,history.length?label:"More to explore",history.length?"history":"songs")+
     (items.length?tracks(b,items):empty("No listening history yet"));
   }
   case "pins":return title(b,label,"",`<button data-action="add-pin">${icon("plus")}${t("Add pin")}</button>`)+homePins(ctx,albums,n);
   case "genres":{
    const names=(ctx.serverGenres??defaultGenres).slice(0,n);
    return title(b,label,"genres")+(names.length?`<div class="genre-rail"><div class="station-genres">${names.map(name=>
     `<button data-view="family:${h(encodeURIComponent(name))}" title="${h(name)}" aria-label="${h(name)}">
      ${b.view==="List"?"":`<span data-genre-cover="${h(name)}"></span>`}<strong>${h(name)}</strong></button>`).join("")}</div></div>`:empty("No genre tags found in this collection."));
   }
   case "albums":return title(b,label,"albums")+(b.view==="Table"?parts.albumTable(n):
    `<div class="album-grid">${albums.slice(0,n).map(parts.albumCard).join("")}</div>`);
   case "favorites":{
    const items=ctx.orderSongs(ctx.favoriteTracks().slice(0,n));
    return title(b,label,"favorites")+(!items.length?empty("No favorites yet"):b.view==="Table"?parts.songTable(items):tracks(b,items));
   }
   case "playlists":return title(b,label,"playlists")+playlists(b,n);
   case "added":{
    const {items:added,message}=ctx.homeAdded;
    const items=added.slice(0,n);
    return title(b,label,"mix:added")+(items.length?tracks(b,items):empty(message));
   }
   case "statistics":{
    const played=mostPlayed(ctx.songs,state.stats);
    return title(b,label,"statistics")+listeningSummary(played,state.stats,albumID);
   }
  }
 }
 function renderBlock(b:Block,column=1,width=12){
  return `<section class="home-block" data-home-id="${b.id}" data-mode="${b.view}" data-size="${b.size}" data-rows="${rowCount(b)}" data-columns="${width}"
   style="grid-column:${column}/span ${width}" ${b.compact?"data-compact":""} ${!b.detail?"data-simple":""}>${section(b)}</section>`;
 }
 if(preview)return renderBlock(preview);
 const rows=layout.rows.map(row=>{
  let start=1;
  const content=row.map(({id,width})=>{
   const column=start;
   start+=width;
   return id?renderBlock(blocks[id],column,width):"";
  }).join("");
  return content?`<div class="home-row">${content}</div>`:"";
 }).join("");
 return `<div class="library-home">${rows||ctx.compactEmpty("layout-panel-left","No visible sections","Choose sections in Interface settings.")}</div>`;
}
