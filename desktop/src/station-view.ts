import {libraryIconSize} from "./skins/station/icon-size";
import {infoNote} from "./info-note";
import {sameShow,podcastDescription,podcastDirectory,podcastHeading,podcastInfo,podcastMetadata} from "./podcasts";
import {itemIcon,sidebarGroups,visibilityKey} from "./station-navigation";
import {visualizationControls} from "./now-playing-visuals";
import {signalRows} from "./now-playing";
import {queueTime,queueLength} from "./queue-order";
import {part,preset,compactMetadata,playerMetadata,trackCaption,trackLayout,trackLines} from "./track-caption";
import {searchPanel} from "./advanced-search";
import {playlistIndex as playlistResults,smartPlaylistSection,playlistPage,playlistMenu} from "./playlist-index";
import {includesSource} from "./library-sources";
import {tableLink} from "./table-link";
import {homeContent} from "./home-content";
import {homeVisible,readHome,type Block} from "./home-layout";
import {homeRadio} from "./home-radio";
import {broadcastRadio} from "./station-icons";
import {isRadioView,radioContent,stationRowMenu} from "./radio";
import type { Song, Playlist, RemotePlaylist } from "./mygo";
import {countLabel, getLanguage, t } from "./i18n";
import { listeningSummary, listeningArtist, lastPlayCell, playMeter } from "./listening-view";
import { duplicateHint, smartSongs } from "./collection";
import appIcon from "./icon.svg";
import {continuous} from "./continuous";
import {familyRoute,genrePath,type GenreRoute} from "./genres";
import {fields,trackColumns,queueColumns,statsColumns,artistStatsColumns,albumStatsColumns,episodeColumns,favoriteEpisodeColumns,radioColumns,favoriteRadioColumns,shoutColumns,type Field} from "./columns";
import {catalog,type Entry} from "./catalog";
import {isFolder,trail,folderView,type Child} from "./folders";
import genreIcon from "./icon_genre_24.png";
import artistArtwork from "./icon_artist_96.png";
import artistArtworkRetina from "./icon_artist_96@2x.png";
import albumArtwork from "./genre-album.svg";
import artistIcon from "./icon_artist_24.png";
import albumIcon from "./icon_album_24.png";
import folderIcon from "./icon_folder_24.png";
import folderArtwork from "./folder.png";
import defaultAlbum from "./audio_default_music_album.png";
import {accountStrip} from "./account-menu";
import {musicActions,musicActionMenu} from "./music-actions";
import {stationGlyph,playerIcon,trackSpeaker,trackControlIcon} from "./station-icons";
import type { StationContext } from "./main";

const selectionMark=`<span class="selection-mark" aria-hidden="true">${stationGlyph("check")}</span>`;
export const playingMeter = `<span class="station-status" aria-hidden="true"><span class="station-meter"><i></i><i></i><i></i><i></i></span>${trackSpeaker}</span>`;

// Render from a snapshot. Window events, audio and native subscriptions belong to the runtime.
export function stationView(context:StationContext) {
 const {songs, serverSongs, sourceName, view, cachedSongs, favoriteSongs, state, source, albumID,
  search, searchScope, builtInMixes, serverPlaylistName,
  serverPlaylists, icon, h, selected, emptyPanel, shownSongs, uniqueAlbums,
  busy, error, cover, queue, current, audio, duration,
  activeDownload, downloadJobs, queueOpen, lyricsOpen, tool, lyricsPanel, collectionDuration,
  settings, settingsNav, miniPinned, backStack, forwardStack, collectionHeader,
  customTrackOrder, artworkMode, globalSearch, genreTrail, groupSongs, collator,
  orderSongs, libraryDashboard, customSort, searchFields, layoutKey, songRating, directory, selectedFolders,
  pins, sourceCounts, serverGenres, matches, title,
  miniMode, ratings, collectionKeys, selectedPins, stationQueue, actionTracks, queueSelection,
  repeat, shuffle, resumePosition}=context;

 let collectionOrder:string[]=[];
 const liked={
  albums:context.favoriteKeys("albums"),artists:context.favoriteKeys("artists"),
  composers:context.favoriteKeys("composers"),genres:context.favoriteKeys("genres")
 };
 type Group=keyof typeof liked;
 const favoriteAlbums=liked.albums,favoriteArtists=liked.artists;
 const favoriteShows=state.podcasts;
 const favoritePlaylists=context.favoriteKeys("playlists");
 const isSavedPlaylist=(route:string)=>favoritePlaylists.has(context.playlistFavoriteKey(route));
 const playlistCount=favoritePlaylists.size?
  state.playlists.filter(p=>isSavedPlaylist("playlist:"+p.id)).length+serverPlaylists.filter(p=>isSavedPlaylist("server-playlist:"+p.id)).length:0;
 const isFavorites=view==="favorites"||view.startsWith("favorites:");
 const inFavorites=(isFavorites||view==="mix:favorites"||view==="favorite-radio")&&!globalSearch();
 const showCoverHearts=!inFavorites&&state.settings["station.coverHearts"]!=="false";
 const showSelectionMarks=state.settings["station.selectionMarks"]!=="false";
 function favoriteMenu(kind:string,id:string,extra=""){
  return `<div class="song-actions favorite-actions">${extra}<details class="track-menu">
   <summary aria-label="${h(t("More actions"))}">${icon("ellipsis")}</summary>
   <div><button type="button" data-like-${kind}="${h(id)}">${t(kind==="podcast"?"Unsubscribe":"Remove from favorites")}</button></div>
  </details></div>`;
 }
 function coverFavorite(image:string,target:string,active:boolean){
  const label=h(t(active?"Remove from favorites":"Add to favorites"));
  return `<button type="button" class="cover-favorite" ${target} aria-pressed="${active}" aria-label="${label}" title="${label}">
   ${image}${icon("heart")}
  </button>`;
 }
 function groupCover(group:Group,id:string,image:string){
  if(!showCoverHearts)return image;
  return coverFavorite(image,`data-like-${group.slice(0,-1)}="${h(id)}"`,liked[group].has(id));
 }
 function trackCover(song:Song,image:string){
  if(!showCoverHearts||song.profileID==="radio"||song.profileID==="podcast")return image;
  return coverFavorite(image,`data-favorite="${h(song.id)}"`,state.favorites.includes(song.id));
 }
 function groupActions(group:Group,id:string){
  const kind=group.slice(0,-1);
  if(inFavorites)return favoriteMenu(kind,id);
  if(!showCoverHearts)return "";
  const active=liked[group].has(id);
  const label=h(t(active?"Remove from favorites":"Add to favorites"));
  return `<div class="song-actions"><button type="button" class="icon-button" data-like-${kind}="${h(id)}"
    aria-pressed="${active}" aria-label="${label}" title="${label}">${icon("heart")}</button></div>`;
 }
 function groupCard(group:Group,id:string,card:string){
  return `<div class="artwork-tile">${card}<div class="tile-overlay">${groupActions(group,id)}</div></div>`;
 }
 function collectionHeart(kind:"album"|"artist"|"podcast"|"playlist",id:string,liked:boolean){
  const label=h(t(kind==="podcast"?(liked?"Unsubscribe":"Subscribe"):(liked?"Remove from favorites":"Add to favorites")));
  return `<button type="button" class="icon-button collection-heart" data-like-${kind}="${h(id)}" aria-pressed="${liked}" aria-label="${label}" title="${label}">${icon("heart")}</button>`;
 }

 function playlistHeart(route:string){
  return collectionHeart("playlist",context.playlistFavoriteKey(route),isSavedPlaylist(route));
 }

 function sortSelect(){
  return `<select id="sort-library">${[["default",globalSearch()?"Relevance":"Default order"],...Object.entries(fields).filter(([key])=>key!=="profileID"||view!=="local")].map(([value,label])=>`<option value="${value}" ${(state.settings[context.libraryPreference("librarySort")]||"default")===value?"selected":""}>${t(label)}</option>`).join("")}</select>`;
 }

 function localImport(){
  return `<div class="music-actions local-import"><details class="track-menu">
   <summary>${icon("download")}${t("Import")}</summary><div>
    <button data-action="import-files">${icon("file-audio")}${t("Import files")}</button>
    <button data-action="import">${icon("folder-open")}${t("Import folder")}</button>
    <button data-action="manage-folders">${icon("settings-2")}${t("Manage folders")}</button>
   </div>
  </details></div>`;
 }

 function localMusic(){
  if(!shownSongs.length)return emptyPanel("folders","No local music yet","Import files or a folder from this computer.",
   `<button class="button" data-action="server">${stationGlyph("plus")}${t("Connect a server")}</button>${localImport()}`);
  return stationControls(localImport())+songTable(shownSongs);
 }

 function sortControl(){
  const descending=state.settings[context.libraryPreference("sortDescending")]==="true";
  return `<div class="local-sort">
   <label>${t("Sort by")}<span>${sortSelect()}</span></label>
   <button data-action="sort-direction" title="${h(t(descending?"Descending":"Ascending"))}" aria-label="${h(t("Reverse sort"))}" aria-pressed="${descending}">${stationGlyph(descending?"sortDescending":"sortAscending")}</button>
  </div>`;
 }

 function stationControls(leading=""){
  return `<div class="local-controls">${leading}${sortControl()}</div>`;
 }

 function libraryControls(): string {
  const smart=customTrackOrder();
  return `<div class="library-controls">
   ${smart?`<span class="smart-badge">${icon("sparkles")}${t("Smart playlist")}</span>`:""}
   ${smart?"":sortControl()}
  </div>`;
 }

 function statisticsContent():string {
  if(!shownSongs.length)return emptyPanel("chart-no-axes-combined",search?"No results":"No listening history yet",
   search?"":"Play music to see your listening statistics.");
  const group=context.listeningGroup;
  const table=group==="tracks"?(shownSongs.length?songTable(shownSongs):""):listeningTable(group);
  return `${listeningSummary(shownSongs,state.stats,albumID,group)}
   <div class="section-title"><h2>${t("Most played")}</h2></div>
   ${table||emptyPanel("chart-no-axes-combined","No results")}`;
 }

 function listeningTable(group:"artists"|"albums"){
  const artists=group==="artists";
  const columns=artists?artistStatsColumns:albumStatsColumns;
  const groups=groupSongs(shownSongs,artists?listeningArtist:albumID);
  const rows=[];
  let peak=1;
  for(const [key,tracks] of groups){
   const song=tracks[0];
   if(artists?!key:!song.album?.trim())continue;
   const artist=artists?key:song.albumArtist?.trim()||song.artist;
   const albums=new Set<string>();
   let playCount=0,lastPlayed=0;
   for(const item of tracks){
    const stats=state.stats[item.id];
    playCount+=stats.playCount;
    lastPlayed=Math.max(lastPlayed,stats.lastPlayed);
    if(artists&&item.album?.trim())albums.add(albumID(item));
   }
   peak=Math.max(peak,playCount);
   rows.push({key,song,artist,album:song.album,playCount,lastPlayed,tracks:tracks.length,albums:albums.size});
  }
  if(!rows.length)return "";
  const visible=columns.columns();
  const key=visible.find(k=>k===customSort.key)??"playCount";
  const descending=customSort.key===key?customSort.descending:true;
  rows.sort((a,b)=>{
   const x=a[key],y=b[key];
   const diff=typeof x==="number"&&typeof y==="number"?x-y:collator.compare(String(x),String(y));
   return (descending?-diff:diff)||b.playCount-a.playCount||b.lastPlayed-a.lastPlayed;
  });
  collectionOrder=rows.map(row=>row.key);
  const primary=artists?"artist":"album";
  const date=lastPlayCell();
  const currentID=queue[current]?.id;
  return `<div class="track-list catalog-list" data-columns="statistics-${group}" data-column-scope="statistics" style="--columns:${columns.grid("statistics")}">
   ${columns.header(key,descending,"statistics")}
   ${continuous(rows,row=>{
    const active=groups.get(row.key)!.some(song=>song.id===currentID);
    const label=row[primary];
    const cells=visible.map(k=>{
     if(k==="playCount")return playMeter(row.playCount,peak);
     if(k==="lastPlayed")return date(row.lastPlayed);
     if(k===primary)return `<div class="song-info" title="${h(label)}">${groupCover(group,row.key,catalogImage(row.song,artists?row.artist:undefined))}<strong>${tableLink(h(label),"data-open-collection")}</strong></div>`;
     if(k==="artist")return trackCell(row.song,row.song.albumArtist?"albumArtist":"artist",false);
     return `<span class="track-value">${row[k].toLocaleString(getLanguage())}</span>`;
    }).join("");
    return `<div class="song-row catalog-row${active?" playing":""}">
     ${playbackSlot(label,active?'data-action="toggle"':"data-collection-play",active)}
     <div class="catalog-open" role="row" tabindex="${visible.some(k=>k===primary)?-1:0}" style="grid-area:1 / 2 / 2 / -1" ${catalogTarget(primary+":"+row.key)} aria-label="${h(label)}">${cells}</div>
    </div>`;
   })}
  </div>`;
 }

 function mixesContent():string {
  const needle=search.trim().toLocaleLowerCase();
  const mixes=builtInMixes.filter(([,label,description])=>!needle||`${t(label)} ${t(description)}`.toLocaleLowerCase().includes(needle));
  const tools=`<div class="section-tools">${infoNote("Built from your music, listening and ratings.")}
   <button class="button" data-action="new-smart-playlist">${stationGlyph("plus")}${t("New smart playlist")}</button></div>`;
  const icons=artworkMode();
  const saved=smartPlaylistSection(context,icons?undefined:playlistList);
  if(!mixes.length)return tools+(saved||emptyPanel("search","No results","Try another search or connect another music source."));
  const builtIn=icons?`<div class="mix-grid">${mixes.map(([id,label,description,name])=>`<button class="mix-card" data-view="mix:${id}">
   ${stationGlyph(name)}<strong>${t(label)}</strong><p>${t(description)}</p>${stationGlyph("nextPage")}</button>`).join("")}</div>`:
   catalog("mixes",mixes.map(([id,label,description,name])=>({
    label:t(label),action:catalogTarget("mix:"+id),image:stationGlyph(name),values:{name:t(label),description:t(description)}
   })),h);
  return tools+builtIn+saved;
 }

 function historyContent():string {
  const archived=view==="history:queues";
  const bar=`<div class="history-tabs">
   <div class="section-tabs" role="group" aria-label="${h(t("History"))}">
    <button data-view="history" aria-pressed="${!archived}">${t("Recently played")}</button>
    <button data-view="history:queues" aria-pressed="${archived}">${t("Queue history")}</button>
   </div>
   <button class="button" data-action="clear-history" ${state.history.length||state.queueHistory.length?"":"disabled"}>${t("Clear history")}</button>
  </div>`;
  if(!archived){
   if(ratings.size&&!shownSongs.length)return bar+noRatingMatches();
   if(shownSongs.length)return bar+libraryControls()+songTable(shownSongs);
   return bar+(search?emptyPanel("search","No results"):emptyPanel("history","No listening history yet","Tracks you play will appear here."));
  }
  const queues=state.queueHistory.filter(snapshot=>matches(snapshot.title));
  if(!queues.length)return bar+(search?emptyPanel("search","No results"):
   emptyPanel("playing-queue","No saved queues yet","Previous queues appear here when you start a different collection."));
  if(!artworkMode())return bar+queueList(queues);
  return bar+`<div class="history-queues">${queues.map(snapshot=>`
   <div class="history-queue">
    <button class="history-restore" data-restore-queue="${h(snapshot.id)}" aria-label="${h(`${t("Restore queue")} · ${snapshot.title}`)}">
     ${stationGlyph("list-music")}<span><strong>${h(snapshot.title)}</strong>
     <small>${countLabel(snapshot.trackCount??snapshot.songs.length,"Tracks")} · ${h(new Date(snapshot.createdAt).toLocaleString(getLanguage()))}</small></span>${icon("play")}
    </button>
    <button class="icon-button" data-delete-queue="${h(snapshot.id)}" aria-label="${h(t("Remove queue history"))}">${stationGlyph("close")}</button>
   </div>`).join("")}</div>`;
 }

 function noRatingMatches(){
  return emptyPanel("search","No results","",`<button class="button" data-action="clear-ratings">${t("Clear filter")}</button>`);
 }

 function searchResults(): string {
  const all=searchScope==="library",grid=artworkMode(),only=context.resultGroup;
  const include=(name:string,scope:string)=>only?only===name:all||searchScope===scope;
  const albums=include("Albums","album")?uniqueAlbums(only?shownSongs:shownSongs.filter(context.albumMatches)):[];
  const playlists=!only&&(all||searchScope==="playlist")?playlistResults(context,()=>defaultAlbum,grid?undefined:playlistList,true):"";
  const categories=([
   ["Genres","genre","genres"],["Composers","composer","composers"],["Artists","artist","artists"]
  ] as const).filter(([name,scope])=>include(name,scope)).map(([name,scope,kind])=>{
   const groups=new Map<string,Song[]>();
   for(const song of shownSongs){
    const labels=scope==="artist"?new Set([song.artist,song.albumArtist]):[collectionKeys[kind](song)];
    for(const label of labels){
     if(!label||!matches(label))continue;
     if(!groups.has(label))groups.set(label,[]);
     groups.get(label)!.push(song);
    }
   }
   return {name,scope,kind,items:[...groups].sort(([a],[b])=>collator.compare(a,b))};
  });
  const preview=!only&&grid&&(albums.length||categories.some(group=>group.items.length));
  const limit=preview?context.previewColumns:Infinity;
  if(!shownSongs.length&&!playlists)return emptyPanel("search","No results","Try another search or connect another music source.");
  function group<T>(name:string,items:T[],draw:(items:T[])=>string){
   if(!items.length)return "";
   const more=items.length>limit?`<button data-expand-results="${name}">${t("Show all")}</button>`:"";
   const heading=`<div class="section-title"><h2>${t(name)} <small>${items.length}</small></h2>${more}</div>`;
   return heading+draw(more?items.slice(0,limit):items);
  }
  const categorySections=categories.map(({name,scope,kind,items})=>group(name,items,groups=>{
   const action=(label:string)=>catalogTarget(scope+":"+label);
   const image=(label:string,songs:Song[])=>catalogImage(songs.find(s=>s.artwork)||songs[0],kind==="artists"?label:undefined);
   if(grid)return `<div class="album-grid">${continuous(groups,([label,songs])=>
    `<button class="album-card" ${action(label)}>${image(label,songs)}<strong>${h(label)}</strong><span>${countLabel(songs.length,"Tracks")}</span></button>`)}</div>`;
   return catalog(kind,groups.map(([label,songs])=>({
    label,action:action(label),image:()=>groupCover(kind,label,kind==="genres"?`<img src="${genreIcon}" alt="">`:image(label,songs)),
    values:{title:label,...collectionTotals(songs),[scope]:label}
   })),h);
  })).join("");
  if(grid)collectionOrder=albums.map(albumID);
  const albumSection=group("Albums",albums,items=>grid?`<div class="album-grid">${continuous(items,albumCard)}</div>`:albumList(items));
  const tracks=!only||only==="Tracks"?group("Tracks",shownSongs,items=>songTable(items)):"";
  return `<div class="result-sections">${shownSongs.length?stationControls():""}${categorySections}${albumSection}${playlists}${tracks}</div>`;
 }

 function podcastShows(items:typeof state.podcasts){
  const grid=artworkMode();
  const compact=grid&&inFavorites;
  const showActions=(show:typeof items[number])=>{
   const info=grid?podcastInfo(context,show):"";
   if(compact)return favoriteMenu("podcast",show.id,info);
   const favorite=inFavorites?favoriteMenu("podcast",show.id):collectionHeart("podcast",show.id,favoriteShows.some(p=>sameShow(p,show)));
   return `<div class="podcast-actions">${info}${favorite}</div>`;
  };
  const artwork=(show:typeof items[number])=>show.artworkURL?
   `<img src="${h(show.artworkURL)}" loading="lazy" data-cover="${h(show.title)}" alt="">`:stationGlyph("podcast");
  return `<div class="${grid?"podcast-grid":"podcast-list"}">${items.map(p=>{
   const label=h(p.title),open=`data-podcast="${h(p.id)}"`;
   const rank=p.rank?`<span class="podcast-rank">${p.rank}.</span> `:"";
   return `<article class="${grid?"podcast-card":"podcast-row"}${compact?" artwork-tile":""}">
    <button class="podcast-art" ${open} aria-label="${label}">${artwork(p)}</button>
    <div class="podcast-byline">
     <button class="podcast-name" ${open}>${rank}${label}</button>
     <p>${h(podcastMetadata(p))}</p>
    </div>
    ${compact?"":podcastDescription(context,p)}
    ${showActions(p)}
   </article>`;
  }).join("")}</div>`;
 }

 function favoritesPage(){
  const radio=view==="favorites:radio";
  const items=favoriteSongs();
  const stations=items.filter(song=>song.profileID==="radio").length;
  const episodes=items.filter(song=>song.profileID==="podcast").length;
  const tabs=[
   {id:"favorites",glyph:"music-2",label:"Tracks",count:items.length-stations-episodes},
   {id:"favorites:albums",glyph:"disc-3",label:"Albums",count:favoriteAlbums.size},
   {id:"favorites:artists",glyph:"mic-2",label:"Artists",count:favoriteArtists.size},
   {id:"favorites:composers",glyph:"pencil",label:"Composers",count:liked.composers.size},
   {id:"favorites:genres",glyph:"tags",label:"Genres",count:liked.genres.size},
   {id:"favorites:playlists",glyph:"list-music",label:"Playlists",count:playlistCount},
   {id:"favorites:radio",glyph:"radio",label:"Radio stations",count:stations},
   {id:"favorites:podcasts",glyph:"podcast",label:"Podcasts",count:favoriteShows.length+episodes}
  ];
  const activeTab=tabs.find(tab=>tab.id===view)??tabs[0];
  const filter=context.favoriteSource();
  const sources=context.favoriteSources();
  const picker=`<div class="music-actions"><details class="track-menu favorite-source">
   <summary aria-haspopup="menu" title="${h(t("Music source"))}"><span>${h(sources.find(item=>item.id===filter)!.name)}</span></summary>
   <div role="menu">${sources.map(item=>`<button role="menuitemradio" data-favorite-source="${h(item.id)}" aria-checked="${filter===item.id}">${stationGlyph("check")}<span>${h(item.name)}</span></button>`).join("")}</div>
  </details></div>`;
  const bar=`<div class="favorites-bar"><div class="section-tabs" role="group" aria-label="${h(t("Favorites"))}">
   ${tabs.map(({id,glyph,label,count})=>
    `<button data-view="${id}" aria-pressed="${view===id}">${stationGlyph(glyph)}${t(label)}<small>${count}</small></button>`).join("")}
  </div>${view==="favorites"?picker:""}</div>`;
  if(view==="favorites:playlists"){
   if(!playlistCount){
    if(context.playlistStatus==="loading")return bar+`<p class="muted" role="status">${t("Fetching your music…")}</p>`;
    if(context.playlistStatus==="failed")return bar+emptyPanel("server","Server unavailable","Try another search or connect another music source.");
    return bar+emptyPanel(activeTab.glyph,"No favorites yet","Browse your own collection");
   }
   return bar+playlistResults(context,()=>defaultAlbum,artworkMode()?undefined:playlistList,false,isSavedPlaylist);
  }
  if(view==="favorites:podcasts"){
   const saved=favoriteShows.filter(p=>!search||matches(p.title)||matches(p.author));
   if(saved.length||shownSongs.length){
    const group=(title:string,count:number,body:string)=>count?`<section><div class="section-title"><h2>${t(title)} <small>${count}</small></h2></div>${body}</section>`:"";
    return bar+`<div class="favorite-shows">
     ${group("My podcasts",saved.length,saved.length?podcastShows(saved):"")}
     ${group("Episodes",shownSongs.length,shownSongs.length?songTable(shownSongs):"")}
    </div>`;
   }
  }
  if(!shownSongs.length){
   const filtered=search||ratings.size||view==="favorites"&&filter!=="all";
   return bar+emptyPanel(activeTab.glyph,filtered?"No results":"No favorites yet",
    filtered?"":radio?"My favorite radio":"Browse your own collection");
  }
  if(view==="favorites:albums"){
   const albums=uniqueAlbums(shownSongs);
   collectionOrder=albums.map(albumID);
   return bar+(artworkMode()?`<div class="album-grid">${continuous(albums,albumCard)}</div>`:albumList(albums));
  }
  if(view==="favorites:artists")return bar+artistCards(shownSongs);
  if(view==="favorites:composers")return bar+composerCards();
  if(view==="favorites:genres")return bar+genreContent();
  return bar+songTable(shownSongs);
 }

 function content(keepRules=false): string {
  if(view==="playing-queue"&&!globalSearch())return "";
  if(isRadioView(view)&&!search)return radioContent(context,songTable,{artwork:artworkMode()});
  if(view==="settings"&&!search)return settings();
  if(view==="podcasts"&&!globalSearch())return podcastDirectory(context,podcastShows);
  if(view.startsWith("podcast:")&&!globalSearch()){
   const show=context.activePodcast;
   const heading=podcastHeading(context,show?collectionHeart("podcast",show.id,favoriteShows.some(p=>sameShow(p,show))):"");
   if(busy)return heading+`<p class="muted" role="status">${t("Loading…")}</p>`;
   if(error)return heading+emptyPanel("podcast","Server unavailable",{error},`<button class="button" data-action="refresh">${t("Retry")}</button>`);
   if(!shownSongs.length)return heading+emptyPanel("podcast","No episodes yet");
   return heading+songTable(shownSongs);
  }
  if(busy)return `<div class="page-heading"><p class="eyebrow">DS / AUDIO</p><h1>${h(title())}</h1></div><div class="loading-grid" role="status" aria-label="${h(t("Fetching your music…"))}">${Array(8).fill('<div class="skeleton"></div>').join("")}</div>`;
  if(error)return emptyPanel("wifi-off","Unable to load music",{error},`<button class="button primary" data-action="refresh">${t("Retry")}</button>`);
  if(!globalSearch()&&isFavorites)return favoritesPage();
  if(!globalSearch()&&(view==="history"||view==="history:queues"))return historyContent();
  if(ratings.size&&!shownSongs.length)return noRatingMatches();
  if(globalSearch())return searchResults();
  if(view==="mix:favorites")return shownSongs.length?songTable(shownSongs):
   emptyPanel("heart",search?"No results":"No favorites yet",search?"":"Browse your own collection");
  if(view==="advanced")return searchPanel(context,keepRules)+(shownSongs.length?songTable(shownSongs):emptyPanel("search","No matching tracks"));
  if(family||view==="genres")return genreContent(family);
  if(ratings.size&&view==="library"&&!search)return libraryControls()+songTable(shownSongs);
  if(view==="local")return localMusic();
  if(view==="server"&&!shownSongs.length)return emptyPanel("server","No matching tracks");
  if(isFolder(view))return folderContent();
  if(view==="mixes")return mixesContent();
  if(view==="statistics")return statisticsContent();
  if(view==="duplicates"){
   return shownSongs.length?`${infoNote(duplicateHint)}${libraryControls()}${songTable(shownSongs)}`:
    emptyPanel("copy","No duplicate candidates",duplicateHint);
  }

  if(view==="composers")return shownSongs.length?composerCards():emptyPanel("pencil","No matching tracks");

  if(view==="playlists"){
   if(!search&&!state.playlists.length&&!serverPlaylists.length&&context.playlistStatus==="ready")
    return emptyPanel("list-music","No playlists yet","Add tracks from your library.");
   return playlistPage(context,()=>defaultAlbum,artworkMode()?undefined:playlistList);
  }
  if(!shownSongs.length&&!search&&view.startsWith("playlist:")&&!state.playlists.find(item=>item.id===view.slice(9))?.smart)return emptyPanel("list-music","This playlist is empty","Add tracks from your library.",
   `<button class="button primary" data-action="edit-playlist">${stationGlyph("pencil")}${t("Edit")}</button><button class="button" data-action="export-playlist">${t("Export playlist")}</button><button class="button" data-action="delete-playlist">${t("Remove")}</button>`);
  if(!shownSongs.length&&!search&&view==="downloads")return emptyPanel("download","No downloads yet","Download tracks from the track menu to listen offline.",
   `<button class="button" data-view="songs">${t("Browse your own collection")}</button>`);
  if(!shownSongs.length&&view==="shared")return emptyPanel("shared","No shared songs yet","Songs shared from Audio Station will appear here.");
  if(!shownSongs.length&&view.startsWith("server-playlist:"))return emptyPanel("server","This server playlist is empty","Tracks added in Audio Station will appear here.");
  if(!shownSongs.length&&view.startsWith("playlist:")&&state.playlists.find(item=>item.id===view.slice(9))?.smart)return emptyPanel("sparkles","No matching tracks","Adjust the rules to include more tracks.",
   `<button class="button primary" data-action="edit-smart-playlist">${t("Edit smart playlist")}</button><button class="button" data-action="export-playlist">${t("Export playlist")}</button><button class="button" data-action="delete-playlist">${t("Remove")}</button>`);
  if(!shownSongs.length&&view.startsWith("mix:")){
   const mix=builtInMixes.find(([id])=>view==="mix:"+id);
   const glyph=view==="mix:added"?"added":mix?.[3]||"list-music";
   const hint=view==="mix:rated"?"Rate tracks four stars or higher to build this mix.":
    view==="mix:recent"||view==="mix:frequent"?"Play some music to build this mix.":
    view==="mix:releases"?"Tracks released this year and last year.":view==="mix:downloaded"?"No downloads yet":view==="mix:random"?"Add tracks from your library.":"No recent additions with a known date.";
   return emptyPanel(glyph,"No matching tracks",hint,`<button class="button" data-view="mixes">${t("Back to mixes")}</button>`);
  }
  if(!shownSongs.length){
   const radio=libraryDashboard()&&homeVisible(state.settings,"stations")&&favoriteSongs().some(s=>s.profileID==="radio")
    ?`<div class="library-home"><div class="home-row">${stationBlock(readHome(state.settings).blocks.stations,false)}</div></div>`:"";
   const glyph=search?"search":view==="artists"?"mic-2":"disc-3";
   return radio+emptyPanel(glyph,search?"No results":"No music yet",
    search?"Try another search or connect another music source.":"Connect your server or import a music folder to get started.",
    `<button class="button primary" data-action="server">${stationGlyph("plus")}${t("Connect a server")}</button><button class="button" data-action="import">${stationGlyph("folders")}${t("Import music")}</button><button class="button" data-action="import-files">${stationGlyph("music-2")}${t("Import audio files")}</button>`);
  }
  if(view==="mix:random"||view==="mix:added"||view==="mix:releases")return songTable(shownSongs);
  const albums=uniqueAlbums(shownSongs);
  if(view==="albums"||view.startsWith("artist:"))collectionOrder=albums.map(albumID);
  if(view==="library"&&!search)return libraryHome(albums);
  if(view==="albums")return `<div class="page-heading"><p class="eyebrow">${t("Browse by album")}</p><h1>${t("Albums")} <small>${albums.length}</small></h1></div>${artworkMode()?`${libraryControls()}<div class="album-grid">${continuous(albums,albumCard)}</div>`:albumList(albums)}`;
  if(view==="artists")return artistCards(shownSongs);
  if(view.startsWith("album:")||view.startsWith("artist:"))return `${collectionHeader(title,albumCard,detailCover)}${libraryControls()}${songTable(shownSongs)}`;
  return `<div class="page-heading"><p class="eyebrow">${t("Browse your own collection")}</p><h1>${h(title())} <small>${shownSongs.length}</small></h1><div class="actions"><button class="button primary" data-action="play-all">${icon("play")}${t("Play all")}</button><button class="button" data-action="shuffle-all">${icon("shuffle")}${t("Shuffle")}</button>${selected.size?`<button class="button" data-action="add-selected">${icon("list-plus")}${t("Add selected to playlist")} (${selected.size})</button>`:""}${view==="history"?`<button class="button" data-action="clear-history">${t("Clear history")}</button>`:""}${view.startsWith("playlist:")?`${state.playlists.find(item=>item.id===view.slice(9))?.smart?"":`<button class="button" data-action="edit-playlist">${stationGlyph("pencil")}${t("Edit")}</button>`}<button class="button" data-action="export-playlist">${icon("export")}${t("Export playlist")}</button>${state.playlists.find(item=>item.id===view.slice(9))?.smart?`<button class="button" data-action="edit-smart-playlist">${icon("sparkles")}${t("Edit smart playlist")}</button>`:""}<button class="button" data-action="delete-playlist">${icon("trash-2")}${t("Remove")}</button>`:""}</div></div>${libraryControls()}${songTable(shownSongs)}`;
 }

 function stationBlock(b:Block,preview:boolean){
  return `<section class="home-block" data-home-id="stations" data-size="${b.size}" ${b.detail?"":"data-simple"} style="grid-column:span 12">${homeRadio(context,b,preview)}</section>`;
 }
 function homePreview(b:Block){
  if(b.id==="stations")return stationBlock(b,true);
  if(!featuredSong())return emptyPanel("music-2","No results");
  const albums=["albums","pins","recent"].includes(b.id)?uniqueAlbums(shownSongs):[];
  return libraryHome(albums,b);
 }

 function libraryHome(albums: Song[],preview?:Block): string {
  const layout=readHome(state.settings);
  const song=featuredSong();
  if(!preview&&layout.rows.some(row=>row.some(c=>c.id==="albums")))collectionOrder=albums.map(albumID);
  return homeContent(context,layout,albums,song,{
   albumCard,albumTable:n=>albumList(albums,0,n),songTable,lines:linkedLines(song,"session")
  },preview);
 }

 function coverPlay(label:string,active:boolean,action=""){
  const control=context.playbackControl(active),title=h(t(control.label)+" · "+label);
  return `<button type="button" class="cover-play" data-cover-label="${h(label)}" ${action} aria-label="${title}" title="${title}">${trackControlIcon(control)}</button>`;
 }

 function albumActions(song:Song){
  const liked=favoriteAlbums.has(albumID(song)),artist=song.albumArtist||song.artist;
  const label=h(t(liked?"Remove from favorites":"Add to favorites"));
  return `<div class="song-actions">
   ${!showCoverHearts?"":`<button class="icon-button" data-album-command="favorite" aria-pressed="${liked}" aria-label="${label}" title="${label}">${icon("heart")}</button>`}
   <details class="track-menu"><summary aria-label="${h(t("More actions"))}">${icon("ellipsis")}</summary><div>
    <button data-album-command="next">${t("Play next")}</button>
    <button data-album-command="last">${t("Add to queue")}</button>
    <button data-album-command="playlist">${t("Add to playlist")}</button>
    <hr>
    ${artist?`<button data-view="artist:${h(artist)}">${t("Go to artist")}</button>`:""}
    <button data-album-command="favorite">${label}</button>
    <hr><button data-album-command="info">${t("Album information")}</button>
    ${song.profileID==="local"?"":`<button data-album-command="download">${t("Download")}</button>`}
   </div></details>
  </div>`;
 }

 function detailCover(album:Song){
  const id=albumID(album),active=context.isCurrentAlbum(id);
  return `<div class="artwork-tile detail-cover" data-cover-album="${h(id)}">
   ${catalogImage(album)}
   <div class="tile-overlay">${albumActions(album)}${coverPlay(album.album||album.title,active,'data-album-command="play"')}</div>
  </div>`;
 }

 function artworkTile(action:string,label:string,tip:string,art:string,caption:string,style="",album?:Song,actions=""){
  const id=album&&albumID(album);
  const active=!!id&&context.isCurrentAlbum(id);
  return `<div class="artwork-tile${active?" playing":""}" ${id?`data-cover-album="${h(id)}"`:""}>
   <button class="album-card ${style}" ${action} title="${h(tip)}"><div class="album-cover">${art}</div>${caption}</button>
   <div class="tile-overlay">${album?albumActions(album):actions}${coverPlay(label,active,album?'data-album-command="play"':"")}</div>
  </div>`;
 }

 function playbackSlot(label:string,action:string,active:boolean){
  const control=context.playbackControl(active);
  return `<div role="gridcell" class="station-control-slot${control.loading?" loading":""}">
    ${showSelectionMarks?selectionMark:""}${active&&!control.loading?playingMeter:""}
    <button class="station-track-play" ${action} aria-label="${h(t(control.label)+" · "+label)}">${trackControlIcon(control)}</button>
   </div>`;
 }

 function trackControls(song:Song,index:number,tiles:boolean,flags:ReturnType<typeof trackColumns.leading>):string {
  const active=context.isCurrentTrack(song);
  const number=albumPage&&song.trackNumber||index+1;
  if(tiles)return `<div class="tile-overlay">${coverPlay(song.title,active,`data-play="${h(song.id)}"`)}</div>`;
  const control=playbackSlot(song.title,`data-play="${h(song.id)}"`,active);
  return (flags.playback?control:"")+(flags.index?`<span role="gridcell" class="station-index">${number}</span>`:"");
 }

 function favoriteButton(song:Song,mode:"compact"|"menu"|"cover"|"tile"):string {
  const active=state.favorites.includes(song.id);
  if(mode==="cover")return coverFavorite(`<img class="now-cover" src="${h(cover(song))}" data-cover="${h(song.album)}" alt="" draggable="false">`,
   `data-favorite="${h(song.id)}"`,active);
  const label=h(t(active?"Remove from favorites":"Add to favorites"));
  if(inFavorites&&mode==="menu")return `<button type="button" data-favorite="${h(song.id)}">${label}</button>`;
  if(mode==="tile")return `<button type="button" class="icon-button" title="${label}" data-favorite="${h(song.id)}" aria-pressed="${active}" aria-label="${label}">${icon("heart")}</button>`;
  const compact=mode==="compact";
  const classes=compact?`icon-button ${["radio","podcast"].includes(song.profileID)?"station-heart":""} ${active?"hearted":""}`:"";
  return `<button type="button" class="${classes}" data-favorite="${h(song.id)}" aria-pressed="${active}" aria-label="${label}">${icon("heart")}${compact?"":label}</button>`;
 }

 function songTable(list: Song[],folders:Child[]=[]): string {
  const editable=!globalSearch()&&!ratings.size&&view.startsWith("playlist:")&&!state.playlists.find(item=>item.id===view.slice(9))?.smart;
  const tiles=artworkMode()&&!libraryDashboard();
  const radio=!globalSearch()&&(isRadioView(view)||view==="favorites:radio");
  const shout=radio&&view==="radio";
  const statistics=view==="statistics"&&!globalSearch();
  const episodes=view.startsWith("podcast:")&&!globalSearch();
  const episodeHearts=episodes||view==="favorites:podcasts"&&!globalSearch();
  const published=episodeHearts?new Intl.DateTimeFormat(getLanguage(),{dateStyle:"medium"}):null;
  const columns=episodes?episodeColumns:episodeHearts?favoriteEpisodeColumns:statistics?statsColumns:shout?shoutColumns:radio&&view==="favorites:radio"?favoriteRadioColumns:radio?radioColumns:trackColumns;
  const peak=statistics?list.reduce((max,s)=>Math.max(max,state.stats[s.id].playCount),1):1;
  const date=statistics?lastPlayCell():null;
  const scope=layoutKey()||view.split(":")[0];
  const flags=columns.leading(scope);
  const visible=tiles?["title" as const]:columns.columns();
  const cell=(song:Song,key:typeof visible[number])=>{
   if(key==="publishedAt")return `<span class="track-value">${song.publishedAt?published!.format(song.publishedAt):"—"}</span>`;
   if(key==="playCount")return playMeter(state.stats[song.id].playCount,peak);
   if(key==="lastPlayed")return date!(state.stats[song.id].lastPlayed);
   return trackCell(song,key,tiles);
  };
  const custom=radio||customTrackOrder();
  const sort=statistics&&customSort.key==="default"?{key:"playCount",descending:true}
    :statistics||custom?customSort
    :view==="advanced"&&!globalSearch()?{key:context.advanced.sort,descending:context.advanced.descending}
    :{key:state.settings[context.libraryPreference("librarySort")],descending:state.settings[context.libraryPreference("sortDescending")]==="true"};
  const headerRow=tiles?"":columns.header(sort.key,sort.descending,scope);
  const largest=albumPage?list.reduce((max,song)=>Math.max(max,song.trackNumber||0),list.length):list.length+folders.length;
  const indexWidth=Math.max(32,10+String(largest).length*8);
  const playing=queue[current];
  const rows=folders.length?[...folders,...list]:list;
  const playingIndex=playing?(list[current]?.id===playing.id?current:list.findIndex(song=>song.id===playing.id)):-1;
  return `<div role="grid" aria-multiselectable="true" data-column-scope="${h(scope)}" data-track-count="${list.length}" data-playing-index="${playingIndex<0?-1:playingIndex+folders.length}" class="song-table ${tiles?"track-tiles":"track-list"} ${editable?"editable-playlist":""}" data-columns="${columns.kind}" style="--columns:${columns.grid(scope)};--index-width:${indexWidth}px">${headerRow}${continuous<Song|Child>(rows,(song,index)=>{
    if(!("profileID" in song))return folderButton(song,{column:Math.max(0,visible.indexOf("title"))+1,index,flags});
    return `
    <div role="row" aria-selected="${selected.has(song.id)}" class="song-row ${tiles?"artwork-tile":""} ${context.needsServer(song)?"needs-server":""} ${context.isCurrentTrack(song)?"playing":""}" data-song-id="${h(song.id)}" ${editable?'data-reorderable="true"':""}>${trackControls(song,index,tiles,flags)}${visible.map(k=>cell(song,k)).join("")}
    <div class="song-actions">
    ${editable?`<button class="icon-button reorder-handle" data-reorder aria-label="${h(t("Reorder"))}">${icon("grip-vertical")}</button>`:""}
    ${(tiles?showCoverHearts:!inFavorites&&(radio||episodeHearts))?favoriteButton(song,tiles?"tile":"compact"):""}
    <details class="track-menu"><summary aria-label="${h(t("More actions"))}">${icon("ellipsis")}</summary><div>
    ${inFavorites||!tiles&&!radio?favoriteButton(song,"menu"):""}
    ${view==="favorites:radio"&&!globalSearch()?"":`<button data-queue="${h(song.id)}">${icon("list-start")}${t("Play next")}</button>
    <button data-queue-last="${h(song.id)}">${icon("list-end")}${t("Add to queue")}</button>`}
    <button data-add="${h(song.id)}">${icon("list-plus")}${t("Add to playlist")}</button>
    ${tiles?"<hr>":""}${song.profileID==="radio"?stationRowMenu(context,song):`${song.profileID==="podcast"?"":`<button data-go-song="${h(song.id)}">${icon("music-2")}${t(song.album?"Show song in album":"Show song in library")}</button>
    <button data-view="album:${h(albumID(song))}" data-song-source="${h(song.profileID)}" ${song.album?"":"disabled"}>${icon("disc-3")}${t("Go to album")}</button>`}<button data-view="artist:${h(song.artist)}" data-song-source="${h(song.profileID)}" ${!song.artist||["radio","podcast"].includes(song.profileID)?"disabled":""}>${icon("mic")}${t("Go to artist")}</button>${tiles&&!inFavorites?favoriteButton(song,"menu")+"<hr>":""}<button data-info="${h(song.id)}">${icon("info")}${t("Song information")}</button>`}
    ${song.profileID==="local"?`<button data-reveal="${h(song.id)}">${icon("folder-open")}${t("Show in file manager")}</button><button data-remove-local="${h(song.id)}">${icon("list-minus")}${t("Remove from library")}</button>`:""}
    ${view==="downloads"?`<button data-reveal-download="${h(song.id)}">${icon("folder-open")}${t("Show in file manager")}</button><button data-remove-download="${h(song.id)}">${icon("trash-2")}${t("Remove download")}</button>`:!["local","radio"].includes(song.profileID)?`<button data-download="${h(song.id)}" ${cachedSongs.some(item=>item.id===song.id)||activeDownload===song.id||downloadJobs.includes(song.id)?"disabled":""}>${icon("download")}${t(cachedSongs.some(item=>item.id===song.id)?"Downloaded":activeDownload===song.id||downloadJobs.includes(song.id)?"Downloading…":"Download")}</button>`:""}
    ${editable?`<button data-playlist-remove="${h(song.id)}">${icon("list-minus")}${t("Remove from playlist")}</button>`:""}
    </div></details></div></div>`;})}</div>`;
 }

 const standardLayout=JSON.stringify(preset("standard"));
 function linkedLines(song:Song,area:"session"|"queue"|"current"){
  let layout=trackLayout(state.settings);
  const setting=state.settings.trackDisplay;
  if(area!=="session"&&(!setting||setting==="standard"||setting===standardLayout)){
   const album={...part("album","disc"),before:" " as const};
   const year={...part("year","calendar"),frame:"" as const};
   const details=layout[1].some(p=>p.field==="year")?[album,year]:[album];
   layout=area==="current"
    ?[[part("title")],[part("artist","mic"),...details]]
    :[[part("artist"),part("title")],details];
  }
  return trackLines(song,layout,h,icon,(field,html,label)=>{
   if(["radio","podcast"].includes(song.profileID)||!["artist","albumArtist","album"].includes(field))return html;
   const kind=field==="album"?"album":"artist";
   const target=field==="album"?"album:"+albumID(song):"artist:"+(field==="albumArtist"?song.albumArtist:song.artist?.trim()||song.albumArtist);
   return `<button type="button" class="${area==="session"?"session":"queue"}-${kind}" data-view="${h(target)}" data-song-source="${h(song.profileID)}" title="${h(label)}">${html}</button>`;
  });
 }

 function queueAlbum(song:Song,content?:string){
  if(!song.album||["radio","podcast"].includes(song.profileID))return content??h(song.album);
  return `<button class="queue-album${content?"":" scroll-label"}" data-view="album:track:${h(song.id)}" data-song-source="${h(song.profileID)}" title="${h(song.album)}">${content??`<i>${h(song.album)}</i>`}</button>`;
 }

 function queueDetails(song:Song){
  const music=!["radio","podcast"].includes(song.profileID);
  const {artist}=trackCaption(song,state.settings);
  const year=song.year?String(song.year):"";
  const signal=signalRows(song,h);
  const field=(glyph:string,label:string,value:string,body?:string)=>
   `<div class="queue-field" title="${h(t(label)+" · "+value)}">${icon(glyph)}${body||`<span>${h(value||"—")}</span>`}</div>`;
  const info=h(t("Song information"));
  return `<div class="queue-meta">
   ${visualizationControls(state.settings,icon)}
   ${field("music","Title",song.title,`<div class="queue-title scroll-label"><strong>${h(song.title)}</strong></div>`)}
   ${artist?field("mic","Artist",artist,music?`<button class="queue-album scroll-label" data-song-source="${h(song.profileID)}" data-view="artist:${h(artist)}"><i>${h(artist)}</i></button>`:""):""}
   ${song.album?field("disc-3","Album",song.album,queueAlbum(song)):""}
   ${year?field("calendar-days","Year",year):""}
   ${song.genre?field("tag","Genre",song.genre):""}
   <div class="np-signal" ${signal.some(Boolean)?"":"hidden"} aria-label="${h(t("Signal details"))}">
    ${signal.map((value,i)=>`<div class="queue-field" ${value?"":"hidden"}>${icon(i?"activity":"file-audio")}<span class="signal-data">${value}</span></div>`).join("")}
   </div>
   <button class="queue-info" data-action="queue-info">${icon("info")}${info}</button>
  </div>`;
 }

 function queueArt(){
  const song=queue[current];
  const src=song?context.cover(song):defaultAlbum;
  const image=`<img src="${h(src)}" data-cover="" alt="${h(song?.album||"")}" />`;
  return song?queueAlbum(song,image)+queueDetails(song):image;
 }

 function queueSummary(){
  if(!queue.length)return "";
  const partial=queue.some(song=>!(song.duration>0));
  const length=queue.some(song=>song.duration>0)?(partial?"≥ ":"")+collectionDuration(queue):"";
  return `${context.queueTitle||t("Queue")} · ${Math.max(0,current+1).toLocaleString()} / ${queue.length.toLocaleString()}${length?" · "+length:""}`;
 }

 function playingQueueList(){
  const visible=queueColumns.columns(),flags=queueColumns.leading("queue");
  function queueRow(song:Song,i:number){
   // Queue positions distinguish repeated tracks even when the viewport is recycled.
   const active=context.isCurrentQueueRow(i);
   const grip=`<span class="queue-grip" title="${h(t("Reorder"))}" aria-hidden="true">${icon("grip-vertical")}</span>`;
   const remove=`<div class="queue-actions"><button class="icon-button" data-queue-edit="remove" data-index="${i}" aria-label="${h(t("Remove from queue"))}">${icon("x")}</button></div>`;
   const past=!active&&context.beforeCurrent(i);
   const classes=`queue-row ${context.needsServer(song)?"needs-server":""} ${active?"current playing":past?"past":""}`;
   if(!queueOpen){
    const cell=(key:typeof visible[number])=>key==="title"
     ?`<div class="song-info" title="${h(song.title)}">${trackCover(song,catalogImage(song))}<strong class="queue-track">${h(song.title)}</strong></div>`
     :trackCell(song,key,false);
    return `<div role="row" class="song-row ${classes}" data-queue-row="${i}">${grip}
     ${flags.playback?playbackSlot(song.title,`data-queue-index="${i}"`,active):""}
     ${flags.index?`<span class="station-index">${i+1}</span>`:""}
     ${visible.map(cell).join("")}${remove}</div>`;
   }
   const caption=linkedLines(song,active?"current":"queue");
   const entry=`<div class="queue-entry">${context.queueItem(song,i)}<span class="queue-copy"><strong class="queue-track track-line scroll-label" title="${h(caption.first.text)}"><i>${caption.first.html}</i></strong>
    ${caption.second.text?`<small class="track-line scroll-label" title="${h(caption.second.text)}"><i>${caption.second.html}</i></small>`:""}</span></div>`;
   if(active){
    const control=context.playbackControl();
    return `<div class="${classes} np-card" data-queue-row="${i}">
     <canvas class="np-backdrop" aria-hidden="true"></canvas>
     ${entry}<div class="np-transport">
      <button type="button" data-action="previous" aria-label="${h(t("Previous track"))}">${icon("skip-back")}</button>
      <button type="button" class="np-toggle" data-queue-index="${i}" aria-label="${h(t(control.label))}">${trackControlIcon(control)}</button>
      <button type="button" data-action="next" aria-label="${h(t("Next track"))}">${icon("skip-forward")}</button>
     </div>
     ${song.profileID==="radio"?`<small>${t("Live")}</small>`:`<div class="np-progress">
      <span class="np-elapsed"></span><div class="np-timeline">
       <input type="range" min="0" step="0.1" aria-label="${h(t("Playback position"))}">
      </div><span class="np-remaining"></span>
     </div>`}
    </div>`;
   }
   return `<div class="${classes}" data-queue-row="${i}">${grip}${entry}
    <time>${song.duration>0?duration(song.duration):"—"}</time>
    <button class="icon-button np-menu" aria-label="${h(t("More actions")+" · "+song.title)}">${icon("ellipsis")}</button></div>`;
  }
  if(!queue.length)return `<div class="queue-list" tabindex="-1">${emptyPanel("playing-queue","Queue is empty","Add tracks from your library.")}</div>`;
  if(queueOpen){
   const group=(from:number,to:number)=>{
    const items=queue.slice(from,to);
    const length=queueLength(queueTime(items,-1));
    const rows=continuous(items,(song,i)=>queueRow(song,i+from));
    return {length:length==="—"?"":length,rows:`<div data-queue-start="${from}">${rows}</div>`};
   };
   const past=current>0?group(0,current):null;
   const next=group(Math.max(0,current+1),queue.length);
   const count=Math.max(0,queue.length-current-1);
   return `<div class="queue-list np-list" tabindex="-1">
    ${past?`<details class="np-history" ${context.queueHistoryOpen?"open":""}><summary>${t("Previously played")}${icon("chevron-right")}<small>${countLabel(current,"Tracks")}${past.length?" · "+past.length:""}</small></summary>${past.rows}</details>`:""}
    ${queue[current]?`<h3>${t("Now playing")}</h3>${queueRow(queue[current],current)}`:""}
    <h3>${t("Up next")}<small>${countLabel(count,"Tracks")}${next.length?" · "+next.length:""}</small></h3>${next.rows}
   </div>`;
  }
  const rows=continuous(queue,queueRow);
  const width=Math.max(32,10+String(queue.length).length*8);
  return `<div class="track-list" role="grid" data-columns="queue" data-column-scope="queue" style="--columns:${queueColumns.grid("queue")};--index-width:${width}px">${queueColumns.header("",false,"queue")}${rows}</div>`;
 }

 function sidePanel(): string {
  const findButton=(label:string,glyph:string,disabled=false)=>
   `<button type="button" class="icon-button" aria-label="${h(t(label))}" title="${h(t(label))}" ${disabled?"disabled":""}>${icon(glyph)}</button>`;
  const label=h(t("Find in queue"));
  return `<aside class="detail-panel queue-panel">
   ${queueOpen&&queue.length?`<div class="queue-art">${queueArt()}</div>`:""}
   <div class="queue-head">
    <div class="queue-summary"><p>${h(queueSummary())}</p>
     ${queue.length?`<span class="queue-remaining">${t("Time left")} <time></time></span>`:""}
    </div>
    <div class="queue-find" role="search" hidden>
     ${icon("search")}<input type="search" autocomplete="off" aria-label="${label}" placeholder="${label}">
     <output aria-live="polite"></output>
     ${findButton("Previous match","chevron-up",true)}${findButton("Next match","chevron-down",true)}${findButton("Close","x")}
    </div>
   </div>
   ${playingQueueList()}
  </aside>`;
 }

 function panelIcon(name:string){return stationGlyph(name)||icon(name);}

 function queueList(queues:typeof state.queueHistory){
  return catalog("queues",queues.map(q=>({
   label:t("Restore queue")+" · "+q.title,action:`data-restore-queue="${h(q.id)}"`,image:icon("list-music"),
   values:{name:q.title,date:q.createdAt,tracks:q.trackCount??q.songs.length,duration:q.duration??totals(q.songs).duration},
   trailing:`<button class="icon-button" data-delete-queue="${h(q.id)}" aria-label="${h(t("Remove queue history"))}">${icon("x")}</button>`
  })),h);
 }

 function searchBox() {
  if(radioView||podcastView){
   const q=context.radioQuery;
   const browser=radioView&&q.source==="browser",shout=radioView&&q.source==="SHOUTcast";
   const label=h(t(podcastView?"Search podcasts":shout?"Search on SHOUTcast":"Search Stations"));
   const value=podcastView?(podcastsPage&&context.podcastBrowser.mode==="explore"?context.podcastBrowser.keyword:""):browser?(q.draft||q.filters)?.name:q.keyword;
   // Radio Browser combines the sidebar query with its directory filters in a single form.
   const owner=browser?'form="directory-search"':"";
   const field=`<button type="submit" ${owner} aria-label="${label}">${icon("search")}</button>
    <input type="search" ${owner} name="${browser?"sidebar-station":"keyword"}" value="${h(value)}" placeholder="${label}" aria-label="${label}" autocomplete="off" ${shout?'minlength="3"':podcastView?"required":""}>`;
   return `<div class="catalog-search">${browser?`<div class="search-field">${field}</div>`:
    `<form class="search-field" id="${podcastView?"online-search":"station-radio-search"}" role="search">${field}</form>`}</div>`;
  }
  const label=t(searchFields[searchScope]);
  const advanced=`data-action="advanced-search" title="${h(t("Advanced search"))}"`;
  const scope=`<details class="track-menu station-search">
   <summary title="${h(t("Search scope"))}" aria-label="${h(t("Search scope"))}">${icon("search")}</summary>
   <div role="menu">${Object.entries(searchFields).map(([id,name])=>`${id==="playlist"?"<hr>":""}<button type="button" role="menuitemradio" aria-checked="${id===searchScope}" data-scope="${id}" ${id==="page"&&view==="settings"?"disabled":""}><span class="station-check"></span>${t(name)}</button>`).join("")}
    <hr><button type="button" role="menuitem" ${advanced}>${icon("sliders-horizontal")}${t("Advanced search")}</button></div>
  </details>`;
  return `<div class="catalog-search"><div class="search-field">${scope}
  <input id="search" aria-label="${h(t("Search your library"))}" type="search" value="${h(search)}" placeholder="${h(searchScope==="library"?t("Search"):label)}" autocomplete="off">
  <button type="button" ${advanced} aria-label="${h(t("Advanced search"))}">${icon("sliders-horizontal")}</button>
  </div>
  ${searchScope!=="library"?`<button data-action="clear-scope" ${search?"":"hidden"}>${h(label)} ${icon("x")}</button>`:""}</div>`;
 }

 function layoutPicker() {
  if(!layoutKey()||(libraryDashboard()&&!homeVisible(state.settings,"albums")))return "";
  const modes=[["list","List","list"],["artwork","Icons","grid-2x2"]] as const;
  const current=artworkMode()?"artwork":"list";
  return `<div class="layout-picker">${modes.map(([mode,label,glyph])=>{
   const name=h(t(label));
   return `<button data-layout="${mode}" aria-pressed="${current===mode}" title="${name}" aria-label="${name}">${panelIcon(glyph)}</button>`;
  }).join("")}</div>`;
 }

 function catalogImage(song:Song,artist?:string){
  if(artist)return context.artistImage(song,artist);
  return `<img loading="lazy" src="${h(cover(song))}" data-cover="${h(song.album)}" alt="">`;
 }

 function catalogTarget(view:string){
  return `data-view="${h(view)}"`;
 }

 function totals(items:Song[]){
  const rated=items.map(s=>songRating(s.id)).filter(Boolean);
  const average=rated.length?Math.round(rated.reduce((sum,n)=>sum+n,0)/rated.length):0;
  return {average,tracks:items.length,duration:items.reduce((sum,s)=>sum+(s.duration||0),0)};
 }

 function collectionList(kind:"albums"|"artists"|"composers"|"genres"|"genreArtists"|"genreAlbums",rows:(Entry&{key?:string})[]){
  const key=kind==="genreAlbums"?"albums":kind==="genreArtists"?"artists":kind;
  const currentSong=shownSongs.find(song=>song.id===queue[current]?.id);
  const currentKey=currentSong&&collectionKeys[key](currentSong);
  for(const row of rows){
   const active=row.key!==undefined&&row.key===currentKey;
   row.playing=active;
   if(row.key!==undefined&&inFavorites)row.trailing=groupActions(key,row.key);
   row.control=()=>playbackSlot(row.label,active&&!globalSearch()?'data-action="toggle"':"data-collection-play",active);
  }
  // catalog sorts the array in place. Shift selection must follow this order
  // even when the virtual list has rendered only a fraction of the rows.
  const html=catalog(kind,rows,h);
  collectionOrder=rows.flatMap(row=>row.key===undefined?[]:[row.key]);
  return html;
 }

 function albumList(albums:Song[],start=0,end?:number,prefix="album:",tracks=songs){
  if(!albums.length)return "";
  const grouped=groupSongs(tracks,albumID);
  const rows=albums.map(song=>{
   const id=albumID(song),label=song.album||song.title;
   return {key:id,label,action:catalogTarget(prefix+id),image:()=>groupCover("albums",id,catalogImage(song)),
    values:{album:label,artist:song.albumArtist||song.artist,year:song.year||"",genre:song.genre,...totals(grouped.get(id)||[song])}};
  });
  if(view==="albums"||view==="favorites:albums"||globalSearch())return collectionList("albums",rows);
  return catalog("albums",rows,h,start,end);
 }

 function playlistList(playlists:Playlist[],remote:RemotePlaylist[]){
  const downloads=new Set(cachedSongs.map(s=>s.id));
  const rows:Entry[]=playlists.map(p=>{
   const items=p.smart?(includesSource(p.smart.sourceID,source)?smartSongs(songs,p.smart,state.stats,state.favorites,downloads):undefined):p.songs;
   return {label:p.name,trailing:inFavorites?playlistMenu(false,true):playlistHeart("playlist:"+p.id)+playlistMenu(),action:catalogTarget("playlist:"+p.id),image:p.artwork?`<img src="${h(p.artwork)}" alt="">`:stationGlyph(p.smart?"sparkles":"list-music"),
    values:{name:p.name,type:t(p.smart?"Smart playlist":"Local"),...items&&collectionTotals(items)}};
  });
  for(const p of remote){
   const label=serverPlaylistName(p.name);
   rows.push({label,trailing:inFavorites?playlistMenu(true,true):playlistHeart("server-playlist:"+p.id)+playlistMenu(true),action:catalogTarget("server-playlist:"+p.id),image:icon("server"),
    values:{name:label,type:t("Server"),tracks:p.count}});
  }
  return catalog("playlists",rows,h);
 }

 function collectionTotals(items:Song[]){
  return {...totals(items),albums:new Set(items.map(albumID)).size,artists:new Set(items.map(s=>s.artist).filter(Boolean)).size};
 }

 function composerCards(){
  const tiles=artworkMode();
  const groups=[...groupSongs(shownSongs,collectionKeys.composers)].sort(([a],[b])=>collator.compare(a,b));
  const rows=groups.map(([name,items])=>({
   key:name,label:name||t("Unknown composer"),action:catalogTarget("composer:"+name),
   image:()=>tiles?catalogImage(items[0]):groupCover("composers",name,catalogImage(items[0])),
   values:{composer:name||t("Unknown composer"),...collectionTotals(items)}
  }));
  if(!tiles)return collectionList("composers",rows);
  collectionOrder=rows.map(row=>row.key);
  return `<div class="album-grid">${continuous(rows,row=>groupCard("composers",row.key,
   `<button class="album-card" ${row.action}>${row.image()}<strong>${h(row.label)}</strong>${inFavorites?`<span>${countLabel(row.values.tracks,"Tracks")}</span>`:""}</button>`))}</div>`;
 }

 function artistCards(list:Song[]) {
  const sorted=[...(!globalSearch()&&view==="favorites:artists"?context.favoriteArtistGroups(list):groupSongs(list,collectionKeys.artists))].sort(([a],[b])=>collator.compare(a,b));
  if(view==="artists"||view==="favorites:artists")collectionOrder=sorted.map(([name])=>name);
  if(artworkMode())return `<div class="album-grid">${continuous(sorted,([name,items])=>{
   const card=`<button class="album-card" data-view="artist:${h(name)}">${context.artistImage(items[0],name)}<strong>${h(name||t("Unknown artist"))}</strong><span>${countLabel(items.length,"Tracks")}</span></button>`;
   return groupCard("artists",name,card);
  })}</div>`;
  const rows=sorted.map(([name,items])=>{
   const label=name||t("Unknown artist");
   return {key:name,label,action:catalogTarget("artist:"+name),image:()=>groupCover("artists",name,catalogImage(items[0],name)),
    values:{artist:label,...totals(items),albums:new Set(items.map(albumID)).size}};
  });
  return collectionList("artists",rows);
 }

 function folderButton(child:Child,row?:{column:number;index:number;flags:ReturnType<typeof trackColumns.leading>}){
  const attributes=`data-folder-id="${h(child.id)}" aria-selected="${selectedFolders.has(child.id)}" title="${h(child.name)}"`;
  const image=`<img class="folder-image" draggable="false" src="${row?folderIcon:folderArtwork}" alt="">`;
  if(!row)return `<button class="folder-row" ${attributes}>${image}<strong>${h(child.name)}</strong></button>`;
  const {flags,index,column}=row;
  const playing=queue[current];
  const active=!!playing&&!!child.tracks?.some(({song})=>song.id===playing.id);
  return `<div role="row" class="song-row folder-entry${active?" playing":""}" ${attributes}>
    ${flags.playback?playbackSlot(child.name,active?'data-action="toggle"':"data-folder-play",active):""}
    ${flags.index?`<span class="station-index">${index+1}</span>`:""}
    <div class="folder-open" style="grid-column:${1+Number(flags.playback)+Number(flags.index)} / -1">
      <span class="folder-name" style="grid-column:${column}">${image}${tableLink(h(child.name),"data-open-folder")}</span>
    </div>
   </div>`;
 }

 function folderContent() {
  const path=trail(view),children=directory.children, total=children.length+shownSongs.length;
  const crumbs=[{id:"",name:directory.rootName||t("Folders")},...path].map((part,i)=>`<button data-view="${h(folderView(path.slice(0,i)))}" title="${h(part.name)}">${h(part.name)}</button>`).join(icon("chevron-right"));
  const body=!total?"":artworkMode()
   ?(children.length?`<div class="folders">${continuous(children,child=>folderButton(child))}</div>`:"")+(shownSongs.length?songTable(shownSongs):"")
   :songTable(shownSongs,children);
  return `<div class="folder-path">${path.length?`<button class="icon-button" data-view="${h(folderView(path.slice(0,-1)))}" title="${t("Parent folder")}" aria-label="${t("Parent folder")}">${icon("arrow-up")}</button>`:""}${crumbs}</div>
  ${body}${total?"":emptyPanel("folders","No matching tracks",search?"Try another search or connect another music source.":path.length?"Empty folder":"Folder information is unavailable for this music source.")}`;
 }

 function featuredSong(){
  const song=queue[current];
  return song&&includesSource(song.profileID,source)?song:state.history.find(item=>includesSource(item.profileID,source))||shownSongs[0];
 }

 function libraryCounts(list:Song[]){
  const saved=sourceCounts.get(list);
  if(saved)return saved;
  const counts:Record<string,number>={songs:list.length};
  for(const [section,key] of Object.entries(collectionKeys)){
   const groups=new Set<string>();
   for(const song of list)groups.add(key(song));
   counts[section]=groups.size;
  }
  sourceCounts.set(list,counts);
  return counts;
 }

 function activeSection(id:string){
  const section=fromMixes?"mixes":isFavorites?"favorites":view==="history:queues"?"history":isRadioView(view)?"radio":view.startsWith("server-playlist:")?"playlists":isFolder(view)?"folders":family?"genres":
   view.startsWith("mix:")&&!["mix:random","mix:added"].includes(view)?"mixes":view;
  return !globalSearch()&&(section===id||id.endsWith("s")&&section.startsWith(id.slice(0,-1)+":"));
 }
 function sidebarNavigation(): string {
  const counts:Record<string,number>={...libraryCounts(songs),server:serverSongs.length,local:state.imports.length};
  return sidebarGroups(state,source).map(({label,items})=>{
   const visible=items.filter(item=>state.settings[visibilityKey("sidebar",item.id)]!=="false");
   if(!visible.length)return "";
   const add=visible.some(item=>item.id==="playlists")?[["new-playlist","Playlist"],["new-smart-playlist","Smart playlist"]]:
    visible.some(item=>item.id==="radio")?[["add-user-radio","User-defined radio"],["add-favorite-radio","My favorite radio"]]:[];
   const menu=add.length?`<details class="track-menu group-add">
    <summary title="${h(t(label))}" aria-label="${h(t("Add")+" · "+t(label))}" aria-haspopup="menu">${icon("plus")}</summary>
    <div role="menu">${add.map(([cmd,text])=>`<button role="menuitem" data-action="${cmd}">${t(text)}</button>`).join("")}</div>
   </details>`:"";
   const heading=label!=="Main"?`<div class="nav-group"><span>${t(label)}</span>${menu}</div>`:"";
   return heading+visible.map(item=>{
    const {id}=item,active=activeSection(id);
    const count=id==="favorites"?state.favorites.length+favoriteAlbums.size+favoriteArtists.size+liked.composers.size+liked.genres.size+favoriteShows.length+playlistCount||undefined:id==="playlists"?state.playlists.length+serverPlaylists.length:counts[id];
    return `<button class="nav-item ${active?"selected":""}" data-view="${id}" ${active?'aria-current="page"':""}>
      ${itemIcon(item,icon)}<span>${h(item.text!)}</span>${id==="playlists"?`<small data-playlist-count ${count?"":"hidden"}>${count}</small>`:count!==undefined?`<small>${count}</small>`:""}
     </button>`;
   }).join("");
  }).join("");
 }

 function genreContent(route?:GenreRoute){
  if(!shownSongs.length)return emptyPanel("tags","No matching tracks",route?"":"No genre tags found in this collection.");
  if(route?.album!==undefined){
   if(route.album===null)return libraryControls()+songTable(shownSongs);
   const album=uniqueAlbums(shownSongs)[0],artist=album.albumArtist||album.artist;
   const details=`<section class="genre-release">
    ${detailCover(album)}<strong>${h(album.album||album.title)}</strong>
    ${artist?`<button class="text-link" data-view="artist:${h(artist)}">${h(artist)}</button>`:""}
    ${album.year?`<time>${h(album.year)}</time>`:""}
    <span>${countLabel(shownSongs.length,"Tracks")} · ${collectionDuration(shownSongs)}</span>
   </section>`;
   return details+songTable(shownSongs);
  }
  const kind=!route?"genres":route.artist===undefined?"genreArtists":"genreAlbums";
  const image=kind==="genres"?genreIcon:kind==="genreArtists"?artistIcon:albumIcon;
  const marker=`<img src="${image}" alt="">`;
  const rows:(Entry&{song?:Song;key?:string})[]=[];
  if(route){
   const label=route.artist===undefined?t("All Albums"):t("All Music");
   const destination=route.artist===undefined?genrePath(route.root,null):genrePath(route.root,route.artist,null);
   rows.push({first:true,label,action:catalogTarget(destination),image:marker,values:{title:label,artist:route.artist||undefined}});
  }
  if(route&&route.artist!==undefined){
   const groups=groupSongs(shownSongs,albumID);
   const albums=uniqueAlbums(shownSongs);
   if(!route.artist||!state.settings.artistAlbumYear)albums.sort((a,b)=>(b.year||0)-(a.year||0)||collator.compare(a.album,b.album));
   for(const song of albums){
    const id=albumID(song),label=song.album||song.title;
    rows.push({key:id,label,song,action:catalogTarget(genrePath(route.root,route.artist,id)),image:()=>groupCover("albums",id,marker),
     values:{title:label,artist:song.albumArtist||song.artist,year:song.year||"",genre:song.genre,...totals(groups.get(id)!)}});
   }
  }else{
   const groups=groupSongs(shownSongs,collectionKeys[route?"artists":"genres"]);
   for(const [name,items] of [...groups].sort(([a],[b])=>collator.compare(a,b))){
    const label=name||t(route?"Unknown artist":"Unknown Genre");
    const destination=route?genrePath(route.root,name):"genre:"+name;
    const song=items.find(song=>song.artwork)||items[0];
    rows.push({key:name,label,song,action:catalogTarget(destination),image:()=>route?groupCover("artists",name,catalogImage(song,name)):groupCover("genres",name,marker),
     values:{title:label,...collectionTotals(items)}});
   }
  }
  if(!artworkMode())return collectionList(kind,rows);
  collectionOrder=rows.flatMap(row=>row.key===undefined?[]:[row.key]);

  return `<div class="album-grid genre-grid">${continuous(rows,row=>{
   const subtitle=inFavorites?countLabel(Number(row.values.tracks),"Tracks"):
    kind==="genreAlbums"?[row.values.artist,row.values.year].filter(Boolean).join(" · "):"";
   const tip=[row.label,subtitle].filter(Boolean).join(" · ");
   const art=row.song?catalogImage(row.song,kind==="genreArtists"?row.key:undefined):kind==="genreArtists"?
    `<picture class="all-albums-icon"><source media="(min-resolution: 1.5dppx)" srcset="${artistArtworkRetina}"><img src="${artistArtwork}" alt=""></picture>`:
    `<img src="${albumArtwork}" alt="">`;
   const album=kind==="genreAlbums"?row.song:undefined;
   const active=album&&context.isCurrentAlbum(albumID(album));
   return artworkTile(row.action,row.label,tip,art,
    `<strong>${active?playingMeter:""}${h(row.label)}</strong>${inFavorites||kind==="genreAlbums"?`<span>${h(subtitle)}</span>`:""}`,"",album,
    row.key===undefined||album?"":groupActions(kind==="genres"?"genres":"artists",row.key));
  })}</div>`;
 }

 function heading(){
  if(globalSearch())return h(t("Search results"));
  if(view.startsWith("podcast:"))return h(t("Podcasts"));
  if(view.startsWith("playlist:")||view.startsWith("server-playlist:"))return h(title())+playlistHeart(view);
  if(view.startsWith("artist:")&&view.slice(7))return h(title())+collectionHeart("artist",view.slice(7),favoriteArtists.has(view.slice(7)));
  if(!family)return h(title());
  const path=genreTrail(family);
  return path.map(({view:target,label},index)=>{
   const text=index===path.length-1?`<span title="${h(label)}">${h(label)}</span>`:
    `<button data-view="${h(target)}" title="${h(label)}">${h(label)}</button>`;
   return index?`<span class="genre-step">${icon("chevron-right")}${text}</span>`:text;
  }).join("");
 }

 function albumCard(song:Song):string {
  const name=song.album||song.title,artist=song.albumArtist||song.artist;
  const tip=[name,artist,song.year,song.codec].filter(Boolean).join(" · ");
  const active=context.isCurrentAlbum(albumID(song));
  const title=`<strong>${active?playingMeter:""}${h(name)}</strong>`;
  const caption=inFavorites?`${title}<span>${h([artist,song.year].filter(Boolean).join(" · "))}</span>`:
   `<div class="album-caption">${title}${artist?`<span>${h(artist)}</span>`:""}${song.year&&!globalSearch()?`<time>${h(song.year)}</time>`:""}</div>`;
  return artworkTile(catalogTarget("album:"+albumID(song)),name,tip,catalogImage(song),caption,"music-album",song);
 }

 function trackCell(song:Song,key:Field,tiles:boolean):string {
  const filename=isFolder(view)&&!globalSearch()?directory.names.get(song.id):"";
  if(song.profileID==="radio"&&key==="title"){
   let host="";
   try{host=new URL(song.path||"").hostname;}catch{}
   const image=view==="radio"?broadcastRadio:song.artwork?`<img loading="lazy" src="${h(cover(song))}" data-cover="${h(song.title)}" alt="">`:view==="favorites:radio"?stationGlyph("radio"):icon("radio");
   if(tiles)return `<button class="song-info station-tile" data-track-tile title="${h(song.title)}">
    <span class="station-art">${image}</span><span><strong>${context.isCurrentTrack(song)?playingMeter:""}${h(song.title)}</strong><small>${h(song.artist||song.codec||host)}</small></span></button>`;
   return `<button class="song-info station-name" data-play="${h(song.id)}" title="${h(song.title)} · ${h(host)}">${image}<strong>${h(song.title)}</strong>${view!=="radio"&&view!=="favorites:radio"&&host&&host!=="yp.shoutcast.com"?`<span>${h(host)}</span>`:""}</button>`;
  }
  const music=song.profileID!=="radio"&&song.profileID!=="podcast";
  if(key==="title"){
   const title=h(filename||song.title);
   const image=`<img loading="lazy" src="${h(cover(song))}" data-cover="${h(song.album)}" alt="">`;
   if(tiles)return `<button class="song-info" data-track-tile title="${title}">${image}<span><strong>${context.isCurrentTrack(song)?playingMeter:""}${title}</strong><small>${h(song.artist)}</small></span></button>`;
   if(view.startsWith("podcast:")&&!globalSearch())return `<button class="song-info" data-play="${h(song.id)}" title="${title}"><strong>${title}</strong></button>`;
   if(!music)return `<button class="song-info" data-play="${h(song.id)}" title="${title}">${image}<span><strong>${title}</strong><small>${h(song.artist)}</small></span></button>`;
   return `<div class="song-info" title="${title}">${trackCover(song,image)}<strong>${tableLink(title,`data-go-song="${h(song.id)}"`)}</strong></div>`;
  }
  if(view==="radio"&&key==="artist"&&song.profileID==="radio"){
   const description=song.codec||song.artist;
   return `<span class="track-value" title="${h(description)}">${h(description)}</span>`;
  }
  if(music&&(key==="album"||key==="artist"||key==="albumArtist"||key==="composer"||key==="genre")&&song[key]){
   const label=h(song[key]);
   const destination=(key==="albumArtist"?"artist":key)+":"+(key==="album"?albumID(song):song[key]);
   return `<span class="track-value" title="${label}">${tableLink(label,`${catalogTarget(destination)} data-song-source="${h(song.profileID)}"`)}</span>`;
  }
  if(key==="profileID"){
   const label=h(song.profileID==="local"?t("Local"):song.profileID==="radio"?t("Radio"):song.profileID==="podcast"?t("Podcasts"):sourceName(song.profileID));
   const symbol=song.profileID==="local"?"folder-open":music?"server":"radio";
   return `<span class="track-value track-source" title="${label}">${icon(symbol)}${label}</span>`;
  }
  if(key==="rating"){
   if(song.profileID==="radio"||song.profileID==="podcast")return "<span></span>";
   const score=songRating(song.id);
   return `<div class="station-stars" role="group" aria-label="${h(t("Rating"))}">${[1,2,3,4,5].map(n=>
    `<button type="button" data-star="${n}" aria-label="${n}/5" title="${n}/5" aria-pressed="${score===n}" class="${score>=n?"filled":""}"></button>`
   ).join("")}</div>`;
  }
  if(song.profileID==="radio"&&view==="favorites:radio"&&(key==="bitrate"||key==="codec")){
   const text=key==="bitrate"?(song.bitrate?song.bitrate+" kbps":"—"):song.codec?.toUpperCase()||"—";
   return `<span class="track-value">${h(text)}</span>`;
  }
  const value=key==="duration"?(song.profileID==="radio"?t("Live"):view==="playing-queue"&&!song.duration?"—":duration(song.duration)):key==="codec"?song.profileID==="radio"?[song.codec,song.bitrate?`${song.bitrate} kbps`:""].filter(Boolean).join(" · "):song.codec?.toUpperCase():song[key];
  return `<span class="track-value ${key==="codec"?"format":key}" title="${h(value||"")}">${h(value||"")}</span>`;
 }

 function stationButton(action:string,glyph:string,label:string,disabled=false,pressed?:boolean){
  const text=h(t(label));
  const graphic=playerIcon(glyph==="loading"?"play":glyph);
  return `<button type="button" class="station-button ${action==="toggle"?"play-button":""} ${glyph==="loading"?"is-loading":""}" data-action="${action}" title="${text}" aria-label="${text}" ${disabled?"disabled":""} ${pressed===undefined?"":`aria-pressed="${pressed}"`}>${graphic}${action==="repeat"&&repeat==="one"?"<b>1</b>":""}</button>`;
 }

 function transportButtons(song?:Song){
  const control=context.playbackControl();
  return `${stationButton("previous","previous","Previous track",!song)}
   ${stationButton("toggle",control.loading?"loading":control.glyph,control.label,!song&&!shownSongs.length)}
   ${stationButton("next","next","Next track",!song)}
   ${stationButton("stop","stop","Stop",!song)}`;
 }

 function playbackModeButtons(){
  return `${stationButton("repeat","repeat",repeat==="one"?"Repeat one":repeat==="all"?"Repeat all":"Repeat off",false,repeat!=="off")}
   ${stationButton("shuffle","shuffle","Shuffle",false,shuffle)}`;
 }

 function miniPlayer(){
  const song=queue[current],live=song?.profileID==="radio",muted=audio.muted||audio.volume===0;
  const total=song?(Number.isFinite(audio.duration)?audio.duration:song.duration):0;
  const position=song?(audio.src?audio.currentTime:resumePosition):0;
  const pin=`<svg aria-hidden="true" viewBox="0 0 24 24"><g transform="rotate(35 12 12)"><path d="M8 3h8q2 0 1 2l-1 1v4l2.5 2.5q1 1.5-1 1.5h-11q-2 0-1-1.5L8 10V6L7 5Q6 3 8 3Z"/><path d="M12 14v7"/></g></svg>`;
  const control=(action:string,label:string,graphic:string,pressed?:boolean)=>{
   const text=h(t(label));
   return `<button type="button" data-action="${action}" title="${text}" aria-label="${text}" ${pressed===undefined?"":`aria-pressed="${pressed}"`}>${graphic}</button>`;
  };
  return `<section class="station-mini" aria-label="${h(t("Mini player"))}">
   <div class="mini-strip">
    <span class="mini-brand"><img src="${appIcon}" draggable="false" alt="">DS Audio</span>
    ${control("pin-mini","Always on top",pin,miniPinned)}
    ${control("mini-minimize","Minimize",icon("chevron-down"))}
    ${control("mini-player","Switch to full mode",icon("move-diagonal"))}
    ${control("mini-close","Close",icon("x"))}
   </div>
   <div class="mini-panel">
    <img src="${h(song?cover(song):defaultAlbum)}" data-cover="" alt="" draggable="false">
    <div class="mini-details">
     <div class="mini-meta">
      ${song?playerMetadata(song,state.settings,h,icon,true):`<strong class="mini-title">${t("Ready to listen")}</strong><div class="mini-line">DS Audio</div>`}
      ${song?favoriteButton(song,"compact"):""}
     </div>
     <div class="mini-seek">
      <time id="position">${duration(position)}</time>
      <input id="progress" type="range" min="0" max="${total||1}" step=".1" value="${position}" ${!song||live?"disabled":""} aria-label="${h(t("Playback position"))}">
      <time id="duration">${live?t("Live"):context.playbackEnd(total,position)}</time>
     </div>
     <div class="mini-controls" role="group" aria-label="${h(t("Playback"))}">
      ${transportButtons(song)}
      ${playbackModeButtons()}
      <details class="station-volume">
       <summary class="station-button" title="${h(t("Volume"))}" aria-label="${h(t("Volume"))}">${playerIcon(muted?"muted":"volume")}</summary>
       <div class="mini-volume">
        ${stationButton("mute",muted?"muted":"volume",muted?"Unmute":"Mute",false,muted)}
        <input id="volume" type="range" min="0" max="1" step=".01" value="${muted?0:audio.volume}" aria-label="${h(t("Volume"))}">
        <output for="volume">${muted?0:Math.round(audio.volume*100)}%</output>
       </div>
      </details>
      ${stationButton("mini-queue","miniQueue","Switch to playing queue",false,context.miniQueue)}
     </div>
    </div>
   </div>
   ${context.miniQueue?`<div class="mini-queue-heading"><strong>${t("Queue")}</strong><small>${countLabel(queue.length,"Tracks")}</small></div>
    <div class="mini-queue">${continuous(queue,(item,i)=>`<button data-mini-index="${i}" aria-current="${i===current}">
     <img src="${h(cover(item))}" data-cover="" alt="" draggable="false">
     ${compactMetadata(item,state.settings,h,icon)}
     <time>${item.profileID==="radio"?t("Live"):duration(item.duration)}</time>
    </button>`)||h(t("No music yet"))}</div>`:""}
  </section>`;
 }

 function nowPlayingContent(){
  const song=queue[current],position=song?(audio.src?audio.currentTime:resumePosition):0;
  const total=song?(Number.isFinite(audio.duration)?audio.duration:song.duration):0;
  const live=song?.profileID==="radio";
  return `
     ${song?favoriteButton(song,"cover"):`<div class="now-placeholder"></div>`}
     <div class="now-playing-copy" ${song?"":"hidden"}>
      ${song?playerMetadata(song,state.settings,h,icon):""}
      <div><time id="position">${duration(position)}</time> / <button type="button" id="duration" ${!song||live?"disabled":""}>${live?t("Live"):context.playbackEnd(total,position)}</button></div>
     </div>`;
 }

 function stationPlayer(){
  const song=queue[current],position=song?(audio.src?audio.currentTime:resumePosition):0;
  const total=song?(Number.isFinite(audio.duration)?audio.duration:song.duration):0;
  const live=song?.profileID==="radio";
  const muted=audio.muted||audio.volume===0;
  const device=context.localAudio as HTMLAudioElement & {webkitShowPlaybackTargetPicker?:()=>void;webkitCurrentPlaybackTargetIsWireless?:boolean};
  const wireless=!context.castName&&!!device.webkitCurrentPlaybackTargetIsWireless;
  return `<footer class="player-bar station-player">
    <input id="progress" type="range" min="0" max="${total||1}" step="0.1" value="${position}" ${!song||live?"disabled":""} aria-label="${h(t("Playback position"))}">
    <div class="station-group" role="group" aria-label="${h(t("Playback"))}">
     ${transportButtons(song)}
    </div>
    <div class="now-playing">${nowPlayingContent()}</div>
    <div class="station-group">
     ${stationButton("locate-track","locate","Show current track",!song)}
     ${stationButton("queue","queue","Now playing",false,queueOpen)}
     ${stationButton("lyrics","lyrics","Lyrics",!song,lyricsOpen)}
    </div>
    <div class="station-group">
     <div class="station-volume">
      ${stationButton("mute",muted?"muted":"volume",muted?"Unmute":"Mute",false,muted)}
      <div class="station-popup"><input id="volume" type="range" min="0" max="1" step="0.01" value="${muted?0:audio.volume}" style="--volume:${muted?0:audio.volume*100}%" aria-label="${t("Volume")}" aria-orientation="vertical"></div>
     </div>
     ${playbackModeButtons()}
    </div>
    <div class="station-group">
     ${stationButton("sleep-timer","timer","Sleep timer")}
     <details class="station-output">
      <summary class="station-button" title="${t("Audio output")}" aria-label="${t("Audio output")}">${playerIcon("output")}</summary>
      <div class="station-popup">
       <button data-action="${wireless?"airplay":"close-output"}">${icon(wireless||context.castName?"monitor":"check")}${t("My computer")}</button>
       ${device.webkitShowPlaybackTargetPicker?`<button data-action="airplay">${icon(wireless?"check":"airplay")}AirPlay</button>`:""}
       <button data-action="chromecast">${icon(context.castName?"check":"cast")}<span>Chromecast${context.castName?`<small>${h(context.castName)}</small>`:""}</span></button>
       <button data-action="audio-settings">${icon("sliders-horizontal")}${t("Audio settings")}</button>
      </div>
     </details>
     <button type="button" data-action="mini-player" class="station-button mini-switch" aria-label="${h(t("Switch to mini player"))}" title="${h(t("Switch to mini player"))}"></button>
    </div>
  </footer>`;
 }

 function html(){
  const account=!miniMode?accountStrip(state.profiles,source,icon,h,serverSongs,context.platform):"";
  const body=content();
  return `${account}<aside id="station-sidebar" class="sidebar">${view==="settings"?settingsNav():`${searchBox()}<p class="nav-label">${t("Library")}</p><nav>${sidebarNavigation()}</nav><div class="sidebar-bottom"><span>${countLabel(songs.length,"Tracks")}</span></div>`}</aside><div class="workspace"><header class="toolbar"><div class="navigation-controls"><button class="icon-button" data-action="back" ${backStack.length?"":"disabled"} title="${h(t("Back"))}" aria-label="${h(t("Back"))}">${icon("chevron-left")}</button><button class="icon-button" data-action="forward" ${forwardStack.length?"":"disabled"} title="${h(t("Forward"))}" aria-label="${h(t("Forward"))}">${icon("chevron-right")}</button></div><div class="breadcrumbs"><strong role="heading" aria-level="1">${heading()}</strong></div>${layoutPicker()}</header><div class="content-split"><main class="content">${body}</main>${inQueue?sidePanel():""}${lyricsOpen?lyricsPanel():""}</div></div>${miniMode?miniPlayer():stationPlayer()}<div id="modal-root"></div>`;
 }

 const family=familyRoute(view);
 const albumPage=view.startsWith("album:")||!globalSearch()&&!!family?.album;
 const collection=!globalSearch()&&(!!collectionKeys[view]||!!context.favoriteGroup(view)||!!family&&family.album===undefined||view==="statistics"&&context.listeningGroup!=="tracks");
 const folders=!globalSearch()&&isFolder(view);
 const fromMixes=view.startsWith("playlist:")&&backStack.at(-1)?.view==="mixes"&&!!state.playlists.find(p=>p.id===view.slice(9))?.smart;
 const playlistIndex=!globalSearch()&&view==="playlists";
 const podcastsPage=!globalSearch()&&view==="podcasts";
 const podcastView=podcastsPage||(!globalSearch()&&view.startsWith("podcast:"));
 const radioView=!globalSearch()&&isRadioView(view);
 const inQueue=stationQueue();
 const favoritesPageActive=isFavorites&&!inQueue&&!globalSearch();
 function actionOptions(){
  // Folder selections resolve their tracks only for playback and queue commands.
  const folderSelection=!inQueue&&folders&&selectedFolders.size>0;
  const items=folderSelection?[]:actionTracks();
  const queueIndex=inQueue?queueSelection:undefined;
  const targets=selectedPins(items);
  const pinned=new Set(pins().map(p=>p.target));
  const pinLabel=targets.length?(targets.every(p=>pinned.has(p.target))?"Unpin":"Pin to My Pins"):"";
  const manualStations=view==="user-radio"&&context.radioQuery.source==="local"&&["","manual"].includes(context.radioFeed);
  const editableStation=manualStations&&items.length===1&&!!state.radioStations?.some(item=>item.id===items[0].id);
  const sameStation=(list:Song[])=>inQueue&&list.length>0&&state.profiles.some(p=>p.id===list[0].profileID&&p.providerType==="synologyAudioStation")
   &&list.every(s=>s.profileID===list[0].profileID);
  const stationQueueTarget=sameStation(queue);
  const queueHasStation=stationQueueTarget||inQueue&&state.profiles.some(p=>p.providerType==="synologyAudioStation"&&queue.some(song=>song.profileID===p.id));
  const group=context.selectedFavoriteGroup();
  const groupLiked=group&&group.ids.every(id=>liked[group.kind].has(id));
  const trackSelection=view==="songs"&&!inQueue&&!group&&items.length>1;
  return {platform:context.platform,manualStations,localOnly:view==="local"&&!globalSearch()&&!inQueue,
    home:libraryDashboard()&&!inQueue,queueDownloadable:inQueue&&queue.some(s=>!["radio","local","podcast"].includes(s.profileID)),
    groupLiked,trackSelection,favoriteSection:favoritesPageActive?view:"",playlistSelected:!!context.selectedPlaylist,selectionState:context.stationSelectionState(),
    random100:view==="mix:random"&&!inQueue&&!globalSearch(),downloads:view==="downloads"&&!inQueue&&!globalSearch(),advanced:view==="advanced"&&!globalSearch(),items,stationQueueTarget,queueHasStation,stationTarget:sameStation(items),total:shownSongs.length,playlists:state.playlists,editableStation,
    hasSubfolders:folders&&directory.children.length>0&&!ratings.size,
    radio:!inQueue&&(radioView||view==="favorites:radio"&&!globalSearch())?view:"",favorites:state.favorites,playlistsPage:!inQueue&&playlistIndex,podcastsPage:!inQueue&&podcastsPage,episodes:!inQueue&&podcastView&&!podcastsPage,folder:!inQueue&&folders,folderSelection,pinLabel,
    rating:songRating,escape:h,collection:!inQueue&&collection,queueIndex,queuePage:inQueue&&!queueOpen,canUndoQueue:context.canUndoQueue,queueSize:inQueue?queue.length:0};
 }
 // Keep the live search field in place, including when it lives in the collapsed toolbar.
 function refreshResults(app:HTMLElement,keepRules:boolean){
  const main=app.querySelector<HTMLElement>(".content")!;
  main.classList.remove("table-page");
  main.toggleAttribute("inert",inQueue);
  const rules=keepRules?main.querySelector("#advanced-search"):null;
  if(rules){
   while(rules.nextSibling)rules.nextSibling.remove();
   rules.insertAdjacentHTML("afterend",content(true));
  }else main.innerHTML=content();
  const activeTab=main.querySelector<HTMLElement>(".favorites-bar [aria-pressed=true]");
  const tabs=activeTab?.parentElement;
  if(activeTab&&tabs&&tabs.scrollWidth>tabs.clientWidth){
   tabs.scrollLeft=activeTab.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-activeTab.offsetWidth)/2;
  }
  app.querySelector(".queue-panel")?.remove();
  if(inQueue)main.insertAdjacentHTML("afterend",sidePanel());
  const toolbar=app.querySelector(".toolbar")!;
  for(const child of [...toolbar.children]){
   if(!child.matches(".navigation-controls,.breadcrumbs,.catalog-search"))child.remove();
  }
  toolbar.querySelector(".breadcrumbs")!.innerHTML=`<strong role="heading" aria-level="1">${heading()}</strong>`;
  toolbar.insertAdjacentHTML("beforeend",layoutPicker());
  app.querySelector('[data-action="clear-scope"]')?.toggleAttribute("hidden",!search);
  app.querySelectorAll<HTMLElement>(".nav-item[data-view]").forEach(button=>{
   const active=activeSection(button.dataset.view!);
   button.classList.toggle("selected",active);
   if(active)button.setAttribute("aria-current","page");
   else button.removeAttribute("aria-current");
  });
 }
 function mount(app:HTMLElement,mode:"full"|"search"|"rules"="full"){
  app.style.setProperty("--station-icon-size",libraryIconSize(state.settings)+"px");
  app.dataset.layout=layoutKey()?(artworkMode()?"artwork":"list"):"";
  if(mode==="full")app.innerHTML=html();
  else refreshResults(app,mode==="rules");
  if(folders&&view==="folders")app.querySelector(".folder-path")?.remove();
  if(inQueue){
   const heading=app.querySelector<HTMLElement>(".breadcrumbs strong")!;
   heading.textContent=t(queueOpen?"Now playing":"Playing Queue");
   app.querySelector(".content")!.setAttribute("inert","");
  }
  if(radioView&&!inQueue){
   const breadcrumbs=app.querySelector<HTMLElement>(".toolbar .breadcrumbs");
   const category=context.radioQuery.category?.name||context.radioQuery.keyword;
   if(breadcrumbs&&view==="radio"&&category)breadcrumbs.innerHTML=`<strong role="heading" aria-level="1"><button class="shout-root" data-radio-source="SHOUTcast">${h(t("Stations"))}</button><span class="shout-trail">${icon("chevron-right")}${h(category)}</span></strong>`;
  }
  app.querySelector(".toolbar")?.classList.toggle("favorites-toolbar",favoritesPageActive);
  if(favoritesPageActive||inQueue||radioView||podcastView||(!busy&&!error&&((view==="downloads"||view==="mix:random")&&!globalSearch()||ratings.size||libraryDashboard()||family||collection||folders||playlistIndex||app.querySelector(".content .song-table,.content [data-cover-album],.content .result-sections")))){
   const options=actionOptions();
   if(options.selectionState)app.querySelector(".toolbar .breadcrumbs")?.insertAdjacentHTML("beforeend",
    '<span class="selection-count" role="status" aria-live="polite"></span>');
   const tools=libraryDashboard()&&!inQueue?`<div class="music-actions">
    ${context.previewHome?`<button class="button" data-action="back" aria-label="${h(t("Back to Interface"))}">
     ${icon("chevron-left")}<span>${t("Back to Interface")}</span>
    </button>`:""}
    ${musicActionMenu(options)}
    ${context.previewHome?"":`<button type="button" class="button customize-home" aria-haspopup="dialog">${t("Customize Home")}</button>`}</div>`:musicActions(options);
   const anchor=app.querySelector(".toolbar .catalog-search")||app.querySelector(".toolbar .breadcrumbs")!;
   anchor.insertAdjacentHTML("afterend",tools);
   if(playlistIndex)app.querySelector(".content > .page-heading")?.remove();
   app.querySelectorAll('.content :is([data-action="play-all"],[data-action="shuffle-all"],[data-action="add-selected"],[data-action="queue-selected"],[data-action="download-selected"])').forEach(button=>button.remove());
   app.querySelectorAll(".content .actions:empty").forEach(group=>group.remove());
  }
  if(!inQueue&&!globalSearch()&&(view.startsWith("playlist:")||view.startsWith("server-playlist:"))){
   const label=h(t(fromMixes?"Back to mixes":"Back to playlists"));
   const controls=app.querySelector(".content > .page-heading > .actions")??app.querySelector(".toolbar")!;
   controls.insertAdjacentHTML("beforeend",
    `<button class="station-close" ${fromMixes?'data-action="back"':'data-view="playlists"'} title="${label}" aria-label="${label}">${icon("x")}</button>`);
  }
  if(queueOpen||(!globalSearch()&&(view==="advanced"||view.startsWith("album:")||view.startsWith("artist:"))&&backStack.length)){
   const parent=backStack.at(-1);
   const back=inQueue?(globalSearch()?t("Search results"):title()):parent?.label;
   const label=h((!inQueue&&parent?.queueTop!=null?t("Back to queue"):t("Back")+(back?" · "+back:""))+" · Esc");
   app.querySelector(".toolbar")!.insertAdjacentHTML("beforeend",
    `<button class="station-close" data-action="${inQueue?"close-panel":"back"}" title="${label}" aria-label="${label}">${icon("x")}</button>`);
  }
  const controls=app.querySelector(".content > .page-heading:has(h1 small) + .library-controls");
  const actions=controls?.previousElementSibling?.querySelector(".actions");
  if(actions&&controls&&!view.startsWith("playlist:"))controls.prepend(actions);
  app.querySelectorAll(".library-controls:has(+ .track-list)").forEach(bar=>{
   if(!bar.querySelector(".actions,.smart-badge"))bar.remove();
  });
  // A search that yields just one table uses the same viewport as the library.
  const results=app.querySelector<HTMLElement>(".content > .result-sections");
  if(results?.querySelector(":scope > .track-list:last-child")&&results.querySelectorAll(".section-title").length===1)
   results.replaceWith(...results.childNodes);
  // Single-list pages have a fixed heading and one scrollable viewport for the rows.
  const table=app.querySelector<HTMLElement>(inQueue?".queue-panel > .track-list":".content > .track-list:last-child");
  if(table&&(inQueue||!app.querySelector(".content .artist-detail,.content .track-list:not(:last-child)"))){
   const header=table.querySelector<HTMLElement>(".table-header")!;
   const head=document.createElement("div"),body=document.createElement("div");
   head.className="table-head";body.className="table-scroll";
   head.append(header);
   body.append(...table.childNodes);
   table.append(head,body,header.querySelector(".column-menu")!);
   table.classList.add("fixed-table");
   if(inQueue){body.classList.add("queue-list");body.tabIndex=-1;}
   else table.parentElement!.classList.add("table-page");
   body.addEventListener("scroll",()=>{head.scrollLeft=body.scrollLeft;},{passive:true});
  }
  return collectionOrder;
 }
 return {homePreview,mount,queueArt,queueSummary,nowPlayingContent,actionMenu:()=>musicActionMenu(actionOptions())};
}
