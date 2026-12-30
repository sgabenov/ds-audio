import {t,countLabel} from "./i18n";
import {mostPlayed} from "./collection";
import {listeningSummary} from "./listening-view";
import {compactMetadata} from "./track-caption";
import {defaultGenres} from "./genres";
import {includesSource} from "./library-sources";
import {homePins} from "./station-pins";
import {homeSections} from "./station-navigation";
import {homeTitle} from "./home-editor";
import {homeRows,itemCount,type Block} from "./home-layout";
import type {StationContext} from "./main";
import type {Song} from "./mygo";

type HomeParts={
 albumCard:(song:Song)=>string;
 albumTable:(limit:number)=>string;
 songTable:(tracks:Song[])=>string;
 lines:{first:{html:string};second:{html:string}};
};

export function homeContent(ctx:StationContext,blocks:Block[],albums:Song[],song:Song,parts:HomeParts){
 const {state,source,queue,current,icon,h,duration,cover,albumID}=ctx;
 const visible=blocks.filter(b=>b.visible);
 const recent=state.history.filter(item=>includesSource(item.profileID,source));
 const history=recent.filter(item=>item.id!==song.id);
 const empty=(text:string)=>`<p class="home-empty">${t(text)}</p>`;
 function title(b:Block,text:string,target="",action=""){
  const more=target?`<button data-view="${target}">${t("See all")}${icon("chevron-right")}</button>`:action;
  return homeTitle(b,t(text),visible,icon,ctx.previewHome,more);
 }
 function playing(b:Block){
  const active=queue[current]?.id===song.id,playing=active&&!ctx.audio.paused;
  const name=active?t(playing?"Now playing":"Continue listening"):t(recent.length?"Continue listening":"From your library");
  const action=`data-listen="${h(song.id)}"`;
  const play=icon(playing?"pause":"play"),verb=t(playing?"Pause":"Play");
  const image=b.view==="Text only"?"":`<button class="session-art" ${action} aria-label="${h(verb+" · "+song.title)}">
   <img src="${h(cover(song))}" data-cover="${h(song.album)}" alt="${h(song.album||song.title)}"><span>${play}</span></button>`;
  return `<div class="session-feature">${image}<div class="session-copy">
   ${homeTitle(b,name,visible,icon,ctx.previewHome)}
   <h2 class="track-line">${parts.lines.first.html}</h2>
   <div class="session-meta track-line">${parts.lines.second.html}</div>
   <div class="session-bottom"><button class="button session-play" ${action}>${play}${verb}</button>
    <span class="session-format">${b.detail&&song.codec?`<span>${h(song.codec.toUpperCase())}</span>`:""}<span>${duration(song.duration)}</span></span>
   </div></div></div>`;
 }
 function tracks(b:Block,items:Song[]){
  return `<div class="home-items">${items.map(item=>{
   const favorite=b.id==="favorites";
   const meta=favorite&&!b.detail?`<span><strong>${h(item.title)}</strong></span>`:compactMetadata(item,state.settings,h,icon);
   return `<button class="session-track" data-${favorite?"play":"listen"}="${h(item.id)}" title="${h([item.title,item.artist,item.album].filter(Boolean).join(" — "))}">
    <span class="session-track-art"><img loading="lazy" src="${h(cover(item))}" data-cover="${h(item.album)}" alt="">${icon("play")}</span>
    ${meta}${(favorite||b.detail)&&item.duration?`<time>${duration(item.duration)}</time>`:""}</button>`;
  }).join("")}</div>`;
 }
 function playlists(b:Block,n:number){
  const lists=[
   ...state.playlists.map(p=>({target:"playlist:"+p.id,name:p.name,art:p.songs[0],count:p.smart?undefined:p.songs.length,glyph:p.smart?"sparkles":"list-music"})),
   ...ctx.serverPlaylists.map(p=>({target:"server-playlist:"+p.id,name:ctx.serverPlaylistName(p.name),art:undefined,count:p.count,glyph:"server"}))
  ];
  if(!lists.length)return empty(ctx.playlistStatus==="loading"?"Fetching your music…":ctx.playlistStatus==="failed"?"Server unavailable":"No results");
  return `<div class="home-items">${lists.slice(0,n).map(p=>`<button class="session-track" data-view="${h(p.target)}" title="${h(p.name)}">
   <span class="home-list-art">${p.art?`<img src="${h(cover(p.art))}" data-cover="${h(p.art.album)}" alt="">`:icon(p.glyph)}</span>
   <span><strong>${h(p.name)}</strong>${b.detail?`<small>${p.count===undefined?t("Smart playlist"):countLabel(p.count,"Tracks")}</small>`:""}</span>
   </button>`).join("")}</div>`;
 }
 function section(b:Block){
  const n=itemCount(b);
  const label=homeSections.items.find(item=>item.id===b.id)!.label;
  switch(b.id){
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
    const items=ctx.orderSongs(ctx.favoriteSongs().slice(0,n));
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
 function renderBlock(b:Block){
  return `<section class="home-block" data-home-id="${b.id}" data-mode="${b.view}" data-size="${b.size}"
   style="grid-column:span ${b.width}" ${b.compact?"data-compact":""} ${!b.detail?"data-simple":""} ${!b.limit?"data-auto":""}>${section(b)}</section>`;
 }
 const rows=homeRows(blocks).map(row=>`<div class="home-row">${row.map(renderBlock).join("")}</div>`).join("");
 return `<div class="library-home">${rows||ctx.compactEmpty("layout-panel-left","No visible sections","Choose sections in Interface settings.")}</div>`;
}
