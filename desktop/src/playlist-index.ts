import type {ViewContext} from "./main";
import type {Playlist,RemotePlaylist} from "./mygo";
import {playerIcon,stationGlyph} from "./station-icons";
import {countLabel,t} from "./i18n";

type PlaylistTable=(local:Playlist[],remote:RemotePlaylist[])=>string;

export function playlistMenu(remote=false,saved=false){
 return `<div class="song-actions playlist-actions"><details class="track-menu" data-playlist-menu>
  <summary aria-label="${t("More actions")}"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="2"/><circle cx="10" cy="10" r="2"/><circle cx="16" cy="10" r="2"/></svg></summary>
  <div><button type="button" data-playlist-command="play">${playerIcon("play")}${t("Play")}</button>
   <button type="button" data-playlist-command="open">${stationGlyph("list-music")}${t("Open")}</button>
   <button type="button" data-playlist-command="edit">${stationGlyph("pencil")}${t(remote?"Edit as local copy":"Edit")}</button>
   ${saved?`<button type="button" data-playlist-command="unfavorite">${t("Remove from favorites")}</button>`:""}</div>
 </details></div>`;
}

// Keep each source's original ID, even when both playlists have the same title.
export function playlistIndex(context:ViewContext,cover:(name:string)=>string,table?:PlaylistTable,results=false,saved?:(route:string)=>boolean){
 const {search,state,serverPlaylists,serverPlaylistName,icon,h,compactEmpty,stationActive}=context;
 const needle=search.trim().toLocaleLowerCase();
 const matches=(name:string)=>name.toLocaleLowerCase().includes(needle);
 const local=state.playlists.filter(p=>(!saved||saved("playlist:"+p.id))&&matches(p.name));
 const remote=serverPlaylists.filter(p=>(!saved||saved("server-playlist:"+p.id))&&matches(serverPlaylistName(p.name)));
 const total=local.length+remote.length;
 if(!total)return results?"":needle?compactEmpty("search-x","No results","Try another search or connect another music source."):
  compactEmpty("list-music","Playlists","Create playlist");
 const heading=results?`<div class="section-title"><h2>${t("Playlists")} <small>${total}</small></h2></div>`:"";
 if(table)return heading+table(local,remote);
 const card=(body:string,remote=false)=>stationActive()?`<div class="playlist-card-wrap">${body}${playlistMenu(remote,!!saved)}</div>`:body;
 const cards=local.map(p=>card(`<button class="album-card" data-view="playlist:${h(p.id)}">
  <img src="${h(p.artwork||cover(p.name))}" alt=""><strong>${h(p.name)}</strong>
  <span>${p.smart?`${icon("sparkles")} ${t("Smart playlist")}`:`${t("Local")} · ${countLabel(p.songs.length,"Tracks")}`}</span>
 </button>`)).join("");
 const serverCards=remote.map(p=>card(`<button class="album-card server-card" data-view="server-playlist:${h(p.id)}">
  <div class="playlist-art">${icon("server")}</div><strong>${h(serverPlaylistName(p.name))}</strong>
  <span>${t("Server")} · ${countLabel(p.count,"Tracks")}</span>
 </button>`,true)).join("");
 return heading+`<div class="album-grid">${cards}${serverCards}</div>`;
}

export function playlistPage(context:ViewContext,cover:(name:string)=>string,table?:PlaylistTable){
 const {icon,playlistStatus}=context;
 const status=playlistStatus==="failed"?`<p class="muted" role="status">${t("Server unavailable")} <button class="text-link" data-action="refresh">${t("Retry")}</button></p>`:
  playlistStatus==="loading"?`<p class="muted" role="status">${t("Fetching your music…")}</p>`:"";
 return `<div class="page-heading"><h1>${t("Playlists")}</h1><div class="actions">
  <button class="button primary" data-action="new-playlist">${icon("plus")}${t("Create playlist")}</button>
  <button class="button" data-action="new-smart-playlist">${icon("sparkles")}${t("New smart playlist")}</button>
  <button class="button" data-action="import-playlist">${icon("import")}${t("Import playlist")}</button>
 </div></div>${status}${playlistIndex(context,cover,table)}`;
}
