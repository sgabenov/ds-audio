import type {ViewContext} from "./main";
import type {Playlist,RemotePlaylist} from "./mygo";
import {countLabel,t} from "./i18n";

type PlaylistTable=(local:Playlist[],remote:RemotePlaylist[],favorites:boolean)=>string;

// Keep each source's original ID, even when both playlists have the same title.
export function playlistIndex(context:ViewContext,cover:(name:string)=>string,table?:PlaylistTable,results=false){
 const {search,state,serverPlaylists,serverPlaylistName,icon,h,compactEmpty,favoriteTracks}=context;
 const needle=search.trim().toLocaleLowerCase();
 const matches=(name:string)=>name.toLocaleLowerCase().includes(needle);
 const local=state.playlists.filter(p=>matches(p.name));
 const remote=serverPlaylists.filter(p=>matches(serverPlaylistName(p.name)));
 const favorites=!results&&matches(t("Favorites"));
 const total=local.length+remote.length;
 if(!total&&!favorites)return results?"":compactEmpty("search-x","No results","Try another search or connect another music source.");
 const heading=results?`<div class="section-title"><h2>${t("Playlists")} <small>${total}</small></h2></div>`:"";
 if(table)return heading+table(local,remote,favorites);
 const cards=local.map(p=>`<button class="album-card" data-view="playlist:${h(p.id)}">
  <img src="${h(cover(p.name))}" alt=""><strong>${h(p.name)}</strong>
  <span>${p.smart?`${icon("sparkles")} ${t("Smart playlist")}`:`${t("Local")} · ${countLabel(p.songs.length,"Tracks")}`}</span>
 </button>`).join("");
 const serverCards=remote.map(p=>`<button class="album-card server-card" data-view="server-playlist:${h(p.id)}">
  <div class="playlist-art">${icon("server")}</div><strong>${h(serverPlaylistName(p.name))}</strong>
  <span>${t("Server")} · ${countLabel(p.count,"Tracks")}</span>
 </button>`).join("");
 return heading+`<div class="album-grid">${favorites?`<button class="album-card favorites-card" data-view="favorites">
  <div class="playlist-art">${icon("heart")}</div><strong>${t("Favorites")}</strong><span>${countLabel(favoriteTracks().length,"Tracks")}</span>
 </button>`:""}${cards}${serverCards}</div>`;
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
