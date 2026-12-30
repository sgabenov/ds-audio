import type {ViewContext} from "./main";
import type {Playlist,RemotePlaylist} from "./mygo";
import {countLabel,t} from "./i18n";

type PlaylistTable=(local:Playlist[],remote:RemotePlaylist[])=>string;

// Keep each source's original ID, even when both playlists have the same title.
export function playlistIndex(context:ViewContext,cover:(name:string)=>string,table?:PlaylistTable,results=false,saved?:(route:string)=>boolean){
 const {search,state,serverPlaylists,serverPlaylistName,icon,h,compactEmpty}=context;
 const needle=search.trim().toLocaleLowerCase();
 const matches=(name:string)=>name.toLocaleLowerCase().includes(needle);
 const local=state.playlists.filter(p=>(!saved||saved("playlist:"+p.id))&&matches(p.name));
 const remote=serverPlaylists.filter(p=>(!saved||saved("server-playlist:"+p.id))&&matches(serverPlaylistName(p.name)));
 const total=local.length+remote.length;
 if(!total)return results?"":needle?compactEmpty("search-x","No results","Try another search or connect another music source."):
  compactEmpty("list-music","Playlists","Create playlist");
 const heading=results?`<div class="section-title"><h2>${t("Playlists")} <small>${total}</small></h2></div>`:"";
 if(table)return heading+table(local,remote);
 const cards=local.map(p=>`<button class="album-card" data-view="playlist:${h(p.id)}">
  <img src="${h(cover(p.name))}" alt=""><strong>${h(p.name)}</strong>
  <span>${p.smart?`${icon("sparkles")} ${t("Smart playlist")}`:`${t("Local")} · ${countLabel(p.songs.length,"Tracks")}`}</span>
 </button>`).join("");
 const serverCards=remote.map(p=>`<button class="album-card server-card" data-view="server-playlist:${h(p.id)}">
  <div class="playlist-art">${icon("server")}</div><strong>${h(serverPlaylistName(p.name))}</strong>
  <span>${t("Server")} · ${countLabel(p.count,"Tracks")}</span>
 </button>`).join("");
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
