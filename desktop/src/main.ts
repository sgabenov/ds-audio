import {infoNote} from "./info-note";
import {PodcastPages} from "./podcast-pages";
import {bindPodcastDescriptions} from "./podcast-descriptions";
import {bindPodcastHeading,sameShow, podcastMarket, type PodcastDirectory} from "./podcasts";
import {playlistEditor,playlistFields,bindPlaylistFields} from "./playlist-editor";
import {PreferencesDraft} from "./preferences-draft";
import {confirmPreferences, confirmChange, dialogHeading, dialogFooter, submitFooter} from "./dialogs";
import {nav,stationTitles} from "./station-navigation";
import {bindHomeEditor,rememberHome} from "./home-editor";
import type {EditorHost} from "./home-studio";
import {bindHomeGrids} from "./home-fit";
import {bindHomeRadio,lastStation} from "./home-radio";
import {itemCount,defaultHome,readHome,writeHome,registerModules} from "./home-layout";
import {bindInterface} from "./interface-preferences";
import {bindVisualizationControls,mountVisualization} from "./now-playing-visuals";
import {colorCard,signalRows,updateSignal,updateTimeline} from "./now-playing";
import {CastPlayer,chooseCastDevice} from "./cast";
import {bindTrackDisplay} from "./track-display";
import {compactMetadata,duration,playerMetadata,trackCaption,trackLayout,trackLines} from "./track-caption";
import {activeSearch,bindRules,newSearch,ruleRows,sortOptions} from "./advanced-search";
import {miniSize,rememberMiniSize} from "./mini-player";
import {bindSkinPicker} from "./appearance";
import {bindLibraryPreferences} from "./library-preferences";
import {bindConnectionGroups,servicePicker,setConnectionExpanded} from "./connections";
import {bindMusicFolders,saveIndexing} from "./music-folders";
import {initialSource,librarySongs,serverName,recentTracks,combinedSource,includesSource} from "./library-sources";
import {shuffled as randomizedSongs, nextPosition, insertTracks, movedPosition, queueTime, timeLeft} from "./queue-order";
import {version,publisher} from "../package.json";
import appIcon from "./icon.svg";
import {playbackTimer} from "./sleep-timer";
import {desktopUpdates} from "./updates";
import {bindChangelog} from "./release-notes";
import {playbackStore} from "./playback";
import {centerItem,mountLists,resetLists} from "./continuous";
import {stationGenreMatches,familyRoute,genrePath,type GenreRoute} from "./genres";
import { createIcons, icons } from "lucide";
import { Service, events, type CastDevice, type LyricsResult, type State, type Song, type Playlist, type Profile, type Podcast, type RemotePlaylist, type SmartPlaylist, type PlaylistRule } from "./mygo";
import { artwork } from "./artwork";
import { selectedSkin, schemeKey, applySkin, restoreSkin, observeSystemAppearance } from "./skins";
import { parseLyrics, activeLyric, lyricSize, type LyricLine } from "./lyrics";
import {countLabel, t, setLanguage, getLanguage } from "./i18n";
import "./style.css";
import "./visual.css";
import "./features.css";
import "./lyrics.css";
import {bindLyricsWidth} from "./lyrics-width";
import "./skins.css";
import "./appearance.css";
import "./player.css";
import "./interaction.css";
import {classicView} from "./classic-view";
import {bindStationSidebar,nativeStationToolbar,stationConnection} from "./station-window";
import {bindQueueFind} from "./queue-find";
import {bindQueueDrag} from "./queue-drag";
import {mergedPins,pinRecord,remotePins} from "./station-pin-sync";
import {type StationPin,albumPin,songPin,pinPicker} from "./station-pins";
import {stationView,playingMeter} from "./station-view";
import {setStationStyles} from "./skins/station/styles";
import {bindDirectory,feedTitle,isRadioView,radioRoute,type RadioQuery} from "./radio";
import type {RadioCategory,RadioFeed} from "./mygo";
import {listeningArtist,type ListeningGroup} from "./listening-view";
import {trackColumns,queueColumns,statsColumns,artistStatsColumns,albumStatsColumns,episodeColumns,favoriteEpisodeColumns,radioColumns,favoriteRadioColumns,shoutColumns} from "./columns";
import {bindCatalog} from "./catalog";
import defaultAlbum from "./audio_default_music_album.png";
import {type Child,isFolder,folderLocation,sourceRoots,stationFolderView,trail,folderView,folderTracks,containingFolder,localDirectory,remoteDirectory} from "./folders";
import type {FolderEntry} from "./mygo";
import {ratings,bindRatingFilter,bindFlyouts,supportsFavoritePlayback} from "./music-actions";
import {bindServerForm,serverForm,signInHeading} from "./server-form";
import {bindAccountMenu,dismissAccountMenu} from "./account-menu";
import {playerIcon,stationGlyph,trackControlIcon} from "./station-icons";
import { AudioEffects } from "./audio-effects";
import {soundPanel,bindSoundPanel} from "./audio-settings";
import { smartSongs, possibleDuplicates, mostPlayed, newReleases } from "./collection";
import { defaultShortcuts, reservedShortcut, searchKey, selectAllKey, settingsKey, shortcutChord, shortcutLabel, shortcuts, undoKey } from "./shortcuts";
import { artistAlbums,bindDiscography,onlineArtist,releaseFallback,resetDiscography } from "./discography";
import "./discography.css";
import "./dialogs.css";
import {bindOnlineSettings,openDiscographySettings} from "./online-settings";
import {scrobbler} from "./scrobble";
import {bindRemote} from "./remote";
import {bindManager,bindSkinImport,bindPluginButton,showCommands} from "./plugins/ui";
import {refreshPlugins,filterQueue,savePluginToggles} from "./plugins/registry";
import {audioOutput} from "./audio-output";
import {bindDiagnostics,recordFailure} from "./diagnostics";
import {bindPreferencesSearch} from "./preferences-search";
import { bindPlaybackTabs, settingsPage, settingsNavigation, type SettingsSection } from "./settings";

const parameters = new URLSearchParams(location.search);
const demo = parameters.has("demo");
let cloudSupported = demo;
let platform = demo && ["windows","linux"].includes(parameters.get("platform") ?? "") ? parameters.get("platform")! : "darwin";
const app = document.querySelector<HTMLDivElement>("#app")!;
if (import.meta.env.DSAUDIO_WINDOWS && window.mygo?.platform === "win32") {
 void import("./titlebar-windows.css");
}
let state: State = { updatedAt: 0, cached: [], profiles: [], playlists: [], imports: [], history: [], favorites: [], favoriteSongs: [], settings: {}, lyrics: {}, podcasts: [], stats: {}, queueHistory: [] };
// Only the server snapshot is replaced by a remote scan. Local imports can change while it runs.
let serverSongs:Song[]=[];
function rebuildLibrary(){
 songs=librarySongs(serverSongs,state.imports,source,stationActive());
}
function setServerSongs(list:Song[],fresh=false){
 homeRecent=undefined;
 serverSongs=source==="local"?[]:list;
 registerSongs(serverSongs,fresh);
 rebuildLibrary();
}
function sourceName(id:string){
 if(id==="local")return t("Local music");
 const profile=state.profiles.find(p=>p.id===id);
 return profile?serverName(profile):t("Server");
}
let songs: Song[] = [], shownSongs: Song[] = [], queue: Song[] = [], current = -1;
let source = "local", view = "library", search = "", busy = true, error = "", queueOpen = false, lyricsOpen = false;
let lyricResult:LyricsResult|undefined;
let shuffle = false, repeat: "off" | "all" | "one" = "off", crossfading = false, playGeneration = 0;
const pageSize=100;
let page=0,queuePage=-1;
let resumePosition = 0, lastPlaybackSave = 0, nowPlaying = false;
let loadingTrack="";
let pausedTransfer:Song|undefined;
let lyricsLoading=false,lyricsError="",lyricRequest=0,lyricsSong="";
let parsedLyricsText="",parsedLyrics:LyricLine[]=[];
let manualLyricTop:number|undefined;
let resultGroup="";
let listeningGroup:ListeningGroup="tracks";
let advanced=newSearch();
let searchScope: keyof typeof searchFields = "library";
type LocationState={
 podcast?:Podcast; directory?:PodcastDirectory; pages?:PodcastPages;
 listeningGroup?:ListeningGroup;advanced?:SmartPlaylist;resultGroup?:string;radio?:RadioQuery;feed?:string;view:string;search:string;scope:keyof typeof searchFields;scroll:number;
 label?:string;queueTop?:number;queueOverlay?:boolean;queueSelection?:number;sort?:typeof customSort;ratings?:number[];selection?:string[];collectionSelection?:string;groupIds?:string[];folderSelection?:string[];left?:number};
export type QueueOrigin=Pick<LocationState,"view"|"radio"|"feed"|"sort"|"ratings"|"advanced"> & {
 source:string; search?:string; scope?:LocationState["scope"];
};
let queueOrigin:QueueOrigin|undefined;
let settingsSection:SettingsSection="general";
let backStack: LocationState[] = [], forwardStack: LocationState[] = [];

let selected = new Set<string>();
const selectedFolders=new Set<string>();
// A song can belong to both its artist and album artist. Retain the clicked groups
// separately so removing a favorite never also removes a collaborator.
const selectedGroups=new Set<string>();
let folderAnchor="",collectionSelection="",selectedPlaylist="";
let collectionAnchor:string|undefined,collectionOrder:string[]=[];
function clearSelection(){
 selected.clear();
 selectedPlaylist="";
 selectedFolders.clear();
 selectedGroups.clear();
 collectionSelection=folderAnchor=rangeStart="";
 collectionAnchor=undefined;
}
let queueSelection=-1;
let audio = new Audio(), otherAudio = new Audio();
audio.crossOrigin = "anonymous";otherAudio.crossOrigin = "anonymous";
const cast=new CastPlayer({
 progress:()=>{
  trackListening();
  if(!sleepTimer.queueEnd&&abStart!==null&&abEnd!==null&&cast.currentTime>=abEnd)seekPosition(abStart);
  updateProgress();
 },
 changed:()=>{if(!cast.paused)sleepTimer.onPlay(queue[current]?.profileID==="radio");syncNowPlaying();renderPlayback();},
 ended:()=>{resumePosition=0;trackEnded();},
 failed:()=>{resumePosition=cast.currentTime;loadingTrack="";syncNowPlaying();render();toast(t("Chromecast unavailable"));}
});
function transport(){return cast.device?cast:audio;}
function playhead(){
 const source=transport();
 return source.src?source.currentTime:resumePosition;
}
function trackDuration(){
 const seconds=transport().duration;
 return Number.isFinite(seconds)?seconds:queue[current]?.duration||0;
}
function castVolume(){if(cast.device)cast.volume(audio.muted?0:audio.volume);}
const sleepTimer=playbackTimer(demo,()=>{pausePlayback();savePlayback();},toast);
const effects = new AudioEffects();
const output=audioOutput([audio,otherAudio],effects,()=>platform,demo,()=>{
 if(cast.device)return;
 if(!audio.paused||loadingTrack)pausePlayback();
 if(!document.querySelector(".modal-backdrop")&&!miniMode)audioSettings();
},toast);
let miniLocation:{top:number;left:number;nav:number}|undefined;
let miniQueueReady:ResizeObserver|undefined;
let miniMode=false,miniQueue=false,miniPinned=true,stationMiniPinned=false,abStart:number|null=null,abEnd:number|null=null;
let listenedSeconds=0,lastListenPosition=0,playCountRecorded=false,spectrumFrame=0;
let podcastBrowser:PodcastDirectory={mode:"explore",keyword:"",country:"",category:""};
let lastChart:{key:string;expires:number;items:Podcast[]}|undefined;
let activePodcast:Podcast|undefined;
let podcastPages:PodcastPages|undefined;
let serverPlaylists: RemotePlaylist[] = [], serverPlaylistSongs: Song[] = [];
let playlistStatus:"ready"|"loading"|"failed"="ready";
let playlistRequest=0,playlistLoadedAt=0;

function sharedPlaylist(name:string){
 return name==="SYNO_AUDIO_SHARED_SONGS"||name==="__SYNO_AUDIO_SHARED_SONGS__";
}
function visibleServerPlaylists(){
 return stationActive()&&state.profiles.some(p=>p.id===source&&p.providerType==="synologyAudioStation")
  ?serverPlaylists.filter(p=>!sharedPlaylist(p.name)):serverPlaylists;
}

// Fetch names and counts only. Local playlists stay usable while the server responds.
async function refreshPlaylists(force=false){
 if(offlineMode()||source==="local"||(!force&&(playlistStatus==="loading"||Date.now()-playlistLoadedAt<60000)))return;
 const request=++playlistRequest,profile=source;
 playlistStatus="loading";
 try{
  const result=demo?[{id:"demo-remote",name:"Evening, uninterrupted",count:8}]:await Service.serverPlaylists(profile);
  if(request!==playlistRequest||profile!==source)return;
  serverPlaylists=result;
  playlistLoadedAt=Date.now();
  playlistStatus="ready";
 }catch{
  if(request!==playlistRequest||profile!==source)return;
  playlistStatus="failed";
  playlistLoadedAt=0;
 }
 if(view==="playlists"||view==="favorites"||view.startsWith("favorites:")||globalSearch())refreshLibraryView();
 else refreshHomeContent("playlists");
 const count=state.playlists.length+visibleServerPlaylists().length;
 app.querySelectorAll<HTMLElement>("[data-playlist-count]").forEach(node=>{
  node.hidden=!count;
  node.textContent=String(count);
 });
}
let radioQuery:RadioQuery={source:"browser"},radioCategories:RadioCategory[]=[],radioMore=false;
let radioFeed="",updatingFeed=false;
let radioNext=0;
async function loadStationPage(offset:number){
 const filters=radioQuery.filters,generation=navigationGeneration;
 if(!filters||radioQuery.source!=="browser")return;
 const result=await Service.searchRadio(filters,offset);
 if(generation!==navigationGeneration||radioNext!==offset)return;
 const seen=new Set(radioSongs.map(s=>s.id)),before=seen.size;
 for(const song of result.stations){
  if(!seen.has(song.id)){seen.add(song.id);radioSongs.push(song);}
 }
 registerSongs(result.stations);
 radioMore=result.next>offset&&seen.size>before;
 radioNext=radioMore?result.next:0;
 if(offset)render();
}
function radioProfile(){return state.profiles.some(p=>p.id===source&&p.providerType==="synologyAudioStation"&&!state.signedOut?.includes(source))?source:"";}
function radioList():Song[]{
 const q=radioQuery;
 if(q.source==="browser"||q.source==="SHOUTcast")return radioSongs;
 let list=radioSongs;
 if(q.source==="favorites")list=favoriteSongs().filter(song=>song.profileID==="radio");
 if(q.source==="local"){
  const manual=state.radioStations||[], feeds=state.radioFeeds||[];
  list=radioFeed==="manual"?manual:feeds.find(feed=>feed.id===radioFeed)?.stations||
   [...new Map([...feeds.flatMap(feed=>feed.stations),...manual].map(song=>[song.id,song])).values()];
 }
 const text=q.keyword?.toLocaleLowerCase();
 return text?list.filter(song=>[song.title,song.artist,song.genre,song.codec,song.path].some(field=>field?.toLocaleLowerCase().includes(text))):list;
}
let radioSongs: Song[] = [], cachedSongs: Song[] = [], episodeSongs: Song[] = [];
let lastUpdate = 0;
const downloadJobs: string[] = [];
let downloading = false, activeDownload = "";
let loadGeneration=0, navigationGeneration=0;
const registeredSongs=new Set<string>();
let modalFocus:HTMLElement|null=null;
let randomMix:{source:string;ids:string[];library:Song[];tracks:Song[]}|undefined;
let classicRandom:Song[]=[],recentMix:Song[]=[],queueTitle="";
const builtInMixes=[
 ["favorites","Favorites","Tracks you marked as favorites.","heart"],
 ["recent","Recently played","Continue from your listening history.","history"],
 ["frequent","Most played","Your most played tracks, based on recorded listening.","chart-no-axes-combined"],
 ["random","Random discovery","Rediscover your library in a new order.","shuffle"],
 ["rated","Highly rated","Tracks you rated four stars or higher.","star"],
 ["added","Recently added","Explore the latest additions to your music source.","sparkles"],
 ["downloaded","Downloaded","Music available from your offline cache.","download"],
 ["releases","New releases","Tracks released this year and last year.","disc-3"]
];
let queueHistoryOpen=false;
let queueFind:ReturnType<typeof bindQueueFind>|undefined;
let mountedQueue:{items:Song[];index:number;upcoming:ReturnType<typeof queueTime>}|undefined;
let rendered = { content: "", queueOpen:false, lyricsOpen:false, expanded: false, song: "", playing: false };

/** 转义用户与服务器内容，禁止音乐标签被解释为 HTML。 */
function h(value: unknown): string { return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!)); }
function icon(name: string): string {
 if(name==="mic")return '<svg class="lucide lucide-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>';
 return `<i data-lucide="${h(name)}" aria-hidden="true"></i>`; }
/** 将媒体地址转换为 Windows WebView2 支持的本机协议映射。 */
function mediaURL(address: string): string { return platform === "windows" ? address.replace(/^music:\/\/localhost\//, "http://music.localhost/") : address; }
/** 返回本地原创封面或后端代理的真实封面。 */
function fallbackCover(seed:string){return stationActive()?defaultAlbum:artwork(seed);}
function cover(song: Song): string { return song.artwork ? mediaURL(song.artwork) : fallbackCover(song.album || song.title); }
// Only start a network lookup for a visible artist. Browser lazy loading
// alone can include several screens of offscreen results.
const portraits=new IntersectionObserver(entries=>{
 for(const entry of entries){
  const img=entry.target as HTMLImageElement;
  if(!entry.isIntersecting||!img.isConnected||!img.dataset.portrait)continue;
  portraits.unobserve(img);
  img.src=img.dataset.portrait;
  delete img.dataset.portrait;
 }
});
function artistImage(song:Song,name:string,alt=""):string {
 let src=cover(song);
 if(!demo&&name&&(name===song.artist||name===song.albumArtist)){
  const preference=state.settings.artistPhotos;
  const mode=preference==="local"?"local":preference==="visible"||onlineArtist(name)?"online":"cached";
  src=mediaURL(`music://localhost/artist/${encodeURIComponent(song.id)}?album=${Number(name===song.albumArtist)}&mode=${mode}`);
 }
 return `<img loading="lazy" data-portrait="${h(src)}" data-cover="${h(song.album)}" alt="${h(alt)}">`;
}
/** 使用当前封面营造柔和环境色，图像层不参与交互或辅助阅读。 */
function ambientArtwork(song: Song): string {
 return `<div class="ambient-art" aria-hidden="true" style="--ambient-phase:-${Math.round(performance.now()/1000)%24}s"><img src="${h(cover(song))}" data-cover="${h(song.album)}" alt=""><img src="${h(cover(song))}" data-cover="${h(song.album)}" alt=""></div>`;
}
/** 绘制播放状态指示，只表达播放状态，不模拟音频频谱。 */
function playbackIndicator(): string { return '<span class="playback-indicator" aria-hidden="true"><span></span><span></span><span></span><span></span></span>'; }
/** 歌词加载、失败和纯文本使用独立状态，同步歌词可点击跳转到真实时间。 */
function lyricContent(): string {
 if(lyricsLoading)return `<div class="lyrics-empty" role="status">${icon("loader-circle")}<p>${t("Finding lyrics…")}</p></div>`;
 const lines=lyricLines();
 if(lines.length)return lines.map((line,index)=>line.time>=0?`<button class="lyric-line" data-lyric-index="${index}" data-seek="${line.time}" aria-label="${h(`${duration(line.time)} · ${line.text||t("Instrumental")}`)}">${h(line.text||"♪")}</button>`:`<p class="lyric-line plain-lyric">${h(line.text)}</p>`).join("");
 return `<div class="lyrics-empty"><span class="lyrics-empty-mark">${icon(lyricsError?"wifi-off":"audio-lines")}</span><p>${t(!queue[current]?"Choose a song to see lyrics":lyricsError?"Lyrics unavailable. Check your connection and retry.":lyricResult?.mismatch?"Lyrics did not match this track.":"No lyrics available")}</p>${queue[current]?`<div class="actions"><button class="button subtle" data-action="retry-lyrics">${icon("refresh-cw")}${t("Retry")}</button></div>`:""}</div>`;
}
/** 从收藏快照与已加载音乐源合并歌曲，切换音乐源和离线时不隐藏其他来源的收藏。 */
function favoriteSongs(): Song[] {
 const known=new Map([...state.favoriteSongs,...state.imports,...state.cached,...state.history,...state.playlists.flatMap(list=>list.songs),...songs,...queue,...(state.radioFeeds||[]).flatMap(f=>f.stations)].map(song=>[song.id,song]));
 const result=state.favorites.map(id=>known.get(id)).filter((song):song is Song=>!!song);
 return result.reverse();
}
// Only finite tracks belong in Favorites playback, including the Home module.
function favoriteTracks(){
 return favoriteSongs().filter(song=>song.profileID!=="radio"&&song.profileID!=="podcast");
}
function favoriteSources(){
 const servers=state.profiles.map(p=>{
  const name=sourceName(p.id);
  const duplicate=state.profiles.some(other=>other!==p&&sourceName(other.id)===name);
  return {id:p.id,name:duplicate&&p.name?p.name:name};
 });
 return [{id:"all",name:t("All sources")},...servers,
  {id:"local",name:t("Local music")}];
}
function favoriteSource(){
 const saved=state.settings[libraryPreference("favoritesScope")];
 const id=saved==="current"?source:saved;
 return id==="local"||state.profiles.some(p=>p.id===id)?id:"all";
}
/** 首页使用可见快捷入口，不要求滚过专辑区才能找到收藏与歌单。 */
function collectionShortcuts():string {
 return `<div class="collection-shortcuts"><button data-view="favorites">${icon("heart")}<strong>${t("Favorites")}</strong><small>${favoriteSongs().length}</small>${icon("chevron-right")}</button><button data-view="playlists">${icon("list-music")}<strong>${t("Playlists")}</strong><small data-playlist-count>${state.playlists.length+visibleServerPlaylists().length}</small>${icon("chevron-right")}</button></div>`;
}

/** 收藏集合默认展示全部音乐源，提供当前源筛选并保留播放、多选和歌单操作。 */
function favoritesContent(libraryControls:()=>string,songTable:(list:Song[])=>string):string {
 return `<div class="page-heading"><p class="eyebrow">${t("Favorites, in one place")}</p><h1>${t("Favorites")} <small>${shownSongs.length}</small></h1><div class="favorites-controls"><label>${t("Music source")}<select id="favorites-scope"><option value="all" ${state.settings[libraryPreference("favoritesScope")]!=="current"?"selected":""}>${t("All sources")}</option><option value="current" ${state.settings[libraryPreference("favoritesScope")]==="current"?"selected":""}>${h(state.profiles.find(profile=>profile.id===source)?.name||t("Local music"))}</option></select></label><div class="actions"><button class="button primary" data-action="play-all" ${shownSongs.length?"":"disabled"}>${icon("play")}${t("Play all")}</button><button class="button" data-action="shuffle-all" ${shownSongs.length?"":"disabled"}>${icon("shuffle")}${t("Shuffle")}</button></div></div></div>${shownSongs.length?`${libraryControls()}${songTable(shownSongs)}`:`<div class="favorites-empty">${icon("heart")}<p>${t("No favorites yet")}</p><button class="button" data-view="songs">${t("Browse your own collection")}</button></div>`}`;
}
function lyricHeading():string {
 const song=queue[current];
 const {first,second}=trackLines(song,trackLayout(state.settings),h,icon);
 return `<h3 class="track-line" title="${h(first.text||t("Lyrics"))}">${first.html||t("Lyrics")}</h3>
  ${second.text?`<span class="track-line" title="${h(second.text)}">${second.html}</span>`:""}`;
}
function lyricsPanel():string {
 return `<aside class="detail-panel lyrics-panel" aria-label="${h(t("Lyrics"))}">
  <div class="lyrics-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="${h(t("Lyrics"))}" title="${h(t("Drag to resize. Double-click to reset."))}"></div>
  <div class="lyrics-heading">
   <div class="lyrics-track">${lyricHeading()}</div>
   ${tool("close-lyrics","x","Close")}
  </div>
  ${lyricReader()}
 </aside>`;
}
function lyricReader():string {
 return `<div class="lyrics-reading">
  <div class="lyrics-content" style="--lyric-size:${lyricSize(state.settings.lyricSize)}px">${lyricContent()}</div>
  <button class="lyrics-follow" data-action="follow-lyrics" hidden>${icon("locate-fixed")}${t("Follow lyrics")}</button>
 </div><div class="lyrics-footer">${lyricFooter()}</div>`;
}
function lyricSource():string {
 if(!lyricResult)return "";
 const names:Record<string,string>={custom:t("Saved in DS Audio"),lrc:t("Local LRC file"),embedded:t("Embedded in audio file"),
  synologyAudioStation:"Synology Audio Station",jellyfin:"Jellyfin",emby:"Emby",
  lrclib:lyricResult.cached?"LRCLIB · "+t("Cached"):t("Online")+" · LRCLIB"};
 return names[lyricResult.source]||"";
}
function editableLyricsTrack():Song|undefined {
 const song=queue[current];
 return song&&!["radio","podcast"].includes(song.profileID)?song:undefined;
}
function lyricFooter():string {
 const label=h(t("Edit lyrics"));
 const edit=editableLyricsTrack()?`<button type="button" class="icon-button" data-action="edit-lyrics" title="${label}" aria-label="${label}">${stationGlyph("pencil")}</button>`:"";
 const lines=lyricLines();
 if(!lines.length)return edit;
 const source=lyricSource();
 const format=t(lines[0].time>=0?"Synced lyrics":"Plain lyrics");
 const shortSource=lyricResult?.source==="lrclib"?"LRCLIB":source;
 return `<span class="lyric-status" title="${h(source)}">${h(format)}${shortSource?" · "+h(shortSource):""}</span>
  ${edit}<details class="lyrics-info">
   <summary class="icon-button" aria-label="${h(t("Lyrics information"))}" title="${h(t("Lyrics information"))}">${icon("info")}</summary>
   <div><b>${t("Lyrics information")}</b>
    ${source?`<p>${t("Source")}<strong>${h(source)}</strong></p>`:""}
    <p>${t("Format")}<strong>${h(format)}</strong></p>
   </div>
  </details>`;
}
let remainingTime=false;
try{remainingTime=localStorage.getItem("dsaudio.remainingTime")==="true"}catch{/* Session only. */}
function playbackEnd(total:number,position:number):string {
 if(!miniMode&&!remainingTime)return duration(total);
 const left=Math.floor(total)-Math.floor(position);
 return left>0?"−"+duration(left):"0:00";
}
/** 返回原生窗口或浏览器演示状态。 */
async function refreshState(): Promise<void> {
 if(!demo){
  state=await Service.snapshot();
  importedRatings.clear();
 }
 state.stats??={};state.favoriteSongs??=[];state.queueHistory??=[];
 applySettings();
 rebuildLibrary();
 if(stationActive())registerSongs(songs);
}
/** 将保存的外观偏好应用到窗口。 */
function stationActive(){return selectedSkin(state.settings.skin).id==="station";}
function libraryPreference(key:"librarySort"|"sortDescending"|"favoritesScope"){
 if(!stationActive())return key;
 // A new playlist opens in its saved order, independent of All Music.
 if(view.startsWith("playlist:")&&!globalSearch()&&key!=="favoritesScope")return `station.${view}.${key}`;
 return (key!=="favoritesScope"&&globalSearch()?"station.search.":"station.")+key;
}
let activeInterface:boolean|undefined;
let stationEvents:AbortController|undefined;
const widePlayer=window.matchMedia("(min-width: 1100px)");
function syncSidebarWidth(){
 app.classList.toggle("station-compact",!widePlayer.matches||state.settings["station.compactSidebar"]==="true");
}
let refreshToolbar=()=>{};
const downloadIndex=new WeakMap<Song[],Set<string>>();
function offlineMode(){return state.settings.libraryOffline==="true";}
function needsServer(song:Song){
 if(song.profileID==="local"||(!offlineMode()&&(source==="local"||song.profileID!==source)))return false;
 let ids=downloadIndex.get(cachedSongs);
 if(!ids)downloadIndex.set(cachedSongs,ids=new Set(cachedSongs.map(s=>s.id)));
 return !ids.has(song.id);
}
function unavailable(song:Song){
 return (offlineMode()||stationActive()&&connection.offline(song.profileID))&&needsServer(song);
}
const connection=stationConnection(app,()=>refreshToolbar(),()=>void refreshServer());
let genreEpoch=0;
const importedRatings=new Map<string,{rating:number;ratingOrigin?:string}>();
function resetGenres(){
 genreEpoch++;
 serverGenres=undefined;
 genreMembers.clear();
 genreCovers.clear();
}

// Change the library UI without replacing the audio elements or the native subscriptions.
function syncInterface(){
 const station=stationActive();
 if(activeInterface===station)return;
 const switching=activeInterface!==undefined;
 activeInterface=station;
 const prefs=state.settings;
 if(station){
  // Carry over the first release's unscoped preferences once.
  for(const key of ["librarySort","sortDescending","favoritesScope"] as const){
   prefs[libraryPreference(key)]??=prefs[key]||({librarySort:"default",sortDescending:"false",favoritesScope:"all"})[key];
  }
 }
 if(prefs.librarySort&&!["default","title","artist","album","year","duration","trackNumber"].includes(prefs.librarySort)){
  prefs["station.librarySort"]??=prefs.librarySort;
  prefs["station.sortDescending"]??=prefs.sortDescending||"false";
  delete prefs.librarySort;delete prefs.sortDescending;
 }
 stationEvents?.abort();
 stationEvents=undefined;
 app.classList.remove("station-sidebar-hidden","station-compact");
 setStationStyles(station);
 if(switching){
  rebuildLibrary();
  navigationGeneration++;
  backStack=[];forwardStack=[];search="";searchScope="library";
  page=0;queuePage=-1;queueSelection=-1;clearSelection();ratings.clear();
  customSort.key="default";customSort.descending=false;
  lastRowClick.key="";rangeStart="";remoteEntries=null;underQueueScroll=0;
  resetLists();refreshLists=()=>{};resetGenres();
  if(view!=="settings")view="library";
  else queueOpen=false;
  error="";busy=false;
 }
 if(!station){
  // Revert only metadata derived from the server. Keep user edits and play counts.
  for(const [id,previous] of importedRatings){
   const stats=state.stats[id];
   if(stats?.ratingOrigin==="station"){
    stats.rating=previous.rating;
    stats.ratingOrigin=previous.ratingOrigin;
   }
  }
  importedRatings.clear();
  return;
 }
 stationEvents=new AbortController();
 const {signal}=stationEvents;
 widePlayer.addEventListener("change",syncSidebarWidth,{signal});
 document.addEventListener("pointerdown",event=>{
  for(const popup of app.querySelectorAll<HTMLDetailsElement>(".station-output[open],details.station-volume[open]")){
   if(!popup.contains(event.target as Node))popup.open=false;
  }
 },{signal});
 if(!demo&&!stockCovers.size)void loadStockCovers();
 if(switching){
  registerSongs(songs);
  void loadStationGenres(source,loadGeneration);
 }
}

function applySettings(): void { document.documentElement.dataset.platform=platform; applySkin(state.settings);syncInterface();if(state.settings.language){setLanguage(state.settings.language);state.settings.language=getLanguage();}startSpectrum(); }
/** 使用原创虚构音乐资料预览真实界面，不在正式应用中注入演示数据。 */
function demoState(): void {
 writeHome(state.settings,defaultHome());
 const albums=["Quiet Architecture","The Blue Hour","Soft Focus","After the Rain","A Place to Stay","Late Light","Sunday Morning","Open Water","Small Hours","Still Life","Golden Air","Slow Motion"];
 songs=albums.flatMap((album,i)=>[0,1,2].map(j=>({id:`demo-${i}-${j}`,profileID:"demo",title:["First Light","Somewhere, Slowly","Home Again"][j],artist:["DS Audio Studio","The Quiet Ensemble","North Window","Soft Signals"][i%4],album,year:i===8||j===2?undefined:2025-i,genre:["Ambient","Jazz","Acoustic"][i%3],duration:184+i*9+j*22,trackNumber:j+1,sampleRate:44100,bitrate:948000+i*1000,libraryPath:`/Music/${i%4}/${album}/${j+1}.flac`,codec:"FLAC",artwork:artwork(album)})));
 state.profiles=[{id:"demo",providerType:"synologyAudioStation",name:t("Demo library"),host:"demo.local",port:5001,scheme:"https",username:"demo",isQuickConnect:false,ignoreInvalidCertificate:false}];
 state.favorites=[songs[0].id,songs[4].id];state.history=songs.slice(3,8);state.playlists=[{id:"evening",name:"Evening, uninterrupted",songs:songs.slice(0,8)}];source="demo";setServerSongs(songs);void refreshPlaylists();
 queue=[songs[0],songs[4],songs[8]];current=0;state.settings.skin=parameters.get("skin")||state.settings.skin;state.settings.appearance=parameters.get("appearance")||state.settings.appearance||"system";
}
/** 显示操作结果，不阻断当前播放。 */
function toast(message: string) { document.querySelector(".toast")?.remove();const node=document.createElement("div");node.className="toast";node.role="status";node.textContent=message;document.body.append(node);setTimeout(()=>node.remove(),6000);return node; }

function radioFailure(song:Song,message:string){
 const notice=toast(song.title+" · "+message);
 const button=document.createElement("button");
 button.textContent=t("Search")+" · Radio Browser";
 button.onclick=()=>{notice.remove();void navigate("user-radio",true,{source:"browser",filters:{name:song.title,country:"",tag:"",exact:false,codec:"",bitrateMin:0,order:"clickcount"}});};
 notice.append(button);
}
/** 包装异步界面操作并呈现错误。 */
async function run(action:()=>Promise<unknown>): Promise<void> { try{await action();}catch(e){toast(errorText(e));} }
/** 翻译已知连接错误，未知错误保留原文以便排查。 */
function errorText(error:unknown):string { return t((error instanceof Error?error.message:String(error)).replace(/^Error:\s*/,"")); }
/** 登记已在后端加载的歌曲，离线播放无需重复请求服务器。 */
function registerSongs(list:Song[],fresh=false): void {
 const station=stationActive();
 for(const song of list){
  registeredSongs.add(song.id);
  if(!station)continue;
  const stats=state.stats[song.id];
  if(song.stationRating==null)continue;
  const local=stats?.ratingOrigin==="local"||(!stats?.ratingOrigin&&stats?.rating);
  if(local&&state.settings.stationRatings==="false")continue;
  if(!fresh&&stats?.ratingOrigin==="station")continue;
  if(!importedRatings.has(song.id))importedRatings.set(song.id,{rating:stats?.rating??0,ratingOrigin:stats?.ratingOrigin});
  state.stats[song.id]={playCount:stats?.playCount||0,lastPlayed:stats?.lastPlayed||0,rating:song.stationRating,ratingOrigin:"station"};
 }
}
/** 从保存快照登记跨资料库播放条目，只有缺失条目时才请求服务器。 */
async function ensureSong(song:Song): Promise<void> {
 if(demo||registeredSongs.has(song.id)||["local","radio","podcast"].includes(song.profileID))return;
 const cached=await Service.cachedLibrary(song.profileID);registerSongs(cached);
 if(!registeredSongs.has(song.id))registerSongs(await Service.songs(song.profileID));
}
// A saved profile can be reconnected explicitly, never by a background cover request.
function reconnectIfNeeded(id:string):boolean {
 if(!state.signedOut?.includes(id))return false;
 const profile=state.profiles.find(p=>p.id===id);
 if(profile)serverModal(profile);
 return true;
}

let signingOut=false;
async function signOut():Promise<void> {
 if(signingOut||source==="local"||preferencesDraft&&!await leavePreferences())return;
 const id=source;
 signingOut=true;
 try{
  const confirmed=demo||await Service.signOut(id);
  (state.signedOut??=[]).push(id);
  if(queue.some(song=>song.profileID===id)){
   const active=queue[current];
   cancelTransition();
   queue=queue.filter(song=>song.profileID!==id);
   current=queue.indexOf(active);
   if(current<0){
    current=queue.length?0:-1;
    resetLyrics();nowPlaying=false;
    stopPlayback();
   }
   if(!queue.length)queueTitle="";
   savePlayback();
  }
  if(source===id){
   view="library";search="";searchScope="library";queueOpen=false;state.settings.source="local";
   await loadSource("local");
  }
  if(!confirmed)toast(t("Signed out locally. The server could not confirm sign-out."));
 }finally{signingOut=false;}
}

/** 加载所选服务器的音乐库并保留可恢复的错误状态。 */
// A background sync must not change the view, current selection or playback.
async function refreshServer(reuseRecent=false){
 if(offlineMode())return;
 const profile=source,generation=++loadGeneration;
 try{
  const result=await connection.load(profile,reuseRecent);
  if(generation!==loadGeneration||source!==profile)return;
  resetGenres();setServerSongs(result,true);
  refreshLibraryView();void loadStationGenres(profile,generation);void refreshPlaylists(true);
 }catch(e){
  if(generation===loadGeneration&&source===profile)recordFailure("library-sync");
  if(generation===loadGeneration&&source===profile&&!requiresDSMCode(profile,e))
   toast(serverSongs.length?t("Using saved library. Server unavailable."):t("Server unavailable"));
 }
}
async function loadSource(id: string): Promise<void> {
 if(source!==id)resetDiscography();
 if(source!==id&&isRadioView(view))view="library";
 if(stationActive()&&source!==id){ratings.clear();backStack=[];forwardStack=[];remoteEntries=null;if(isFolder(view)||familyRoute(view)||view==="shared"||view.startsWith("server-playlist:"))view="library";}
 resetGenres();
 const generation=++loadGeneration;++navigationGeneration;const previousSongs=serverSongs;source=id;error="";clearSelection();++playlistRequest;playlistStatus="ready";playlistLoadedAt=0;serverPlaylists=[];serverPlaylistSongs=[];recentMix=[];classicRandom=[];randomMix=undefined;serverSongs=[];rebuildLibrary();busy=!songs.length;render();
 try{
  const cached=demo?previousSongs:id==="local"?[]:await Service.cachedLibrary(id);if(generation!==loadGeneration)return;
  if(cached.length){setServerSongs(cached);busy=false;render();}
  if(offlineMode()){state.settings.source=id;if(!demo)await Service.saveSettings(state.settings);return;}
  const result=demo?previousSongs:await connection.load(id);if(generation!==loadGeneration)return;
  setServerSongs(result,true);state.settings.source=id;void loadStationGenres(id,generation);void refreshPlaylists();
  if(!demo)await Service.saveSettings(state.settings);
 }catch(e){if(generation!==loadGeneration||requiresDSMCode(id,e))return;if(songs.length){toast(t("Using saved library. Server unavailable."));}else error=errorText(e);}
 finally{if(generation===loadGeneration){busy=false;render();}}
}
/** 按当前入口、专辑、艺人或歌单计算歌曲视图。 */
function stationSongs(): Song[] {
 if((view==="playing-queue"||view==="history:queues")&&!globalSearch())return [];
 if(view==="advanced"&&!globalSearch()){
  if(!includesSource(advanced.sourceID,source))advanced.sourceID=combinedSource;
  const items=smartSongs(songs,activeSearch(advanced),state.stats,state.favorites,new Set(cachedSongs.map(song=>song.id)));
  return search.trim()?items.filter(queryMatches):items;
 }
 const family=familyRoute(view);
 let result=family?familyTracks(family):songs;
 if(view.startsWith("composer:"))result=songs.filter(s=>(s.composer||"")===view.slice(9));
 if(view==="downloads")result=cachedSongs;
 if(isRadioView(view))result=radioList();
 if(view.startsWith("podcast:"))result=episodeSongs;
 if(view==="favorites"){
  const filter=favoriteSource();
  result=favoriteTracks().filter(song=>filter==="all"||song.profileID===filter);
 }
 const group=favoriteGroup(view);
 if(group){
  const liked=favoriteKeys(group);
  result=liked.size?songs.filter(song=>liked.has(collectionKeys[group](song))||
   group==="artists"&&!!song.albumArtist&&liked.has(song.albumArtist)):[];
 }
 if(view==="favorites:playlists")result=[];
 if(view==="favorites:podcasts")result=favoriteSongs().filter(song=>song.profileID==="podcast");
 if(view==="favorites:radio")result=favoriteSongs().filter(song=>song.profileID==="radio");
 if(view==="history")result=state.history||[];
 if(view==="local")result=state.imports;
 if(view==="server")result=serverSongs;
 if(view.startsWith("album:")){
  const anchor=queueAlbumTrack(view);
  const id=anchor?albumID(anchor):view.slice(6);
  result=songs.filter(song=>albumID(song)===id);
 }
 if(view.startsWith("artist:"))result=songs.filter(s=>s.artist===view.slice(7)||s.albumArtist===view.slice(7));
 if(view==="shared"||view.startsWith("server-playlist:"))result=serverPlaylistSongs;
 else if(isFolder(view)&&!globalSearch()){
  const provider=state.profiles.find(p=>p.id===source)?.providerType||"local";
  const {root,parts}=folderLocation(view);
  if(view==="folders"&&source!=="local"&&state.imports.length)
   directory=sourceRoots(serverSongs,state.imports,sourceName(source),t("Local music"));
  else if(root==="local"||source==="local")directory=localDirectory(state.imports,"local",parts);
  else directory=remoteEntries?remoteDirectory(remoteEntries,serverSongs):localDirectory(serverSongs,provider,parts);
  if(search)directory.children=directory.children.filter(child=>matches(child.name));
  const direction=customSort.key==="title"&&customSort.descending?-1:1;
  directory.children.sort((a,b)=>direction*collator.compare(a.name,b.name));
  result=directory.files;
 }
 else if(view.startsWith("playlist:")){const playlist=state.playlists.find(p=>p.id===view.slice(9));result=playlist?.smart?smartSongs(songs,playlist.smart,state.stats,state.favorites,new Set(cachedSongs.map(song=>song.id))):playlist?.songs||[];}
 if(view==="duplicates")result=possibleDuplicates(songs);
 if(view.startsWith("mix:"))result=builtInMixSongs(view.slice(4));
 if(globalSearch())result=songs;
 if(ratings.size)result=result.filter(song=>ratings.has(songRating(song.id)));
 const filtered=search.trim()?result.filter(queryMatches):result;
 if(view==="statistics"&&!globalSearch()){
  const ranked=mostPlayed(filtered,state.stats);
  if(listeningGroup!=="tracks"||customSort.key==="default"||customSort.key==="playCount"&&customSort.descending)return ranked;
  return orderSongs(ranked,customSort.key,customSort.descending);
 }
 if(globalSearch()&&resultGroup==="Albums"){
  const ids=new Set(filtered.filter(albumMatches).map(albumID));
  return orderSongs(result.filter(song=>ids.has(albumID(song))));
 }
 if(isFolder(view)&&!globalSearch()&&customSort.key==="default")return orderSongs(filtered,"title",false);
 if(customTrackOrder()||!globalSearch()&&isRadioView(view))return orderSongs(filtered,customSort.key,customSort.descending);
 return orderSongs(filtered);
}

/** 将 Audio Station 的系统歌单文案键转换成当前语言，保留自建歌单的名称。 */
function serverPlaylistName(name: string): string { return sharedPlaylist(name) ? t("Shared songs") : name; }
/** 返回当前内容标题。 */
function title(): string {
 if(!stationActive())return classicView(viewContext()).title();
 if(isFolder(view)&&directory.rootName)return trail(view).at(-1)?.name||directory.rootName;
 const family=familyRoute(view);
 if(family)return genreTrail(family).slice(1).map(item=>item.label).join(" / ");
 if(view.startsWith("favorites:"))return t("Favorites");
 if(view==="history:queues")return t("History");
 if(isRadioView(view))return t("Stations");
 if(view==="server")return sourceName(source);
 if(view==="shared")return t("Shared songs");
 if(stationTitles[view])return t(stationTitles[view],t(nav.find(item=>item[0]===view)?.[1]||stationTitles[view]));
 if(view.startsWith("composer:"))return view.slice(9)||t("Unknown composer"); if(view==="mix:random")return t("Random 100");if(view.startsWith("mix:"))return t(builtInMixes.find(mix=>mix[0]===view.slice(4))?.[1]||"Smart mixes");if(view.startsWith("server-playlist:"))return serverPlaylistName(serverPlaylists.find(p=>p.id===view.slice(16))?.name||t("Server playlists"));if(view.startsWith("genre:"))return view.slice(6);if(view.startsWith("folder:"))return t("Folders"); if(view.startsWith("podcast:"))return findPodcast(view.slice(8))?.title||t("Podcasts");if(view.startsWith("album:track:"))return queueAlbumTrack(view)?.album||t("Albums");if(view.startsWith("album:")){try{return JSON.parse(view.slice(6))[0];}catch{return view.slice(6);}}if(view.startsWith("artist:"))return view.slice(7);if(view.startsWith("playlist:"))return state.playlists.find(p=>p.id===view.slice(9))?.name||t("Playlists");return t(nav.find(n=>n[0]===view)?.[1]||"Settings"); }
/** 生成可聚焦的工具按钮，暂不可用的操作保留一致布局并禁止触发。 */
function tool(action: string,name: string,label: string,active=false,disabled=false): string { return `<button class="icon-button${active?" active":""}" data-action="${action}" title="${h(t(label))}" aria-label="${h(t(label))}" ${["shuffle","repeat","lyrics","queue","pin-mini","follow-lyrics","now-playing"].includes(action)?`aria-pressed="${active}"`:""} ${disabled?"disabled":""}>${icon(name)}</button>`; }

/** 以专辑名和专辑艺人区分同名发行，兼容旧版仅存专辑名的入口。 */
function queueAlbumTrack(route:string){
 const prefix="album:track:";
 if(!route.startsWith(prefix))return;
 const id=route.slice(prefix.length);
 return songs.find(s=>s.id===id)??queue.find(s=>s.id===id);
}
// A shared album artist takes precedence, including on compilations. Without it,
// use a release directory (merging disc subfolders) or the artist for loose files.
function albumID(song:Song):string {
 const title=song.album||song.title;
 const artist=song.albumArtist?.trim();
 if(artist)return JSON.stringify([title,artist]);
 const path=(song.libraryPath||(song.profileID==="local"?song.path:"")||"").replace(/\\/g,"/");
 const folder=path.slice(0,path.lastIndexOf("/")+1).replace(/(^|\/)(?:cd|disc|disk)[ _-]*\d+\/$/i,"$1");
 const basename=folder.split("/").at(-2)||"";
 const release=song.album&&folder&&(!song.artist||basename.toLowerCase().includes(song.album.trim().toLowerCase())||/^(?:19|20)\d\d\b/.test(basename));
 return JSON.stringify([title,"",release?"folder":"artist",release?folder:song.artist?.trim()||folder||song.id]);
}
/** 返回独立专辑，合辑优先使用服务器提供的专辑艺人。 */
function albumYear(tracks:Song[]){
 // Prefer the most frequent valid tag. Break ties deterministically so
 // reversing a sort cannot change the displayed year of a compilation.
 const counts=new Map<number,number>();
 let result=0,highest=0;
 for(const {year} of tracks){
  if(!year||year<1||year>9999)continue;
  const count=(counts.get(year)||0)+1;
  counts.set(year,count);
  if(count>highest||count===highest&&year<result){result=year;highest=count;}
 }
 return result;
}
function uniqueAlbums(list: Song[]): Song[] {
 const items=Array.from(groupSongs(list,albumID).values(),tracks=>{
  const year=albumYear(tracks);
  const representative=tracks.find(song=>song.year===year)||tracks[0];
  const art=representative.artwork||tracks.find(song=>song.artwork)?.artwork;
  return art&&!representative.artwork?{...representative,artwork:art}:representative;
 });
 const artist=view.startsWith("artist:")||!!familyRoute(view)?.artist;
 const yearOrder=artist?state.settings.artistAlbumYear:
  view==="albums"&&state.settings[libraryPreference("librarySort")]==="year"?
   (state.settings[libraryPreference("sortDescending")]==="true"?"desc":"asc"):"";
 if(yearOrder)items.sort((a,b)=>{
  if(!a.year||!b.year)return Number(!a.year)-Number(!b.year);
  return (yearOrder==="desc"?-1:1)*(a.year-b.year)||collator.compare(a.album,b.album);
 });
 return items;
}

function artistAlbumOrder():string {
 const order=state.settings.artistAlbumYear;
 return `<button class="album-year-order" data-action="artist-album-year" title="${h(t("Sort by")+" · "+t("Year"))}" aria-pressed="${!!order}">${t("Year")}${icon(order==="desc"?"arrow-down":order==="asc"?"arrow-up":"arrow-up-down")}</button>`;
}
/** 将时长格式化为合集概要。 */
function collectionDuration(list: Song[]): string { const minutes=Math.round(list.reduce((total,song)=>total+song.duration,0)/60);return minutes>=60?`${countLabel(Math.floor(minutes/60),"hours")} ${countLabel(minutes%60,"minutes")}`:countLabel(minutes,"minutes"); }
/** 按用户选择稳定排序；专辑默认按碟号与音轨播放。 */
const customSort={key:"default",descending:false};
function customTrackOrder(){
 return !globalSearch()&&(isFolder(view)||view.startsWith("podcast:")||view==="favorites:radio"||view==="favorites:podcasts"||view.startsWith("mix:")||view.startsWith("playlist:")&&!!state.playlists.find(p=>p.id===view.slice(9))?.smart);
}
function albumTracks(list:Song[]){
 return [...list].sort((a,b)=>(a.discNumber||0)-(b.discNumber||0)||(a.trackNumber||0)-(b.trackNumber||0));
}
function orderSongs(list: Song[],key=state.settings[libraryPreference("librarySort")]||"default",descending=state.settings[libraryPreference("sortDescending")]==="true"): Song[] {
 if(key==="default"&&stationActive()&&globalSearch()){
  const term=search.trim().toLocaleLowerCase();
  const buckets:Song[][]=[[],[],[],[]];
  for(const song of list){
   const title=song.title.toLocaleLowerCase();
   buckets[title===term?0:title.startsWith(term)?1:title.includes(term)?2:3].push(song);
  }
  const ranked=buckets.flat();
  return descending?ranked.reverse():ranked;
 }
 if(key==="default"&&descending&&view==="local"&&stationActive()&&!globalSearch())return [...list].reverse();
 if(key==="default")return view.startsWith("album:")||familyRoute(view)?.album?albumTracks(list):list;
 const direction=descending?-1:1;
 return [...list].sort((a,b)=>{
  if(key==="title"&&isFolder(view)&&!globalSearch())return direction*collator.compare(directory.names.get(a.id)||a.title,directory.names.get(b.id)||b.title);
  if(key==="trackNumber")return direction*((a.discNumber||0)-(b.discNumber||0)||a.trackNumber-b.trackNumber);
  if(view==="radio"&&key==="artist"&&!globalSearch())return direction*collator.compare(a.codec||a.artist,b.codec||b.artist);
  if(key==="publishedAt")return direction*((a.publishedAt||0)-(b.publishedAt||0));
  if(key==="profileID")return direction*collator.compare(sourceName(a.profileID),sourceName(b.profileID));
  if(key==="rating"||key==="playCount"||key==="lastPlayed")return direction*((state.stats[a.id]?.[key]||0)-(state.stats[b.id]?.[key]||0));
  const x=a[key as keyof Song],y=b[key as keyof Song];
  return direction*(typeof x==="number"&&typeof y==="number"?x-y:collator.compare(String(x||""),String(y||"")));
 });
}
/** 保存浏览历史并加载需要远端请求的页面。 */
function podcastLocation(){
 return {
  podcast:view.startsWith("podcast:")?activePodcast:undefined,
  pages:view.startsWith("podcast:")?podcastPages:undefined,
  directory:view==="podcasts"?podcastBrowser:undefined
 };
}

function stationLocation():LocationState {
 const inQueue=stationQueue();
 return {view,radio:radioQuery,feed:radioFeed,search,scope:searchScope,resultGroup,listeningGroup,
  ...podcastLocation(),
  advanced:view==="advanced"?structuredClone(advanced):undefined,
  label:globalSearch()?t("Search results"):title(),
  scroll:inQueue?underQueueScroll:contentScroll(),left:inQueue?underQueueLeft:tableScroll()?.scrollLeft,
  queueOverlay:queueOpen,queueTop:inQueue?app.querySelector(".queue-list")?.scrollTop:undefined,queueSelection,
  sort:{...customSort},ratings:[...ratings],selection:[...selected],collectionSelection,groupIds:[...selectedGroups],folderSelection:[...selectedFolders]};
}

async function stationHistory(back:boolean){
 const from=back?backStack:forwardStack;
 const target=from.pop();
 if(!target)return;
 (back?forwardStack:backStack).push(stationLocation());
 await navigate(target.view,false,target.radio,target.feed,undefined,target);
 if(view!==target.view)return;
 search=target.search;searchScope=target.scope;resultGroup=target.resultGroup||"";
 if(target.listeningGroup)listeningGroup=target.listeningGroup;
 if(target.advanced)advanced=target.advanced;
 if(target.sort)Object.assign(customSort,target.sort);
 for(const rating of target.ratings||[])ratings.add(rating);
 selected=new Set(target.selection);
 collectionSelection=target.collectionSelection||"";
 target.groupIds?.forEach(id=>selectedGroups.add(id));
 target.folderSelection?.forEach(id=>selectedFolders.add(id));
 if(target.queueTop!=null){
  queueOpen=!!target.queueOverlay;
  queueSelection=target.queueSelection??-1;
 }
 render();
 if(target.queueTop!=null){
  underQueueScroll=target.scroll;underQueueLeft=target.left||0;
  app.querySelector(".queue-list")?.scrollTo({top:target.queueTop,behavior:"instant"});
  refreshLists();
 }else{
  restoreScroll(target.scroll);
  tableScroll()?.scrollTo({left:target.left||0});
 }
}

async function navigate(destination: string, history=true, query?:RadioQuery, feed="", origin?:QueueOrigin, restore?:Pick<LocationState,"podcast"|"directory"|"pages">): Promise<void> {
 if(view==="settings"&&destination!==view&&preferencesDraft&&!await leavePreferences())return;
 if(destination!==view)resetDiscography();
 if(destination==="library")refreshPins();
 if(destination==="radio"&&(!query||!radioProfile()))destination="user-radio";
 const smart=destination.startsWith("playlist:")?state.playlists.find(item=>item.id===destination.slice(9))?.smart:undefined;
 if(smart&&smart.sourceID!==combinedSource&&smart.sourceID!==source&&!(stationActive()&&smart.sourceID==="local")){if(reconnectIfNeeded(smart.sourceID))return;await loadSource(smart.sourceID);}
 const generation=++navigationGeneration,profile=source;
 const station=stationActive();
 if(history&&(destination!==view||query||(station&&search)||queueOpen)){
  backStack.push(station?stationLocation():{...podcastLocation(),view,radio:radioQuery,feed:radioFeed,search,scope:searchScope,scroll:contentScroll()});forwardStack=[];
 }
 if(station){
  if(view!==destination){customSort.key="default";customSort.descending=false;listeningGroup="tracks";}
  ratings.clear();rangeStart="";lastRowClick.key="";
  if(stationQueue()||destination==="playing-queue"){queueOpen=false;queueSelection=-1;}
 }
 page=0;
 if(destination==="playing-queue"&&searchScope==="page")searchScope="library";
 if(destination==="settings"){searchScope="library";queueOpen=false;}
 if(destination==="advanced"&&history){
  if(search.trim())advanced=newSearch(searchScope,search.trim());
  searchScope="library";
 }
 view=destination;nowPlaying=false;resultGroup="";search="";clearSelection();error="";busy=false;
 try {
  if(station){
   const family=familyRoute(destination);
   if(family&&!family.exact&&serverGenres?.includes(family.name)&&!genreMembers.has(family.name)){
    busy=true;render();
    await loadFamily(profile,family.name,loadGeneration);
   }
   if(isFolder(destination)){
    remoteEntries=null;
    const {root,parts}=folderLocation(destination);
    if(!demo&&root!=="local"&&!(destination==="folders"&&state.imports.length)&&isStationSource(profile)&&!serverSongs.some(song=>song.libraryPath?.includes("/"))){
     busy=true;render();
     const entries=await Service.stationFolder(profile,parts.at(-1)?.id||"");
     if(generation===navigationGeneration)remoteEntries=entries;
    }
   }
   if(destination==="shared"){
    busy=true;serverPlaylistSongs=[];render();
    const lists=Date.now()-playlistLoadedAt<60000?serverPlaylists:demo?[]:await Service.serverPlaylists(profile);
    if(generation!==navigationGeneration)return;
    const shared=lists.find(p=>sharedPlaylist(p.name));
    if(shared){
     const tracks=await Service.serverPlaylistSongs(profile,shared.id);
     if(generation===navigationGeneration){serverPlaylistSongs=tracks;registerSongs(tracks);}
    }
   }
   if(generation!==navigationGeneration)return;
  }
  if(destination==="playlists"||destination==="favorites:playlists")void refreshPlaylists();
  if(destination.startsWith("server-playlist:")){
   busy=true;serverPlaylistSongs=[];render();
   const result=demo?songs.slice(0,8):await Service.serverPlaylistSongs(profile,destination.slice(16));
   if(generation===navigationGeneration){serverPlaylistSongs=result;registerSongs(result);}
  }
  if(!station&&destination==="mix:random")classicRandom=randomizedSongs(songs).slice(0,80);
  if(destination==="mix:added"){
   const provider=state.profiles.find(p=>p.id===profile)?.providerType;
   const combined=station&&profile!=="local";
   recentMix=combined?recentTracks([],state.imports):[];
   busy=!recentMix.length;render();
   try{
    // File shares have no added dates. Local imports still contribute to the mix.
    const result=provider==="smb"||provider==="webDAV"?[]:
     demo?[...serverSongs].reverse().slice(0,120):await Service.recentSongs(profile);
    if(generation===navigationGeneration){recentMix=combined?recentTracks(result,state.imports):result;registerSongs(result);}
   }catch(e){if(!combined||!recentMix.length)throw e;}
  }
  if(destination==="downloads"){busy=true;render();const result=demo?songs:await Service.downloads();if(generation===navigationGeneration){cachedSongs=result;registerSongs(result);}}
  if(isRadioView(destination)){
   const nas=radioProfile();
   const fallback=destination==="radio"?"SHOUTcast":destination==="favorite-radio"?"favorites":"browser";
   radioQuery=query&&radioRoute(query.source)===destination?query:{source:fallback};
   if(!nas&&radioQuery.source==="Favorite")radioQuery={source:"favorites"};
   if(!nas&&radioQuery.source==="UserDefined")radioQuery={source:"local"};
   const q=radioQuery;
   radioNext=0;
   if(q.source==="browser"){customSort.key="default";customSort.descending=false;}
   radioFeed=q.source==="local"&&(feed==="manual"||state.radioFeeds?.some(f=>f.id===feed))?feed:"";
   if(q.source==="local"||q.source==="favorites"){
    radioSongs=[];radioCategories=[];radioMore=false;return;
   }
   busy=true;radioMore=false;radioSongs=[];radioCategories=[];render();
   if(demo){radioSongs=songs;return;}
   if(q.source==="browser"&&q.filters){
    await loadStationPage(0);
    return;
   }
   const seen=new Set<string>();
   let offset=0;
   do {
    const directory=q.source==="browser"||q.source==="SHOUTcast";
    const container=q.category?.id||(q.source==="browser"?"":q.source);
    const result=await Service.browseRadio(q.source==="browser"?"":nas,container,directory?q.keyword||"":"",offset);
    if(generation!==navigationGeneration)return;
    const before=seen.size;
    radioCategories.push(...result.categories);
    for(const song of result.stations){
     if(seen.has(song.id))continue;
     seen.add(song.id);radioSongs.push(song);
    }
    registerSongs(result.stations);
    radioMore=result.next>offset&&seen.size>before;
    if(radioMore){busy=false;render();}
    offset=result.next;
   }while(radioMore);
  }
  if(destination==="podcasts"){
   await loadPodcastDirectory(restore?.directory??{...podcastBrowser,mode:"explore",keyword:"",items:undefined,error:""},generation);
  }
  if(destination.startsWith("podcast:")){
   const show=restore?.podcast??findPodcast(destination.slice(8));
   activePodcast=show;episodeSongs=[];podcastPages=restore?.pages;
   if(!show)throw new Error("Podcast not found");
   if(podcastPages)episodeSongs=podcastPages.episodes;
   else{
    busy=true;render();
    const result=demo?{show,episodes:songs.slice(0,8)}:await Service.podcastEpisodes(show);
    if(generation===navigationGeneration){
     activePodcast=result.show;
     podcastPages=new PodcastPages(result);
     episodeSongs=podcastPages.episodes;
     registerSongs(episodeSongs);
    }
   }
  }
 }catch(e){if(generation===navigationGeneration){
   radioMore=false;error=errorText(e);
   if(isRadioView(destination)&&radioQuery.source!=="browser")requiresDSMCode(profile,e);
  }}
 finally{if(generation===navigationGeneration){
   if(origin){
    if(origin.sort)Object.assign(customSort,origin.sort);
    if(origin.advanced)advanced=structuredClone(origin.advanced);
    for(const rating of origin.ratings||[])ratings.add(rating);
    search=origin.search||"";
    searchScope=origin.scope||"library";
    if(globalSearch())resultGroup="Tracks";
    if(destination==="statistics")listeningGroup="tracks";
   }
   const keep=isRadioView(destination)&&!busy&&radioSongs.length>0;
   busy=false;
   if(destination==="podcasts")renderPodcastResults();else render();
   if(!keep)app.querySelector(".content")?.scrollTo({
    top:0,left:0,behavior:destination==="library"&&history?"instant":"auto"
   });
  }}
}
/** 绘制专辑或艺人详情及可操作的关联资料库入口。 */
function collectionHeader(title:()=>string,albumCard:(song:Song)=>string,detailCover?:(song:Song)=>string): string {
 const first=shownSongs[0];if(!first)return "";
 const artist=view.startsWith("artist:");
 const year=artist?undefined:albumYear(shownSongs);
 const names=[...new Set(shownSongs.map(song=>song.albumArtist||song.artist).filter(Boolean))];
 const artistName=names.length===1?names[0]:t("Various artists");
 return `<section class="collection-header ${artist?"artist-detail":""}">${artist?artistImage(first,view.slice(7),title()):detailCover?detailCover(first):`<img src="${h(cover(first))}" data-cover="${h(first.album)}" alt="${h(title())}">`}<div><p class="eyebrow">${t(artist?"Artists":"Albums")}</p><h1>${h(title())}</h1>${!artist?`<button class="text-link" data-view="artist:${h(artistName)}">${h(artistName)}</button>`:""}<p class="muted">${countLabel(shownSongs.length,"Tracks")} · ${collectionDuration(shownSongs)}${year?` · ${year}`:""}</p><div class="actions"><button class="button primary" data-action="play-all">${icon("play")}${t("Play all")}</button><button class="button" data-action="shuffle-all">${icon("shuffle")}${t("Shuffle")}</button><button class="button" data-action="queue-next-all">${icon("list-start")}${t("Play next")}</button><button class="button" data-action="queue-last-all">${icon("list-end")}${t("Add to queue")}</button></div></div></section>${artist?`${artistAlbums(view.slice(7),uniqueAlbums(shownSongs),()=>uniqueAlbums(songs.filter(song=>song.artist===view.slice(7)||song.albumArtist===view.slice(7))),albumCard,artistAlbumOrder(),state.settings,icon,h,mediaURL,stationActive())}<div class="section-title"><h2>${t("All songs")}</h2></div>`:""}`;
}
const playback=playbackStore(Service,error=>toast(t("Queue")+" · "+errorText(error)));
const updates=desktopUpdates(app,demo,()=>refreshToolbar(),async()=>{savePlayback();await playback.drain();});
let playbackReady=false;
let volumeTimer:number|undefined;
function flushVolume(){
 if(volumeTimer===undefined)return;
 window.clearTimeout(volumeTimer);
 volumeTimer=undefined;
 void Service.saveSettings(state.settings).catch(error=>toast(errorText(error)));
}
function saveVolumeLater(){
 if(demo)return;
 window.clearTimeout(volumeTimer);
 volumeTimer=window.setTimeout(flushVolume,250);
}
window.addEventListener("pagehide",flushVolume);
function savePlayback():void {
 if(demo||!playbackReady)return;
 const position=queue[current]?.profileID==="radio"?0:transport().src&&transport().readyState>0?transport().currentTime:resumePosition;
 playback.save({queue,current,position,shuffle,repeat,queueTitle,origin:queue.length?queueOrigin:undefined});
}

async function restorePlayback():Promise<void> {
 try{
  const known=new Map([...state.cached,...state.history,...songs,...(state.radioFeeds||[]).flatMap(f=>f.stations)].map(song=>[song.id,song]));
  const saved=await playback.load(known);
  if(saved){
   ({queue,current,position:resumePosition,queueTitle,shuffle,repeat,origin:queueOrigin}=saved);
   resetLyrics();
  }
  playbackReady=true;
 }catch(error){
  // Leave the disk snapshot intact if startup failed. A new queue can replace it.
  toast(t("Queue")+" · "+errorText(error));
 }
}
// Queue edits replace the array. Only undo consecutive edits to that exact sequence.
type QueueEdit={before:Song[];after:Song[];from:number;to:number;index:number;position:number};
const queueEdits:QueueEdit[]=[];
function lastQueueEdit(){
 if(queueEdits.at(-1)?.after!==queue)queueEdits.length=0;
 return queueEdits.at(-1);
}
function replaceEditedQueue(after:Song[],from:number,to:number){
 lastQueueEdit();
 queueEdits.push({before:queue,after,from,to,index:current,position:playhead()});
 if(queueEdits.length>10)queueEdits.shift();
 queue=after;
}
function undoQueueEdit(){
 const edit=lastQueueEdit();
 if(!edit)return;
 cancelTransition();
 queueEdits.pop();
 // Reinsert a removed slot around the current song, even if playback has advanced.
 if(!queue.length){
  current=edit.index;resumePosition=edit.position;
 }else if(edit.to<0){
  if(current>=edit.from)current++;
 }else current=movedPosition(current,edit.to,edit.from);
 queue=edit.before;
 queueSelection=edit.from;
 syncNowPlaying();render();
 const list=app.querySelector<HTMLElement>(".queue-list");
 if(list)centerItem(list,queueSelection);
}

/** 修改队列并保持当前歌曲身份，删除当前项时立即切换或停止。 */
async function editQueue(index:number,operation:string,target=-1): Promise<void> {
 queuePage=-1;
 if(index<0||index>=queue.length)return;
 const removing=operation==="remove";
 const destination=target>=0?target:index+(operation==="up"?-1:1);
 if(!removing&&(destination<0||destination>=queue.length))return;
 cancelTransition();const wasPlaying=!transport().paused;
 const updated=queue.slice();
 const [song]=updated.splice(index,1);
 if(!removing)updated.splice(destination,0,song);
 replaceEditedQueue(updated,index,removing?-1:destination);
 queueSelection=removing?-1:destination;
 // The same song may occur more than once. Follow the playing position.
 if(removing&&index===current){
  unloadTrack();resumePosition=0;
  current=queue.length?Math.min(index,queue.length-1):-1;
  if(!queue.length)sleepTimer.stopSession();
  if(wasPlaying&&current>=0)await play(current);else syncNowPlaying();
 }else if(!removing)current=movedPosition(current,index,destination);
 else if(index<current)current--;
 savePlayback();render();
}
/** 将歌曲添加到下一首或队尾；空队列只准备歌曲，不自动播放。 */
function enqueue(list:Song[],next=false,destination?:string): void {
 if(!list.length)return;
 if(!queue.length){queueOrigin=playbackOrigin(destination);queueTitle=title();}
 queuePage=-1;cancelTransition();queue=insertTracks(queue,current,list,next);playbackReady=true;
 if(current<0)current=0;
 savePlayback();render();toast(t(next?"Play next":"Added to queue")); }
/** 用指针捕获完成窗口内拖放排序，保留歌曲按钮的普通点击行为。 */
function bindReorderRows(root:ParentNode,selector:string,move:(from:HTMLElement,to:HTMLElement)=>Promise<void>): void {
 root.querySelectorAll<HTMLElement>(selector).forEach(row=>{
  row.onpointerdown=event=>{
   const target=event.target as HTMLElement;
   if(event.button!==0||target.closest("button,input,summary,a")&&!target.closest("[data-reorder]"))return;
   event.preventDefault();row.setPointerCapture(event.pointerId);
   const x=event.clientX,y=event.clientY;let destination:HTMLElement|null=null;
   /** 清除本次拖动高亮与临时事件。 */
   const finish=():void=>{destination?.classList.remove("drop-target");row.onpointermove=null;row.onpointerup=null;row.onpointercancel=null;if(row.hasPointerCapture(event.pointerId))row.releasePointerCapture(event.pointerId);};
   row.onpointermove=pointer=>{destination?.classList.remove("drop-target");destination=document.elementFromPoint(pointer.clientX,pointer.clientY)?.closest<HTMLElement>(selector)||null;if(destination!==row)destination?.classList.add("drop-target");};
   row.onpointerup=pointer=>{const to=destination;finish();if(to&&to!==row&&Math.hypot(pointer.clientX-x,pointer.clientY-y)>6)void run(()=>move(row,to));};
   row.onpointercancel=finish;
  };
 });
}

/** 保存本地歌单编辑，先完成持久化再更新界面。 */
async function updatePlaylist(playlist:Playlist): Promise<void> { if(!demo)await Service.savePlaylist(playlist);state.playlists=state.playlists.map(item=>item.id===playlist.id?playlist:item);render(); }
/** 显示歌单重命名表单，提交前保留原名称。 */
function renamePlaylist(): void {
 const playlist=state.playlists.find(item=>item.id===view.slice(9));if(!playlist)return;
 modal(`${dialogHeading(t("Rename playlist"))}<form id="rename-playlist"><label>${t("Name")}<input name="name" required value="${h(playlist.name)}"></label>${submitFooter()}</form>`);
 document.querySelector<HTMLFormElement>("#rename-playlist")!.onsubmit=event=>{event.preventDefault();const name=String(new FormData(event.currentTarget as HTMLFormElement).get("name")||"").trim();if(name)void run(async()=>{await updatePlaylist({...playlist,name});closeModal();});};
}
/** 以只读信息展示音轨标签、音质和文件位置。 */
function trackInfo(song:Song): void {
 const fields=[["Title",song.title],["Artists",song.artist],["Albums",song.album],["Album Artist",song.albumArtist],["Genres",song.genre],["Year",song.year],["Track number",song.trackNumber],["Disc number",song.discNumber],["Duration",duration(song.duration)]];
 const rows=(entries:unknown[][])=>entries.filter(([,value])=>value).map(([key,value])=>`<div><dt>${h(t(String(key)))}</dt><dd>${h(value)}</dd></div>`).join("");
 function signal(format?:import("./mygo").SourceFormat){
  const rate=format?.sampleRate||song.sampleRate,bitrate=format?.bitrate||song.bitrate;
  return rows([["Codec",song.codec?.toUpperCase()],["Bit depth",format?.bitDepth?`${format.bitDepth} bit`:""],["Channels",format?.channels],
   ["Sample rate",rate?`${rate/1000} kHz`:""],["Bitrate",bitrate?`${Math.round(bitrate/(song.profileID==="radio"?1:1000))} kbps`:""],
   ["Output device",queue[current]?.id===song.id&&!transport().paused?cast.device?.name||output.current():""],
   ["Track gain",song.trackGain==null?"":`${song.trackGain} dB`],["Album gain",song.albumGain==null?"":`${song.albumGain} dB`]]);
 }
 modal(`${dialogHeading(t("Song information"))}<div class="rating-summary">${ratingControl(song)}<p class="audio-note muted">${t("Play count")}: ${state.stats[song.id]?.playCount||0}</p></div>
  <dl class="track-information">${rows(fields)}${rows([["File path",song.libraryPath||(isStationSource(song.profileID)?"":song.path)]])}</dl>
  <section id="signal-details"><h3>${t("Signal details")}</h3><dl class="track-information">${signal()}</dl></section>
  ${dialogFooter()}`);
 const details=document.querySelector<HTMLElement>("#signal-details")!;
 const values=details.querySelector("dl")!;
 details.hidden=!values.childElementCount;
 if(!demo&&(song.profileID==="local"||cachedSongs.some(item=>item.id===song.id))){
  void Service.sourceAudioFormat(song.id).then(format=>{
   if(!details.isConnected)return;
   values.innerHTML=signal(format);
   details.hidden=!values.childElementCount;
  }).catch(()=>{/* Existing tags remain available even for a missing file. */});
 }
}

/** 提供键盘可达的零到五星评分，不将评分与赞助状态关联。 */
function ratingControl(song:Song):string {
 const rating=state.stats[song.id]?.rating||0;
 return `<div class="rating-control" aria-label="${h(t("Rating"))}">${[1,2,3,4,5].map(value=>`<button class="${value<=rating?"rated":""}" data-rate-song="${h(song.id)}" data-rating="${value}" aria-pressed="${value===rating}" aria-label="${value}/5">${icon("star")}</button>`).join("")}<button class="clear-rating" data-rate-song="${h(song.id)}" data-rating="0">${t("Clear rating")}</button></div>`;
}

// Browsing, refreshing metadata and changing the playback order must never
// reroll a mix. Persist just its IDs, scoped to the current library.
function random100(regenerate=false):Song[]{
 if(!regenerate&&randomMix?.source===source&&randomMix.library===songs)return randomMix.tracks;
 const key="dsaudio.random100."+source;
 let ids=regenerate?undefined:randomMix?.source===source?randomMix.ids:undefined;
 if(!regenerate&&!ids){
  try{
   const saved=JSON.parse(localStorage.getItem(key)||"null");
   if(Array.isArray(saved)&&saved.length&&saved.length<=100&&saved.every(id=>typeof id==="string"))ids=saved;
  }catch{/* Storage may be disabled. The in-memory mix still works. */}
 }
 if(!ids){
  // Recover a pre-upgrade Random100 queue on first use, if available.
  const origin=queueOrigin??(queue[current]&&previousOrigin(queue[current]));
  const resume=!regenerate&&queue.length>0&&origin?.view==="mix:random"&&origin.source===source;
  if(!resume&&(!songs.length||busy))return [];
  ids=(resume?queue:randomizedSongs(songs)).slice(0,100).map(song=>song.id);
  if(!ids.length)return [];
  try{localStorage.setItem(key,JSON.stringify(ids));}catch{/* Keep this session's mix. */}
 }
 const known=new Map(songs.map(song=>[song.id,song]));
 const tracks=ids.map(id=>known.get(id)).filter((song):song is Song=>!!song);
 randomMix={source,ids,library:songs,tracks};
 return tracks;
}

/** 内置精选使用真实历史、评分、缓存与服务器顺序，不用无关歌曲填补空结果。 */
function builtInMixSongs(id:string):Song[] {
 // Hearts on albums, artists and playlists never expand into track likes.
 if(id==="favorites")return favoriteTracks();
 if(id==="recent")return state.history.slice(0,80);
 if(id==="frequent")return mostPlayed(songs,state.stats).slice(0,30);
 if(id==="random")return stationActive()?random100():classicRandom;
 if(id==="rated")return songs.filter(song=>(state.stats[song.id]?.rating||0)>=4).sort((a,b)=>(state.stats[b.id]?.rating||0)-(state.stats[a.id]?.rating||0)||a.title.localeCompare(b.title));
 if(id==="releases")return newReleases(songs);
 if(id==="added")return recentMix;
 if(id==="downloaded")return cachedSongs;
 return [];
}

/** 将空集合的原因与可采取的下一步显示在当前模块内。 */
function emptyPanel(name:string,heading:string,description:string|{error:string}="",actions=""):string {
 const message=typeof description==="string"?h(t(description)):h(description.error);
 if(!stationActive())return `<div class="compact-empty">${icon(name)}<h3>${h(t(heading))}</h3><p>${message}</p></div>`;
 return `<section class="library-empty">${stationGlyph(name)||icon(name)}<h2>${h(t(heading))}</h2>
  ${message?`<p${typeof description==="string"?"":' role="alert"'}>${message}</p>`:""}
  ${actions?`<div class="actions">${actions}</div>`:""}</section>`;
}

/** 替换或清空队列前存档，保留曲目顺序、当前歌曲和播放位置。 */
async function archiveQueue(replacement?:Song[]):Promise<void> {
 if(!queue[current]||replacement&&replacement.length===queue.length&&replacement.every((song,index)=>song.id===queue[index].id))return;
 const snapshot={id:crypto.randomUUID(),title:queueTitle||t("Queue"),createdAt:Date.now(),songs:[...queue],current,position:playhead()};
 if(demo){state.queueHistory=[snapshot,...state.queueHistory.filter(old=>old.songs.length!==queue.length||old.songs.some((song,index)=>song.id!==queue[index].id))].slice(0,10);}
 else {
  try{state.queueHistory=await Service.archiveQueue(snapshot);}
  catch(error){toast(t("Queue history")+" · "+errorText(error));}
 }
}

/** 恢复完整历史队列并继续播放，恢复动作也保存原来正在听的队列。 */
async function restoreQueue(id:string):Promise<void> {
 const snapshot=demo?state.queueHistory.find(item=>item.id===id):await Service.loadArchivedQueue(id);if(!snapshot?.songs.length)return;
 await archiveQueue(snapshot.songs);queue=[...snapshot.songs];queueTitle=snapshot.title;queueOrigin=undefined;shuffle=false;
 await play(Math.min(snapshot.current,queue.length-1),snapshot.position);savePlayback();
}

/** 收起所有曲目菜单，可选将键盘焦点交还到触发按钮。 */
function closeTrackMenus(restoreFocus=false):void {
 document.querySelectorAll<HTMLDetailsElement>(".track-menu[open]").forEach(menu=>{menu.open=false;if(restoreFocus)menu.querySelector<HTMLElement>("summary")?.focus();});
}

/** 固定菜单在内容可视区域内，根据余量向上展开，底部操作不被播放条裁切。 */
function bindStationTrackMenus(root:ParentNode=document):void {
 const menus=root instanceof HTMLDetailsElement?[root]:root.querySelectorAll<HTMLDetailsElement>(".track-menu");
 menus.forEach(menu=>{
  menu.onclick=event=>{if((event.target as HTMLElement).closest("button:not([aria-haspopup])"))menu.open=false;};
  if(menu.closest(".music-actions,.catalog-search,.nav-group"))bindFlyouts(menu);
  if(menu.closest(".music-actions,.catalog-search,.nav-group"))menu.addEventListener("focusout",e=>{
   if(e.relatedTarget&&!menu.contains(e.relatedTarget as Node))menu.open=false;
  });
  menu.ontoggle=()=>{
   if(!menu.open){delete menu.dataset.x;delete menu.dataset.y;delete menu.dataset.anchorY;return;}
   document.querySelectorAll<HTMLDetailsElement>(".track-menu[open]").forEach(other=>{if(other!==menu)other.open=false;});
   const anchor=menu.querySelector("summary")!.getBoundingClientRect(),popup=menu.querySelector<HTMLElement>("div")!,container=document.querySelector(".content-split")!.getBoundingClientRect();
   if(menu.closest(".music-actions,.catalog-search,.nav-group")){
    menu.dataset.anchorY=String(anchor.top);
    const y=Number(menu.dataset.y??anchor.bottom);
    popup.style.top=`${Math.max(4,Math.min(y,innerHeight-popup.offsetHeight-5))}px`;
    const field=menu.closest(".search-field")?.getBoundingClientRect();
    if(field)popup.style.top=`${field.bottom+1}px`;
    const left=menu.classList.contains("favorite-source")?anchor.right-popup.offsetWidth:field?.left??anchor.left;
    popup.style.left=`${Math.max(4,Math.min(Number(menu.dataset.x??left),innerWidth-popup.offsetWidth-5))}px`;
    return;
   }
   popup.style.maxHeight=`${Math.max(100,container.height-16)}px`;
   const height=popup.offsetHeight,width=popup.offsetWidth;
   const gap=menu.classList.contains("column-menu")?0:6;
   if(menu.classList.contains("home-settings")){
    // Leave the ellipsis clickable even when the panel won't fit above or below it.
    const below=anchor.bottom+4+height<=container.bottom-5;
    const above=anchor.top-4-height>=container.top+5;
    const side=anchor.right+5+width<=container.right?anchor.right+5:anchor.left-width-5;
    const left=below||above?anchor.left-10:side;
    popup.style.left=Math.max(container.left+5,Math.min(left,container.right-width-5))+"px";
    popup.style.top=Math.max(container.top+5,Math.min(!below&&above?anchor.top-4-height:anchor.bottom+4,container.bottom-height-5))+"px";
    return;
   }
   const tile=menu.closest(".artwork-tile");
   if(tile){
    const art=tile.getBoundingClientRect();
    const right=art.right+gap,left=art.left-gap-width;
    const x=right+width<=container.right-6?right:left>=container.left+6?left:anchor.right-width;
    popup.style.left=`${Math.max(container.left+6,Math.min(x,container.right-width-6))}px`;
    popup.style.top=`${Math.max(container.top+6,Math.min(anchor.top,container.bottom-height-6))}px`;
    return;
   }
   if(menu.hasAttribute("data-playlist-menu")&&menu.dataset.x){
    popup.style.left=Math.max(4,Math.min(Number(menu.dataset.x),innerWidth-width-6))+"px";
    popup.style.top=Math.max(4,Math.min(Number(menu.dataset.y),innerHeight-height-6))+"px";
    return;
   }
   const top=anchor.bottom+gap+height<=container.bottom-8?anchor.bottom+gap:anchor.top-gap-height;
   popup.style.top=`${Math.max(container.top+8,Math.min(top,container.bottom-height-8))}px`;
   popup.style.left=`${Math.max(12,Math.min(anchor.right-width,innerWidth-width-12))}px`;
  };
 });
 if(root!==document)return;
 const nav=app.querySelector<HTMLElement>(".sidebar nav");
 if(nav)nav.onscroll=()=>{
  const menu=nav.querySelector<HTMLDetailsElement>(".group-add[open]");
  if(menu&&Math.abs(menu.querySelector("summary")!.getBoundingClientRect().top-Number(menu.dataset.anchorY))>1)menu.open=false;
 };
 const content=contentScroller();
 if(content){
  let previous=content.scrollTop;
  content.onscroll=()=>{
   if(content.scrollTop!==previous)closeTrackMenus();
   previous=content.scrollTop;
  };
 }
}

function bindTrackMenus():void {
 document.querySelectorAll<HTMLDetailsElement>(".track-menu").forEach(menu=>{
  menu.onclick=event=>{if((event.target as HTMLElement).closest("button"))menu.open=false;};
  menu.ontoggle=()=>{
   if(!menu.open)return;
   document.querySelectorAll<HTMLDetailsElement>(".track-menu[open]").forEach(other=>{if(other!==menu)other.open=false;});
   const anchor=menu.querySelector("summary")!.getBoundingClientRect(),popup=menu.querySelector<HTMLElement>("div")!,container=document.querySelector(".content-split")!.getBoundingClientRect();
   popup.style.maxHeight=`${Math.max(100,container.height-16)}px`;
   const height=popup.offsetHeight,width=popup.offsetWidth;
   const top=anchor.bottom+6+height<=container.bottom-8?anchor.bottom+6:anchor.top-6-height;
   popup.style.top=`${Math.max(container.top+8,Math.min(top,container.bottom-height-8))}px`;
   popup.style.left=`${Math.max(12,Math.min(anchor.right-width,innerWidth-width-12))}px`;
  };
 });
 const content=document.querySelector<HTMLElement>(".content");if(content)content.onscroll=()=>closeTrackMenus();
}

/** 编辑可重复计算的智能歌单规则，并即时显示当前资料库的匹配数量。 */
function smartPlaylistModal(playlist?:Playlist):void {
 const initial=playlist?.smart||{sourceID:stationActive()?combinedSource:source,match:"all",rules:[{field:"favorite",operator:"equals",value:"true"}],sort:"title",descending:false,limit:100};
 const rules:PlaylistRule[]=initial.rules.map(rule=>({...rule}));
 modal(`${dialogHeading(t(playlist?"Edit smart playlist":"New smart playlist"))}<form id="smart-playlist-form">${playlistFields(playlist?.name||"",h)}<label>${t("Match rules")}<select name="match"><option value="all" ${initial.match==="all"?"selected":""}>${t("All rules")}</option><option value="any" ${initial.match==="any"?"selected":""}>${t("Any rule")}</option></select></label><div class="smart-rules"></div><button class="button subtle" type="button" data-add-rule>${icon("plus")}${t("Add rule")}</button><div class="form-grid"><label>${t("Sort by")}<select name="sort">${sortOptions(initial.sort)}</select></label><label>${t("Limit tracks")}<input name="limit" type="number" min="0" max="10000" value="${initial.limit}"></label></div><label class="checkbox-label"><input type="checkbox" name="descending" ${initial.descending?"checked":""}>${t("Descending")}</label><p class="audio-note muted" id="smart-results"></p><p class="form-error" role="alert"></p>${submitFooter()}</form>`);
 const form=document.querySelector<HTMLFormElement>("#smart-playlist-form")!;
 const artwork=bindPlaylistFields(form,playlist?.artwork);
 /** 从可见表单读取全部规则，保留用户正在编辑的值。 */
 const read=():SmartPlaylist=>{
  const data=new FormData(form);
  return {sourceID:initial.sourceID,match:String(data.get("match")),sort:String(data.get("sort")),descending:data.has("descending"),limit:Math.min(10000,Math.max(0,Number(data.get("limit"))||0)),rules};
 };
 const preview=():void=>{form.querySelector("#smart-results")!.textContent=`${smartSongs(songs,read(),state.stats,state.favorites,new Set(cachedSongs.map(song=>song.id))).length} ${t("Matching tracks")}`;};
 const draw=()=>{
  form.querySelector(".smart-rules")!.innerHTML=ruleRows(rules,{h,icon});
  form.querySelector<HTMLButtonElement>("[data-add-rule]")!.disabled=rules.length>=20;
  createIcons({icons});preview();
 };
 draw();
 bindRules(form,rules,structural=>{if(structural)draw()});
 form.oninput=preview;
 form.onsubmit=event=>{
  event.preventDefault();const name=String(new FormData(form).get("name")||"").trim();if(!name)return;
  const updated:Playlist={id:playlist?.id||"",name,songs:[],artwork:artwork(),smart:read()};const button=form.querySelector<HTMLButtonElement>('[type="submit"]')!;button.disabled=true;
  void(async()=>{try{const saved=demo?{...updated,id:updated.id||crypto.randomUUID()}:await Service.saveSmartPlaylist(updated);state.playlists=[...state.playlists.filter(item=>item.id!==saved.id),saved];closeModal();await navigate(`playlist:${saved.id}`);}catch(error){form.querySelector(".form-error")!.textContent=String(error);button.disabled=false;}})();
 };
}

const searchFields={library:"All categories",artist:"Artist",album:"Album",composer:"Composer",genre:"Genre",title:"Title",playlist:"Playlists",page:"Current view"};
// Normalize the query once, even when scanning all tags of a large library.
let lastQuery="",needle="";
function matches(value?:string) {
 if(search!==lastQuery){lastQuery=search;needle=search.trim().toLocaleLowerCase();}
 return (value||"").toLocaleLowerCase().includes(needle);
}
function albumMatches(song:Song){
 return matches(song.album)||matches(song.artist)||matches(song.albumArtist);
}
function globalSearch() {return !!search.trim()&&searchScope!=="page";}
function queryMatches(song:Song) {
 if(resultGroup==="Genres")return matches(song.genre);
 if(resultGroup==="Composers")return matches(song.composer);
 if(resultGroup==="Artists"||searchScope==="artist")return matches(song.artist)||matches(song.albumArtist);
 if(searchScope==="playlist")return false;
 if(searchScope==="page"&&isFolder(view)&&matches(directory.names.get(song.id)))return true;
 if(searchScope==="page"&&view==="composers")return matches(song.composer);
 if(searchScope==="page"&&view==="artists")return matches(song.artist);
 if(searchScope==="page"&&view==="albums")return matches(song.album);
 if(searchScope!=="library"&&searchScope!=="page")return matches(song[searchScope]);
 return matches(song.title)||albumMatches(song)||matches(song.genre)||matches(song.composer);
}
function layoutKey() {
 if(globalSearch())return "search";
 if(isRadioView(view)){
  if(view==="radio"&&!radioQuery.category&&!radioQuery.keyword)return "shoutcast";
  if(radioQuery.source==="browser"&&!radioQuery.filters)return "radio-tags";
  return "stations";
 }
 if(view==="favorites"||view.startsWith("favorites:"))return "favorites";
 if(view==="history:queues")return "history";
 if(view.startsWith("podcast:"))return "episodes";
 const family=familyRoute(view);
 if(family)return family.album!==undefined?"album":"genres";
 if(isFolder(view))return "folders";
 if(["albums","artists","composers","playlists","shared","genres","library","songs","server","local","downloads","history","mixes","podcasts"].includes(view))return view;
 return /^(artist|composer|album|genre|playlist|server-playlist):/.test(view)?view.split(":")[0]:"";
}
function artworkMode(){
 const key=layoutKey();
 if(!key)return false;
 return (state.settings["layout."+key]||(["library","albums","genres","playlists","search","mixes","podcasts"].includes(key)?"artwork":"list"))==="artwork";
}
function groupSongs(items:Song[],key:(song:Song)=>string){
 const groups=new Map<string,Song[]>();
 for(const song of items){
  const id=key(song);
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id)!.push(song);
 }
 return groups;
}

const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
let directory:ReturnType<typeof localDirectory>={files:[],children:[],names:new Map()};
let remoteEntries:FolderEntry[]|null=null;

function songRating(id:string){return state.stats[id]?.rating||0;}
function libraryDashboard(){return view==="library"&&!search&&(!stationActive()||!ratings.size);}
const collectionKeys:Record<string,(song:Song)=>string>={
 albums:albumID,artists:s=>s.artist||"",composers:s=>s.composer||"",genres:s=>s.genre?.trim()||""
};
// Last successful server snapshot and device-only shortcuts are cached per source.

const pinCache=new Map<string,StationPin[]>();
function pins(){
 if(!pinCache.has(source)){
  let entries:StationPin[]=[];
  try{
   const stored=JSON.parse(localStorage.getItem("dsaudio.pins."+source)||"[]");
   if(!demo&&Array.isArray(stored))entries=stored.filter(p=>typeof p?.name==="string"&&typeof p.target==="string");
  }catch{ /* Ignore unavailable local storage. */ }
  // Old untagged album pins had no artist. Preserve every matching release.
  if(songs.length)entries=entries.flatMap(pin=>{
   if(!pin.target.startsWith("album:")||!pin.target.endsWith(',""]'))return [pin];
   const releases=uniqueAlbums(songs.filter(s=>!s.albumArtist&&"album:"+JSON.stringify([s.album||s.title,""])===pin.target));
   return releases.length?releases.map(s=>({target:"album:"+albumID(s),name:releases.length>1?[pin.name,s.artist].filter(Boolean).join(" · "):pin.name})):[pin];
  });
  if(songs.length||!entries.length)pinCache.set(source,entries);
  else return entries;
 }
 return pinCache.get(source)!;
}
function savePins(entries:StationPin[]){
 if(!demo)localStorage.setItem("dsaudio.pins."+source,JSON.stringify(entries));
 pinCache.set(source,entries);
 if(libraryDashboard())refreshHomeContent("pins");else render();
}
// Only actual multiselect lists participate. The queue and playlist index have a single cursor.
function stationSelectionScope(){
 if(stationQueue())return;
 const folders=!globalSearch()&&isFolder(view)?directory.children:[];
 const table=app.querySelector(".content .song-table[aria-multiselectable=true]");
 const albumSelector='.content :is(.album-card,.catalog-open)[data-view^="album:"]';
 const groups=!!collectionKeys[collectionKey(familyRoute(view))]&&
  !!app.querySelector(globalSearch()||libraryDashboard()?albumSelector:".content .catalog-list,.content .album-grid");
 if(!folders.length&&(!shownSongs.length||!table&&!groups))return;
 const grouped=groups&&(!table||!!collectionSelection);
 // Resolve large lists only when checking or applying a selection.
 function tracks(){
  if(libraryDashboard()){
   // Select only the items in the active Home module.
   if(!grouped)return favoriteTracks().slice(0,itemCount(readHome(state.settings).blocks.favorites));
   const ids=new Set(Array.from(app.querySelectorAll<HTMLElement>(albumSelector),el=>el.dataset.view!.slice(6)));
   return shownSongs.filter(song=>ids.has(albumID(song)));
  }
  if(grouped&&globalSearch()&&!resultGroup){
   const ids=new Set(shownSongs.filter(albumMatches).map(albumID));
   return shownSongs.filter(song=>ids.has(albumID(song)));
  }
  return shownSongs;
 }
 return {tracks,folders,grouped};
}
function stationSelectionState(){
 const any=!!(selected.size||selectedFolders.size);
 const scope=stationSelectionScope();
 if(!scope)return;
 const {tracks,folders}=scope;
 if(scope.grouped&&view==="favorites:artists"&&!globalSearch())return {any,all:any&&selectedGroups.size===collectionOrder.length};
 return {any,all:any&&tracks().every(song=>selected.has(song.id))&&folders.every(folder=>selectedFolders.has(folder.id))};
}
function chosenFolders(){return directory.children.filter(child=>selectedFolders.has(child.id));}
function selectedPins(tracks:Song[]):StationPin[]{
 const browsing=!globalSearch()&&!stationQueue();
 if(browsing&&isFolder(view)&&selectedFolders.size)
  return chosenFolders().map(({id,name,root})=>({target:folderView([...trail(view),{id,name,root}]),name}));
 if(!tracks.length){
  if(!browsing||selected.size)return [];
  if(isFolder(view)){
   const current=trail(view).at(-1);
   return current?[{target:view,name:current.name}]:[];
  }
  if(view.startsWith("album:")&&shownSongs.length)return [albumPin(shownSongs[0],albumID)];
  if(view==="mix:added"||view==="mix:random"||/^(artist|composer|genre|playlist|server-playlist):/.test(view))
   return [{target:view,name:title(),songID:shownSongs[0]?.id}];
  return [];
 }
 if(browsing&&collectionSelection==="genre-all")return [];
 const key=browsing&&selected.size?(collectionSelection||view):"";
 const group=collectionKeys[key];
 const items=new Map<string,StationPin>();
 for(const song of tracks){
  if(!includesSource(song.profileID,source))continue;
  if(!group){items.set(song.id,songPin(song));continue;}
  const id=group(song);
  if(items.has(id))continue;
  const name=id||t(key==="genres"?"Unknown Genre":key==="composers"?"Unknown composer":"Unknown artist");
  items.set(id,key==="albums"?albumPin(song,albumID):{target:key.slice(0,-1)+":"+id,name,songID:song.id});
 }
 return [...items.values()];
}
function isStationSource(profile:string){
 return !demo&&state.profiles.some(p=>p.id===profile&&p.providerType==="synologyAudioStation");
}
let pinTask=Promise.resolve();
function refreshPins(){
 if(offlineMode()||!stationActive()||!isStationSource(source)||!songs.length)return;
 const profile=source,generation=loadGeneration;
 pinTask=pinTask.then(async()=>{
  if(profile!==source||generation!==loadGeneration)return;
  const records=await Service.stationPins(profile);
  if(profile!==source||generation!==loadGeneration||!stationActive())return;
  const saved=pins(),next=mergedPins(saved,remotePins(records,{source,songs:serverSongs,albumID}));
  if(JSON.stringify(saved)!==JSON.stringify(next))savePins(next);
 }).catch(()=>{ /* Retain the last good snapshot while offline. */ });
}
function updatePins(targets:StationPin[],remove=false){
 const ctx={source,songs:serverSongs,albumID},generation=loadGeneration;
 const active=()=>ctx.source===source&&generation===loadGeneration;
 const change=pinTask.then(async()=>{
  if(!active()||!targets.length)return;
  const saved=pins(),existing=new Set(saved.map(p=>p.target));
  const adding=remove?[]:targets.filter(p=>!existing.has(p.target));
  const removing=remove?saved.filter(p=>targets.some(t=>p.target===t.target&&p.remoteID===t.remoteID)):[];
  if(!adding.length&&!removing.length)return;
  const local:StationPin[]=[];
  const records=[];
  const station=isStationSource(source);
  for(const pin of adding){
   const record=station?await pinRecord(pin,ctx):undefined;
   if(record)records.push(record);else local.push(pin);
  }
  const ids=removing.flatMap(p=>p.remoteID?[p.remoteID]:[]);
  if(!active())return;
  let next=[...local,...saved.filter(pin=>!removing.includes(pin))];
  if(records.length||ids.length){
   if(records.length)await Service.addStationPins(ctx.source,records);
   if(ids.length)await Service.removeStationPins(ctx.source,ids);
   const remote=remotePins(await Service.stationPins(ctx.source),ctx);
   if(!active())return;
   next=mergedPins(next,remote);
   if(remote.some(p=>ids.includes(p.remoteID!))||adding.some(p=>!next.some(n=>n.target===p.target)))
    throw new Error("Audio Station did not confirm the change to My Pins");
  }
  if(adding.length)app.querySelector(".pin-rail")?.scrollTo(0,0);
  savePins(next);
  if(adding.length)toast(t("My Pins")+" · "+adding.length);
 });
 pinTask=change.catch(()=>{if(active())refreshPins();});
 return change;
}
let selectionGroups:Map<string,Song[]>|undefined;
const collectionChoices=new WeakMap<HTMLElement,{selection:string;id?:string|null;tracks:Song[]}>();
function syncCollectionChoice(button:HTMLElement){
 const choice=collectionChoices.get(button);
 if(choice)button.setAttribute(button.matches(".catalog-open")?"aria-selected":"aria-pressed",String(choice.selection===collectionSelection&&(choice.id==null?choice.tracks.every(song=>selected.has(song.id)):selectedGroups.has(choice.id))));
}
function collectionKey(family?:GenreRoute){
 if(globalSearch()||libraryDashboard()||view.startsWith("artist:"))return "albums";
 const group=favoriteGroup(view);
 if(group)return group;
 if(view==="statistics"&&listeningGroup!=="tracks")return listeningGroup;
 if(family&&family.album===undefined)return family.artist===undefined?"artists":"albums";
 return view;
}
function collectionGroups(key:string){
 return selectionGroups??=view==="favorites:artists"&&!globalSearch()?favoriteArtistGroups(shownSongs):
  groupSongs(shownSongs,view==="statistics"&&key==="artists"?listeningArtist:collectionKeys[key]);
}
function bindCollectionSelection(root:HTMLElement=app){
 const family=familyRoute(view);
 const scoped=!globalSearch()&&family&&family.album===undefined;
 const key=collectionKey(family);
 if(!stationActive()||!collectionKeys[key]||globalSearch()&&!collectionOrder.length)return;
 const groups=collectionGroups(key);
 const genre=scoped||key==="genres";
 const prefix=scoped?"genre-path:":key.slice(0,-1)+":";
 root.querySelectorAll<HTMLElement>(`.content [data-view^="${prefix}"]:is(.album-card,.catalog-open)`).forEach(button=>{
  const destination=button.dataset.view!;
  const route=scoped?familyRoute(destination):undefined;
  const id=route?(key==="artists"?route.artist:route.album):destination.slice(prefix.length);
  const tracks=id===null?shownSongs:id===undefined?undefined:groups.get(id);
  if(!tracks?.length)return;
  const tile=button.closest(".artwork-tile");
  const row=button.closest<HTMLElement>(".catalog-row");
  const openOnClick=!row&&(!genre||!!tile?.hasAttribute("data-cover-album"));
  const selection=id===null?"genre-all":key;
  collectionChoices.set(button,{selection,id,tracks});
  syncCollectionChoice(button);
  if(row&&globalSearch()&&queue[current])updateSearchAlbum(button,queue[current]);
  const select=(toggle:boolean,range=false)=>{
   const anchor=selection===collectionSelection?collectionAnchor:undefined;
   const start=range&&anchor!==undefined?collectionOrder.indexOf(anchor):-1;
   const end=start>=0&&id!=null?collectionOrder.indexOf(id):-1;
   if(!toggle||selection!==collectionSelection)clearSelection();
   collectionSelection=selection;
   if(start>=0&&end>=0){
    collectionAnchor=anchor;
    for(let i=Math.min(start,end);i<=Math.max(start,end);i++){
     selectedGroups.add(collectionOrder[i]);
    }
   }else{
    collectionAnchor=id??undefined;
    if(id==null){
     if(toggle&&selected.size)selected.clear();
     else for(const song of tracks)selected.add(song.id);
    }else if(toggle&&selectedGroups.has(id))selectedGroups.delete(id);
    else selectedGroups.add(id);
   }
   if(id!=null){
    selected.clear();
    for(const group of selectedGroups)groups.get(group)?.forEach(song=>selected.add(song.id));
   }
   syncStationSelection();
  };
  // macOS may send both contextmenu and click for a single Control-click.
  let handledControl=false;
  (row??button).onpointerdown=()=>{handledControl=false;};
  const choose=(e:MouseEvent)=>{
   if(handledControl)return;
   handledControl=e.ctrlKey;
   if(e.ctrlKey||e.metaKey||e.shiftKey){
    lastRowClick.key="";
    select(e.ctrlKey||e.metaKey,e.shiftKey);
   }else if(openOnClick||!e.detail||(e.target as Element).closest("[data-open-collection]")||secondClick(e,destination))void run(()=>navigate(destination));
   else select(false);
  };
  button.onclick=choose;
  const play=tile?.querySelector<HTMLButtonElement>(".cover-play:not([data-album-command])")??row?.querySelector<HTMLButtonElement>("[data-collection-play]");
  if(play)play.onclick=e=>{
   e.stopPropagation();
   lastRowClick.key="";
   if(row?.classList.contains("playing")){void run(toggle);return;}
   const list=id===null?orderedCollection(false):key==="albums"?albumTracks(tracks):tracks;
   void run(()=>playList(list,false,0,title(),destination));
  };
  (row??button).oncontextmenu=e=>{
   e.preventDefault();
   lastRowClick.key="";
   if(e.ctrlKey){choose(e);return;}
   if(!button.matches("[aria-pressed=true],[aria-selected=true]"))select(false);
   openRowMenu(e);
  };
  if(row){
   row.onclick=e=>{
    if(e.target===row)choose(e);
   };
  }
 });
}
// Collection actions use track IDs, but the label counts the objects the user selected.
function syncSelectionCount(){
 const label=app.querySelector<HTMLElement>(".toolbar .breadcrumbs .selection-count");
 if(!label)return;
 let count=selected.size;
 if(count&&!collectionSelection){
  // One ID may mark several occurrences of the same track in a playlist.
  count=0;
  for(const song of shownSongs)if(selected.has(song.id))count++;
 }
 else if(collectionSelection==="genre-all"&&count)count=1;
 else if(count&&collectionSelection)count=selectedGroups.size;
 count+=selectedFolders.size;
 label.textContent=count?t("{count} selected").replace("{count}",String(count)):"";
}
// Keep the virtual list, artwork, focus and both scroll offsets intact.
// Only the action menu has commands that change with the selection.
function syncStationSelection(){
 if(stationQueue()){
  app.querySelectorAll<HTMLElement>("[data-queue-row]").forEach(row=>
   row.classList.toggle("queue-selected",Number(row.dataset.queueRow)===queueSelection));
 }else{
  app.querySelectorAll<HTMLElement>("[data-folder-id]").forEach(row=>
   row.setAttribute("aria-selected",String(selectedFolders.has(row.dataset.folderId!))));
  app.querySelectorAll<HTMLElement>(".song-row[data-song-id]").forEach(row=>{
   const value=String(selected.has(row.dataset.songId!));
   if(row.getAttribute("aria-selected")!==value)row.setAttribute("aria-selected",value);
  });
  app.querySelectorAll<HTMLElement>(".album-card[aria-pressed],.catalog-open[aria-selected]").forEach(syncCollectionChoice);
  syncSelectionCount();
 }
 syncActionMenu();
}
// Only clear the visible list. The queue can cover a library selection.
function dismissTableSelection(){
 if(stationQueue()){
  if(queueSelection<0)return false;
  queueSelection=-1;
  lastRowClick.key="";
  syncStationSelection();
 }else if(selectedPlaylist){
  selectPlaylist("");
 }else if(selected.size||selectedFolders.size){
  void action("clear-selection");
 }else return false;
 return true;
}
function syncActionMenu(){
 const old=app.querySelector(".music-actions .action-menu");
 if(!old)return;
 const template=document.createElement("template");
 template.innerHTML=stationView(stationContext()).actionMenu();
 const menu=template.content.firstElementChild as HTMLDetailsElement;
 old.replaceWith(menu);
 bindActions(menu);
 bindPlaylistTargets(menu);
 bindStationTrackMenus(menu);
}
let lastRowClick={key:"",time:0},rangeStart="";
function secondClick(e:MouseEvent,key:string){
 const now=performance.now();
 const double=!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&lastRowClick.key===key&&(e.detail===2||now-lastRowClick.time<400);
 lastRowClick={key:double||e.shiftKey||e.ctrlKey||e.metaKey?"":key,time:now};
 return double;
}
function openRowMenu(e:MouseEvent){
 const menu=app.querySelector<HTMLDetailsElement>(".action-menu");
 if(!menu)return;
 menu.dataset.x=String(e.clientX);
 menu.dataset.y=String(e.clientY);
 menu.open=true;
 menu.querySelector("summary")!.focus({preventScroll:true});
}
function bindStationRows(root:ParentNode){
 if(!stationActive()||stationQueue())return;
 root.querySelectorAll<HTMLElement>("[data-folder-id]").forEach(row=>{
  const id=row.dataset.folderId!;
  const play=row.querySelector<HTMLButtonElement>("[data-folder-play]");
  if(play)play.onclick=e=>{
   e.stopPropagation();
   lastRowClick.key="";
   const child=directory.children.find(c=>c.id===id);
   if(child)void run(()=>selectionAction("selection-play",child));
  };
  row.onclick=e=>{
   if((e.target as Element).closest(".station-control-slot"))return;
   if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&(!e.detail||(e.target as Element).closest("[data-open-folder]")||secondClick(e,"folder:"+id))){
    void run(()=>navigate(folderView([...trail(view),{id,name:row.title,root:directory.children.find(child=>child.id===id)?.root}])));
    return;
   }
   const toggle=e.ctrlKey||e.metaKey;
   const start=e.shiftKey?directory.children.findIndex(c=>c.id===folderAnchor):-1;
   if(!toggle){selected.clear();selectedFolders.clear();}
   if(start>=0){
    const end=directory.children.findIndex(c=>c.id===id);
    for(let i=Math.min(start,end);i<=Math.max(start,end);i++)selectedFolders.add(directory.children[i].id);
   }else{
    folderAnchor=id;
    if(toggle&&selectedFolders.has(id))selectedFolders.delete(id);else selectedFolders.add(id);
   }
   syncStationSelection();
  };
  row.oncontextmenu=e=>{
   e.preventDefault();
   lastRowClick.key="";
   if(!selectedFolders.has(id)){
    clearSelection();selectedFolders.add(id);folderAnchor=id;
    syncStationSelection();
   }
   openRowMenu(e);
  };
 });
 root.querySelectorAll<HTMLElement>(".song-row[data-song-id]").forEach(row=>{
  const id=row.dataset.songId!;
  // A macOS Control-click may dispatch contextmenu instead of (or before) click.
  let handledControl=false;
  row.addEventListener("pointerdown",()=>{handledControl=false;});
  const select=(e:MouseEvent)=>{
   const target=e.target as HTMLElement;
   if(target.closest(".station-control-slot,.song-actions,.cover-play"))return;
   if(e.type==="click"&&target.closest(".cover-favorite"))return;
   const context=e.type==="contextmenu"&&!e.ctrlKey;
   const toggle=e.metaKey||e.ctrlKey;
   const star=target.closest<HTMLButtonElement>("[data-star]");
   if(e.type==="click"&&!e.detail&&!star&&!target.closest("[data-track-tile]"))return;
   if(!context&&!toggle&&!e.shiftKey){
    if(target.closest(".song-info[data-play]"))return;
    if(target.closest(".table-jump"))return;
   }
   e.preventDefault();e.stopPropagation();
   if(handledControl)return;
   handledControl=e.ctrlKey;
   if(collectionSelection)clearSelection();
   if(context&&selected.has(id)){openRowMenu(e);return;}
   if(!context&&star){
    const song=shownSongs.find(item=>item.id===id)??songs.find(item=>item.id===id);
    if(!song)return;
    clearSelection();selected.add(id);rangeStart=id;
    syncStationSelection();
    void run(()=>applyRating([song],Number(star.dataset.star)));
    return;
   }
   if(!context&&!toggle&&!e.shiftKey&&e.detail===2){
    if(row.matches(".artwork-tile")){clearSelection();syncStationSelection();}
    const list=libraryDashboard()?favoriteTracks():shownSongs;
    void run(()=>playList(list,false,list.findIndex(song=>song.id===id)));
    return;
   }
   const list=libraryDashboard()?orderSongs(favoriteTracks().slice(0,itemCount(readHome(state.settings).blocks.favorites))):shownSongs;
   const from=e.shiftKey&&rangeStart?list.findIndex(song=>song.id===rangeStart):-1;
   const to=from>=0?list.findIndex(song=>song.id===id):-1;
   if(!toggle){selected.clear();selectedFolders.clear();}
   if(from>=0&&to>=0){
    for(let i=Math.min(from,to);i<=Math.max(from,to);i++)selected.add(list[i].id);
   }else{
    rangeStart=id;
    if(toggle&&selected.has(id))selected.delete(id);else selected.add(id);
   }
   syncStationSelection();
   if(context)openRowMenu(e);
  };
  row.addEventListener("click",select,true);
  row.oncontextmenu=select;
 });
}
function stationQueue(){return stationActive()&&(queueOpen||view==="playing-queue"&&!globalSearch());}
function collectionListVisible(){
 const family=familyRoute(view);
 return !globalSearch()&&!artworkMode()&&(!!collectionKeys[view]||!!favoriteGroup(view)||!!family&&family.album===undefined||view==="statistics"&&listeningGroup!=="tracks");
}
function orderedCollection(onlySelected:boolean):Song[]{
 const key=collectionKey(familyRoute(view));
 if(!selectionGroups||!collectionOrder.length)return onlySelected?shownSongs.filter(song=>selected.has(song.id)):shownSongs;
 const result:Song[]=[];
 for(const id of collectionOrder){
  const tracks=selectionGroups.get(id);
  if(!tracks?.length)continue;
  const items=onlySelected?tracks.filter(song=>selected.has(song.id)):tracks;
  if(!items.length)continue;
  for(const song of key==="albums"?albumTracks(items):items)result.push(song);
 }
 // A collaboration can belong to two saved artists.
 return view==="favorites:artists"?[...new Set(result)]:result;
}
function playbackSelection(){
 if(stationActive()&&!globalSearch()&&selected.size&&(view==="favorites"||view==="favorites:podcasts"))return actionTracks();
 const music=view==="songs"||view==="statistics"||!!favoriteGroup(view)||!!collectionKeys[view]||!!familyRoute(view)||/^(album|artist|composer):/.test(view)||isFolder(view);
 if(stationActive()&&globalSearch()){
  if(selected.size)return actionTracks();
  if(resultGroup==="Albums")return [...groupSongs(shownSongs,albumID).values()].flatMap(albumTracks);
 }
 if(!stationActive()||!music||globalSearch())return shownSongs;
 if(view==="favorites:albums"&&!selected.size&&!collectionListVisible())return [...groupSongs(shownSongs,albumID).values()].flatMap(albumTracks);
 if(selected.size)return actionTracks();
 return collectionListVisible()?orderedCollection(false):shownSongs;
}
function actionTracks():Song[]{
 if(stationQueue())return queue[queueSelection]?[queue[queueSelection]]:[];
 if(selected.size){
  if(collectionSelection&&collectionListVisible())return orderedCollection(true);
  const tracks=shownSongs.filter(song=>selected.has(song.id));
  if(collectionSelection==="albums"||!globalSearch()&&(libraryDashboard()||view==="albums"||view==="favorites:albums")){
   const groups=groupSongs(tracks,albumID);
   return [...groups.values()].flatMap(albumTracks);
  }
  return tracks;
 }
 return [];
}
let resolvingFolders=false;
async function selectionAction(name:string,folder?:Child|"all"){
 let list=folder==="all"?shownSongs:folder?[]:actionTracks();
 if(!stationQueue()&&isFolder(view)&&(folder||selectedFolders.size)){
  if(resolvingFolders||!["selection-play","selection-shuffle","selection-next","selection-last"].includes(name))return;
  const generation=navigationGeneration,profile=source;
  resolvingFolders=true;
  try{
   const folders=folder==="all"?directory.children:folder?[folder]:chosenFolders();
   const tracks=await folderTracks(folders,songs,async id=>{
    if(generation!==navigationGeneration)return [];
    return Service.stationFolder(profile,id);
   },collator);
   if(generation!==navigationGeneration)return;
   list=tracks.concat(list);
   if(!list.length){toast(t("No matching tracks"));return;}
  }finally{resolvingFolders=false;}
 }
 if(!list.length)return;
 if(stationQueue()){
  if(name==="selection-play")return play(queueSelection);
  if(["selection-remove","selection-up","selection-down"].includes(name))return editQueue(queueSelection,name.slice(10));
 }
 if(view==="favorites:radio"&&!globalSearch()&&!stationQueue()&&["selection-last","selection-next"].includes(name))return;
 if(name.startsWith("selection-go-")&&list.length===1)return goToMusic(list[0],name.slice(13));
 if(name==="selection-reveal-download"&&list.length===1){
  if(!demo)await Service.revealDownload(list[0].id);
  return;
 }
 if(name==="selection-folder"&&list.length===1){
  const song=list[0];
  if(song.profileID==="local"){if(!demo)await Service.revealLocalSong(song.id);return;}
  if(!song.libraryPath||!await useMusicSource(song.profileID))return;
  const destination=stationFolderView(serverSongs,song.libraryPath.split("/").slice(0,-1).join("/"));
  await navigate(destination);
  if(view!==destination)return;
  const index=shownSongs.findIndex(s=>s.id===song.id);
  const table=app.querySelector<HTMLElement>(".content .song-table");
  if(index>=0&&table)highlightRow(centerItem(table,directory.children.length+index));
  return;
 }
 if(name==="selection-search"&&list.length===1){
  const q=encodeURIComponent([list[0].artist,list[0].title].filter(Boolean).join(" "));
  const url=`https://www.google.com/search?q=${q}`;
  if(demo)window.open(url,"_blank","noopener,noreferrer");
  else await Service.openLink(url);
  return;
 }
 if(name==="selection-play"||name==="selection-shuffle")return playList(list,name==="selection-shuffle");
 if(name==="selection-next"||name==="selection-last")return enqueue(list,name==="selection-next");
 if(name==="selection-info"&&list.length===1)return trackInfo(list[0]);
 if(name==="selection-favorite"){
  const group=selectedFavoriteGroup();
  if(group)return toggleCollectionFavorite(group.kind,group.ids);
  if(list.length===1)return toggleFavorite(list[0].id);
  if(view==="songs"&&!stationQueue())return favoriteSelectedTracks(list);
  return;
 }
 if(name==="selection-playlist")return playlistModal(list,true);
 if(name==="selection-download")return downloadTracks(list);
 if(name.startsWith("selection-rate-"))await applyRating(list,Number(name.slice(-1)));
}
// Do not let a slow NAS response overwrite a newer click on the same song.
let ratingWrites=Promise.resolve();
async function applyRating(list:Song[],rating:number){
 // Single and bulk ratings apply immediately. The sync preference still controls NAS writes.
 const servers=new Set(state.profiles.filter(p=>p.providerType==="synologyAudioStation").map(p=>p.id));
 const local:string[]=[],remote:string[]=[];
 for(const song of new Map(list.map(song=>[song.id,song])).values()){
  const sync=stationActive()&&!demo&&state.settings.stationRatings!=="false"&&servers.has(song.profileID);
  (sync?remote:local).push(song.id);
 }
 function update(ids:string[],ratingOrigin:string){
  for(const id of ids){
   const stats=state.stats[id]||{playCount:0,lastPlayed:0};
   importedRatings.delete(id);
   state.stats[id]={...stats,rating,ratingOrigin};
  }
  if(ratingOrigin==="station"){
   const changed=new Set(ids);
   for(const song of songs)if(changed.has(song.id))song.stationRating=rating;
  }
 }
 const write=ratingWrites.then(async()=>{
  if(remote.length){
   const count=await Service.setStationRatings(remote,rating);
   update(remote.slice(0,count),"station");
   if(count<remote.length)throw new Error(`Audio Station · ${t("Rating")} ${count}/${remote.length}`);
  }
  if(local.length){
   if(!demo)await Service.rateSongs(local,rating);
   update(local,"local");
  }
 });
 ratingWrites=write.catch(()=>{ /* The caller reports the error. Keep later edits independent. */ });
 try{await write;}finally{render();}
}
function downloadTracks(list:Song[]){
 const pending=new Set([activeDownload,...downloadJobs,...cachedSongs.map(item=>item.id)]);
 for(const song of list){
  if(["local","radio","podcast"].includes(song.profileID)||pending.has(song.id))continue;
  downloadJobs.push(song.id);
  pending.add(song.id);
 }
 void processDownloads();
}

// Library arrays are replaced on refresh. Avoid counting every album on each selection.
const sourceCounts=new WeakMap<Song[],Record<string,number>>();

/** 绘制完整桌面布局，播放器媒体对象独立于 DOM 保存。 */
let underQueueScroll=0,underQueueLeft=0;
async function useMusicSource(target?:string){
 if(!target||target===source||stationActive()&&target==="local")return true;
 if(target!=="local"&&!state.profiles.some(profile=>profile.id===target)){
  toast(t("Music source is unavailable. Reconnect it in Settings."));return false;
 }
 if(reconnectIfNeeded(target))return false;
 await loadSource(target);
 return source===target;
}
async function goToMusic(song:Song,kind:string){
 if(!await useMusicSource(song.profileID))return;
 const track=songs.find(s=>s.id===song.id);
 if(!track){toast(t("Track not found in library"));return;}
 if(kind==="artist")return navigate("artist:"+(track.artist||track.albumArtist));
 const destination=track.album?"album:"+albumID(track):"songs";
 if(kind==="album")return navigate(destination);
 if(view!==destination||stationQueue()||search||ratings.size)await navigate(destination);
 const index=shownSongs.findIndex(s=>s.id===track.id);
 const table=app.querySelector<HTMLElement>(".content .song-table[data-playing-index]");
 if(table&&index>=0)highlightRow(centerItem(table,index));
}
// Older saved queues and history snapshots only have a localized title.
function previousOrigin(song:Song):QueueOrigin|undefined{
 const profile=song.profileID==="local"?source:song.profileID;
 if(queueTitle==="Random100"||queueTitle===t("Random 100"))
  return {source:profile,view:"mix:random"};
 if(queueTitle===t("Favorites")&&song.profileID==="podcast")return {source,view:"favorites:podcasts"};
 if(queueTitle===t("Favorites")&&song.profileID==="radio")return {source,view:"favorites:radio"};
 const pages=["songs","favorites","local","history","downloads","mix:added","statistics"];
 for(const id of pages){
  const label=stationTitles[id]||nav.find(item=>item[0]===id)?.[1];
  if(label&&(queueTitle===label||queueTitle===t(label)))return {source:profile,view:id};
 }
 const playlist=state.playlists.find(p=>p.name===queueTitle&&p.songs.some(item=>item.id===song.id));
 if(playlist)return {source,view:"playlist:"+playlist.id};
 if(song.album&&(queueTitle===song.album||queueTitle===t("By Album")))return {source:profile,view:"albums"};
 if(song.artist&&(queueTitle===song.artist||queueTitle===t("By Artist")))return {source:profile,view:"artists"};
}

function trackDestination(origin:QueueOrigin,song:Song){
 const id=origin.view;
 if(id==="favorites"&&song.profileID==="podcast")return "favorites:podcasts";
 if(id==="favorites"&&song.profileID==="radio")return "favorites:radio";
 // A collection grid has no track rows. Open the matching detail page.
 if(id==="albums"||id==="favorites:albums")return "album:"+albumID(song);
 if(isFolder(id)){
  // Play All can include nested folders. Follow the track to its own row.
  const local=song.profileID==="local";
  const provider=local?"local":state.profiles.find(p=>p.id===source)?.providerType;
  const root=local?"local":"server";
  const prefix=source!=="local"&&state.imports.length?[{id:root,name:sourceName(song.profileID),root} as const]:[];
  if(provider)return containingFolder(local?state.imports:serverSongs,provider,song.id,prefix)??id;
 }
 if(id==="favorites:artists")return "artist:"+(favoriteKeys("artists").has(song.artist)?song.artist:song.albumArtist||song.artist);
 if(id==="artists")return "artist:"+(song.artist||song.albumArtist||"");
 if(id==="composers"||id==="favorites:composers")return "composer:"+(song.composer||"");
 if(id==="genres"||id==="favorites:genres")return genrePath("genre:"+(song.genre||"").trim(),null,null);
 const family=familyRoute(id);
 if(family&&family.album===undefined)return genrePath(family.root,family.artist??null,null);
 if(id.startsWith("playlist:")&&!state.playlists.some(p=>p.id===id.slice(9)))return;
 if(id==="mix:random"&&!random100().some(item=>item.id===song.id))return;
 if(["settings","playing-queue","library","mixes","playlists","podcasts"].includes(id))return;
 return id;
}

function revealPlayingRow(song:Song){
 const table=app.querySelector<HTMLElement>('.content .song-table[data-playing-index]:not([data-playing-index="-1"])');
 if(!table||stationQueue())return false;
 const index=Number(table.dataset.playingIndex);
 const row=centerItem(table,index);
 if(row?.dataset.songId!==song.id)return false;
 highlightRow(row);
 // Check again after the virtual list has measured its rows.
 requestAnimationFrame(()=>{
  if(!table.isConnected||queue[current]!==song)return;
  const host=tableScroll()||contentScroller();
  if(!host)return;
  const bounds=host.getBoundingClientRect(),box=row.getBoundingClientRect();
  if(!row.isConnected||box.bottom<=bounds.top||box.top>=bounds.bottom)centerItem(table,index);
 });
 return true;
}

async function locateTrack(){
 const song=queue[current];
 if(!song)return;
 if(miniMode)await action("mini-player");
 const origin=queueOrigin??previousOrigin(song);
 const profile=origin?.source??song.profileID;
 if(profile!==source&&profile!=="local"&&state.profiles.some(p=>p.id===profile)&&!state.signedOut?.includes(profile)){
  const generation=navigationGeneration;
  await loadSource(profile);
  if(navigationGeneration!==generation+1||queue[current]!==song)return;
 }
 const destination=origin&&(origin.source===source||origin.source==="local")?trackDestination(origin,song):undefined;
 if(!origin||destination===view&&search===(origin.search||"")&&(!search||searchScope===origin.scope)){
  if(revealPlayingRow(song))return;
 }
 const track=songs.find(item=>item.id===song.id);
 const targets=new Set([destination,track?.album?"album:"+albumID(track):undefined,track?"songs":undefined]);
 let history=true;
 for(const target of targets){
  if(!target)continue;
  const saved=target===destination?origin:undefined;
  const generation=navigationGeneration;
  await navigate(target,history,saved?.radio,saved?.feed,saved);
  if(navigationGeneration!==generation+1||view!==target||queue[current]!==song)return;
  if(revealPlayingRow(song))return;
  history=false;
 }
 // Queue-only items (for example, a removed import) have no library row.
 if(!queueOpen){queueOpen=true;queueSelection=-1;render();}
 const list=app.querySelector<HTMLElement>(".queue-list");
 if(list)highlightRow(centerItem(list,current));
}
function highlightRow(row?:HTMLElement){
 if(!row)return;
 const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
 row.animate([{backgroundColor:"var(--row-selection)",boxShadow:"inset 3px 0 var(--accent)"},{}],
  {duration:reduce?750:1450,easing:reduce?"steps(1,end)":"ease-in"});
}

let refreshLists=()=>{};
function tableScroll(){return app.querySelector<HTMLElement>(".content .fixed-table > .table-scroll")||app.querySelector<HTMLElement>(".song-table.track-list");}
function contentScroller(){return app.querySelector<HTMLElement>(".content .fixed-table > .table-scroll")||app.querySelector<HTMLElement>(".content");}
function contentScroll(){return contentScroller()?.scrollTop||0;}
function restoreScroll(top:number){
 contentScroller()?.scrollTo({top,behavior:"instant"});
 refreshLists();
}
function useFallbackCover(this:HTMLImageElement){
 const url=this.closest(".discography .album-card")&&releaseFallback(this.getAttribute("src")||"");
 const fallback=()=>{this.src=fallbackCover(this.dataset.cover||"DS Audio")};
 if(!url){fallback();return}
 this.addEventListener("error",fallback,{once:true});
 this.src=url;
}
function bindCovers(root:ParentNode){
 root.querySelectorAll<HTMLImageElement>("img[data-portrait]").forEach(img=>portraits.observe(img));
 root.querySelectorAll<HTMLImageElement>("img[data-cover]").forEach(img=>img.addEventListener("error",useFallbackCover,{once:true}));
}

function playbackControl(active=true){
 const loading=active&&!!loadingTrack;
 const playing=active&&!loading&&!transport().paused;
 return {loading,glyph:playing?"pause":"play",label:loading?"Cancel":playing?"Pause":"Play"};
}

function queueItem(song:Song,index:number,content=""){
 const control=playbackControl(index===current);
 const overlay=stationActive()?`<span class="station-track-play">${trackControlIcon(control)}</span>`:icon(control.glyph);
 return `<button class="queue-item" data-queue-index="${index}" aria-label="${h(t(control.label)+" · "+song.title)}">
  <span class="queue-cover${control.loading?" is-loading":""}"><img loading="lazy" src="${h(cover(song))}" data-cover="${h(song.album)}" alt="">${overlay}</span>
  ${content}
 </button>`;
}

function viewContext() {
 return {radioQuery,radioProfile:radioProfile(),radioCategories,radioMore,radioFeed,radioList,updatingFeed,songs, view, cachedSongs, radioSongs, episodeSongs, favoriteSongs, favoriteTracks, stationActive, state, source, albumID,
  serverPlaylistSongs, builtInMixSongs, search, searchScope, builtInMixes, serverPlaylistName,
  serverPlaylists:visibleServerPlaylists(), playlistStatus, podcastBrowser, activePodcast, icon, h, selected, emptyPanel, shownSongs, uniqueAlbums,
  busy, error, cover, artistImage, queue, queueItem, playbackControl, current, duration, collectionShortcuts,
  audio:cast.device?{paused:cast.paused,currentTime:cast.currentTime,duration:cast.duration,src:cast.src,volume:audio.volume,muted:audio.muted}:audio,
  localAudio:audio,castName:cast.device?.name,
  activeDownload, downloadJobs, queueOpen, lyricsOpen, tool, lyricsPanel, collectionDuration,
  settings, settingsNav:()=>settingsNavigation(settingsSection,platform==="darwin"&&cloudSupported,icon,stationActive()), platform, miniPinned:stationActive()?stationMiniPinned:miniPinned, backStack, forwardStack, player, collectionHeader, favoritesContent,
  page, pageSize, queuePage};
}
export type ViewContext = ReturnType<typeof viewContext>;
function savedFavorites(key:string):unknown[]{
 try{
  const items=JSON.parse(state.settings[key]||"[]");
  if(Array.isArray(items))return items;
 }catch{/* Ignore invalid preferences. */}
 return [];
}
// Local playlist IDs survive renames. Server IDs are unique only within a profile.
function playlistFavoriteKey(route:string){
 return route.startsWith("server-playlist:")?JSON.stringify([source,route]):route;
}
const favoriteSettings={
 albums:"station.favoriteAlbums",artists:"station.favoriteArtists",composers:"station.favoriteComposers",
 genres:"station.favoriteGenres",playlists:"station.favoritePlaylists"
};
type FavoriteKind=keyof typeof favoriteSettings;
function isMusicGroup(key:string){
 return key==="albums"||key==="artists"||key==="composers"||key==="genres";
}
function favoriteGroup(route:string){
 const key=route.startsWith("favorites:")?route.slice(10):"";
 return isMusicGroup(key)?key:undefined;
}
function favoriteKeys(kind:FavoriteKind){
 return new Set(savedFavorites(favoriteSettings[kind]).filter((id):id is string=>typeof id==="string"));
}
function favoriteArtistGroups(list:Song[]){
 const liked=favoriteKeys("artists"),groups=new Map<string,Song[]>();
 for(const song of list){
  for(const name of new Set([song.artist||"",song.albumArtist])){
   if(name===undefined||!liked.has(name))continue;
   if(!groups.has(name))groups.set(name,[]);
   groups.get(name)!.push(song);
  }
 }
 return groups;
}
function findPodcast(id:string|undefined){
 if(view.startsWith("podcast:")&&activePodcast?.id===id)return activePodcast;
 return podcastBrowser.items?.find(show=>show.id===id)??state.podcasts.find(show=>show.id===id);
}
async function saveFavorites(key:string,items:unknown[]){
 const value=JSON.stringify(items);
 if(!demo)await Service.saveSettings({...state.settings,[key]:value});
 state.settings[key]=value;
 if(view.startsWith("favorites:"))clearSelection();
 render();
}
function toggleCollectionFavorite(kind:FavoriteKind,ids:readonly string[]){
 const liked=favoriteKeys(kind);
 const remove=ids.every(id=>liked.has(id));
 for(const id of ids)if(remove)liked.delete(id);else liked.add(id);
 return saveFavorites(favoriteSettings[kind],[...liked]);
}

// Collections use track IDs for playback, but only the group itself belongs in Favorites.
function selectedFavoriteGroup(){
 if(stationQueue()||!selected.size||!isMusicGroup(collectionSelection))return;
 const kind=collectionSelection;
 if(selectedGroups.size)return {kind,ids:[...selectedGroups]} as const;
}

// A background response must not destroy an open editor or the current drag target.
// If a UI action rebuilds the board first it already includes the new data.
function refreshHomeContent(id:string){
 const preview=app.querySelector(`.hs-preview [data-home-id="${id}"]`)?.closest(".hs-preview");
 preview?.dispatchEvent(new Event("home-content"));
 const board=app.querySelector<HTMLElement>(".library-home");
 if(!board?.querySelector(`[data-home-id="${id}"]`)||stationQueue())return;
 function refresh(){
  if(!board?.isConnected)return;
  const menu=app.querySelector(".library-home details[open]");
  if(menu)menu.addEventListener("toggle",refresh,{once:true});
  else if(board.querySelector(".home-dragging"))window.setTimeout(refresh,150);
  else refreshLibraryView();
 }
 refresh();
}

// Use the same source order as Recently Added. Fetch only when its Home block is enabled.
let homeRecent:{source:string;library:Song[];items:Song[];message:string}|undefined;
function homeAdded(){
 const items=recentTracks([],state.imports);
 const empty="No recent additions with a known date.";
 const provider=state.profiles.find(p=>p.id===source)?.providerType;
 if(source==="local"||provider==="smb"||provider==="webDAV")return {items,message:empty};
 if(offlineMode())return {items,message:"Server unavailable"};
 if(!homeRecent||homeRecent.source!==source||homeRecent.library!==serverSongs){
  const request=homeRecent={source,library:serverSongs,items:[] as Song[],message:"Fetching your music…"};
  const load=demo?Promise.resolve([...serverSongs].reverse()):Service.recentSongs(source);
  void load.then(result=>{
   if(homeRecent!==request||serverSongs!==request.library||source!==request.source)return;
   request.items=result;
   request.message=empty;
   registerSongs(result);
  },()=>{request.message="Server unavailable";}).then(()=>{
   if(request===homeRecent)refreshHomeContent("added");
  });
 }
 return {items:items.concat(homeRecent.items),message:homeRecent.message};
}

function stationContext(){
 return {...viewContext(), favoriteSources, favoriteSource, favoriteKeys, favoriteGroup, selectedFavoriteGroup, playlistFavoriteKey, favoriteArtistGroups, get homeAdded(){return homeAdded();}, advanced, libraryPreference, resultGroup, listeningGroup, albumMatches,
  get previewColumns(){return Math.max(1,Math.floor(((app.querySelector(".content")?.clientWidth||innerWidth-240)-16)/184));},
  serverSongs, sourceName, needsServer, selectedPlaylist, stationSelectionState, artistAlbumOrder, customTrackOrder, artworkMode, globalSearch, genreTrail, groupSongs, collator,
  orderSongs, libraryDashboard, customSort, searchFields, layoutKey, songRating, directory, selectedFolders,
  pins, sourceCounts, previewHome:backStack.at(-1)?.view==="settings"&&settingsSection==="interface", serverGenres, matches, title,
  miniMode, miniQueue, playbackEnd, ratings, collectionKeys, selectedPins, stationQueue, mediaURL, actionTracks, queueSelection,
  canUndoQueue:!!lastQueueEdit(),beforeCurrent:(i:number)=>i<current,
  queueTitle, queueHistoryOpen, loadingTrack, repeat, shuffle, resumePosition, isCurrentQueueRow:(index:number)=>index===current,
  isCurrentAlbum:(id:string)=>!!queue[current]&&id===albumID(queue[current]),
  isCurrentTrack:(song:Song)=>song.id===queue[current]?.id};
}
export type StationContext = ReturnType<typeof stationContext>;

// Limit Lucide replacement to fresh placeholders. Replacing existing SVGs
// restarts their animations and also mutates every visible queue row.
function mountNewIcons(node:ParentNode){
 node.querySelectorAll<HTMLElement>("i[data-lucide]").forEach(el=>el.dataset.listIcon=el.dataset.lucide);
 createIcons({icons,nameAttr:"data-list-icon"});
 node.querySelectorAll("[data-list-icon]").forEach(el=>el.removeAttribute("data-list-icon"));
}

function updateQueueRow(index:number){
 const row=app.querySelector<HTMLElement>(`.queue-list [data-queue-row="${index}"]`);
 if(!row)return;
 const active=index===current,song=queue[index];
 row.classList.toggle("current",active);
 row.classList.toggle("playing",active);
 if(!queueOpen){
  updatePlaybackSlot(row,song,active);
  return;
 }
 const control=playbackControl(active);
 const button=row.querySelector<HTMLButtonElement>(".queue-item")!;
 const toggle=row.querySelector<HTMLButtonElement>(".np-toggle")!;
 toggle.setAttribute("aria-label",t(control.label));
 toggle.innerHTML=trackControlIcon(control);
 button.setAttribute("aria-label",t(control.label)+" · "+song.title);
 button.querySelector(".queue-cover")!.classList.toggle("is-loading",control.loading);
 button.querySelector(".station-track-play")!.innerHTML=trackControlIcon(control);
}

function updateCover(tile:HTMLElement,active:boolean){
 const button=tile.querySelector<HTMLButtonElement>(".cover-play")!;
 const control=playbackControl(active);
 tile.classList.toggle("playing",active);
 button.title=t(control.label)+" · "+button.dataset.coverLabel;
 button.setAttribute("aria-label",button.title);
 button.innerHTML=trackControlIcon(control);
 const label=tile.querySelector("strong");
 if(!active)label?.querySelector(".station-status")?.remove();
 else if(!label?.querySelector(".station-status"))label?.insertAdjacentHTML("afterbegin",playingMeter);
}

// Keep cover images and focused controls mounted. Offscreen rows read the
// current track when continuous() creates them on the next scroll.
function updatePlaybackSlot(row:HTMLElement,song:Song,active:boolean,label=song.title){
 const control=playbackControl(active);
 const slot=row.querySelector<HTMLElement>(".station-control-slot");
 if(slot){
  const button=slot.querySelector<HTMLButtonElement>(".station-track-play");
  if(button){
   slot.classList.toggle("loading",control.loading);
   button.setAttribute("aria-label",t(control.label)+" · "+label);
   button.innerHTML=trackControlIcon(control);
  }
  if(!active||(button&&control.loading))slot.querySelector(".station-status")?.remove();
  else if(!slot.querySelector(".station-status"))slot.insertAdjacentHTML("afterbegin",playingMeter);
 }
 const time=row.querySelector<HTMLElement>(".track-value.duration");
 if(time&&active&&song.duration){
  const value=duration(song.duration);
  if(time.textContent!==value)time.textContent=time.title=value;
 }
}

function updateTrackRows(table:HTMLElement,song:Song,active:boolean){
 for(const row of table.querySelectorAll<HTMLElement>(`.song-row[data-song-id="${CSS.escape(song.id)}"]`)){
  if(row.matches(".artwork-tile")){updateCover(row,active);continue;}
  row.classList.toggle("playing",active);
  updatePlaybackSlot(row,song,active);
 }
}

function updateSearchAlbum(button:HTMLElement,song:Song){
 const row=button.closest<HTMLElement>(".catalog-row")!;
 const active=collectionChoices.get(button)?.tracks.some(item=>item.id===song.id)??false;
 if(!active&&!row.classList.contains("playing"))return;
 row.classList.toggle("playing",active);
 updatePlaybackSlot(row,song,active,button.getAttribute("aria-label")||song.album);
}

function updateClassicRows(song:Song){
 for(const row of app.querySelectorAll<HTMLElement>(".content .song-row[data-song-id]")){
  const active=row.dataset.songId===song.id;
  if(active===row.classList.contains("playing"))continue;
  row.classList.toggle("playing",active);
  const label=row.querySelector<HTMLElement>(".track-number [data-number]");
  if(!label)continue;
  if(active){label.innerHTML=icon("audio-lines");mountNewIcons(label);}
  else label.textContent=label.dataset.number!;
 }
}

function renderPlayback(){
 const song=queue[current];
 const station=stationActive();
 const library=station&&!miniMode&&!stationQueue();
 const editing=document.activeElement?.matches("input:not([type=range],[type=checkbox],[type=radio]),textarea,select,[contenteditable=true]");
 const keepView=!miniMode&&!nowPlaying&&!stationQueue()&&
  (view==="settings"||view==="advanced"||!!search||editing);
 const covers=library&&(keepView||view==="albums")&&!!app.querySelector(".content [data-cover-album]");
 const table=library&&(keepView||["local","songs","server","downloads"].includes(view))
  ?app.querySelector<HTMLElement>(".content .song-table[data-playing-index]"):null;
 const list=mountedQueue?.items===queue?mountedQueue:undefined;
 // Changing slots moves rows between sections, even for duplicate songs.
 if(!song||(!keepView&&!table&&!list&&!covers)||(list&&queueOpen&&(list.index!==current||rendered.song!==song.id))){
  render();
  return;
 }
 const previousSong=rendered.song;
 const changed=previousSong!==song.id||(!!list&&list.index!==current);
 if(list){
  if(changed){
   updateQueueRow(list.index);
   list.upcoming=queueTime(queue,current);
   app.querySelectorAll<HTMLElement>("[data-queue-row]").forEach(row=>row.classList.toggle("past",Number(row.dataset.queueRow)<current));
  }
  list.index=current;
  updateQueueRow(current);
 }
 if(library&&globalSearch()){
  app.querySelectorAll<HTMLElement>('.catalog-row .catalog-open[data-view^="album:"]').forEach(button=>updateSearchAlbum(button,song));
 }
 if(covers){
  const id=albumID(song);
  for(const tile of app.querySelectorAll<HTMLElement>(".content [data-cover-album]")){
   const active=tile.dataset.coverAlbum===id;
   if(active||tile.classList.contains("playing"))updateCover(tile,active);
  }
 }
 if(table){
  if(changed){
   const previous=shownSongs[Number(table.dataset.playingIndex)];
   if(previous)updateTrackRows(table,previous,false);
   const index=shownSongs[current]?.id===song.id?current:shownSongs.findIndex(s=>s.id===song.id);
   table.dataset.playingIndex=String(index<Number(table.dataset.trackCount)?index:-1);
  }
  updateTrackRows(table,song,true);
 }
 rendered.song=song.id;
 rendered.playing=!transport().paused;
 app.dataset.playing=String(rendered.playing);
 const player=app.querySelector<HTMLElement>(".player-bar")!;
 const toggle=player.querySelector<HTMLButtonElement>(".play-button")!;
 toggle.disabled=false;
 const control=playbackControl();
 toggle.title=t(control.label);
 toggle.setAttribute("aria-label",toggle.title);
 toggle.classList.toggle("is-loading",control.loading);
 toggle.innerHTML=station?playerIcon(control.glyph):icon(control.glyph);
 if(!station)mountNewIcons(toggle);
 player.querySelector('[data-action="shuffle"]')!.setAttribute("aria-pressed",String(shuffle));
 if(changed){
  const skin=station?stationView(stationContext()):null;
  if(!station){
   updateClassicRows(song);
   player.querySelector<HTMLButtonElement>("#duration")!.disabled=song.profileID==="radio";
   const panel=app.querySelector(".queue-panel");
   if(panel){
    const top=panel.querySelector(".queue-list")?.scrollTop||0;
    panel.outerHTML=classicView(viewContext()).sidePanel();
    const replacement=app.querySelector(".queue-panel")!;
    bindRowControls(replacement);bindClassicControls();mountNewIcons(replacement);bindCovers(replacement);
    replacement.querySelector(".queue-list")?.scrollTo(0,top);
   }
  }
  const playing=player.querySelector<HTMLElement>(".now-playing")!;
  const markup=skin?skin.nowPlayingContent():classicNowPlaying(song);
  if(list&&skin){
   app.querySelector(".queue-summary p")!.textContent=skin.queueSummary();
  }
  if(!previousSong){
   for(const action of ["previous","next","stop","locate-track","lyrics","now-playing"]){
    const button=player.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
    if(button)button.disabled=false;
   }
  }
  player.querySelector<HTMLInputElement>("#progress")!.disabled=song.profileID==="radio";
  labelObserver.disconnect();
  const image=playing.querySelector("img");
  const template=document.createElement("template");
  template.innerHTML=markup;
  const nextImage=template.content.querySelector("img");
  if(image&&nextImage&&image.src===nextImage.src){image.alt=nextImage.alt;nextImage.replaceWith(image);}
  playing.replaceChildren(template.content);
  bindCovers(playing);bindRowControls(playing);mountNewIcons(playing);
  observeLabels();
  if(list)syncStationSelection();
  if(lyricsOpen){
   const heading=app.querySelector(".lyrics-track")!;
   heading.innerHTML=lyricHeading();mountNewIcons(heading);
   refreshLyrics();
  }
 }
 updateProgress();
}

type RenderMode="full"|"search"|"rules";
function render():void{renderView("full")}

// Background library updates can finish while a query or preference is being edited.
function refreshLibraryView(){
 const focus=document.activeElement;
 if(view==="settings"&&app.querySelector(".settings-body")){
  if(focus?.matches("input,textarea,select")||!["library","servers"].includes(settingsSection))return;
 }
 if(focus?.closest("#podcast-directory,#online-search"))return;
 if(focus?.id==="search")renderView("search",true);
 else if(focus?.closest("#advanced-search"))renderView("rules",true);
 else render();
}

function renderView(mode:RenderMode,preserveScroll=false){
 const partial=mode!=="full";
 const station=stationActive();
 if(station){
  nowPlaying=false;
  // Queues restored from disk or old playlists may predate local indexing.
  if(stationQueue()&&queue.some(song=>song.profileID==="local"&&!song.duration)){
   const durations=new Map(state.imports.map(song=>[song.id,song.duration]));
   for(const song of queue){
    if(song.profileID==="local"&&!song.duration)song.duration=durations.get(song.id)||0;
   }
  }
  const singleSource=["local","server","downloads","shared","podcasts"].includes(view)||isFolder(view)||isRadioView(view)||view.startsWith("podcast:")||view.startsWith("server-playlist:");
  trackColumns.showSource(!!serverSongs.length&&!!state.imports.length&&(globalSearch()||!singleSource));
 }
 if(lyricsSong && lyricsSong!==queue[current]?.id)resetLyrics();
 if((lyricsOpen||nowPlaying)&&!lyricsSong&&queue[current]&&!loadingTrack)requestLyrics(false,false);
 portraits.disconnect();
 labelObserver.disconnect();
 resetLists();
 selectionGroups=undefined;
 const oldSearch=app.querySelector<HTMLInputElement>("#settings-search");
 const oldPortrait=app.querySelector<HTMLImageElement>(".artist-detail > img");
 const oldQueue=app.querySelector<HTMLElement>(".queue-list");
 const queueTop=oldQueue?.scrollTop||0,queueLeft=oldQueue?.scrollLeft||0;
 const oldIndex=mountedQueue?.index;
 if(!queueOpen)queueHistoryOpen=false;
 const previous=rendered;
 const modalRoot=document.querySelector<HTMLElement>("#modal-root"),modalOpen=!!modalRoot?.querySelector(".modal-backdrop:not([inert])"),focused=document.activeElement as HTMLElement;
 const miniTop=app.querySelector(".mini-queue")?.scrollTop;
 const openingMiniQueue=miniTop===undefined||!!miniQueueReady;
 miniQueueReady?.disconnect();
 miniQueueReady=undefined;
 const trackScroll=app.classList.contains("station-queue")?underQueueLeft:tableScroll()?.scrollLeft||0;
 const genreScroll=app.querySelector(".station-genres")?.scrollLeft||0;
 const pinScroll=app.querySelector(".pin-rail")?.scrollLeft||0;
 const navigationScroll=document.querySelector(".sidebar nav:not([hidden])")?.scrollTop||0;
 shownSongs=station?stationSongs():classicView(viewContext()).visibleSongs();
 if(selected.size){
  const visibleIDs=new Set(shownSongs.map(song=>song.id));
  selected=new Set([...selected].filter(id=>visibleIDs.has(id)));
 }
 if(!station){
  const count=view==="albums"?uniqueAlbums(shownSongs).length:shownSongs.length;
  page=Math.max(0,Math.min(page,Math.max(0,Math.ceil(count/pageSize)-1)));
 }
 const closingPlayer=previous.expanded&&!nowPlaying?document.querySelector<HTMLElement>(".expanded-player"):null;
 const closingPanel=previous.lyricsOpen&&!lyricsOpen?app.querySelector<HTMLElement>(".lyrics-panel"):
  previous.queueOpen&&!queueOpen&&!lyricsOpen&&!stationQueue()?app.querySelector<HTMLElement>(".queue-panel"):null;
 if(closingPanel)closingPanel.style.width=`${closingPanel.offsetWidth}px`;
 const scroll=app.classList.contains("station-queue")?underQueueScroll:contentScroll();
 if(stationQueue()){underQueueScroll=scroll;underQueueLeft=trackScroll;}
 rendered={content:JSON.stringify(station?[source,view,busy,search,searchScope]:[source,view,page,busy,Boolean(search),searchScope]),queueOpen,lyricsOpen,expanded:nowPlaying&&!!queue[current],song:queue[current]?.id||"",playing:!transport().paused};
 if(station){
  if(!partial)syncSidebarWidth();
  collectionOrder=stationView(stationContext()).mount(app,mode);
  if(app.querySelector(".discography"))collectionOrder=[...app.querySelectorAll<HTMLButtonElement>(".discography .album-card[data-view]")].map(b=>b.dataset.view!.slice(6));
 }else{
  delete app.dataset.layout;
  const classic=classicView(viewContext());
  if(partial){
   app.querySelector(".content")!.innerHTML=classic.content();
   app.querySelector(".breadcrumbs strong")!.textContent=classic.title();
   app.querySelector(".plugin-tools")?.remove();
  }else app.innerHTML=classic.html();
 }
 const portrait=app.querySelector<HTMLImageElement>(".artist-detail > img[data-portrait]");
 if(oldPortrait&&portrait&&oldPortrait.getAttribute("src")===portrait.dataset.portrait&&oldPortrait.alt===portrait.alt)
  portrait.replaceWith(oldPortrait);
 const preferences=app.querySelector(".settings-body");
 if(preferences&&!stationQueue()){
  const bar=app.querySelector(".workspace .toolbar")!;
  bar.innerHTML=`<div class="breadcrumbs settings-path"><span>${t("Settings")}</span>${icon("chevron-right")}<strong role="heading" aria-level="1">${h(preferences.getAttribute("aria-label"))}</strong></div>
   <button type="button" class="button primary preferences-save" disabled>${t("Save")}</button>
   <button class="station-close" data-action="leave-settings" aria-label="${t("Close")}" title="${t("Close")} · Esc">${icon("x")}</button>`;
 }
 mountedQueue=stationQueue()&&!miniMode?{items:queue,index:current,upcoming:queueTime(queue,current)}:undefined;
 app.classList.toggle("station-queue",stationQueue());
 app.classList.toggle("queue-page",stationQueue()&&!queueOpen);
 app.classList.toggle("player-expanded",rendered.expanded);
 app.classList.toggle("mini-mode",miniMode);
 app.dataset.playing=String(rendered.playing);
 app.querySelectorAll<HTMLElement>(".sidebar,.workspace").forEach(node=>node.inert=rendered.expanded||miniMode);
 if(!partial&&modalOpen&&modalRoot){document.querySelector("#modal-root")!.replaceWith(modalRoot);setModalBackground(true);}
 if(view!=="settings"&&!miniMode&&!nowPlaying&&(shownSongs.length||stationQueue()))bindPluginButton(app,pluginHost());
 const newSearch=app.querySelector<HTMLInputElement>("#settings-search");
 if(oldSearch&&newSearch)newSearch.value=oldSearch.value;
 if(partial){
  mountNewIcons(app);
  const toggle=app.querySelector<HTMLButtonElement>(".player-bar .play-button");
  if(toggle)toggle.disabled=!queue[current]&&!shownSongs.length;
 }else createIcons({icons});
 bind(mode);
 if(!partial){bindVisuals();bindLyricControls();updates.draw();}
 refreshToolbar();
 if(!partial)document.querySelector(".sidebar nav:not([hidden])")?.scrollTo(0,navigationScroll);
 if(oldSearch&&newSearch&&focused===oldSearch&&!modalOpen){
  newSearch.focus({preventScroll:true});
  newSearch.setSelectionRange(oldSearch.selectionStart,oldSearch.selectionEnd);
 }
 if(modalOpen&&focused?.isConnected)focused.focus({preventScroll:true});
 if(station){
  if(pinScroll)app.querySelector(".pin-rail")?.scrollTo(pinScroll,0);
  if(genreScroll)app.querySelector(".station-genres")?.scrollTo(genreScroll,0);
  refreshLists=mountLists(app,node=>{
   mountNewIcons(node);
   bindRowControls(node);bindStationTrackMenus(node);bindCovers(node);
   if(node.closest(".queue-list"))observeLabels(node);
   if(node.closest(".catalog-list,.album-grid"))bindCollectionSelection(node);
  });
  const miniList=miniQueue?app.querySelector<HTMLElement>(".mini-queue"):null;
  if(miniList&&openingMiniQueue&&current>=0){
   // During a native resize only the bottom padding may be visible.
   // Wait for the list content box before centering a virtualized row.
   miniQueueReady=new ResizeObserver(([entry],observer)=>{
    if(!entry.contentRect.height)return;
    observer.disconnect();
    miniQueueReady=undefined;
    centerItem(miniList,current);
   });
   miniQueueReady.observe(miniList);
  }else if(miniList&&miniTop)miniList.scrollTop=miniTop;
  if((!partial||preserveScroll)&&previous.content===rendered.content&&!stationQueue()){
   restoreScroll(scroll);
   if(trackScroll)tableScroll()?.scrollTo({left:trackScroll});
  }
  const queueList=app.querySelector<HTMLElement>(".queue-list");
  if(queueList&&stationQueue()){
   if(oldQueue&&previous.queueOpen===queueOpen&&previous.song===rendered.song&&(!queueOpen||oldIndex===current)){
    queueList.scrollTop=queueTop;queueList.scrollLeft=queueLeft;refreshLists();
   }else if(queue[current]){
    centerItem(queueList,current);
    // WebKit can reset scrollTop on the first layout of a virtual list.
    const index=current;
    requestAnimationFrame(()=>{
     if(queueList.isConnected&&current===index&&!queueList.scrollTop)centerItem(queueList,index);
    });
   }
  }
  if(partial){
   bindStationTrackMenus(app.querySelector(".content")!);
   const actions=app.querySelector(".music-actions");
   if(actions)bindStationTrackMenus(actions);
  }else bindStationTrackMenus();
 }else if(previous.content===rendered.content)app.querySelector(".content")?.scrollTo(0,scroll);
 if(partial){
  bindCovers(app.querySelector(".content")!);
  const panel=app.querySelector(".queue-panel");
  if(panel&&station)bindCovers(panel);
  if(!preserveScroll)restoreScroll(0);
  return;
 }
 animateRender(previous,closingPlayer,closingPanel);
 bindCovers(document);
 bindNowPlaying();
 updateProgress();
}
/** 使用局部过渡表现导航和播放器状态变化，普通数据刷新不重播整页动画。 */
function animateRender(previous:typeof rendered,closingPlayer:HTMLElement|null,closingPanel:HTMLElement|null): void {
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const easing="cubic-bezier(0.16, 1, 0.3, 1)";
 /** 播放短暂的合成层动画，完成后由浏览器释放效果。 */
 const enter=(selector:string,frames:Keyframe[],duration=280,delay=0):void=>{document.querySelector(selector)?.animate(frames,{duration,delay,easing,fill:"backwards"});};
 /** 保留正在退出的可视层，禁用交互并在动画结束后移除。 */
 const leave=(node:HTMLElement,host:Element,transform:string):void=>{
  node.inert=true;node.setAttribute("aria-hidden","true");node.classList.add("motion-exit");host.append(node);
  const animation=node.animate([{opacity:1,transform:"translateY(0)"},{opacity:0,transform}],{duration:220,easing:"cubic-bezier(0.4, 0, 1, 1)",fill:"forwards"});
  void animation.finished.finally(()=>node.remove()).catch(()=>{});
 };
 // Keep peer navigation stationary across view changes and loading renders.
 if(previous.content!==rendered.content&&!rendered.expanded&&!app.querySelector(".favorites-toolbar, .content .section-tabs")){
  // A transformed parent moves fixed column menus while the page is entering.
  if(!stationActive()||!app.querySelector(".track-list"))enter(".content",[{opacity:.01,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],240);
  document.querySelectorAll<HTMLElement>(".album-grid>.album-card,.artist-grid>.artist-card").forEach((node,i)=>{if(i<12)node.animate([{opacity:.01,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],{duration:280,delay:Math.min(i,5)*20,easing,fill:"backwards"});});
 }
 const openingPanel=rendered.lyricsOpen&&!previous.lyricsOpen?".lyrics-panel":rendered.queueOpen&&!previous.queueOpen?".queue-panel":"";
 if(openingPanel)enter(openingPanel,[{opacity:.01,transform:"translateX(24px)"},{opacity:1,transform:"translateX(0)"}],320);
 if(closingPanel)leave(closingPanel,document.querySelector(".content-split")!,"translateX(24px)");
 if(rendered.expanded&&!previous.expanded){
  enter(".expanded-player",[{opacity:.01},{opacity:1}],220);
  enter(".expanded-metadata",[{opacity:.01,transform:"translateY(18px)"},{opacity:1,transform:"translateY(0)"}],520,100);
  enter(".expanded-lyrics",[{opacity:.01,transform:"translateY(20px)"},{opacity:1,transform:"translateY(0)"}],520,140);
 }
 // Leave the player bar and its thumbnail stationary during both transitions.
 if(closingPlayer)leave(closingPlayer,app,"none");
 if(previous.song&&previous.song!==rendered.song){
  enter(".now-playing>div",[{opacity:.01,transform:"translateY(5px)"},{opacity:1,transform:"translateY(0)"}]);
  if(rendered.expanded&&previous.expanded)enter(".expanded-art",[{opacity:.2,transform:"scale(.98)"},{opacity:1,transform:"scale(1)"}],360);
  if(rendered.expanded&&previous.expanded)enter(".expanded-player>.ambient-art",[{opacity:0},{opacity:1}],650);
 }
 if(previous.playing!==rendered.playing)enter(".play-button svg",[{opacity:.3},{opacity:1}],200);
}

/** 封面以小幅透视响应指针；减少动态效果或触控设备使用静态封面。 */
function bindVisuals(): void {
 startSpectrum();
 const cover=document.querySelector<HTMLElement>(".expanded-cover");
 if(!cover||matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches)return;
 cover.onpointermove=event=>{
  const rect=cover.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
  cover.style.setProperty("--tilt-x",`${-y*5}deg`);cover.style.setProperty("--tilt-y",`${x*5}deg`);
  cover.style.setProperty("--shine-x",`${x*12}%`);cover.style.setProperty("--shine-y",`${y*12}%`);
 };
 cover.onpointerleave=()=>{cover.style.setProperty("--tilt-x","0deg");cover.style.setProperty("--tilt-y","0deg");};
}
/** 首页以真实播放记录、资料库数量和封面组织内容，避免宣传横幅打断选歌。 */
let serverGenres:string[]|undefined;
const genreCovers=new Map<string,string>();
const genreMembers=new Map<string,Set<string>>();
const stockCovers=new Map<string,string>();
function genreTrail({root,name,artist,album}:GenreRoute){
 const path=[{view:"genres",label:t(stationTitles.genres,t("Genres"))},
  {view:root,label:name||t("Unknown Genre")}];
 if(artist!==undefined){
  path.push({view:genrePath(root,artist),label:artist===null?t("All Albums"):artist||t("Unknown artist")});
  if(album!==undefined)path.push({view:genrePath(root,artist,album),label:album===null?t("All Music"):JSON.parse(album)[0]});
 }
 return path;
}
function familyTracks({name,exact,artist,album}:GenreRoute){
 const ids=exact?undefined:genreMembers.get(name);
 return songs.filter(song=>{
  if(artist!=null&&(song.artist||"")!==artist)return false;
  const matches=exact?(song.genre||"").trim()===name:ids&&song.profileID!=="local"?ids.has(song.id):stationGenreMatches(name,song.genre||"");
  return matches&&(album==null||albumID(song)===album);
 });
}
async function loadFamily(profile:string,name:string,generation:number){
 if(genreMembers.has(name)||!serverGenres?.includes(name))return;
 try{
  const epoch=genreEpoch;
  const ids=await Service.stationGenreSongs(profile,name);
  if(epoch===genreEpoch&&stationActive()&&generation===loadGeneration&&source===profile)genreMembers.set(name,new Set(ids));
 }catch{ /* Use local tag matching until a refresh succeeds. */ }
}
async function loadStationGenres(profile:string,generation:number){
 if(source===profile&&loadGeneration===generation)refreshPins();
 if(!stationActive()||demo||state.profiles.find(p=>p.id===profile)?.providerType!=="synologyAudioStation")return;
 const epoch=++genreEpoch;
 const active=()=>epoch===genreEpoch&&stationActive()&&generation===loadGeneration&&source===profile;
 try{
  const names=await Service.stationGenres(profile);
  if(!active())return;
  serverGenres=names;
  const route=familyRoute(view);
  if(route&&!route.exact)await loadFamily(profile,route.name,generation);
  if(!active())return;
  if(route&&!route.exact&&familyRoute(view)?.name===route.name)render();
  else if(libraryDashboard())refreshHomeContent("genres");
  const remaining=[...names];
  async function worker(){
   while(active()&&remaining.length){
    const name=remaining.shift()!;
    try{
     const cover=await Service.stationGenreCover(profile,name);
     if(!active())return;
     genreCovers.set(name,cover);
     bindGenreArt();
    }catch{ /* Keep the verified offline cover, if available. */ }
   }
  }
  await Promise.all([worker(),worker(),worker()]);
 }catch{ /* Older servers may not implement list_default_genre. */ }
}
function bindGenreArt(root:ParentNode=app){
 const grid=root.querySelector<HTMLElement>(".station-genres");
 if(!grid)return;
 grid.querySelectorAll<HTMLElement>("[data-genre-cover]").forEach(node=>{
  const name=node.dataset.genreCover!;
  const src=genreCovers.get(name)??stockCovers.get(name);
  if(!src)return;
  grid.classList.add("with-covers");
  const img=node.querySelector("img")??new Image();
  if(img.src!==src){img.alt="";img.src=src;node.replaceChildren(img);}
 });
}
async function loadStockCovers(){
 try{
  const images=await Service.cachedStationGenreCovers();
  for(const [name,src] of Object.entries(images))stockCovers.set(name,src);
  if(stationActive())bindGenreArt();
 }catch{ /* A new installation can show the category names on their own. */ }
}

/** 继续现有队列中的歌曲时保留顺序和进度，历史歌曲则使用当前资料库建立队列。 */
async function listenToSong(id: string,block?:string): Promise<void> {
 const index=queue.findIndex(song=>song.id===id);
 if(index===current&&index>=0){await toggle();return;}
 if(index>=0){await play(index);return;}
 const list=shownSongs.some(song=>song.id===id)?shownSongs:
  homeRecent?.source===source&&homeRecent.items.some(song=>song.id===id)?homeRecent.items:state.history.filter(song=>song.id===id);
 const position=list.findIndex(song=>song.id===id);
 if(position>=0){
  const destination=block==="added"?"mix:added":block==="recent"&&state.history.some(item=>item.id===id)?"history":"songs";
  await playList(list,false,position,title(),destination);
 }
}
/** 缓存解析结果，进度更新只查找当前行，不反复解析整份歌词。 */
function lyricLines(): LyricLine[] {
 const lyrics=lyricResult?.text||"";
 if(parsedLyricsText!==lyrics){parsedLyricsText=lyrics;parsedLyrics=parseLyrics(lyrics);}
 return parsedLyrics;
}
/** 请求歌词时显示加载与失败状态；暂停不会使有效响应失效，换歌会忽略过期响应。 */
function resetLyrics(){
 lyricRequest++;lyricsSong="";lyricResult=undefined;lyricsLoading=false;lyricsError="";manualLyricTop=undefined;
}
function requestLyrics(force=false,refresh=true): void {
 const song=queue[current];if(!song)return;
 if(demo){
  const text=state.lyrics[song.id];
  if(text!==undefined){
   lyricsSong=song.id;lyricResult={text,source:"custom",cached:false,mismatch:false};
   if(refresh)refreshLyrics();
  }
  return;
 }
 if(!force&&lyricsSong===song.id&&(lyricsLoading||lyricResult))return;
 resetLyrics();
 const generation=lyricRequest;
 lyricsSong=song.id;lyricsLoading=true;
 if(refresh)refreshLyrics();
 const currentRequest=()=>generation===lyricRequest&&queue[current]?.id===song.id;
 void Service.lyrics(song.id,force).then(result=>{
  if(currentRequest())lyricResult=result;
 }).catch(error=>{if(currentRequest())lyricsError=String(error)}).finally(()=>{
  if(currentRequest()){lyricsLoading=false;refreshLyrics()}
 });
}
/** 歌词请求完成时只更新歌词区，保留正在进行的播放器展开动画。 */
function refreshLyrics(): void {
 document.querySelectorAll<HTMLElement>(".lyrics-content").forEach(container=>{
  container.innerHTML=lyricContent();container.dataset.active="";container.scrollTop=0;
 });
 document.querySelectorAll<HTMLElement>(".lyrics-footer").forEach(footer=>footer.innerHTML=lyricFooter());
 bindLyricControls();mountNewIcons(app);updateProgress();
}
/** 绑定歌词工具和时间跳转，手动滚动暂缓跟随，随后自动回到当前行。 */
function bindLyricControls():void {
 document.querySelectorAll<HTMLElement>(".lyrics-content [data-action],.lyrics-footer [data-action]").forEach(node=>node.onclick=()=>void run(()=>action(node.dataset.action!)));
 document.querySelectorAll<HTMLElement>(".lyrics-content [data-seek]").forEach(node=>node.onclick=()=>{
  manualLyricTop=undefined;
  seekPosition(Math.max(0,Number(node.dataset.seek)-(Number(state.settings.lyricOffset)||0)));
 });
 document.querySelectorAll<HTMLElement>(".lyrics-content").forEach(container=>{
  if(manualLyricTop!==undefined)container.scrollTop=manualLyricTop;
  const pause=()=>{
   if(!container.querySelector("[data-seek]")||state.settings.lyricAutoScroll==="false")return;
   manualLyricTop=container.scrollTop;
   updateLyrics();
  };
  container.onwheel=pause;
  container.ontouchmove=pause;
  container.onpointerdown=event=>{
   if(event.target===container&&event.clientX>=container.getBoundingClientRect().right-14)pause();
  };
  container.onkeydown=event=>{
   if(["PageUp","PageDown","Home","End","ArrowUp","ArrowDown"].includes(event.key))pause();
  };
  container.onscroll=()=>{if(manualLyricTop!==undefined)manualLyricTop=container.scrollTop;};
 });
}

function updateLyrics():void {
 if(!lyricsOpen&&!nowPlaying)return;
 const index=activeLyric(lyricLines(),(playhead())+(Number(state.settings.lyricOffset)||0));
 const following=state.settings.lyricAutoScroll!=="false"&&manualLyricTop===undefined;
 document.querySelectorAll<HTMLElement>(".lyrics-reading").forEach(reader=>{
  const container=reader.querySelector<HTMLElement>(".lyrics-content")!;
  const changed=container.dataset.active!==String(index),resuming=following&&container.dataset.following!=="true";
  const size=container.clientWidth+"x"+container.clientHeight;
  const resized=container.dataset.size!==size;
  if(!changed&&!resized&&container.dataset.following===String(following))return;
  reader.querySelector<HTMLButtonElement>(".lyrics-follow")!.hidden=manualLyricTop===undefined;
  container.dataset.size=size;
  container.dataset.active=String(index);container.dataset.following=String(following);
  const line=container.querySelector<HTMLElement>(`[data-lyric-index="${index}"]`);
  if(changed){
   container.querySelector("[aria-current]")?.removeAttribute("aria-current");
   line?.setAttribute("aria-current","true");
  }
  if(following&&(changed||resuming||resized)){
   const top=line?container.scrollTop+line.getBoundingClientRect().top-container.getBoundingClientRect().top-container.clientHeight*.46+line.clientHeight/2:0;
   container.scrollTo({top:Math.max(0,top),behavior:resized||matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
 });
}
async function editLyrics(song:Song):Promise<void> {
 const text=state.lyrics[song.id]??(lyricsSong===song.id?lyricResult?.text:undefined);
 modal(`${dialogHeading(t("Edit lyrics"))}<p class="muted">${h([song.title,song.artist].filter(Boolean).join(" — "))}</p>
  <form id="lyric-form"><textarea name="lyrics" rows="14">${h(text||"")}</textarea>
   <div class="actions"><button type="button" class="button" data-action="import-lyrics">${t("Import lyrics")}</button>
    <button type="button" class="button" data-action="export-lyrics">${t("Export lyrics")}</button></div>
   ${submitFooter()}
  </form>`);
 const form=document.querySelector<HTMLFormElement>("#lyric-form")!;
 const field=form.querySelector("textarea")!;
 form.onsubmit=e=>{
  e.preventDefault();
  void run(async()=>{
   const value=field.value;
   if(!demo)await Service.saveLyrics(song.id,value);
   state.lyrics[song.id]=value;
   if(queue[current]?.id===song.id){
    resetLyrics();lyricsSong=song.id;
    lyricResult={text:value,source:"custom",cached:false,mismatch:false};
    refreshLyrics();
   }
   if(form.isConnected)closeModal();
  });
 };
 if(text===undefined&&!demo){
  const save=form.querySelector<HTMLButtonElement>(".primary")!;
  save.disabled=true;
  field.placeholder=t("Finding lyrics…");
  let modified=false;
  field.oninput=()=>{modified=true;save.disabled=false;};
  try{
   const result=await Service.lyrics(song.id,false);
   if(!modified&&!field.value)field.value=result.text;
  }catch{field.placeholder=t("Lyrics unavailable. Check your connection and retry.");return;}
  finally{save.disabled=false;field.oninput=null;}
  field.placeholder="";
 }
}
function classicNowPlaying(song?:Song){
 return song?`<button class="cover-expand" data-action="now-playing" aria-label="${h(t("Now playing"))}"><img class="now-cover" src="${h(cover(song))}" data-cover="${h(song.album)}" alt=""></button><div class="now-playing-copy">${playerMetadata(song,state.settings,h,icon,miniMode)}</div><button class="icon-button ${state.favorites.includes(song.id)?"hearted":""}" data-favorite="${h(song.id)}" aria-pressed="${state.favorites.includes(song.id)}" aria-label="${h(t(state.favorites.includes(song.id)?"Unlike song":"Like song"))}">${icon("heart")}</button>`:`<div class="now-placeholder" aria-hidden="true">${icon("music-2")}</div><div class="now-playing-copy"><strong>DS Audio</strong><span>${t("Ready to listen")}</span></div>`;
}
/** 绘制常驻播放器，切页时保持播放位置与队列。 */
function player(): string {
 const control=playbackControl();
 const song=queue[current],position=song?(playhead()):0;
 const total=song?(trackDuration()):0;
 return `${nowPlaying?expandedPlayer():""}<footer class="player-bar">
  <div class="now-playing">${classicNowPlaying(song)}</div>
  <div class="transport"><div class="transport-buttons">${tool("shuffle","shuffle","Shuffle",shuffle)}${tool("previous","skip-back","Previous track",false,!song)}<button class="play-button ${loadingTrack?"is-loading":""}" data-action="toggle" ${song||shownSongs.length?"":"disabled"} aria-label="${h(t(control.label))}">${icon(control.glyph)}</button>${tool("next","skip-forward","Next track",false,!song)}${tool("repeat",repeat==="one"?"repeat-1":"repeat",repeat==="one"?"Repeat one":repeat==="all"?"Repeat all":"Repeat off",repeat!=="off")}</div><div class="timeline"><span id="position">${duration(position)}</span><input id="progress" type="range" min="0" max="${total>0?total:1}" step="0.1" value="${position}" ${!song||song.profileID==="radio"?"disabled":""} aria-label="${h(t("Playback position"))}"><button type="button" id="duration" ${!song||song.profileID==="radio"||miniMode?"disabled":""}>${song?.profileID==="radio"?t("Live"):playbackEnd(total,position)}</button></div></div>
  <div class="player-tools"><div class="player-tool-group" role="group" aria-label="${h(t("Audio controls"))}">${tool("audio-settings","sliders-horizontal","Audio settings")}${tool("sleep-timer","timer","Sleep timer")}${platform==="darwin"?tool("airplay","airplay","Audio output"):""}</div><div class="volume-control ${audio.muted?"is-muted":""}" role="group" aria-label="${h(t("Volume"))}"><button class="icon-button volume-button" data-action="mute" title="${h(t(audio.muted?"Unmute":"Mute"))}" aria-label="${h(t(audio.muted?"Unmute":"Mute"))}" aria-pressed="${audio.muted}">${icon(audio.muted?"volume-x":"volume-2")}</button><input id="volume" type="range" min="0" max="1" step="0.01" value="${audio.volume}" style="--volume:${audio.volume*100}%" aria-label="${h(t("Volume"))}"></div><div class="player-tool-group" role="group" aria-label="${h(t("Player views"))}">${tool("lyrics","captions","Lyrics",lyricsOpen)}${tool("queue","list-music","Queue",queueOpen)}${tool("now-playing",nowPlaying?"minimize-2":"maximize-2","Now playing",nowPlaying,!song)}</div></div>
 </footer>`;
}
function pluginHost(){
 return {h,icon,modal,close:closeModal,run,enqueue,play:playList,
  selection:()=>selected.size? actionTracks():stationQueue()?queue:playbackSelection(),
  changed:async()=>{
   const before=state.settings.skin;
   applySettings();
   render();
   if(!demo&&before!==state.settings.skin)await Service.saveSettings(state.settings);
  }
 };
}
let preferencesDraft:PreferencesDraft|undefined;
let savingPreferences=false;
let askingPreferences=false;

function settings(section:SettingsSection=settingsSection):string {
 const settings=preferencesDraft?.values??state.settings;
 return settingsPage(section,{...state,settings},platform,cloudSupported,icon,h,source);
}

function updatePreferencesSave(){
 const button=app.querySelector<HTMLButtonElement>(".preferences-save");
 if(button)button.disabled=savingPreferences||!preferencesDraft?.dirty()||preferencesDraft.invalid;
}

function finishPreferences(){
 preferencesDraft?.route?.close();
 preferencesDraft=undefined;
}

async function savePreferences(){
 const draft=preferencesDraft;
 if(!draft||savingPreferences||draft.invalid)return false;
 const body=app.querySelector<HTMLElement>(".settings-body");
 savingPreferences=true;
 updatePreferencesSave();
 if(body)body.inert=true;
 try{
  const keys=draft.keys();
  if(draft.indexing)await saveIndexing(draft.indexing,demo);
  if(draft.folder&&!demo){
   await Service.saveDownloadFolder();
   draft.folder=undefined;
  }
  if(draft.plugins.size)savePluginToggles(draft.plugins);
  if(!demo&&(keys.length||draft.online))await Service.saveSettings(draft.apply({...state.settings}));
  if(keys.some(key=>key.startsWith("station.home.")))rememberHome(state.settings);
  draft.apply(state.settings);
  draft.route?.save();
  finishPreferences();
  applySettings();
  if(keys.includes("gapless")){if(crossfading)cancelTransition();else discardPrepared();}
  if(keys.includes("equalizer")){setupEQ();void effects.resume().catch(error=>toast(errorText(error)));}
  if(keys.includes("lyricAutoScroll"))manualLyricTop=undefined;
  if(keys.includes("onlineLyrics")||draft.online)resetLyrics();
  if(draft.online){
   if(state.settings.scrobble!=="true")lastFM.stop();
   resetDiscography();
  }
  if(keys.includes("libraryOffline"))applyOfflineMode();
  if(keys.includes("stationRatings"))await run(refreshState);
  return true;
 }catch(error){
  toast(errorText(error));
  return false;
 }finally{
  savingPreferences=false;
  if(body)body.inert=false;
  updatePreferencesSave();
 }
}

// Resolve the draft before changing tabs, popping history or leaving Preferences.
async function leavePreferences(){
 if(savingPreferences||askingPreferences)return false;
 if(preferencesDraft?.dirty()){
  askingPreferences=true;
  try{
   const choice=await confirmPreferences(preferencesDraft.invalid);
   if(choice==="accept")return await savePreferences();
   if(choice!=="discard")return false;
  }finally{askingPreferences=false;}
 }
 finishPreferences();
 return true;
}

async function openPreferencesSection(section:SettingsSection,tab?:string){
 const switching=section!==settingsSection||(
  section!=="playback"&&tab!==undefined&&tab!==app.querySelector<HTMLElement>('.settings-body [data-tab][aria-pressed=true]')?.dataset.tab
 );
 if(switching){
  if(!await leavePreferences())return false;
  settingsSection=section;
  render();
 }
 contentScroller()?.scrollTo(0,0);
 return true;
}

function applyOfflineMode(){
 ++loadGeneration;
 if(offlineMode()){
  downloadJobs.length=0;
  discardPrepared();
  if(!demo&&queue[current]&&needsServer(queue[current])){
   const position=transport().currentTime||resumePosition;
   pausePlayback();unloadTrack();resumePosition=position;
  }
 }
 connection.bind(source,demo,offlineMode());
 if(!offlineMode()&&!demo&&source!=="local")void refreshServer();
}

function bindPreferences(body:HTMLElement){
 const draft=preferencesDraft??=new PreferencesDraft(state.settings);
 const values=draft.values;
 const redraw=()=>renderView("full",true);
 app.querySelector<HTMLButtonElement>(".preferences-save")!.onclick=()=>void run(async()=>{
  if(await savePreferences())redraw();
 });
 for(const button of app.querySelectorAll<HTMLButtonElement>("[data-section]")){
  button.onclick=()=>void run(async()=>{
   if(await openPreferencesSection(button.dataset.section as SettingsSection))
    app.querySelector<HTMLButtonElement>("[data-section][aria-current]")?.focus({preventScroll:true});
  });
 }
 body.addEventListener("click",event=>{
  const tab=(event.target as Element).closest<HTMLElement>('[data-tab][aria-pressed=false]')?.dataset.tab;
  // The sound and display controls share one Playback draft and Save action.
  if(settingsSection==="playback"||!tab||!draft.dirty())return;
  event.preventDefault();event.stopPropagation();
  void run(async()=>{
   if(await openPreferencesSection(settingsSection,tab))
    app.querySelector<HTMLButtonElement>(`.settings-body [data-tab="${CSS.escape(tab)}"]`)?.click();
  });
 },true);
 bindPreferencesSearch(app,settings,openPreferencesSection,audioSettings);
 for(const field of body.querySelectorAll<HTMLInputElement|HTMLSelectElement>("[data-setting],#language,input[name=scheme]")){
  const key=field.dataset.setting||(field.id==="language"?"language":schemeKey(selectedSkin(values.skin)));
  const read=()=>field instanceof HTMLInputElement&&field.type==="checkbox"?String(field.checked):field.value;
  const initial=field.type==="radio"?body.querySelector<HTMLInputElement>(`input[name="${field.name}"]:checked`)?.value??"":read();
  const edit=()=>{
   draft.set(key,read(),initial);
   if(key==="onlineLyrics")draft.set("first.lyrics",read()==="false"?"off":"LRCLIB",initial==="false"?"off":"LRCLIB");
   if(key==="icloud")body.querySelector<HTMLButtonElement>('[data-action="sync-cloud"]')!.disabled=draft.dirty()||values.icloud!=="true";
   if(key==="gapless")body.querySelector<HTMLSelectElement>('[data-setting="crossfade"]')!.disabled=values.gapless==="true";
   draft.invalid=!!body.querySelector("[data-setting]:invalid");
   updatePreferencesSave();
   if(key==="appearance"||field.name==="scheme")redraw();
  };
  if(field.type==="number"||field.type==="range")field.oninput=edit;
  else field.onchange=edit;
 }
 bindManager(app,pluginHost());
 for(const box of body.querySelectorAll<HTMLInputElement>("[data-plugin-toggle]")){
  const digest=box.dataset.pluginToggle!,initial=box.checked;
  box.checked=draft.plugins.get(digest)??initial;
  box.onchange=()=>{
   if(initial===box.checked)draft.plugins.delete(digest);
   else draft.plugins.set(digest,box.checked);
   updatePreferencesSave();
  };
 }
 bindRemote(app,h,demo);
 if(settingsSection==="appearance"){
  const select=async(key:string)=>{
   values.skin=key;
   redraw();
   app.querySelector<HTMLButtonElement>("#skin-picker")?.focus({preventScroll:true});
  };
  bindSkinPicker(app,key=>void run(()=>select(key)));
  bindSkinImport(app,pluginHost(),select);
 }
 if(settingsSection==="interface")bindInterface(app,values,updatePreferencesSave,homeEditorHost());
 if(settingsSection==="library")bindLibrary();
 if(settingsSection==="playback"){
  bindPlaybackTabs(body);
  bindTrackDisplay(app,values,redraw,updatePreferencesSave);
  draft.route??=output.previewRoute(updatePreferencesSave);
  void output.refresh();
 }
 if(settingsSection==="servers"){
  bindConnectionGroups(app);
  bindProviderButtons(app);
  void run(()=>bindMusicFolders(app,draft,updatePreferencesSave,demo,icon,h,run,mountNewIcons));
 }
 bindDiagnostics(app,demo,platform,()=>({
  connection:source==="local"?"local":connection.status(),playback:!queue[current]?"idle":transport().paused?"paused":"playing",
  tracks:songs.length,albums:new Set(songs.map(albumID)).size,downloads:cachedSongs.length,queue:queue.length
 }),modal,closeModal,run);
 const prefs=body.querySelector<HTMLFormElement>("#discography-preferences");
 if(prefs)bindOnlineSettings(prefs,state,h,demo,draft,updatePreferencesSave,async changes=>{
  if(!demo)await Service.saveSettings({...state.settings,...changes});
  Object.assign(state.settings,changes);
  if(state.settings.scrobble!=="true")lastFM.stop();
  resetDiscography();resetLyrics();
 },()=>{resetDiscography();resetLyrics()});
 updatePreferencesSave();
}

// A failed history write must never pause a working audio stream.
const lastFM=scrobbler((song,start,seconds,now)=>Service.lastPlayback(song,start,seconds,now),()=>toast(t("Last.fm could not receive playback data.")));
let notificationWarning=false;
async function showTrackNotification(song:Song|undefined,test=false){
 const {trackNotifications:mode,notificationAlbum,notificationSound}=test&&preferencesDraft?preferencesDraft.values:state.settings;
 if(!test&&mode!=="always"&&mode!=="background")return;
 const title=song?.title?.trim()||t("Now playing");
 const caption=trackCaption(song,state.settings);
 const body=(notificationAlbum==="false"?caption.artist:caption.text)||"DS Audio";
 if(demo){if(test)toast(title+" · "+body);return;}
 try{
  // Freedesktop notification bodies can contain markup. Treat tags as plain text.
  await Service.showTrackNotification(title,platform==="linux"?h(body):body,!test&&mode==="background",notificationSound==="true");
  notificationWarning=false;
 }catch{
  if(test||!notificationWarning)toast(t("Could not send notification.")+" "+t("Allow notifications for DS Audio in your system settings."));
  notificationWarning=true;
 }
}

let historyWrites=Promise.resolve();
let lastStartedSong:Song|undefined;
// Normal, gapless and crossfade playback all reach here after a successful start.
function trackStarted(song:Song){
 if(song.profileID==="radio"&&state.favorites.includes(song.id)&&state.settings[lastStation]!==song.id){
  state.settings[lastStation]=song.id;
  saveInterface();
 }
 if(!demo)lastFM.start(song,state.settings);
 if(lastStartedSong?.id!==song.id||lastStartedSong.profileID!==song.profileID){
  lastStartedSong=song;
  void showTrackNotification(song);
 }
 historyWrites=historyWrites.then(async()=>{
  await Service.recordPlay(song);
  state.history=[song,...state.history.filter(s=>s.id!==song.id)].slice(0,500);
  if(!stationQueue()&&!search&&(view==="history"||view==="library"))refreshLibraryView();
 }).catch(error=>{toast(t("History")+" · "+errorText(error));});
}
/** 播放登记过的歌曲，避免多个异步播放请求交错覆盖状态。 */
function unloadTrack(){
 if(cast.device&&cast.src)void cast.stop();
 const address=audio.src;
 audio.pause();audio.removeAttribute("src");audio.load();
 if(address.startsWith("http://127.0.0.1:"))void Service.releaseRadio(address);
}
async function play(index: number, position=0,transfer=false): Promise<void> {
 if(!queue.length)return;
 if(offlineMode()&&unavailable(queue[(index+queue.length)%queue.length])){toast(t("Offline mode"));return;}
 pausedTransfer=undefined;
 if(!transfer){
  resetLyrics();abStart=null;abEnd=null;listenedSeconds=0;playCountRecorded=false;
 }
 lastListenPosition=position;
 cancelTransition();current=(index+queue.length)%queue.length;queuePage=-1;
 const song=queue[current],generation=playGeneration;
 if(demo){requestLyrics(false,false);renderPlayback();return;}
 if(song.profileID==="radio")position=0;
 unloadTrack();resumePosition=position;
 playbackReady=true;savePlayback();
 loadingTrack=song.id;renderPlayback();
 try{
 await ensureSong(song);if(generation!==playGeneration)return;
 if(song.duration>0&&position>=song.duration)position=0;
 if(cast.device){
  requestLyrics();
  if(await cast.load(song.id,position,audio.muted?0:audio.volume)&&generation===playGeneration){
   syncNowPlaying();if(!transfer)trackStarted(song);
  }
  return;
 }
 if(position>0)audio.addEventListener("loadedmetadata",()=>{if(generation===playGeneration)audio.currentTime=position;},{once:true});
 const stream=song.profileID==="radio"?await Service.radioStream(song.id):mediaURL(`music://localhost/stream/${encodeURIComponent(song.id)}`);
 if(generation!==playGeneration){
  if(song.profileID==="radio")void Service.releaseRadio(stream);
  return;
 }
 audio.src=stream;audio.volume=Math.min(1,Math.max(0,Number(state.settings.volume??"0.7")||0));
 applyEQ();applyPlaybackSpeed();
 if(!await output.prepare()||generation!==playGeneration)return;
 await effects.resume();if(generation!==playGeneration)return;
 requestLyrics();await audio.play();if(generation!==playGeneration)return;
 if(Number.isFinite(audio.duration)&&audio.duration>0)song.duration=audio.duration;
 syncNowPlaying();
 if(!transfer)trackStarted(song);
 }catch(error){
  if(generation!==playGeneration)return;
  audio.pause();
  if(!audio.error&&song.profileID==="radio"&&!audio.src){radioFailure(song,errorText(error));return;}
  if(!audio.error)throw error; // The media error handler reports source failures.
 }finally{
  if(generation===playGeneration&&loadingTrack){loadingTrack="";renderPlayback();}
 }
}
/** Stop streaming and rewind while keeping the current queue. */
function stopPlayback(): void {
 pausedTransfer=undefined;
 cancelTransition();
 unloadTrack();
 resumePosition=lastListenPosition=listenedSeconds=0;
 abStart=abEnd=null;
 syncNowPlaying();
 renderPlayback();
}
/** 停止所有音频通道并更新系统状态，适用于暂停、队列结束和睡眠计时。 */
function pausePlayback(): void {
 if(queue[current]?.profileID==="radio"){stopPlayback();return;}
 cancelTransition();
 if(cast.device)cast.control("PAUSE");else audio.pause();
 syncNowPlaying();renderPlayback();
}
/** 根据实际播放历史返回上一首，已播放超过三秒时优先回到曲首。 */
async function previousTrack(): Promise<void> {
 if((playhead())>3){seekPosition(0);return;}
 if(current<=0){seekPosition(0);return;}
 await play(current-1);
}
/** 按当前列表开始顺序或随机播放。 */
function availablePosition(list:Song[],index:number,wrap:boolean){
 if(index<0||index>=list.length)return -1;
 for(let remaining=list.length;remaining>0&&index>=0;remaining--){
  if(!unavailable(list[index]))return index;
  index=nextPosition(index,list.length,wrap);
 }
 return -1;
}
function playbackOrigin(destination?:string):QueueOrigin{
 if(destination)return {source,view:destination};
 if(libraryDashboard())return {source,view:collectionSelection==="albums"?"albums":"favorites"};
 const origin:QueueOrigin={source,view:globalSearch()?"songs":view};
 if(search.trim()){origin.search=search;origin.scope=searchScope;}
 if(ratings.size)origin.ratings=[...ratings];
 if(!globalSearch()){
  if(customTrackOrder()||view==="statistics"||isRadioView(view))origin.sort={...customSort};
  if(view==="advanced")origin.advanced=structuredClone(advanced);
  if(isRadioView(view)){origin.radio=structuredClone(radioQuery);origin.feed=radioFeed;}
 }
 return origin;
}
async function playList(list:Song[],random=false,index=0,label=title(),destination?:string):Promise<void>{
 if(!list.length)return;
 // Playback persistence detects queue edits by array identity. A new cursor
 // in the same list should not serialize the entire library back to SQLite.
 const reuse=!random&&queueTitle===label&&list.length===queue.length&&list.every((song,i)=>song===queue[i]);
 const replacement=reuse?queue:random?randomizedSongs(list):[...list];
 // Keep the entire queue so temporarily unavailable tracks can recover in place.
 const start=availablePosition(replacement,Math.max(0,index),true);
 if(start<0){toast(t("Server unavailable"));return;}
 const origin=playbackOrigin(destination);
 if(!reuse)await archiveQueue(replacement);
 queueOrigin=origin;shuffle=random;queue=replacement;queueTitle=label;
 await play(start);savePlayback();
}
/** 播放或暂停，不改变队列位置。 */
async function toggle(): Promise<void> {
 if(!queue[current]){await playList(shownSongs);return;}
 if(demo)return;
 if(loadingTrack||!transport().paused){pausePlayback();return;}
 if(offlineMode()&&unavailable(queue[current])){toast(t("Offline mode"));return;}
 if(cast.device&&cast.src){cast.control("PLAY");return;}
 if(!transport().src||audio.error){await play(current,resumePosition,pausedTransfer===queue[current]);return;}
 const generation=playGeneration;
 if(!await output.prepare()||generation!==playGeneration)return;
 await effects.resume();
 if(generation!==playGeneration)return;
 try{await audio.play();}
 catch(error){if(generation===playGeneration&&!audio.error)throw error;}
}
/** 播放下一首，列表结束后根据循环设置决定是否停止。 */
async function next(): Promise<void> {
 if(!queue.length)return;
 let index=nextPosition(current,queue.length,repeat==="all");
 if(index===0&&shuffle)queue=randomizedSongs(queue);
 index=availablePosition(queue,index,repeat==="all");
 if(index<0){pausePlayback();return;}
 await play(index);
}
/** 跳转播放位置，同时允许在恢复后的暂停状态预设起播点。 */
function seekPosition(position:number): void { if(!Number.isFinite(position)||position<0||!queue[current]||queue[current].profileID==="radio")return;const end=trackDuration();position=end>0?Math.min(position,end):position;if(crossfading)cancelTransition();lastListenPosition=position;if(cast.device&&cast.src)cast.seek(position);else if(audio.src)audio.currentTime=position;else resumePosition=position;syncNowPlaying();updateProgress(); }
/** 展开专辑封面和同步歌词，继续使用底部同一套播放控件。 */
function expandedPlayer(): string {
 const song=queue[current];if(!song)return "";
 const upcoming=queue.slice(current+1,current+3);
 return `<section class="expanded-player" aria-label="${h(t("Now playing"))}">${ambientArtwork(song)}<header class="expanded-heading"><span class="expanded-status">${playbackIndicator()}${t("Now playing")}</span><span class="expanded-wordmark">DS / AUDIO</span>${tool("now-playing","chevron-down","Close")}</header><div class="expanded-content"><div class="expanded-art"><div class="expanded-cover"><img src="${h(cover(song))}" data-cover="${h(song.album)}" alt="${h(song.album)}"><span class="cover-sheen" aria-hidden="true"></span></div><div class="expanded-metadata"><div class="expanded-track-heading"><h1>${h(song.title)}</h1><button class="icon-button ${state.favorites.includes(song.id)?"hearted":""}" data-favorite="${h(song.id)}" aria-pressed="${state.favorites.includes(song.id)}" aria-label="${h(t(state.favorites.includes(song.id)?"Unlike song":"Like song"))}">${icon("heart")}</button></div><button class="text-link" data-view="artist:${h(song.artist)}" data-song-source="${h(song.profileID)}" ${!song.artist||["radio","podcast"].includes(song.profileID)?"disabled":""}>${h(song.artist)}</button><p class="expanded-album">${h(trackCaption(song,state.settings).release)}</p><div class="quality-tags"><button class="quality-control ${abStart!==null?"active":""}" data-action="ab-loop" title="${h(t("A–B repeat"))}">${abStart===null?"A–B":abEnd===null?`A ${duration(abStart)} → B`:`${duration(abStart)} – ${duration(abEnd)}`}</button></div><canvas class="audio-spectrum" width="640" height="80" aria-hidden="true" ${state.settings.visualizer==="true"?"":"hidden"}></canvas></div></div><div class="expanded-right"><div class="expanded-lyrics">${lyricReader()}</div>${upcoming.length?`<section class="stage-queue"><div class="stage-queue-heading"><span>${t("Queue")} <small>${queue.length}</small></span><button class="icon-button" data-action="queue" aria-label="${h(t("Queue"))}">${icon("arrow-up-right")}</button></div>${upcoming.map((item,index)=>`<button class="stage-queue-item" data-queue-index="${current+index+1}"><img src="${h(cover(item))}" data-cover="${h(item.album)}" alt="">${compactMetadata(item,state.settings,h,icon)}<span>${duration(item.duration)}</span>${icon("play")}</button>`).join("")}</section>`:""}</div></div></section>`;
}

/** 更新系统媒体中心，调用只在播放状态变化时触发。 */
function syncNowPlaying(): void { app.dataset.playing=String(!transport().paused);savePlayback();const song=queue[current];if(!demo)void Service.updateNowPlaying(song?{...song,duration:trackDuration()}:{id:""} as Song,!transport().paused,playhead(),transport().playbackRate).catch(()=>{}); }
/** 更新进度与歌词高亮，避免每秒重建界面或中断输入。 */
function updateProgress(): void {
 if(!transport().paused&&performance.now()-lastPlaybackSave>1000){lastPlaybackSave=performance.now();savePlayback();}
 const total=trackDuration();
 const elapsed=playhead();
 if(mountedQueue){
  const bar=queueOpen&&app.querySelector<HTMLElement>(".np-progress");
  if(bar)updateTimeline(bar,elapsed,total);
  visualization?.sync();
  const counter=app.querySelector<HTMLElement>(".queue-remaining time");
  const value=timeLeft(queue[current]?.profileID==="radio"?null:mountedQueue.upcoming,total,elapsed);
  if(counter&&counter.textContent!==value)counter.textContent=value;
 }
 const progress=document.querySelector<HTMLInputElement>("#progress");
 if(progress){
  progress.max=String(total||1);
  progress.value=String(elapsed);
  progress.style.setProperty("--progress",`${Number(progress.value)/Number(progress.max)*100||0}%`);
 }
 const position=document.querySelector("#position");
 if(position)position.textContent=duration(elapsed);
 const end=document.querySelector("#duration");
 if(end)end.textContent=queue[current]?.profileID==="radio"?t("Live"):playbackEnd(total,elapsed);
 updateLyrics();
}
/** 将单首或批量选择的歌曲加入用户选定的歌单。 */
async function stationPlaylistModal(library:"personal"|"shared",entire=false){
 const items=entire?queue:actionTracks();
 const profile=items[0]?.profileID;
 if(!profile||!items.every(s=>s.profileID===profile))return;
 const targets=demo?[]:await Service.stationPlaylistTargets(profile,library);
 if(!stationQueue())return;
 const label=t(library==="shared"?"Save to group playlist":"Save to personal playlist");
 modal(`${dialogHeading(h(label))}<form id="station-save">
  <p class="muted">${h(state.profiles.find(p=>p.id===profile)?.name)} · ${countLabel(items.length,"Tracks")}</p>
  <label>${t("Playlist")}<select name="target"><option value="">${t("New Playlist")}</option>
   ${targets.map(list=>`<option value="${h(list.id)}">${h(list.name)}</option>`).join("")}</select></label>
  <label>${t("Name")}<input name="newName" required></label>
  <p class="form-error" role="alert"></p>${submitFooter()}</form>`);
 const form=document.querySelector<HTMLFormElement>("#station-save")!;
 const select=form.querySelector("select")!,input=form.querySelector("input")!,submit=form.querySelector<HTMLButtonElement>("[type=submit]")!;
 select.onchange=()=>{input.disabled=input.parentElement!.hidden=!!select.value;};
 form.onsubmit=event=>{
  event.preventDefault();
  if(submit.disabled||demo)return;
  submit.disabled=true;
  void Service.saveStationPlaylist(profile,library,select.value,input.value.trim(),items.map(s=>s.id)).then(()=>{
   if(form.isConnected)closeModal();
   if(profile===source)void refreshPlaylists(true);
   toast(t("Playlist")+" · "+(select.value?select.selectedOptions[0].text:input.value.trim()));
  }).catch(e=>{form.querySelector(".form-error")!.textContent=errorText(e);submit.disabled=false;});
 };
}
function editPlaylist(playlist?:Playlist,items?:Song[],name?:string){
 if(playlist?.smart)return smartPlaylistModal(playlist);
 playlistEditor({playlist,items,name,library:songs,h,modal,save:async draft=>{
  if(playlist){
   if(!demo)await Service.savePlaylist(draft);
   state.playlists=state.playlists.map(p=>p.id===draft.id?draft:p);
  }else{
   const saved=demo?{...draft,id:crypto.randomUUID()}:await Service.createPlaylistFromDraft(draft);
   state.playlists.push(saved);
   draft=saved;
  }
  closeModal();clearSelection();
  if(!playlist)await navigate("playlist:"+draft.id);
  else render();
 }});
}

function localPlaylistSongs(playlist:Playlist){
 return playlist.smart?smartSongs(songs,playlist.smart,state.stats,state.favorites,new Set(cachedSongs.map(s=>s.id))):playlist.songs;
}
async function playlistCommand(route:string,command:string){
 const remote=route.startsWith("server-playlist:");
 const id=route.slice(remote?16:9);
 const local=remote?undefined:state.playlists.find(p=>p.id===id);
 const server=remote?visibleServerPlaylists().find(p=>p.id===id):undefined;
 if(!local&&!server)return;
 if(command==="open")return navigate(route);
 if(command==="unfavorite")return toggleCollectionFavorite("playlists",[playlistFavoriteKey(route)]);
 if(local&&command==="edit")return editPlaylist(local);
 const profile=source;
 const generation=navigationGeneration;
 const list=local?localPlaylistSongs(local):
  demo?songs.slice(0,8):await Service.serverPlaylistSongs(profile,id);
 if(generation!==navigationGeneration||profile!==source)return;
 if(remote)registerSongs(list);
 const label=local?.name??serverPlaylistName(server!.name);
 if(command==="edit")return editPlaylist(undefined,list,label);
 if(!list.length){toast(t("This playlist is empty"));return;}
 await playList(list,false,0,label,route);
}

function playlistModal(items:Song[],createNew=false,query?:SmartPlaylist):void {
 const targets=state.playlists.filter(playlist=>!playlist.smart);
 modal(`${dialogHeading(t(createNew?"Create playlist":"Add to playlist"))}<form id="add-to-playlist">${!createNew&&targets.length?`<label>${t("Playlists")}<select name="playlist">${targets.map(playlist=>`<option value="${h(playlist.id)}">${h(playlist.name)}</option>`).join("")}</select></label>`:""}<label>${t(createNew?"Name":"Create playlist")}<input name="newName" placeholder="${h(t("Name"))}" ${createNew||!targets.length?"required":""}></label>
 ${query?`<div class="search-playlist-type">
  <label class="checkbox-label"><input type="radio" name="kind" value="snapshot" checked>${t("Playlist")} · ${countLabel(items.length,"Tracks")}</label>
  <label class="checkbox-label"><input type="radio" name="kind" value="smart">${t("Smart playlist")} · ${t("Save rules and sorting")}</label>
 </div>`:""}<p class="form-error" role="alert"></p>${submitFooter()}</form>`);
 const form=document.querySelector<HTMLFormElement>("#add-to-playlist")!;
 const input=form.querySelector<HTMLInputElement>("[name=newName]")!;
 const save=form.querySelector<HTMLButtonElement>("[type=submit]")!;
 const sync=()=>{save.disabled=input.required&&!input.value.trim()};
 input.oninput=sync;
 sync();
 form.onsubmit=event=>{
  event.preventDefault();const data=new FormData(form),name=String(data.get("newName")||"").trim(),button=form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  if((createNew||!targets.length)&&!name){form.querySelector(".form-error")!.textContent=t("Name is required");return;}button.disabled=true;
  void(async()=>{try{
   if(query&&data.get("kind")==="smart"){
    const draft:Playlist={id:"",name,songs:[],smart:query};
    const saved=demo?{...draft,id:crypto.randomUUID()}:await Service.saveSmartPlaylist(draft);
    state.playlists.push(saved);closeModal();await navigate(`playlist:${saved.id}`);return;
   }
   let playlist=state.playlists.find(item=>item.id===data.get("playlist"));
   if(name){playlist=demo?{id:crypto.randomUUID(),name,songs:[]}:await Service.createPlaylist(name);state.playlists.push(playlist);}
   if(!playlist||playlist.smart)throw new Error(t("Name is required"));
   const seen=new Set(playlist.songs.map(song=>song.id)),updated={...playlist,songs:[...playlist.songs,...items.filter(song=>!seen.has(song.id))]};
   if(!demo)await Service.savePlaylist(updated);state.playlists=state.playlists.map(item=>item.id===updated.id?updated:item);clearSelection();closeModal();
   if(createNew)await navigate(`playlist:${updated.id}`);else render();toast(t("Save"));
  }catch(error){form.querySelector(".form-error")!.textContent=String(error);button.disabled=false;}})();
 };
}
/** 弹层打开时隐藏背景交互，关闭时恢复播放器当前模式的可访问状态。 */
function setModalBackground(blocked:boolean):void {
 for(const child of app.children){if(child.id!=="modal-root")(child as HTMLElement).inert=blocked||((rendered.expanded||miniMode)&&child.matches(".sidebar,.workspace"));}
 refreshToolbar();
}
/** 显示原生窗口中的可关闭表单弹层。 */
function modal(content: string): void {
 endAudioPreview();
 if(!document.querySelector(".modal-backdrop"))modalFocus=document.activeElement as HTMLElement;
 const root=document.querySelector("#modal-root")!;
 setModalBackground(true);
 root.innerHTML=`<div class="modal-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="modal-heading" class="modal">${content}</section></div>`;
 const heading=root.querySelector("h2");
 if(heading)heading.id="modal-heading";
 if(root.querySelector(".standard-heading"))root.querySelector(".modal")!.classList.add("standard-dialog");
 createIcons({icons});
 // The close icon comes first in the DOM. Start editing at the first visible field.
 const controls=root.querySelectorAll<HTMLElement>("input,textarea,select,button");
 const initial=[...controls].find(node=>!node.matches(":disabled,.standard-heading button")&&node.getClientRects().length);
 (initial||root.querySelector<HTMLElement>(".standard-heading button"))?.focus();
 root.querySelectorAll<HTMLElement>("[data-action]").forEach(node=>node.onclick=()=>void run(()=>action(node.dataset.action!)));
 bindRatingActions(root);
}
/** 收起弹窗时完成退出动画，再释放表单和遮罩。 */
function closeModal(): void {
 if(audioPreview&&document.querySelector(".modal[inert]"))return;
 endAudioPreview();
 setModalBackground(false);
 const backdrop=document.querySelector<HTMLElement>(".modal-backdrop");if(!backdrop)return;
 if(matchMedia("(prefers-reduced-motion: reduce)").matches){backdrop.remove();modalFocus?.focus();return;}
 backdrop.inert=true;
 backdrop.querySelector(".modal")?.animate([{opacity:1,transform:"scale(1)"},{opacity:0,transform:"translateY(8px) scale(.98)"}],{duration:160,fill:"forwards"});
 void backdrop.animate([{opacity:1},{opacity:0}],{duration:180,fill:"forwards"}).finished.finally(()=>{backdrop.remove();modalFocus?.focus();}).catch(()=>{});
}
const projectURL="https://github.com/synoapps/ds-audio";
const wikiURL=projectURL+"/wiki";
function showAbout(){
 const system=platform==="darwin"?"macOS":platform==="windows"?"Windows":"Linux";
 modal(`<div class="about-main">
   <button type="button" class="about-close" data-action="close-modal" aria-label="${h(t("Close"))}">${icon("x")}</button>
   <img src="${appIcon}" width="64" height="64" alt="" draggable="false">
   <div>
    <h2>DS Audio</h2>
    <div class="about-description">${h(t("Desktop client for Synology Audio Station"))}</div>
    <div class="about-version">${h(t("Version"))} ${h(version)} <span aria-hidden="true">·</span> ${system}</div>
    <div class="about-credit">${h(t("Design by"))} <strong>${h(publisher)}</strong></div>
   </div>
  </div>
  <nav class="about-links" aria-label="DS Audio">
   <a href="https://synoapps.github.io/ds-audio/" target="_blank" rel="noopener noreferrer">${h(t("Website"))}</a>
   <a href="${projectURL}" target="_blank" rel="noopener noreferrer">GitHub</a>
   <a href="${wikiURL}" target="_blank" rel="noopener noreferrer">Wiki</a>
  </nav>`);
 if(!demo)for(const link of document.querySelectorAll<HTMLAnchorElement>("#modal-root .about-links a")){
  link.onclick=event=>{event.preventDefault();void run(()=>Service.openLink(link.href));};
 }
}
const dsmChallenge="Synology verification code required";
function showDSMCode(profile:Profile,verify:(otp:string,remember:boolean)=>Promise<void>,previous?:HTMLFormElement){
 const address=profile.quickConnectID||profile.host;
 const remember=profile.scheme==="https"&&!profile.ignoreInvalidCertificate;
 modal(`${signInHeading("Synology Secure SignIn")}
  <form id="dsm-otp">
   <p class="signin-account">${h(profile.username)} @ ${h(address)}</p>
   <label class="signin-field">${stationGlyph("phone")}<input name="otp" aria-label="${t("Verification code (OTP)")}" placeholder="${t("Enter the 6-digit code")}" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
   ${remember?`<label class="checkbox-label"><input type="checkbox" name="rememberDevice">${t("Trust this device")}</label>`:""}
   <p class="form-error" role="alert"></p>
   ${submitFooter("Sign in",previous?`<button type="button" class="button" id="otp-back">${t("Back")}</button>`:"")}
  </form>`);
 const form=document.querySelector<HTMLFormElement>("#dsm-otp")!;
 const input=form.querySelector("input")!;
 const submit=form.querySelector<HTMLButtonElement>('[type="submit"]')!;
 const back=form.querySelector<HTMLButtonElement>("#otp-back");
 if(previous&&back)back.onclick=()=>{
  form.closest(".modal-backdrop")!.replaceWith(previous.closest(".modal-backdrop")!);
  previous.querySelector<HTMLInputElement>("[name=host]")!.focus();
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled)return;
  submit.disabled=true;
  if(back)back.disabled=true;
  const otp=input.value;
  input.value="";
  const error=form.querySelector(".form-error")!;
  error.textContent="";
  try{
   await verify(otp,new FormData(form).has("rememberDevice"));
  }catch(e){
   error.textContent=String(e).includes(dsmChallenge)?t("Invalid verification code. Enter a fresh code from your authenticator."):errorText(e);
   submit.disabled=false;
   if(back)back.disabled=false;
   input.focus();
  }
 };
}

function promptDSMCode(id:string){
 const profile=state.profiles.find(p=>p.id===id&&p.providerType==="synologyAudioStation");
 if(!profile||document.querySelector(".modal-backdrop"))return;
 if(state.settings["sessionLogin."+id]==="true"){void serverModal(profile);return;}
 showDSMCode(profile,async(otp,remember)=>{
  const dialog=document.querySelector("#dsm-otp")!;
  await Service.saveProfile(profile,"",otp,remember,true);
  if(dialog.isConnected)closeModal();
  if(source===id)await loadSource(id);
  else toast(t("Connected"));
 });
}

function requiresDSMCode(id:string, error:unknown): boolean {
 if(!String(error).includes(dsmChallenge))return false;
 promptDSMCode(id);
 return true;
}

function bindProviderButtons(root:ParentNode){
 for(const button of root.querySelectorAll<HTMLButtonElement>("[data-add-provider]")){
  button.onclick=()=>serverModal(undefined,button.dataset.addProvider);
 }
}

async function serverModal(profile?:Profile,providerType="synologyAudioStation"){
 if(preferencesDraft?.dirty()){
  if(!await leavePreferences())return;
  render();
 }
 modal(serverForm(profile?.providerType||providerType,profile));
 const form=document.querySelector<HTMLFormElement>("#server-form")!;
 bindServerForm(form,profile,!!profile&&state.settings["sessionLogin."+profile.id]==="true",async(saved,password,savePassword)=>{
  async function connect(otp="",remember=false){
   const result=demo?{...saved,id:saved.id||crypto.randomUUID()}:await Service.saveProfile(saved,password,otp,remember,savePassword);
   if(demo){
    state.signedOut=state.signedOut?.filter(id=>id!==result.id);
    state.profiles=state.profiles.filter(item=>item.id!==result.id);
    state.profiles.push(result);
   }else await refreshState();
   closeModal();
   finishPreferences();
   view="library";
   await loadSource(result.id);
  }
  try{await connect();}
  catch(e){
   if(saved.providerType!=="synologyAudioStation"||!String(e).includes(dsmChallenge))throw e;
   if(form.isConnected&&!form.closest("[inert]"))showDSMCode(saved,connect,form);
  }
 },errorText);
}
/** 按顺序执行下载任务，并显示每个任务完成或失败的结果。 */
async function processDownloads(): Promise<void> {
 if(downloading)return;downloading=true;
 try{while(downloadJobs.length){activeDownload=downloadJobs.shift()!;render();try{if(!demo)await Service.download(activeDownload);cachedSongs=demo?[...cachedSongs,...songs.filter(song=>song.id===activeDownload&&!cachedSongs.some(item=>item.id===song.id))]:await Service.downloads();toast(`${t("Downloaded")} · ${songs.find(song=>song.id===activeDownload)?.title||""}`);}catch(e){toast(String(e));}}}
 finally{activeDownload="";downloading=false;render();}
}
/** 建立 Web Audio 均衡器链，供用户实时调整播放音色。 */
function setupEQ(): void { applyEQ(); }
let audioPreview:{settings:Record<string,string>,route:ReturnType<typeof output.previewRoute>}|undefined;
function audioValues(){return audioPreview?.settings??state.settings}
function endAudioPreview(){
 if(!audioPreview)return;
 const {route}=audioPreview;
 audioPreview=undefined;
 route.close();
 applyEQ();applyPlaybackSpeed();startSpectrum();syncNowPlaying();
}
/** 将当前音频与预备通道的独立增益应用到音频图。 */
function applyEQ(): void {
 effects.update(audioValues(),audio,otherAudio,queue[current],queue[current+1]);
}
/** 同时更新当前和预备音频的速度，默认保持音高。 */
function applyPlaybackSpeed():void {
 const speed=Math.min(2,Math.max(.5,Number(audioValues().playbackSpeed)||1));
 for(const element of [audio,otherAudio]){element.playbackRate=speed;element.preservesPitch=audioValues().preservePitch!=="false";}
}
/** 累积实际播放经过的时间，跳转与恢复位置不增加有效播放次数。 */
function trackListening():void {
 const position=transport().currentTime,delta=position-lastListenPosition;lastListenPosition=position;
 if(transport().paused||!queue[current]||queue[current].profileID==="radio")return;
 if(delta>0&&delta<2)listenedSeconds+=delta/(transport().playbackRate||1);
 if(!demo)lastFM.tick(queue[current],trackDuration(),listenedSeconds);
 const threshold=Math.min(30,(trackDuration())/2||30);
 if(playCountRecorded||listenedSeconds<threshold)return;
 playCountRecorded=true;const song=queue[current];
 const refreshStats=()=>{
  if(view==="statistics"&&!globalSearch()&&!app.querySelector("details[open]"))render();
 };
 if(demo){const stats=state.stats[song.id]||{rating:0,playCount:0,lastPlayed:0};state.stats[song.id]={...stats,playCount:stats.playCount+1,lastPlayed:Date.now()};refreshStats();return;}
 void Service.recordCompletedPlay(song.id).then(stats=>{state.stats[song.id]=stationActive()&&importedRatings.has(song.id)?{...stats,rating:songRating(song.id),ratingOrigin:"station"}:stats;refreshStats();}).catch(error=>{playCountRecorded=false;toast(String(error));});
}
/** 只在播放页可见、音乐播放中且允许动态效果时绘制真实频谱。 */
function startSpectrum():void {
 cancelAnimationFrame(spectrumFrame);
 const canvas=document.querySelector<HTMLCanvasElement>(".audio-spectrum");
 if(!canvas)return;canvas.hidden=audioValues().visualizer!=="true";
 if(canvas.hidden||cast.device||transport().paused||document.hidden||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const context=canvas.getContext("2d");if(!context)return;
 const color=getComputedStyle(canvas).color;
 /** 频谱只读取当前音频图，停止播放后立即释放帧循环。 */
 const draw=():void=>{
  if(!canvas.isConnected||transport().paused||document.hidden)return;
  const data=effects.frequencies();if(!data)return;
  context.clearRect(0,0,canvas.width,canvas.height);context.fillStyle=color;
  for(let index=0;index<40;index++){const height=data[Math.floor(index*data.length/40)]/255*(canvas.height-4);context.globalAlpha=.3+height/canvas.height*.6;context.fillRect(index*16,canvas.height-height,9,height);}
  spectrumFrame=requestAnimationFrame(draw);
 };
 draw();
}
/** 集中编辑十段均衡器、ReplayGain、声道平衡、速度和真实频谱。 */
function audioSettings():void {
 modal(soundPanel(state.settings,platform,icon));
 const route=output.previewRoute(()=>refreshSave());
 const preview={settings:{...state.settings},route};
 audioPreview=preview;
 void output.refresh();
 const refreshSave=bindSoundPanel(preview.settings,values=>{
  Object.assign(preview.settings,values);
  applyEQ();applyPlaybackSpeed();startSpectrum();void effects.resume().catch(error=>toast(String(error)));
 },async values=>{
  try{
   if(!demo)await Service.saveSettings({...state.settings,...values});
   Object.assign(state.settings,values);
   route.save();
   syncNowPlaying();
   return true;
  }catch(error){toast(errorText(error));return false}
 },route.dirty);
}
/** 自定义窗口内快捷键，拒绝重复键和已有的导航、输入快捷键。 */
function shortcutsModal():void {
 const defaults=defaultShortcuts(platform),saved=shortcuts(state.settings,platform),labels:Record<string,string>={toggle:"Play / pause",stop:"Stop",next:"Next track",previous:"Previous track",mute:"Mute","volume-up":"Volume up","volume-down":"Volume down","seek-forward":"Seek forward","seek-backward":"Seek backward","mini-player":"Mini player","now-playing":stationActive()?"Show current track":"Now playing",queue:stationActive()?"Now playing":"Queue",lyrics:"Lyrics"};
 const fixed=[[t("Search"),searchKey],[t("Settings"),settingsKey],[t("Back"),platform==="darwin"?"Primary+BracketLeft":"Alt+ArrowLeft"],[t("Forward"),platform==="darwin"?"Primary+BracketRight":"Alt+ArrowRight"]];
 if(stationActive())fixed.push([t("Show sidebar")+" / "+t("Hide sidebar"),"Primary+KeyB"]);
 modal(`${dialogHeading(t("Keyboard shortcuts"))}<form id="shortcuts-form">${infoNote("Click a field and press a key combination. Shortcuts work in the active app window.")}<div class="shortcut-list">
  ${fixed.map(([label,chord])=>`<div class="fixed-shortcut"><span>${h(label)}</span><kbd>${h(shortcutLabel(chord,platform))}</kbd></div>`).join("")}
  ${Object.keys(defaults).map(action=>`<label><span>${t(labels[action])}</span><input readonly data-shortcut="${action}" data-chord="${h(saved[action]||"")}" value="${h(shortcutLabel(saved[action]||"",platform))}" aria-label="${h(t(labels[action]))}"></label>`).join("")}</div><p class="form-error" role="alert"></p>${submitFooter("Save",`<button class="button" type="button" id="reset-shortcuts">${t("Restore defaults")}</button>`)}</form>`);
 const form=document.querySelector<HTMLFormElement>("#shortcuts-form")!;
 form.querySelectorAll<HTMLInputElement>("[data-shortcut]").forEach(input=>input.onkeydown=event=>{
  if(["Tab","Escape"].includes(event.key))return;
  event.preventDefault();event.stopPropagation();const chord=shortcutChord(event,platform);if(!chord)return;
  if(reservedShortcut(chord)||[...form.querySelectorAll<HTMLInputElement>("[data-shortcut]")].some(other=>other!==input&&other.dataset.chord===chord)){form.querySelector(".form-error")!.textContent=t("This shortcut is already in use.");return;}
  if(!/[+]/.test(chord)&&!chord.startsWith("Arrow")&&!/^F\d+$/.test(chord)&&chord!=="Space"){form.querySelector(".form-error")!.textContent=t("Include Command, Control or Option for letter shortcuts.");return;}
  input.dataset.chord=chord;input.value=shortcutLabel(chord,platform);form.querySelector(".form-error")!.textContent="";
 });
 form.querySelector<HTMLButtonElement>("#reset-shortcuts")!.onclick=()=>{form.querySelectorAll<HTMLInputElement>("[data-shortcut]").forEach(input=>{input.dataset.chord=defaults[input.dataset.shortcut!];input.value=shortcutLabel(input.dataset.chord,platform);});};
 form.onsubmit=event=>{event.preventDefault();void run(async()=>{state.settings.shortcuts=JSON.stringify(Object.fromEntries([...form.querySelectorAll<HTMLInputElement>("[data-shortcut]")].map(input=>[input.dataset.shortcut,input.dataset.chord])));if(!demo)await Service.saveSettings(state.settings);closeModal();});};
}
/** 执行工具栏、菜单和快捷键共享的动作。 */
async function saveFeed(load:()=>Promise<RadioFeed>){
 if(updatingFeed||demo)return;
 updatingFeed=true;
 const generation=navigationGeneration;
 render();
 try{
  const result=await load();
  if(!result.id)return;
  state.radioFeeds=[...(state.radioFeeds||[]).filter(f=>f.id!==result.id),result];
  registerSongs(result.stations);
  if(generation===navigationGeneration){
   closeModal();
   await navigate("user-radio",radioFeed!==result.id,{source:"local"},result.id);
  }
  toast(result.name+" · "+result.stations.length);
 }finally{updatingFeed=false;render();}
}
function subscribeRadio(){
 modal(`${dialogHeading(t("Import playlist"))}<form id="subscribe-radio">
  <label>${t("Name")}<input name="name" required></label>
  <label>M3U / M3U8 / PLS · URL<input name="address" type="url" required pattern="https?://.+" placeholder="https://"></label>
  ${submitFooter()}</form>`);
 const form=document.querySelector<HTMLFormElement>("#subscribe-radio")!;
 form.onsubmit=e=>{
  e.preventDefault();
  const data=new FormData(form);
  void run(()=>saveFeed(()=>Service.saveRadioFeed(String(data.get("name")),"playlist",String(data.get("address")))));
 };
}
function radioModal(station?:Song,edit=false,destination=""){
 modal(`${dialogHeading(t(destination||(edit?"Edit station":"Add station")))}<form id="new-station">
  <label>${t("Name")}<input name="name" required></label>
  <label>${t("Description")}<input name="description"></label>
  <label>URL<input name="address" type="url" required pattern="https?://.+" placeholder="https://"></label>
  ${submitFooter()}</form>`);
 const form=document.querySelector<HTMLFormElement>("#new-station")!;
 if(station){
  form.querySelector<HTMLInputElement>("[name=name]")!.value=station.title;
  form.querySelector<HTMLInputElement>("[name=description]")!.value=station.artist||"";
  form.querySelector<HTMLInputElement>("[name=address]")!.value=station.path||"";
 }
 form.onsubmit=e=>{
  e.preventDefault();
  const data=new FormData(form),address=String(data.get("address")),name=String(data.get("name")).trim();
  void run(async()=>{
   const description=String(data.get("description")).trim(),favorite=destination==="My favorite radio";
   const song=demo?{id:crypto.randomUUID(),title:name,path:address,profileID:"radio",album:"Radio",artist:description,artwork:"",genre:"",codec:"",duration:0,trackNumber:0}:await Service.saveRadioEntry(name,address,edit&&station?station.id:"",description,favorite);
   if(favorite){
    state.favorites.push(song.id);
    state.favoriteSongs.push(song);
    closeModal();await navigate("favorite-radio");return;
   }
   if(edit&&station)state.radioStations=state.radioStations?.map(s=>s.id===station.id?song:s);
   else (state.radioStations??=[]).push(song);
   closeModal();await navigate("user-radio",true,{source:"local"},"manual");
  });
 };
}
async function manageStation(item:Song,name:string){
 if(item.profileID!=="radio")return;
 if(name==="copy-station")return radioModal(item);
 if(radioQuery.source!=="local"||!state.radioStations?.some(s=>s.id===item.id))return;
 if(name==="edit-station")return radioModal(item,true);
 if(name!=="remove-station"||!await confirmChange("Remove station?",t("Remove “{name}” from your user-defined stations.").replace("{name}",()=>item.title)))return;
 if(!demo)await Service.removeRadioStation(item.id);
 state.radioStations=state.radioStations.filter(s=>s.id!==item.id);
 selected.delete(item.id);render();
}
async function favoriteSelectedTracks(list:Song[]){
 const tracks=new Map(list.map(song=>[song.id,song]));
 const ids=[...tracks.keys()];
 const liked=new Set(state.favorites);
 const enabled=demo?ids.some(id=>!liked.has(id)):await Service.toggleFavorites(ids);
 if(enabled){
  for(const [id,song] of tracks)if(!liked.has(id)){
   state.favorites.push(id);
   state.favoriteSongs.push(song);
  }
 }else{
  state.favorites=state.favorites.filter(id=>!tracks.has(id));
  state.favoriteSongs=state.favoriteSongs.filter(song=>!tracks.has(song.id));
 }
 render();
}
async function toggleFavorite(id:string){
 const song=[...shownSongs,...queue,...favoriteSongs()].find(song=>song.id===id);
 const enabled=demo?!state.favorites.includes(id):await Service.toggleFavorite(id);
 state.favorites=state.favorites.filter(value=>value!==id);
 if(enabled)state.favorites.push(id);
 state.favoriteSongs=state.favoriteSongs.filter(song=>song.id!==id);
 if(enabled&&song)state.favoriteSongs.push(song);
 if(!enabled&&(view==="mix:favorites"||view==="favorites"||view.startsWith("favorites:")))selected.delete(id);
 render();
 if(song?.profileID==="radio")toast(t("My favorite radio")+" · "+song.title+" · "+t(enabled?"Added":"Removed"));
}
async function changeOutput(device?:CastDevice){
 if(device?.id===cast.device?.id)return;
 const wasPlaying=!transport().paused;
 if(!wasPlaying&&transport().src)pausedTransfer=queue[current];
 const position=playhead();
 cancelTransition();
 if(cast.device){
  const generation=playGeneration;
  await cast.stop();
  if(generation!==playGeneration)return;
 }else unloadTrack();
 cast.device=device;
 resumePosition=position;
 render();
 if(wasPlaying&&queue[current])await play(current,position,true);
 else syncNowPlaying();
}

async function action(name:string):Promise<void>{
 if(view==="settings"&&preferencesDraft&&(
   name==="back"&&backStack.length||name==="forward"&&forwardStack.length||
   ["manage-folders","manage-servers"].includes(name)||
   name==="show-settings"&&settingsSection!=="general"
 )&&!await leavePreferences())return;
 if(name==="test-notification")return showTrackNotification(queue[current],true);
 if(name==="system-sound"){if(!demo)await Service.openSoundSettings();return;}
 if(name==="advanced-search"){
  await navigate("advanced");
  app.querySelector<HTMLInputElement>("#advanced-search [name=value]")?.focus({preventScroll:true});
  return;
 }
 if(name==="save-search"){
  if(!shownSongs.length)return;
  const query=activeSearch(advanced);
  // A Current View query narrows the already filtered result. Only offer
  // a saved filter when that intersection fits a single flat rule group.
  if(search.trim()){
   if(query.rules.length>=20||query.match==="any"&&query.rules.length>1)return playlistModal(shownSongs,true);
   query.match="all";
   query.rules.push(...newSearch("any",search.trim()).rules);
  }
  playlistModal(shownSongs,true,query);
  return;
 }
 if(name==="reverse-search"){
  advanced.descending=!advanced.descending;
  render();restoreScroll(0);return;
 }
 if(name==="queue-undo"&&stationQueue()){undoQueueEdit();return;}
 if(name==="queue-find"||name==="focus-search"){
  if(stationQueue()&&!miniMode&&queueFind){closeTrackMenus();queueFind.open();return;}
  if(miniMode)await action("mini-player");
  if(queueOpen||nowPlaying)await action("close-panel");
  closeTrackMenus();
  const field=app.querySelector<HTMLInputElement>("#podcast-directory input")??app.querySelector<HTMLInputElement>(".catalog-search input, #search");
  field?.focus();field?.select();
  return;
 }
 if(name==="queue"||name==="close-panel"){
  queueSelection=-1;nowPlaying=false;queueOpen=name==="queue"&&!queueOpen;
  render();return;
 }
 if(name==="lyrics"||name==="close-lyrics"){
  nowPlaying=false;lyricsOpen=name==="lyrics"&&!lyricsOpen;manualLyricTop=undefined;
  render();return;
 }
 if(name==="open-download-folder"){if(!demo)await Service.openDownloadFolder();return;}
 if(name==="update-details"||name==="changelog"){
  modal(`<header class="dialog-heading"><h2>${t("Software updates")}</h2>
    <button class="icon-button" data-action="close-modal" aria-label="${h(t("Close"))}">${icon("x")}</button></header>
   <div id="update-panel">
    <div class="update-summary">
     <img src="${appIcon}" width="44" height="44" alt="" draggable="false">
     <div class="update-info">
      <div class="update-version"><strong>DS Audio</strong> ${h(version)}
       <span hidden>${icon("arrow-right")}<b></b></span></div>
      <div class="update-state"><span role="status"></span><span aria-hidden="true"></span></div>
     </div>
    </div>
    <progress max="100" aria-label="${h(t("Downloading update"))}" hidden></progress>
    <section id="release-notes" hidden>
     <div class="release-picker"><select aria-label="${h(t("Version"))}" hidden></select>
      <a href="${projectURL}/releases" target="_blank" rel="noopener noreferrer">GitHub ${icon("external-link")}</a></div>
     <div class="release-body" tabindex="0" role="region" aria-label="${h(t("Changelog"))}"></div>
    </section>
    <footer class="dialog-footer">
     <button class="update-history" aria-controls="release-notes" aria-expanded="false">${t("Changelog")}${icon("chevron-down")}</button>
     <button class="button primary" data-action="install-update" hidden></button>
    </footer>
   </div>`);
  updates.draw();
  bindChangelog(app.querySelector("#update-panel")!,updates.availableVersion()||version,demo,name==="changelog");
  return;
 }
 if(name==="show-updates"){
  await action("show-settings");
  if(view==="settings"&&settingsSection==="general")return updates.show();
  return;
 }
 if(name==="check-updates")return updates.check();
 if(name==="install-update")return updates.install();
 if(name==="refresh"&&stationActive())checkConnection(true);
 if(name==="sleep-timer"){
  sleepTimer.open(!!queue[current]&&queue[current].profileID!=="radio");
  return;
 }
 if(name==="artist-album-year"){
  const order=state.settings.artistAlbumYear;
  state.settings.artistAlbumYear=order==="desc"?"asc":order==="asc"?"":"desc";
  render();
  if(!demo)await Service.saveSettings(state.settings);
  return;
 }
 if(name==="help"){
  if(demo)window.open(wikiURL,"_blank","noopener,noreferrer");
  else await Service.openLink(wikiURL);
  return;
 }
 if(name==="about")return showAbout();
 if(name==="sign-out"){
  if(!stationActive())return signOut();
  const profile=state.profiles.find(p=>p.id===source);
  if(!profile)return;
  modal(`${dialogHeading(`${t("Sign out")} · ${h(profile.name)}`)}<p>${t("Tracks from this server will be removed from the playing queue.")}</p>
   ${dialogFooter(`<button class="button primary" id="confirm-sign-out">${t("Sign out")}</button>`)}`);
  document.querySelector<HTMLButtonElement>("#confirm-sign-out")!.onclick=()=>{
   closeModal();
   if(source===profile.id)void run(signOut);
  };
  return;
 }
 if(name==="preview-home")return navigate("library");
 if(name==="leave-settings"){
  if(backStack.length)return action("back");
  return navigate("library",false);
 }
 if(name==="manage-folders"){
  settingsSection="servers";
  await navigate("settings");
  const folders=app.querySelector<HTMLElement>("#music-folders");
  if(folders){setConnectionExpanded(folders,true);folders.scrollIntoView({block:"nearest"});}
  return;
 }
 if(name==="manage-servers"){settingsSection="servers";return navigate("settings");}
 if(name==="add-station")return radioModal();
 if(name==="add-user-radio"||name==="add-favorite-radio")return radioModal(undefined,false,name==="add-user-radio"?"User-defined radio":"My favorite radio");
 if(name==="edit-station"||name==="copy-station"||name==="remove-station"){
  const item=actionTracks()[0];
  if(item)await manageStation(item,name);
  return;
 }
 if(name==="subscribe-radio")return subscribeRadio();
 if(name==="import-radio")return saveFeed(()=>Service.importRadioList());
 if(name==="save-radio-query"){
  const f=radioQuery.filters;
  if(f&&feedTitle(f))return saveFeed(()=>Service.saveRadioFeed(feedTitle(f),"browser",JSON.stringify(f)));
 }
 if(name==="refresh"&&isRadioView(view)&&
    (radioQuery.source!=="local"||!radioFeed||radioFeed==="manual"))return navigate(view,false,radioQuery,radioFeed);
 if(view==="user-radio"&&(name==="remove-feed"||name==="refresh-feed"||name==="refresh")){
  const feed=state.radioFeeds?.find(f=>f.id===radioFeed);
  if(!feed||updatingFeed)return;
  if(name!=="remove-feed")return saveFeed(()=>Service.saveRadioFeed(feed.name,feed.kind,feed.value));
  if(!await confirmChange("Remove radio playlist?",t("Remove the “{name}” subscription and its station list.").replace("{name}",()=>feed.name)))return;
  await Service.removeRadioFeed(feed.id);
  state.radioFeeds=state.radioFeeds?.filter(f=>f.id!==feed.id);return navigate("user-radio",false,{source:"local"});
 }
 if(name==="refresh"&&view.startsWith("podcast:"))return navigate(view,false);
 if(name==="refresh"&&view==="podcasts")return openDirectory(podcastBrowser,true);
 if(stationActive()){
  if(name==="search-podcasts"){
   closeTrackMenus();
   if(view!=="podcasts"||podcastBrowser.mode!=="explore")void openDirectory({...podcastBrowser,mode:"explore",keyword:""});
   app.querySelector<HTMLInputElement>("#podcast-directory input")?.focus();
   return;
  }
  if(name==="favorite-station"){
   const song=actionTracks()[0];
   if(song?.profileID==="radio")await toggleFavorite(song.id);
   return;
  }
  if(name==="queue-info"&&queue[current])return trackInfo(queue[current]);
  if(name==="nas-shared"||name==="nas-personal"||name==="nas-queue-shared"||name==="nas-queue-personal")
   return stationPlaylistModal(name.endsWith("shared")?"shared":"personal",name.startsWith("nas-queue-"));
  if(name==="add-pin"){
   pinPicker(stationContext(),modal,pin=>{closeModal();void run(()=>updatePins([pin]));},bindCovers);
   return;
  }
  if(name==="pin-selection"||name==="unpin-selection"){
   const chosen=selectedPins(actionTracks());
   if(name==="unpin-selection")await updatePins(pins().filter(p=>chosen.some(c=>c.target===p.target)),true);
   else await updatePins(chosen);
   return;
  }
  if(name==="download-queue")return downloadTracks(queue);
  if(name.startsWith("selection-"))return selectionAction(name);
  if(name==="clear-ratings"){ratings.clear();clearSelection();restoreScroll(0);render();return;}
  if(name==="clear-scope"){searchScope="library";restoreScroll(0);render();document.querySelector<HTMLInputElement>("#search")?.focus();return;}
  if(name==="download-selected")return downloadTracks(shownSongs.filter(song=>selected.has(song.id)));

  if(name==="chromecast"){
   document.querySelector(".station-output")?.removeAttribute("open");
   return chooseCastDevice(demo,cast.device,modal,device=>{
    closeModal();void run(()=>changeOutput(device));
   });
  }
  if(name==="close-output"||name==="airplay"||name==="audio-settings"){
   document.querySelector(".station-output")?.removeAttribute("open");
   if(name==="close-output")return changeOutput();
   if(name==="airplay"&&cast.device)void run(()=>changeOutput());
  }
  if(name==="mute"){
   const muted=!audio.muted&&audio.volume>0;
   audio.muted=otherAudio.muted=muted;
   if(!muted&&audio.volume===0){
    audio.volume=0.5;state.settings.volume=String(audio.volume);
    if(!demo)await Service.saveSettings(state.settings);
   }
   castVolume();render();return;
  }
  if(name==="regenerate-random"&&view==="mix:random"){
   random100(true);
   customSort.key="default";customSort.descending=false;
   await navigate(view,false);
   restoreScroll(0);
   return;
  }
  if(name==="locate-track")return locateTrack();
  if(name==="back"||name==="forward")return stationHistory(name==="back");
  if(name==="sort-direction"){state.settings[libraryPreference("sortDescending")]=String(state.settings[libraryPreference("sortDescending")]!=="true");if(!demo)await Service.saveSettings(state.settings);render();return;}
  if(name==="refresh"&&familyRoute(view)?.exact===false){
   const name=familyRoute(view)!.name;
   genreMembers.delete(name);
   if(serverGenres)await navigate(view,false);else if(!demo&&source!=="local")await refreshServer();else render();
   return;
  }
  if(name==="refresh"){
   if(isFolder(view)||["radio","podcasts","downloads","playlists","shared"].includes(view)||view.startsWith("server-playlist:")||view.startsWith("mix:"))await navigate(view,false);
   else if(!demo&&source!=="local"&&view!=="local")await refreshServer();
   else {await refreshState();render();}
   return;
  }
 }else{
   if(name==="download-selected"){for(const song of shownSongs.filter(song=>selected.has(song.id)&&!["local","radio"].includes(song.profileID))){if(song.id!==activeDownload&&!downloadJobs.includes(song.id)&&!cachedSongs.some(item=>item.id===song.id))downloadJobs.push(song.id);}void processDownloads();return;}
   if(name==="mute"){const muted=!audio.muted;audio.muted=muted;otherAudio.muted=muted;render();return;}
   if(name==="back"||name==="forward"){const from=name==="back"?backStack:forwardStack;const to=name==="back"?forwardStack:backStack;const target=from.pop();if(target){to.push({...podcastLocation(),view,radio:radioQuery,feed:radioFeed,search,scope:searchScope,scroll:0});await navigate(target.view,false,target.radio,target.feed,undefined,target);search=target.search;render();}return;}
   if(name==="sort-direction"){state.settings[libraryPreference("sortDescending")]=String(state.settings[libraryPreference("sortDescending")]!=="true");page=0;if(!demo)await Service.saveSettings(state.settings);render();return;}
   if(name==="refresh"){if(["radio","podcasts","downloads","playlists"].includes(view)||view.startsWith("server-playlist:")||view.startsWith("mix:"))await navigate(view,false);else await loadSource(source);return;}
 }
 if(name==="show-main"||name==="show-queue"||name==="show-settings"){
  if(miniMode)await action("mini-player");
  if(name==="show-queue"){
   if(stationActive())await navigate("playing-queue");
   else {nowPlaying=false;queueOpen=true;render();}
  }
  if(name==="show-settings"){
   if(view==="settings"&&settingsSection==="general"&&!queueOpen)return;
   settingsSection="general";
   await navigate("settings");
  }
  return;
 }
 if(name==="edit-lyrics"){
  const song=editableLyricsTrack();
  if(song)await editLyrics(song);
  return;
 }
 if(name==="retry-lyrics"){requestLyrics(true);return;}
 if(name==="follow-lyrics"){manualLyricTop=undefined;updateLyrics();return;}
 if(name==="volume-up"||name==="volume-down"){audio.volume=Math.min(1,Math.max(0,audio.volume+(name==="volume-up"?.05:-.05)));state.settings.volume=String(audio.volume);castVolume();saveVolumeLater();render();return;}
 if(name==="seek-forward"||name==="seek-backward"){seekPosition(Math.max(0,(playhead())+(name==="seek-forward"?10:-10)));return;}
 if(name==="import-lyrics"){
  const field=document.querySelector<HTMLTextAreaElement>('#lyric-form textarea');
  if(!demo&&field){
   const text=await Service.importLyrics();
   if(text&&field.isConnected){field.value=text;field.dispatchEvent(new Event("input"));}
  }
  return;
 }
 if(name==="export-lyrics"){if(!demo)await Service.exportLyrics(document.querySelector<HTMLTextAreaElement>('[name="lyrics"]')?.value??"");return;}
 if(name==="shortcuts"){shortcutsModal();return;}
 if(name==="new-smart-playlist"){smartPlaylistModal();return;}
 if(name==="edit-smart-playlist"){smartPlaylistModal(state.playlists.find(item=>item.id===view.slice(9)));return;}
 if(name==="import-playlist"){if(demo){toast(t("Available in the desktop app"));return;}const result=await Service.importPlaylist();if(result.playlist?.id){state.playlists.push(result.playlist);await navigate(`playlist:${result.playlist.id}`);if(result.missing)toast(`${result.missing} ${t("Unmatched tracks")}`);}return;}
 if(name==="export-playlist"){const playlist=state.playlists.find(item=>item.id===view.slice(9));if(playlist&&!demo)await Service.exportPlaylist({...playlist,songs:[...shownSongs]});return;}
 if(name==="clear-history"){if(!await confirmChange("Clear listening history?",t("Remove recently played tracks and saved queues from History. Your music files will stay in the library."),"Clear history"))return;if(!demo){await historyWrites;await Service.clearListeningHistory();}state.history=[];state.queueHistory=[];render();return;}
 if(name==="finish-audio-settings"){closeModal();render();return;}
 if(name==="mini-minimize"||name==="mini-close"){
  if(!demo&&miniMode&&stationActive())await Service.miniWindowAction(name==="mini-close"?"close":"minimize");
  return;
 }
 if(name==="mini-player"||name==="mini-queue"){
  const station=stationActive(),nextMode=name==="mini-player"?!miniMode:miniMode;
  const nextQueue=name==="mini-queue"&&!miniQueue;
  if(!miniMode&&station)miniLocation={top:contentScroll(),left:tableScroll()?.scrollLeft||0,nav:app.querySelector(".sidebar nav")?.scrollTop||0};
  if(!demo){
   if(miniMode&&station)rememberMiniSize(miniQueue);
   const size=miniSize();
   await Service.setMiniPlayer(nextMode,station,nextQueue?Math.max(1,queue.length):0,size.width,size.height);
  }
  miniMode=nextMode;miniQueue=nextQueue;
  if(name==="mini-player"){
   nowPlaying=false;
   if(!demo&&miniMode)await Service.setPlayerOnTop(station?stationMiniPinned:miniPinned);
  }
  render();
  if(!miniMode&&miniLocation){
   restoreScroll(miniLocation.top);
   tableScroll()?.scrollTo({left:miniLocation.left});
   app.querySelector(".sidebar nav")?.scrollTo(0,miniLocation.nav);
   miniLocation=undefined;
  }
  return;
 }
 if(name==="pin-mini"){
  const station=stationActive(),pinned=!(station?stationMiniPinned:miniPinned);
  if(!demo)await Service.setPlayerOnTop(pinned);
  if(station)stationMiniPinned=pinned;else miniPinned=pinned;
  render();return;
 }
 if(name==="ab-loop"){const position=playhead();if(abStart===null){abStart=position;}else if(abEnd===null&&position>abStart+.5){abEnd=position;}else{abStart=null;abEnd=null;}render();return;}
 if(name==="audio-settings"){audioSettings();return;}
 if(name==="now-playing"){if(miniMode){await action("mini-player");return;}if(stationActive())return locateTrack();if(!queue[current])return;nowPlaying=!nowPlaying;render();return;}
 if(name==="queue-selected"){enqueue(shownSongs.filter(song=>selected.has(song.id)));return;}
 if(name==="select-all"||name==="clear-selection"){
  if(name==="select-all"){
   const scope=stationActive()?stationSelectionScope():{tracks:()=>shownSongs,folders:[],grouped:false};
   if(!scope)return;
   clearSelection();
   scope.tracks().forEach(song=>selected.add(song.id));
   if(scope.grouped){
    collectionSelection=collectionKey(familyRoute(view));
    for(const [id,tracks] of collectionGroups(collectionSelection)){
     if(tracks.every(song=>selected.has(song.id)))selectedGroups.add(id);
    }
   }
   scope.folders.forEach(folder=>selectedFolders.add(folder.id));
  }else clearSelection();
  if(stationActive()){
   rangeStart="";lastRowClick.key="";
   syncStationSelection();
  }else render();
  return;
 }
 if(name==="queue-next-all"||name==="queue-last-all"){enqueue(playbackSelection(),name==="queue-next-all");return;}
 if(name==="rename-playlist"){renamePlaylist();return;}
 if(name==="save-queue"){playlistModal(queue,true);return;}
 if(name==="clear-queue"){
  const items=queue;
  if(!items.length)return;
  await archiveQueue();
  if(items!==queue)return;
  replaceEditedQueue([],current,-1);
  sleepTimer.stopSession();resetLyrics();cancelTransition();unloadTrack();
  queueSelection=-1;current=-1;resumePosition=0;abStart=null;abEnd=null;syncNowPlaying();render();return;}
 if(name==="sync-cloud"){if(!demo){toast(t("Syncing…"));await Service.syncCloud();await refreshState();}render();toast(t("Sync now"));return;}
 if(name==="choose-service"){
  modal(servicePicker());
  bindProviderButtons(document.querySelector("#modal-root")!);
  return;
 }
 if(name==="server"){serverModal();return;}if(name==="close-modal"){closeModal();return;}
 if(name==="stop"){sleepTimer.stopSession();stopPlayback();return;}
 if(name==="play"){if(transport().paused)await toggle();return;}if(name==="pause"){pausePlayback();return;}
 if(name==="toggle"){await toggle();return;}if(name==="next"){await next();return;}if(name==="previous"){await previousTrack();return;}
 if(name==="shuffle"){shuffle=!shuffle;if(shuffle)queue=randomizedSongs(queue,current+1);savePlayback();render();return;}if(name==="repeat"){repeat=repeat==="off"?"all":repeat==="all"?"one":"off";savePlayback();render();return;}
 if(name==="play-all"||name==="shuffle-all"){
  if(!globalSearch()&&view.startsWith("favorites:")&&!supportsFavoritePlayback(view))return;
  const random=name==="shuffle-all";
  const wholeFolder=!selected.size&&!selectedFolders.size&&directory.children.length>0&&!ratings.size;
  if(stationActive()&&!globalSearch()&&isFolder(view)&&(selectedFolders.size||wholeFolder)){
   await selectionAction(random?"selection-shuffle":"selection-play",wholeFolder?"all":undefined);
  }else{
   const generation=playGeneration,nav=navigationGeneration;
   const list=await filterQueue(playbackSelection(),name=>toast(name+" · "+t("Plugin failed")));
   if(generation===playGeneration&&nav===navigationGeneration)await playList(list,random);
  }
  return;
 }
 if(name==="import"||name==="import-files"){
  if(!demo){
   const count=name==="import-files"?await Service.importMusicFiles():await Service.importMusic();
   await refreshState();
   if(!count){render();return;}
  }
  if(stationActive())await navigate("local");
  else {view="local";await loadSource("local");}
  return;
 }
 if(name==="refresh-home-modules"){
  if(!demo)registerModules(await Service.homeModules());
  render();
  return;
 }
 if(name==="home-modules"){if(demo)toast(t("Available in the desktop app"));else await Service.openHomeModulesFolder();return;}
 if(name==="export"){if(!demo)await Service.exportProfiles();return;}if(name==="import-profiles"){if(!demo){await Service.importProfiles();await refreshState();}render();return;}
 if(name==="airplay"){const player=audio as HTMLAudioElement&{webkitShowPlaybackTargetPicker?:()=>void};if(player.webkitShowPlaybackTargetPicker)player.webkitShowPlaybackTargetPicker();return;}
 if(name==="playlist-play"||name==="playlist-edit"||name==="playlist-open"){
  if(selectedPlaylist)return playlistCommand(selectedPlaylist,name.slice("playlist-".length));
  return;
 }
 if(name==="edit-playlist")return playlistCommand(view,"edit");
 if(name==="new-playlist"){editPlaylist();return;}if(name==="add-selected"){playlistModal(shownSongs.filter(s=>selected.has(s.id)));return;}
 if(name==="delete-playlist"){const id=view.slice(9);
  const playlist=state.playlists.find(p=>p.id===id);
  if(!playlist||!await confirmChange("Remove playlist?",t("Remove “{name}” from Playlists. The tracks will stay in your library.").replace("{name}",()=>playlist.name)))return;
  if(!demo)await Service.deletePlaylist(id);state.playlists=state.playlists.filter(p=>p.id!==id);
  const liked=favoriteKeys("playlists");
  if(liked.delete("playlist:"+id))await saveFavorites("station.favoritePlaylists",[...liked]);
  await navigate(playlist.smart&&backStack.at(-1)?.view==="mixes"?"mixes":"playlists",false);return;}
}

/** 为曲目信息弹层绑定评分按钮，更新后立即显示新的评分。 */
function bindRatingActions(root:ParentNode=document):void {
 if(!stationActive()){
  root.querySelectorAll<HTMLElement>("[data-rate-song]").forEach(node=>node.onclick=()=>void run(async()=>{const id=node.dataset.rateSong!,rating=Number(node.dataset.rating);const stats=state.stats[id]||{rating:0,playCount:0,lastPlayed:0};state.stats[id]=demo?{...stats,rating}:await Service.rateSong(id,rating);const song=[...shownSongs,...queue].find(item=>item.id===id);if(song){trackInfo(song);document.querySelector<HTMLElement>(`[data-rate-song="${CSS.escape(id)}"][data-rating="${rating}"]`)?.focus();}}));
  return;
 }
 root.querySelectorAll<HTMLElement>("[data-rate-song]").forEach(node=>node.onclick=()=>void run(async()=>{const id=node.dataset.rateSong!,rating=Number(node.dataset.rating);const song=[...shownSongs,...queue].find(item=>item.id===id);if(song){await applyRating([song],rating);trackInfo(song);document.querySelector<HTMLElement>(`[data-rate-song="${CSS.escape(id)}"][data-rating="${rating}"]`)?.focus();}}));
}
/** 为当前 DOM 绑定用户操作，所有异步失败都有可见反馈。 */
// Lists without multi-selection use focus for the first click.
function openCatalogTarget(node:HTMLElement,e:MouseEvent){
 if(!node.matches("div.catalog-open")||!e.detail||e.detail===2||(e.target as Element).closest("[data-open-collection]"))return true;
 node.focus({preventScroll:true});
 return false;
}
async function albumCommand(id:string,command:string){
 if(command==="favorite"){
  // An album is its own favorite. Removing it must preserve individual hearts.
  return toggleCollectionFavorite("albums",[id]);
 }
 if(command==="play"&&queue[current]&&albumID(queue[current])===id)return toggle();
 // Search may only contain a subset of a compilation. Resolve the whole
 // release on demand instead of scanning the library for each rendered tile.
 const list=albumTracks(songs.filter(song=>albumID(song)===id));
 if(!list.length)return;
 if(command==="info"){
  const first=list[0];
  const fields:[string,string|number|undefined][]=[
   ["Album",first.album||first.title],["Album Artist",first.albumArtist||first.artist],["Year",albumYear(list)],
   ["Genre",first.genre],["Tracks",list.length],["Duration",collectionDuration(list)]
  ];
  modal(`${dialogHeading(t("Album information"))}<dl class="track-information">${fields.filter(([,v])=>v).map(([k,v])=>`<div><dt>${t(k)}</dt><dd>${h(v)}</dd></div>`).join("")}</dl>${dialogFooter()}`);
  return;
 }
 if(command==="download")return downloadTracks(list);
 if(command==="play")return playList(list,false,0,title(),"album:"+id);
 if(command==="playlist")return playlistModal(list,true);
 if(command==="next"||command==="last")return enqueue(list,command==="next","album:"+id);
}

function selectPlaylist(route:string){
 if((view!=="playlists"&&view!=="favorites:playlists")||globalSearch())return;
 const nodes=app.querySelectorAll<HTMLElement>(".content :is(.playlist-card-wrap,.catalog-row) [data-view]");
 selectedPlaylist=route;
 if(view==="favorites:playlists"){
  if(![...nodes].some(node=>node.dataset.view===route))selectedPlaylist="";
  syncActionMenu();
 }
 for(const node of nodes)node.setAttribute(node.matches(".album-card")?"aria-pressed":"aria-selected",String(node.dataset.view===route));
 const edit=app.querySelector<HTMLButtonElement>('[data-action="playlist-edit"]');
 const play=app.querySelector<HTMLButtonElement>('[data-action="playlist-play"]');
 if(!play)return;
 const remote=route.startsWith("server-playlist:");
 const local=state.playlists.find(p=>"playlist:"+p.id===route);
 const server=remote&&visibleServerPlaylists().find(p=>"server-playlist:"+p.id===route);
 if(edit){
  edit.disabled=!selectedPlaylist||!local&&!server;
  edit.title=t(remote?"Edit as local copy":"Edit playlist");
 }
 play.disabled=!selectedPlaylist||(local?!localPlaylistSongs(local).length:!server||!server.count);
}
function bindRowControls(root:ParentNode){
 if(selectedPlaylist&&root.querySelector('[data-action="playlist-edit"]'))selectPlaylist(selectedPlaylist);
 root.querySelectorAll<HTMLDetailsElement>("[data-playlist-menu]").forEach(menu=>{
  const row=menu.closest<HTMLElement>(".catalog-row,.playlist-card-wrap")!;
  const route=row.querySelector<HTMLElement>("[data-view]")!.dataset.view!;
  const activate=()=>{
   selectPlaylist(route);
   const local=state.playlists.find(p=>"playlist:"+p.id===route);
   const remote=visibleServerPlaylists().find(p=>"server-playlist:"+p.id===route);
   menu.querySelector<HTMLButtonElement>('[data-playlist-command="play"]')!.disabled=local?!localPlaylistSongs(local).length:!remote?.count;
  };
  menu.querySelector("summary")!.onclick=activate;
  row.oncontextmenu=e=>{
   e.preventDefault();e.stopPropagation();activate();
   menu.dataset.x=String(e.clientX);menu.dataset.y=String(e.clientY);
   menu.open=true;menu.querySelector("summary")?.focus({preventScroll:true});
  };
  menu.querySelectorAll<HTMLElement>("[data-playlist-command]").forEach(button=>{
   button.onclick=()=>void run(()=>playlistCommand(route,button.dataset.playlistCommand!));
  });
 });
 const end=root.querySelector<HTMLButtonElement>("button#duration");
 if(end){
  const sync=()=>{
   end.title=t(remainingTime?"Show total duration":"Show remaining time");
   end.setAttribute("aria-label",end.title);
  };
  sync();
  end.onclick=()=>{
   remainingTime=!remainingTime;
   try{localStorage.setItem("dsaudio.remainingTime",String(remainingTime))}catch{/* Session only. */}
   sync();updateProgress();
  };
 }
 root.querySelectorAll<HTMLButtonElement>("[data-album-command]").forEach(button=>{
  button.onclick=()=>void run(()=>albumCommand(button.closest<HTMLElement>("[data-cover-album]")!.dataset.coverAlbum!,button.dataset.albumCommand!));
 });
 root.querySelectorAll<HTMLButtonElement>("[data-mini-index]").forEach(row=>{
  row.onclick=()=>void run(()=>play(Number(row.dataset.miniIndex)));
 });
 root.querySelectorAll<HTMLElement>("[data-go-song]").forEach(node=>node.onclick=()=>void run(async()=>{
  const song=shownSongs.find(s=>s.id===node.dataset.goSong);
  if(song)await goToMusic(song,"song");
 }));
 root.querySelectorAll<HTMLButtonElement>("[data-station-command]").forEach(button=>button.onclick=()=>{
  const id=button.closest<HTMLElement>("[data-song-id]")?.dataset.songId;
  const item=shownSongs.find(s=>s.id===id);
  if(item)void run(()=>manageStation(item,button.dataset.stationCommand!));
 });
 bindRatingActions(root);
 root.querySelectorAll<HTMLElement>("[data-reveal-download]").forEach(node=>node.onclick=()=>void run(async()=>{if(!demo)await Service.revealDownload(node.dataset.revealDownload!);}));
 root.querySelectorAll<HTMLElement>("[data-reveal]").forEach(node=>node.onclick=()=>void run(async()=>{if(!demo)await Service.revealLocalSong(node.dataset.reveal!);}));
 root.querySelectorAll<HTMLElement>("[data-remove-local]").forEach(node=>node.onclick=()=>void run(async()=>{
  const id=node.dataset.removeLocal!,song=state.imports.find(item=>item.id===id);
  if(!song||!await confirmChange("Remove from library?",t("Remove “{name}” from Local Music. The original audio file will stay on this computer.").replace("{name}",()=>song.title)))return;
  if(!demo)await Service.removeLocalSong(id);state.imports=state.imports.filter(song=>song.id!==id);state.playlists=state.playlists.map(playlist=>({...playlist,songs:playlist.songs.filter(song=>song.id!==id)}));rebuildLibrary();render();}));
 root.querySelectorAll<HTMLElement>("[data-info]").forEach(node=>node.onclick=()=>{const song=[...shownSongs,...favoriteSongs()].find(item=>item.id===node.dataset.info);if(song)trackInfo(song);});
 root.querySelectorAll<HTMLElement>("[data-queue-edit]").forEach(node=>node.onclick=()=>void run(()=>editQueue(Number(node.dataset.index),node.dataset.queueEdit!)));
 if(!stationQueue())bindReorderRows(root,".queue-row",(from,to)=>editQueue(Number(from.dataset.queueRow),"move",Number(to.dataset.queueRow)));
 root.querySelectorAll<HTMLElement>("[data-playlist-remove]").forEach(node=>node.onclick=()=>void run(async()=>{const playlist=state.playlists.find(item=>item.id===view.slice(9));if(playlist)await updatePlaylist({...playlist,songs:playlist.songs.filter(song=>song.id!==node.dataset.playlistRemove)});}));
 root.querySelectorAll<HTMLElement>(".song-row[data-song-id]").forEach(node=>{node.oncontextmenu=event=>{event.preventDefault();document.querySelectorAll<HTMLDetailsElement>(".track-menu[open]").forEach(menu=>menu.open=false);const menu=node.querySelector<HTMLDetailsElement>(".track-menu");if(menu)menu.open=true;};});
 if(stationActive())bindStationRows(root);
 bindReorderRows(root,'.song-row[data-reorderable="true"]',async(from,to)=>{const playlist=state.playlists.find(item=>item.id===view.slice(9));if(!playlist)return;if((state.settings[libraryPreference("librarySort")]||"default")!=="default"){toast(t("Use default order to rearrange"));return;}const list=[...playlist.songs],start=list.findIndex(song=>song.id===from.dataset.songId),end=list.findIndex(song=>song.id===to.dataset.songId);if(start<0||end<0)return;const [song]=list.splice(start,1);list.splice(end,0,song);await updatePlaylist({...playlist,songs:list});});
 root.querySelectorAll<HTMLElement>("[data-view]").forEach(node=>node.onclick=e=>{
  if(node.matches(".table-jump")){
   // Let modified clicks bubble to the collection selection handler.
   if((e.ctrlKey||e.metaKey||e.shiftKey)&&node.closest(".catalog-open[aria-selected]"))return;
   e.stopPropagation();
  }
  if((view==="playlists"||view==="favorites:playlists")&&!globalSearch()&&stationActive()&&node.matches(".catalog-open,.album-card")&&
    !((e.target as Element).closest("[data-open-collection]"))){
   const route=node.dataset.view!;
   selectPlaylist(route);
   if(e.detail===2)void run(()=>playlistCommand(route,view==="playlists"?"edit":"open"));
   return;
  }
  if(!openCatalogTarget(node,e))return;
  void run(async()=>{if(await useMusicSource(node.dataset.songSource))await navigate(node.dataset.view!);});
 });
 root.querySelectorAll<HTMLElement>('div.catalog-open[tabindex="0"]').forEach(node=>{
  node.onkeydown=e=>{
   if(e.target===node&&(e.key==="Enter"||e.key===" ")){e.preventDefault();node.click();}
  };
 });
 bindActions(root);
 root.querySelectorAll<HTMLElement>("[data-listen]").forEach(node=>node.onclick=()=>void run(()=>listenToSong(node.dataset.listen!,node.closest<HTMLElement>("[data-home-id]")?.dataset.homeId)));
 root.querySelectorAll<HTMLElement>("[data-play]").forEach(node=>node.onclick=()=>void run(async()=>{
  // A virtual row can become active without replacing its focused button.
  if(node.matches(".cover-play")&&(selected.size||selectedFolders.size)){clearSelection();syncStationSelection();}
  if(node.matches(".station-track-play,.cover-play")&&node.dataset.play===queue[current]?.id)return toggle();
  const list=libraryDashboard()?favoriteTracks():shownSongs;
  const index=list.findIndex(s=>s.id===node.dataset.play);
  if(index<0)return;
  if(unavailable(list[index])){toast(t("Server unavailable"));return;}
  await playList(list,false,index);}));
 for(const kind of ["albums","artists","composers","genres","playlists"] as const){
  const attr="data-like-"+kind.slice(0,-1);
  root.querySelectorAll<HTMLElement>(`[${attr}]`).forEach(node=>node.onclick=e=>{
   if(node.matches(".cover-favorite"))e.stopPropagation();
   void run(()=>toggleCollectionFavorite(kind,[node.getAttribute(attr)!]));
  });
 }
 root.querySelectorAll<HTMLElement>("[data-favorite]").forEach(node=>node.onclick=()=>void run(()=>toggleFavorite(node.dataset.favorite!)));
 root.querySelectorAll<HTMLInputElement>("[data-select]").forEach(node=>node.onchange=()=>{
  const id=node.dataset.select!;
  if(node.checked)selected.add(id);else selected.delete(id);
  render();
  document.querySelector<HTMLInputElement>(`[data-select="${CSS.escape(id)}"]`)?.focus();
 });
 root.querySelectorAll<HTMLElement>("[data-add]").forEach(node=>node.onclick=()=>playlistModal([...shownSongs,...favoriteSongs()].filter((song,index,list)=>song.id===node.dataset.add&&list.findIndex(item=>item.id===song.id)===index)));
 root.querySelectorAll<HTMLElement>("[data-queue],[data-queue-last]").forEach(node=>node.onclick=()=>{const id=node.dataset.queue||node.dataset.queueLast;enqueue([...shownSongs,...favoriteSongs()].filter((song,index,list)=>song.id===id&&list.findIndex(item=>item.id===id)===index),!!node.dataset.queue);});
 root.querySelectorAll<HTMLElement>("[data-download]").forEach(node=>node.onclick=()=>{const id=node.dataset.download!;if(id===activeDownload||downloadJobs.includes(id))return;downloadJobs.push(id);void processDownloads();});
 root.querySelectorAll<HTMLElement>("[data-remove-download]").forEach(node=>node.onclick=()=>void run(async()=>{const id=node.dataset.removeDownload!;if(!demo)await Service.removeDownload(id);cachedSongs=cachedSongs.filter(song=>song.id!==id);render();toast(t("Download removed"));}));
 root.querySelectorAll<HTMLElement>("[data-queue-index]").forEach(node=>{
  const i=Number(node.dataset.queueIndex);
  const activate=(e:MouseEvent)=>{
   lastRowClick.key="";
   if(e.detail<2)void run(()=>i===current?toggle():play(i));
  };
  node.onclick=activate;
 });
 if(stationQueue())root.querySelectorAll<HTMLElement>("[data-queue-row]").forEach(row=>{
  const i=Number(row.dataset.queueRow);
  row.classList.toggle("queue-selected",i===queueSelection);
  const menu=(e:MouseEvent)=>{e.preventDefault();lastRowClick.key="";queueSelection=i;syncStationSelection();openRowMenu(e);};
  row.oncontextmenu=menu;
  const more=row.querySelector<HTMLButtonElement>(".np-menu");
  if(more)more.onclick=menu;
  row.onclick=e=>{
   const target=e.target as Element;
   const star=target.closest<HTMLButtonElement>("[data-star]");
   if(star){void run(()=>applyRating([queue[i]],Number(star.dataset.star)));return;}
   if(target.closest("button,.np-progress"))return;
   if(secondClick(e,'queue:'+i)){void run(()=>play(i));return;}
   queueSelection=i;
   syncStationSelection();
  };
 });
}
function bindLibrarySearch(){
 const input=app.querySelector<HTMLInputElement>("#search");
 if(!input)return;
 const update=(event:Event)=>{
  if((event instanceof InputEvent&&event.isComposing)||input.value===search)return;
  ratings.clear();resultGroup="";page=0;
  search=input.value;
  clearSelection();
  renderView("search");
 };
 input.oninput=update;
 input.addEventListener("compositionend",update);
}

function bindClassicControls(){
 document.querySelectorAll<HTMLElement>("[data-queue-page]").forEach(node=>node.onclick=()=>{queuePage=Number(node.dataset.queuePage);render();});
 document.querySelectorAll<HTMLButtonElement>("[data-page]").forEach(node=>node.onclick=()=>{page=Number(node.dataset.page);render();document.querySelector(".content")?.scrollTo(0,0);});
 const sorting=document.querySelector<HTMLSelectElement>("#sort-library");if(sorting)sorting.onchange=()=>void run(async()=>{state.settings[libraryPreference("librarySort")]=sorting.value;page=0;if(!demo)await Service.saveSettings(state.settings);render();});
 const favoritesScope=document.querySelector<HTMLSelectElement>("#favorites-scope");if(favoritesScope)favoritesScope.onchange=()=>void run(async()=>{state.settings[libraryPreference("favoritesScope")]=favoritesScope.value;page=0;clearSelection();if(!demo)await Service.saveSettings(state.settings);render();});
 const scope=document.querySelector<HTMLSelectElement>("#search-scope");if(scope)scope.onchange=()=>{clearSelection();searchScope=scope.value==="page"?"page":"library";page=0;render();};
 bindTrackMenus();
 if(view==="settings")return;
 document.querySelector<HTMLSelectElement>("#source")!.onchange=e=>{const input=e.target as HTMLSelectElement;if(reconnectIfNeeded(input.value)){input.value=source;return;}view="library";void run(()=>loadSource(input.value));};
}

function bindActions(root:ParentNode){
 root.querySelectorAll<HTMLElement>("[data-action]").forEach(node=>node.onclick=()=>void run(()=>action(node.dataset.action!)));
}
function bindPlaylistTargets(root:ParentNode){
 root.querySelectorAll<HTMLButtonElement>("[data-playlist-target]").forEach(button=>button.onclick=()=>void run(async()=>{
  const playlist=state.playlists.find(p=>p.id===button.dataset.playlistTarget&&!p.smart);
  if(!playlist)return;
  const added=actionTracks();
  if(!added.length)return;
  const seen=new Set(playlist.songs.map(s=>s.id));
  const songs=[...playlist.songs,...added.filter(s=>!seen.has(s.id)&&seen.add(s.id))];
  await updatePlaylist({...playlist,songs});toast(playlist.name);
 }));
}

// Scroll only the overflow, holding both ends still before reversing.
const labelObserver=new ResizeObserver(entries=>{
 const labels=new Set(entries.map(({target})=>target.closest<HTMLElement>(".scroll-label")));
 for(const label of labels){
  const text=label?.firstElementChild;
  if(!label||!(text instanceof HTMLElement)||!text.isConnected)continue;
  text.getAnimations().forEach(animation=>animation.cancel());
  const distance=text.offsetWidth-label.clientWidth;
  if(distance<=0||!label.clientWidth||matchMedia("(prefers-reduced-motion: reduce)").matches)continue;
  const hold=1600, duration=2*hold+Math.max(800,distance/28*1000);
  const start="translateX(0)",end=`translateX(-${distance}px)`;
  text.animate([
   {transform:start},{transform:start,offset:hold/duration},
   {transform:end,offset:1-hold/duration},{transform:end}
  ],{duration,iterations:Infinity,direction:"alternate"});
 }
});

function observeLabels(root:ParentNode=app){
 root.querySelectorAll(".scroll-label").forEach(label=>{
  labelObserver.observe(label);
  if(label.firstElementChild)labelObserver.observe(label.firstElementChild);
 });
}
function showResults(group:string){
 backStack.push(stationLocation());forwardStack=[];
 resultGroup=group;
 clearSelection();render();restoreScroll(0);
}
function bindAdvancedSearch(keepRules:boolean){
 const panel=app.querySelector<HTMLElement>("#advanced-search");
 if(!panel)return;
 const sort=app.querySelector<HTMLSelectElement>('[name="search-sort"]')!;
 sort.onchange=()=>{advanced.sort=sort.value;render();restoreScroll(0)};
 if(keepRules)return;
 const refresh=(structural=true)=>{
  const top=panel.scrollTop;
  clearSelection();
  renderView(structural?"search":"rules");
  if(structural){
   const next=app.querySelector<HTMLElement>("#advanced-search");
   if(next)next.scrollTop=top;
  }
 };
 bindRules(panel,advanced.rules,refresh);
 panel.querySelectorAll<HTMLSelectElement>(".search-match select").forEach(select=>select.onchange=()=>{
  if(select.name==="match")advanced.match=select.value;
  else advanced.sourceID=select.value;
  refresh();
 });
 panel.querySelector<HTMLButtonElement>("[data-reset-rules]")!.onclick=()=>{
  advanced={...newSearch(),rules:[],sort:advanced.sort,descending:advanced.descending};refresh();
 };
}

let visualization:ReturnType<typeof mountVisualization>|undefined;
function bindNowPlaying(){
 visualization?.dispose();
 visualization=undefined;
 const card=app.querySelector<HTMLElement>(".np-card");
 const song=queue[current];
 const history=app.querySelector<HTMLDetailsElement>(".np-history");
 if(history)history.ontoggle=()=>{if(history.isConnected){queueHistoryOpen=history.open;refreshLists();}};
 if(!card||!song)return;
 const visual=mountVisualization(card.querySelector("canvas")!,state.settings,
  ()=>!transport().paused&&!loadingTrack,fast=>cast.device?undefined:effects.backgroundSpectrum(fast));
 visualization=visual;
 colorCard(card,state.settings.nowPlayingBackground==="default"||!song.artwork?"":cover(song),visual.palette);
 bindVisualizationControls(app.querySelector(".np-controls")!,state.settings,toggled=>void run(async()=>{
  visual.refresh();
  if(toggled&&!cast.device&&audio.src){
   applyEQ();
   if(!audio.paused)void effects.resume().catch(error=>toast(errorText(error)));
  }
  if(!demo)await Service.saveSettings(state.settings);
 }));
 const local=song.profileID==="local"||cachedSongs.some(item=>item.id===song.id);
 const input=card.querySelector<HTMLInputElement>(".np-progress input");
 if(input)input.oninput=()=>seekPosition(input.valueAsNumber);
 const host=app.querySelector<HTMLElement>(".np-signal")!;
 if(demo)updateSignal(host,signalRows(song,h,{bitDepth:16,channels:2,bitrate:0,sampleRate:0}));
 else if(local)void Service.sourceAudioFormat(song.id).then(format=>{
  if(host.isConnected)updateSignal(host,signalRows(song,h,format));
 }).catch(()=>{/* Keep the library metadata if the file is unavailable. */});
}

let interfaceSave=Promise.resolve();
function saveInterface(){
 if(!demo)interfaceSave=interfaceSave.then(()=>run(()=>Service.saveSettings(state.settings)));
}

function homeEditorHost():EditorHost{
 return {icon,modal,close:closeModal,icons:mountNewIcons,
  preview:(root,b)=>{
   root.innerHTML=stationView(stationContext()).homePreview(b);
   bindGenreArt(root);bindCovers(root);
  }};
}

function bindStationControls(mode:RenderMode){
 bindAdvancedSearch(mode==="rules");
 const list=app.querySelector<HTMLElement>(".queue-list");
 queueFind=stationQueue()&&list&&!miniMode?bindQueueFind(list,queue,index=>{
  queueSelection=index;syncStationSelection();
 }):undefined;
 if(stationQueue()&&list)bindQueueDrag(list,(from,to)=>{
  lastRowClick.key="";
  void run(()=>editQueue(from,"move",to));
 });
 bindGenreArt();
 if(mode==="full")bindStationSidebar(app,queueOpen,()=>void action("queue"),refreshToolbar);
 app.querySelectorAll<HTMLButtonElement>("[data-unpin]").forEach(b=>{
  const pin=pins()[Number(b.dataset.unpin)];
  b.onclick=()=>void run(()=>updatePins([pin],true));
 });
 bindPlaylistTargets(app);
 bindCollectionSelection();
 syncSelectionCount();
 const refreshHome=()=>{
  saveInterface();
  clearSelection();
  renderView("search",true);
 };
 bindHomeEditor(app,state.settings,refreshHome,homeEditorHost());
 bindHomeRadio(app,stationContext,{
  select:id=>{state.settings[lastStation]=id;saveInterface();},
  mode:icons=>{
   const layout=readHome(state.settings),b=layout.blocks.stations;
   rememberHome(state.settings);
   b.hidden=icons?b.hidden.filter(k=>k!=="stationIcons"):[...b.hidden,"stationIcons"];
   writeHome(state.settings,layout);
   refreshHome();
  },
  refresh:()=>renderView("search",true),
  play:(list,index)=>void run(()=>playList(list,false,index,t("Favorite stations"),"favorite-radio")),
  stop:stopPlayback,modal
 });
 bindRatingFilter(app,()=>{clearSelection();render();contentScroller()?.scrollTo(0,0);});
 document.querySelectorAll<HTMLButtonElement>("button[data-layout]").forEach(button=>button.onclick=()=>void run(async()=>{
  const draft=app.querySelector<HTMLInputElement>(".catalog-search input")?.value;
  if(libraryDashboard()){
   const layout=readHome(state.settings);
   const album=layout.blocks.albums;
   rememberHome(state.settings);
   album.view=button.dataset.layout==="list"?"Table":"Artwork";
   writeHome(state.settings,layout);
   return refreshHome();
  }
  state.settings["layout."+layoutKey()]=button.dataset.layout!;
  render();
  const field=app.querySelector<HTMLInputElement>(".catalog-search input");
  if(field&&draft!==undefined)field.value=draft;
  restoreScroll(0);
  if(!demo)await Service.saveSettings(state.settings);
 }));
 bindCatalog(render,()=>restoreScroll(0));
 for(const columns of [episodeColumns,favoriteEpisodeColumns,radioColumns,favoriteRadioColumns,shoutColumns])columns.bind(render,key=>{
  const same=customSort.key===key;
  customSort.key=same&&customSort.descending?"default":key;
  customSort.descending=same&&!customSort.descending;
  restoreScroll(0);render();
 });
 app.querySelectorAll<HTMLButtonElement>("[data-listening]").forEach(button=>{
  button.onclick=()=>{
   const group=button.dataset.listening;
   if(group===listeningGroup||!(group==="tracks"||group==="artists"||group==="albums"))return;
   const keyboard=button.matches(":focus-visible");
   listeningGroup=group;
   customSort.key="default";customSort.descending=false;
   clearSelection();render();restoreScroll(0);
   if(keyboard)app.querySelector<HTMLButtonElement>(`[data-listening="${group}"]`)?.focus({preventScroll:true});
  };
 });
 for(const columns of [statsColumns,artistStatsColumns,albumStatsColumns])columns.bind(render,key=>{
  const current=customSort.key==="default"?"playCount":customSort.key;
  const descending=customSort.key==="default"||customSort.descending;
  customSort.key=key;
  customSort.descending=current===key?!descending:["playCount","lastPlayed","tracks","albums"].includes(key);
  restoreScroll(0);render();
 });
 queueColumns.bind(render);
 trackColumns.bind(render,key=>void run(async()=>{
  if(view==="advanced"&&!globalSearch()){
   advanced.descending=advanced.sort===key&&!advanced.descending;
   advanced.sort=key;render();restoreScroll(0);return;
  }
  if(customTrackOrder()){
   const same=customSort.key===key;
   customSort.key=same&&customSort.descending?"default":key;
   customSort.descending=same&&!customSort.descending;
   restoreScroll(0);render();return;
  }
  const same=state.settings[libraryPreference("librarySort")]===key;
  const reset=same&&state.settings[libraryPreference("sortDescending")]==="true";
  state.settings[libraryPreference("sortDescending")]=String(same&&!reset);
  state.settings[libraryPreference("librarySort")]=reset?"default":key;restoreScroll(0);render();
  if(!demo)await Service.saveSettings(state.settings);
 }));
 const sorting=document.querySelector<HTMLSelectElement>("#sort-library");if(sorting)sorting.onchange=()=>void run(async()=>{state.settings[libraryPreference("librarySort")]=sorting.value;if(!demo)await Service.saveSettings(state.settings);render();});
 app.querySelectorAll<HTMLButtonElement>("[data-favorite-source]").forEach(button=>button.onclick=()=>void run(async()=>{
  state.settings[libraryPreference("favoritesScope")]=button.dataset.favoriteSource!;
  clearSelection();restoreScroll(0);render();
  if(!demo)await Service.saveSettings(state.settings);
 }));
 function changeScope(value:string){
  if(value==="page"&&view==="playing-queue"){
   search="";searchScope="library";render();queueFind?.open();return;
  }
  ratings.clear();clearSelection();resultGroup="";searchScope=value as keyof typeof searchFields;
  restoreScroll(0);render();document.querySelector<HTMLInputElement>("#search")?.focus();
 }
 app.querySelectorAll<HTMLButtonElement>("[data-expand-results]").forEach(button=>button.onclick=()=>showResults(button.dataset.expandResults!));
 const scope=document.querySelector<HTMLSelectElement>("#search-scope");
 if(scope)scope.onchange=()=>changeScope(scope.value);
 app.querySelectorAll<HTMLButtonElement>("[data-scope]").forEach(b=>b.onclick=()=>changeScope(b.dataset.scope!));
}

function bindSourceButtons(){
 const sourceSelect=document.querySelector<HTMLSelectElement>("#source");
 async function switchSource(id:string){
  if(id==="local"){void run(()=>navigate("local"));return;}
  if(id===source){void run(()=>navigate("server"));return;}
  if(reconnectIfNeeded(id)){if(sourceSelect)sourceSelect.value=source;return;}
  if(preferencesDraft&&!await leavePreferences())return;
  view="library";search="";void run(()=>loadSource(id));
 }
 if(sourceSelect)sourceSelect.onchange=()=>switchSource(sourceSelect.value);
 document.querySelectorAll<HTMLElement>("[data-switch-source]").forEach(node=>node.onclick=()=>switchSource(node.dataset.switchSource!));
}

function bindLibrary(){
 const draft=preferencesDraft;
 if(!draft)return;
 const profile=source;
 const refresh=()=>{if(view==="settings"&&settingsSection==="library")render();};
 void run(()=>bindLibraryPreferences(app,{
  draft,changed:updatePreferencesSave,source:profile,offline:offlineMode(),demo,songs:demo?songs:cachedSongs,h,modal,close:closeModal,run,refresh,
  async change(key,ids){
   if(demo)return;
   if(key==="sync"){
    if(profile==="local")await Service.scanMusicFolders();
    else await refreshServer();
   }else if(key==="artwork"||key==="lyrics"){
    await Service.clearLibraryCache(key);
   }else if(key==="downloads"){
    try{await Service.removeDownloads(ids);}
    finally{
     cachedSongs=await Service.downloads();
     state.cached=cachedSongs;
     if(offlineMode()&&queue[current]&&needsServer(queue[current]))pausePlayback();
    }
   }else{
    const generation=++loadGeneration;
    const result=await Service.recoverLibrary(profile,key==="restore");
    state.imports=result.imports;
    registerSongs(state.imports);
    if(source===profile&&generation===loadGeneration){
     resetGenres();setServerSongs(result.server,true);
     if(key==="rebuild"&&!offlineMode()&&profile!=="local")void loadStationGenres(profile,generation);
    }else rebuildLibrary();
    if(view!=="settings")render();
   }
  }
 }));
}

function bind(mode:RenderMode):void {
 if(mode==="full"){
  bindLyricsWidth(app);
  sleepTimer.update();
  bindRowControls(document);
  bindLibrarySearch();
  // Transport clicks must not commit or blur an edit in progress.
  app.querySelectorAll<HTMLButtonElement>('.player-bar :is([data-action="previous"],[data-action="toggle"],[data-action="next"],[data-action="stop"])').forEach(button=>{
   button.onmousedown=event=>{
    if(document.activeElement?.matches("input:not([type=range]),textarea"))event.preventDefault();
   };
  });
  bindAccountMenu(app);
  if(stationActive()||view==="settings")bindSourceButtons();
  connection.bind(source,demo,offlineMode());
 }else bindRowControls(app.querySelector(".workspace")!);
 observeLabels();
 bindHomeGrids(app);
 if(stationActive())bindStationControls(mode);
 else bindClassicControls();
 if(view.startsWith("artist:")){
  bindDiscography(app,view.slice(7),state.settings,render,()=>{openDiscographySettings();settingsSection="online";void run(()=>navigate("settings"))},(album,link)=>showCommands(pluginHost(),album,link));
 }
 const preferences=app.querySelector<HTMLElement>(".settings-body");
 if(view==="settings"&&preferences&&!stationQueue())bindPreferences(preferences);
 document.querySelectorAll<HTMLElement>("[data-restore-queue]").forEach(node=>node.onclick=()=>void run(()=>restoreQueue(node.dataset.restoreQueue!)));
 document.querySelectorAll<HTMLElement>("[data-delete-queue]").forEach(node=>node.onclick=()=>void run(async()=>{if(!demo)await Service.removeQueueSnapshot(node.dataset.deleteQueue!);state.queueHistory=state.queueHistory.filter(item=>item.id!==node.dataset.deleteQueue);render();}));
 document.querySelectorAll<HTMLElement>("[data-seek]").forEach(node=>node.onclick=()=>{const time=Number(node.dataset.seek);if(time>=0)seekPosition(time);});
 document.querySelectorAll<HTMLElement>("[data-edit-server]").forEach(node=>node.onclick=()=>serverModal(state.profiles.find(p=>p.id===node.dataset.editServer)));
 document.querySelectorAll<HTMLElement>("[data-remove-server]").forEach(node=>node.onclick=()=>void run(async()=>{
  const id=node.dataset.removeServer!,profile=state.profiles.find(p=>p.id===id);
  if(!profile||!await confirmChange("Remove server?",t("Remove “{name}” from Connections. This disconnects DS Audio from the server.").replace("{name}",()=>profile.name)))return;
  if(source===id&&preferencesDraft&&!await leavePreferences())return;
  if(!demo)await Service.removeProfile(id);state.profiles=state.profiles.filter(p=>p.id!==id);if(source===id){view="library";await loadSource("local");}else render();}));
 bindOnlineSearch();
 if(mode!=="full")return;
 document.querySelector<HTMLInputElement>("#progress")!.oninput=e=>seekPosition(Number((e.target as HTMLInputElement).value));
 document.querySelector<HTMLInputElement>("#volume")!.oninput=e=>{const input=e.target as HTMLInputElement;audio.volume=Number(input.value);
  const mute=document.querySelector<HTMLButtonElement>(".station-volume [data-action=mute]");
  if(mute){
   audio.muted=otherAudio.muted=false;
   const silent=audio.volume===0;
   mute.innerHTML=playerIcon(silent?"muted":"volume");
   const summary=mute.closest("details")?.querySelector("summary");
   if(summary)summary.innerHTML=mute.innerHTML;
   const level=input.nextElementSibling;
   if(level instanceof HTMLOutputElement)level.value=Math.round(audio.volume*100)+"%";
   mute.title=t(silent?"Unmute":"Mute");mute.setAttribute("aria-label",mute.title);mute.setAttribute("aria-pressed",String(silent));
  }
  input.style.setProperty("--volume",`${audio.volume*100}%`);state.settings.volume=String(audio.volume);castVolume();saveVolumeLater();};
 document.querySelector<HTMLInputElement>("#volume")!.onchange=flushVolume;

}

// The chart may arrive while the listener is already typing a search.
function renderPodcastResults(){
 const input=app.querySelector<HTMLInputElement>("#podcast-directory input:focus, #online-search input:focus");
 render();
 if(!input?.form)return;
 const field=app.querySelector<HTMLInputElement>("#"+input.form.id+" input");
 if(!field||field.type!==input.type)return;
 field.value=input.value;
 field.focus({preventScroll:true});
 field.setSelectionRange(input.selectionStart,input.selectionEnd);
}

async function loadPodcastDirectory(next:PodcastDirectory,generation:number,force=false){
 podcastBrowser=next;
 if(next.mode==="mine"||(next.mode==="rss"&&!next.keyword)||next.items)return;
 const {keyword,category}=next;
 const country=next.country||podcastMarket();
 const key=country+":"+category;
 const cached=!keyword&&!force&&lastChart?.key===key&&lastChart.expires>Date.now()?lastChart.items:undefined;
 busy=true;render();
 try{
  if(next.mode==="rss"&&!/^https?:\/\//i.test(keyword))throw new Error("Enter an HTTP or HTTPS RSS feed URL.");
  const results=cached??(demo?[]:await Service.searchPodcasts(keyword,country,category));
  if(generation!==navigationGeneration)return;
  if(!keyword&&!cached&&results.length)lastChart={key,items:results,expires:Date.now()+15*60*1000};
  const saved=state.podcasts;
  const items=results.map(show=>{
   const previous=saved.find(item=>sameShow(item,show));
   return previous?{...show,id:previous.id}:show;
  });
  podcastBrowser={...next,items};
 }catch(e){
  if(generation===navigationGeneration)podcastBrowser={...next,error:next.mode==="rss"?errorText(e):t("Podcast search is unavailable. Try again or add an RSS feed.")};
 }
}

async function openDirectory(query:PodcastDirectory,force=false){
 const next={...query,items:undefined,error:""};
 if(view!=="podcasts")return navigate("podcasts",true,undefined,"",undefined,{directory:next});
 const generation=++navigationGeneration;
 busy=false;error="";
 await loadPodcastDirectory(next,generation,force);
 if(generation===navigationGeneration){
  busy=false;renderPodcastResults();
  app.querySelector(".content")?.scrollTo(0,0);
 }
}

function bindPodcastMore(){
 const pages=podcastPages,show=activePodcast;
 const table=app.querySelector<HTMLElement>(".podcast-episodes + .song-table");
 if(!table||!pages?.more||!show)return;
 const footer=document.createElement("div");
 footer.className="podcast-more";
 const button=document.createElement("button");
 button.className="button";
 button.disabled=pages.loading;
 button.textContent=t(pages.loading?"Loading…":pages.error?"Retry":"Load more");
 if(pages.error){
  const message=document.createElement("span");
  message.setAttribute("role","alert");
  message.textContent=pages.error;
  footer.append(message);
 }
 footer.append(button);
 (table.querySelector(".table-scroll")||table).append(footer);
 button.onclick=async()=>{
  if(pages.loading)return;
  button.disabled=true;
  button.textContent=t("Loading…");
  const start=pages.episodes.length;
  try{
   await pages.load(show,feed=>Service.podcastEpisodes(feed));
   registerSongs(pages.episodes.slice(start));
  }catch(e){pages.error=errorText(e)}
  if(pages!==podcastPages||!view.startsWith("podcast:"))return;
  episodeSongs=pages.episodes;
  const top=contentScroll();
  render();
  restoreScroll(top);
 };
}

function bindOnlineSearch(){
 bindPodcastMore();
 bindPodcastHeading(app);
 const shows=view==="favorites:podcasts"||view==="podcasts"&&podcastBrowser.mode==="mine"?state.podcasts:
  view==="podcasts"?podcastBrowser.items:undefined;
 bindPodcastDescriptions(app,shows,!demo?Service.podcastDescription:undefined);
 const picker=app.querySelector<HTMLSelectElement>("#radio-feed");
 if(picker)picker.onchange=()=>{
  const server=picker.value==="server";
  const source=view==="favorite-radio"?(server?"Favorite":"favorites"):(server?"UserDefined":"local");
  void navigate(view,true,{source},picker.value);
 };
 app.querySelectorAll<HTMLButtonElement>("[data-radio-source]").forEach(b=>b.onclick=()=>{
  const source=b.dataset.radioSource as RadioQuery["source"];
  void navigate(radioRoute(source),true,{source});
 });
 app.querySelectorAll<HTMLButtonElement>("[data-category]").forEach(b=>b.onclick=()=>void navigate(view,true,{source:radioQuery.source,category:radioCategories[Number(b.dataset.category)]}));
 if(radioQuery.source==="browser"&&view==="user-radio"){
  bindDirectory(viewContext(),app,q=>void navigate("user-radio",true,q),()=>run(()=>loadStationPage(radioNext)));
 }
 const radioSearch=app.querySelector<HTMLFormElement>("#radio-search, #station-radio-search");
 if(radioSearch)radioSearch.addEventListener("input",e=>{
  if(!(e.target as HTMLInputElement).value&&radioQuery.keyword)radioSearch.requestSubmit();
 });
 if(radioSearch)radioSearch.onsubmit=e=>{
  e.preventDefault();const keyword=String(new FormData(radioSearch).get("keyword")||"").trim();
  void navigate(view,true,{source:radioQuery.source,keyword},radioFeed);
 };
 app.querySelectorAll<HTMLFormElement>("#online-search,#podcast-directory").forEach(form=>{
  const input=form.querySelector<HTMLInputElement>("input")!;
  const rss=form.id==="podcast-directory"&&podcastBrowser.mode==="rss";
  const submit=()=>{
   const keyword=input.value.trim();
   const data=new FormData(form);
   const category=String(data.get("category")??podcastBrowser.category);
   const country=String(data.get("country")??podcastBrowser.country);
   const mode=rss||keyword.includes("://")?"rss":"explore";
   void openDirectory({mode,keyword,category,country});
  };
  input.oninput=()=>{
   if(!input.value&&view==="podcasts"&&podcastBrowser.keyword&&podcastBrowser.mode==="explore"){
    submit();
    app.querySelector<HTMLInputElement>("#"+form.id+" input")?.focus();
   }
  };
  form.onsubmit=e=>{e.preventDefault();submit()};
  form.querySelectorAll("select").forEach(select=>select.onchange=submit);
 });
 app.querySelectorAll<HTMLElement>("[data-podcast-mode]").forEach(node=>node.onclick=()=>{
  const mode=node.dataset.podcastMode as PodcastDirectory["mode"];
  void openDirectory({...podcastBrowser,mode,keyword:""}).then(()=>{
   if(mode==="rss"&&podcastBrowser.mode==="rss")app.querySelector<HTMLInputElement>("#podcast-directory input")?.focus();
  });
 });
 app.querySelectorAll<HTMLElement>("[data-podcast]").forEach(node=>node.onclick=e=>{
  if(!openCatalogTarget(node,e))return;
  const show=findPodcast(node.dataset.podcast);
  if(show)void run(()=>navigate("podcast:"+show.id));
 });
 const controls=app.querySelectorAll<HTMLButtonElement>("[data-subscribe],[data-like-podcast]");
 controls.forEach(node=>node.onclick=()=>void run(async()=>{
  const id=node.dataset.subscribe??node.dataset.likePodcast;
  const show=findPodcast(id);
  if(!show||node.disabled)return;
  const enabled=!state.podcasts.some(p=>sameShow(p,show));
  const buttons=[...controls].filter(b=>(b.dataset.subscribe??b.dataset.likePodcast)===id);
  buttons.forEach(b=>b.disabled=true);
  try{
   const {id,title,author,feedURL,artworkURL,category,language,description}=show;
   const subscription={id,title,author,feedURL,artworkURL,category,language,description};
   if(!demo)await Service.subscribe(subscription,enabled);
   state.podcasts=state.podcasts.filter(p=>!sameShow(p,show));
   if(enabled)state.podcasts.push(subscription);
   render();toast(t(enabled?"Subscribed":"Unsubscribed"));
  }finally{buttons.forEach(b=>b.disabled=false)}
 }));
}

/** 用户选曲或暂停时取消旧过渡，避免旧动画覆盖新播放请求。 */
// Keep the spare media element warm only near a natural queue transition.
// A prepared item is never substituted for a manual skip or a changed queue.
let prepared:{song:Song;loaded:boolean}|undefined;
function discardPrepared(){
 if(!prepared)return;
 prepared=undefined;
 otherAudio.removeAttribute("src");otherAudio.load();
}
function consecutiveSong(){
 const upcoming=queue[current+1];
 if(state.settings.gapless!=="true"||demo||crossfading||repeat==="one"||abEnd!==null||
    !upcoming||queue[current]?.profileID==="radio"||upcoming.profileID==="radio"||unavailable(upcoming))return;
 return upcoming;
}
async function preloadNext(){
 const song=consecutiveSong();
 if(!song||sleepTimer.lastTrack||audio.paused||!Number.isFinite(audio.duration)||
    audio.duration-audio.currentTime>12*audio.playbackRate){discardPrepared();return;}
 if(prepared?.song===song)return;
 discardPrepared();
 const generation=playGeneration;
 const pending=prepared={song,loaded:false};
 try{
  await ensureSong(song);
  if(generation!==playGeneration||prepared!==pending)return;
  if(song!==consecutiveSong()){discardPrepared();return;}
  otherAudio.onended=otherAudio.ontimeupdate=otherAudio.onplay=otherAudio.onpause=null;
  otherAudio.onwaiting=otherAudio.onplaying=otherAudio.onerror=null;
  otherAudio.preload="auto";
  otherAudio.src=mediaURL(`music://localhost/stream/${encodeURIComponent(song.id)}`);
  otherAudio.load();
  prepared.loaded=true;
  applyEQ();applyPlaybackSpeed();
 }catch{if(generation===playGeneration&&prepared===pending)discardPrepared();}
}
function startPrepared(){
 if(!prepared?.loaded)return false;
 const {song}=prepared;
 if(song!==consecutiveSong()||otherAudio.error||otherAudio.readyState<HTMLMediaElement.HAVE_CURRENT_DATA)return false;
 prepared=undefined;
 const generation=++playGeneration;
 [audio,otherAudio]=[otherAudio,audio];
 current++;queuePage=-1;loadingTrack="";
 audio.volume=otherAudio.volume;audio.muted=otherAudio.muted;
 listenedSeconds=lastListenPosition=resumePosition=0;playCountRecorded=false;
 abStart=abEnd=null;
 attachAudio();applyPlaybackSpeed();
 const started=audio.play();
 resetLyrics();applyEQ();
 if(Number.isFinite(audio.duration))song.duration=audio.duration;
 requestLyrics(false,false);renderPlayback();
 void started.then(()=>{
  if(generation!==playGeneration)return;
  syncNowPlaying();trackStarted(song);
 },()=>{if(generation===playGeneration)void run(()=>play(current));});
 return true;
}
function cancelTransition(): void { discardPrepared();playGeneration++;loadingTrack="";crossfading=false;otherAudio.pause();audio.volume=Math.min(1,Math.max(0,Number(state.settings.volume??"0.7")||0)); }
/** 在同一播放代次内进行淡入淡出；用户选曲时立即停止旧动画。 */
async function crossfadeTick(): Promise<void> {
 if(state.settings.gapless==="true")return preloadNext();
 discardPrepared();
 const seconds=Number(state.settings.crossfade||0);if(sleepTimer.lastTrack||queue[current]?.profileID==="radio"||queue[current+1]?.profileID==="radio"||abEnd!==null||shuffle||repeat==="one"||!seconds||crossfading||audio.paused||!Number.isFinite(audio.duration)||audio.duration-audio.currentTime>seconds||current+1>=queue.length||demo)return;
 if(unavailable(queue[current+1]))return;
 const generation=playGeneration;crossfading=true;const nextSong=queue[current+1];otherAudio.onended=null;otherAudio.ontimeupdate=null;otherAudio.src=mediaURL(`music://localhost/stream/${encodeURIComponent(nextSong.id)}`);otherAudio.volume=0;
 try {
  await ensureSong(nextSong);if(generation!==playGeneration)return;
  applyEQ();applyPlaybackSpeed();await effects.resume();if(generation!==playGeneration)return;
  await otherAudio.play();if(generation!==playGeneration)return;
  const started=performance.now();
  await new Promise<void>(resolve=>{const tick=()=>{if(generation!==playGeneration){resolve();return;}const ratio=Math.min((performance.now()-started)/(seconds*1000),1),volume=Number(state.settings.volume??"0.7");audio.volume=volume*(1-ratio);otherAudio.volume=volume*ratio;if(ratio<1&&!audio.paused)requestAnimationFrame(tick);else resolve();};tick();});
  if(generation!==playGeneration)return;
  if(sleepTimer.completed(false))return;
  audio.pause();[audio,otherAudio]=[otherAudio,audio];current++;listenedSeconds=0;lastListenPosition=audio.currentTime;playCountRecorded=false;applyEQ();attachAudio();
  if(Number.isFinite(audio.duration)&&audio.duration>0)nextSong.duration=audio.duration;
  requestLyrics(false,false);syncNowPlaying();renderPlayback();
  trackStarted(nextSong);
 }catch(e){if(generation===playGeneration)toast(String(e));}finally{if(generation===playGeneration)crossfading=false;}
}
/** 给当前音频对象挂载播放事件，切换音频实例后重新绑定。 */
function trackEnded(){
  const last=current+1>=queue.length;
  if(sleepTimer.completed(last))return;
  if(last&&repeat==="off"&&sleepTimer.countingTracks)sleepTimer.stopSession();
  if(!cast.device&&startPrepared())return;
  void run(()=>repeat==="one"&&!sleepTimer.queueEnd?play(current):next());
}
function attachAudio(): void { audio.setAttribute("x-webkit-airplay","allow");audio.onended=()=>{
  if(element!==audio||crossfading||!audio.ended||cast.device)return;
  trackEnded();
 };audio.ontimeupdate=()=>{if(cast.device)return;trackListening();if(!sleepTimer.queueEnd&&abStart!==null&&abEnd!==null&&audio.currentTime>=abEnd){audio.currentTime=abStart;lastListenPosition=abStart;}updateProgress();if(performance.now()-lastUpdate>1000){lastUpdate=performance.now();void crossfadeTick();}};
 const element=audio;
 element.onwaiting=()=>{
  if(element!==audio||audio.paused||loadingTrack||!queue[current])return;
  loadingTrack=queue[current].id;renderPlayback();
 };
 element.onplaying=()=>{
  if(element!==audio||audio.paused)return;
  loadingTrack="";renderPlayback();
 };
 audio.onerror=async()=>{
 if(element!==audio||!element.error)return;
 recordFailure("playback",element.error.code);
 const song=queue[current];
 loadingTrack="";renderPlayback();
 if(song?.profileID==="radio"){
  void Service.releaseRadio(element.src);
  radioFailure(song,t("Radio stream unavailable. Try another station or stream URL."));
  return;
 }
 if(!demo&&song&&await Service.needsOTP(song.profileID).catch(()=>false)){
  if(song===queue[current])promptDSMCode(song.profileID);
  return;
 }
 toast(t("Playback unavailable. Check the source and audio format."));
};
 audio.onplay=()=>{if(element===audio){sleepTimer.onPlay(queue[current]?.profileID==="radio");syncNowPlaying();}};
 audio.onpause=()=>{if(element===audio)syncNowPlaying();};
}
function checkConnection(force=false){
 if(demo||!stationActive()||source==="local")return;
 const profile=state.profiles.find(p=>p.id===source);
 if(profile&&profile.providerType!=="smb")void connection.check(force);
}

/** 启动桌面应用，浏览器演示必须显式使用 demo 参数。 */
async function start(): Promise<void> {
 if(!demo)await Service.homeModules().then(registerModules).catch(()=>toast(t("Plugin failed")));
 if(!demo)await refreshPlugins().catch(()=>toast(t("Plugin failed")));
 restoreSkin(state.settings);
 setStationStyles(stationActive());
 observeSystemAppearance(()=>state.settings,startSpectrum);render();attachAudio();try{if(demo){demoState();applySettings();}else{platform=await Service.platform();output.restore();
  if(platform==="darwin"){
   document.documentElement.dataset.platform=platform;
   refreshToolbar=nativeStationToolbar(app);
   refreshToolbar();
  }
  cloudSupported=await Service.cloudSupported();await refreshState();audio.volume=Math.min(1,Math.max(0,Number(state.settings.volume??"0.7")||0));
  source=initialSource(state,stationActive());
  state.settings.source=source;
  registerSongs([...state.cached,...state.imports,...state.history,...state.playlists.flatMap(list=>list.songs),...state.favoriteSongs]);
  cachedSongs=await Service.downloads();
  setServerSongs(source==="local"?[]:await Service.cachedLibrary(source));
  await restorePlayback();
  busy=false;render();refreshPins();
  if(source!=="local")void refreshServer(true);
 }}catch(e){error=errorText(e);}finally{busy=false;render();}
 if(!demo&&platform==="darwin"&&cloudSupported&&state.settings.icloud==="true"){void run(async()=>{await Service.syncCloud();await refreshState();render();});setInterval(()=>{if(document.visibilityState==="visible")void run(async()=>{await Service.syncCloud();await refreshState();});},300000);}
 if(!demo)events.musicFoldersChanged.on(changed=>void run(async()=>{
  if(changed){
   state.imports=await Service.cachedLibrary("local");
   registerSongs(state.imports);
   rebuildLibrary();
   if(view!=="settings")refreshLibraryView();
  }
  if(view==="settings"&&settingsSection==="library")bindLibrary();
  if(view==="settings"&&settingsSection==="servers"&&preferencesDraft)await bindMusicFolders(app,preferencesDraft,updatePreferencesSave,demo,icon,h,run,mountNewIcons);
 }));
 if(!demo)void run(()=>Service.startMusicIndexing());
 if(!demo){syncNowPlaying();events.playbackCommand.on(command=>{
  if(["focus-search","show-settings","shortcuts"].includes(command)&&document.querySelector(".modal-backdrop"))return;
  void run(()=>action(command));
 });events.navigationCommand.on(destination=>void run(()=>navigate(destination)));events.seekCommand.on(position=>seekPosition(position));}
 window.addEventListener("pagehide",savePlayback);
 if(!demo&&state.settings.checkUpdates!=="false")void updates.check(true);

 window.addEventListener("blur",()=>dismissAccountMenu());
 document.addEventListener("pointerdown",event=>{
  if(!(event.target as Element).closest(".account,.window-strip .preferences"))dismissAccountMenu();
 });
 document.addEventListener("visibilitychange",startSpectrum);
 const syncHome=()=>{if(!document.hidden&&libraryDashboard()&&!stationQueue()&&!miniMode)refreshPins();};
 window.addEventListener("focus",syncHome);
 window.addEventListener("focus",()=>checkConnection());
 window.addEventListener("online",()=>checkConnection(true));
 window.addEventListener("offline",()=>checkConnection(true));
 document.addEventListener("visibilitychange",()=>checkConnection());
 window.setInterval(()=>checkConnection(),30000);
 window.setInterval(syncHome,30000);
 document.addEventListener("pointerdown",event=>{
  if(!(event.target as HTMLElement).closest(".track-menu"))closeTrackMenus();
  for(const popup of app.querySelectorAll<HTMLDetailsElement>(".lyrics-info[open]")){
   if(!popup.contains(event.target as Node))popup.open=false;
  }
 });
 // A completed click avoids clearing the drag source on pointerdown.
 app.addEventListener("click",event=>{
  if(event.defaultPrevented||event.button!==0||miniMode||nowPlaying)return;
  const target=event.target;
  if(!(target instanceof Element)||!target.closest(".content,.toolbar,.queue-panel"))return;
  if(target.closest(".song-row,[data-queue-row],[data-folder-id],.artwork-tile,.album-card,.playlist-card-wrap"))return;
  if(target.closest(".table-head,.track-menu,button,a,input,select,textarea,label,summary,[role=button],[contenteditable]"))return;
  dismissTableSelection();
 });
 let saveMiniSize=0;
 window.addEventListener("resize",()=>{
  closeTrackMenus();updateLyrics();
  clearTimeout(saveMiniSize);
  if(!demo&&miniMode&&stationActive())saveMiniSize=window.setTimeout(()=>{
   if(miniMode&&stationActive())rememberMiniSize(miniQueue);
  },200);
 });

 document.addEventListener("keydown",e=>{
  if(e.defaultPrevented||e.isComposing||document.querySelector("dialog[open]"))return;
  const dialog=document.querySelector<HTMLElement>(".modal-backdrop");
  if(dialog){
   if(e.key==="Escape"){e.preventDefault();closeModal();}
   if(e.key==="Tab"){const nodes=[...dialog.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select,textarea,a[href]')].filter(node=>node.getClientRects().length);const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
   return;
  }
  const chord=shortcutChord(e,platform);
  if(!chord&&e.key!=="Escape")return;
  if(chord==="Primary+KeyS"&&view==="settings"&&!queueOpen&&!miniMode&&!nowPlaying){
   e.preventDefault();
   if(!e.repeat)app.querySelector<HTMLButtonElement>(".preferences-save")?.click();
   return;
  }
  if(chord===searchKey||chord===settingsKey){
   e.preventDefault();
   if(!e.repeat)void run(()=>action(chord===searchKey?"focus-search":"show-settings"));
   return;
  }
  if(e.key==="Escape"){
   const info=app.querySelector<HTMLDetailsElement>(".lyrics-info[open]");
   if(info){e.preventDefault();info.open=false;info.querySelector("summary")?.focus();return;}
  }
  if(e.key==="Escape"&&dismissAccountMenu(true)){e.preventDefault();return;}
  if(stationActive()&&e.key==="Escape"){
   const popup=app.querySelector<HTMLDetailsElement>(".station-output[open],details.station-volume[open]");
   if(popup){e.preventDefault();popup.open=false;popup.querySelector("summary")?.focus();return;}
  }
  if(e.key==="Escape"&&document.querySelector(".track-menu[open]")){e.preventDefault();closeTrackMenus(true);return;}
  if(e.key==="Escape"&&view==="settings"&&!nowPlaying&&!miniMode&&!queueOpen&&!e.defaultPrevented){
   e.preventDefault();if(!e.repeat)void run(()=>action("leave-settings"));return;
  }
  const target=e.target instanceof HTMLElement?e.target:document.body;
  const editing=target.matches("input,textarea,select")||target.isContentEditable;
  if(stationQueue()&&!miniMode){
   if(e.key==="Escape"&&app.querySelector(".queue-find:not([hidden])")){
    e.preventDefault();queueFind?.dismiss();return;
   }
   if(!editing&&chord===undoKey&&lastQueueEdit()){
    e.preventDefault();if(!e.repeat)undoQueueEdit();return;
   }
  }
  const interactive=target.closest("button,a,summary,[role=slider],[role=menuitem]");
  if(!editing&&(!interactive||e.metaKey||e.ctrlKey||e.altKey)){
   const shortcut=Object.entries(shortcuts(state.settings,platform)).find(([,key])=>key===chord)?.[0];
   if(shortcut){
    e.preventDefault();
    if(!e.repeat||shortcut.startsWith("volume-")||shortcut.startsWith("seek-"))void run(()=>action(shortcut));
    return;
   }
  }
  if(e.key==="Escape"&&!nowPlaying&&!miniMode&&!e.repeat&&(!editing||target.matches("[data-select]"))&&dismissTableSelection()){
   e.preventDefault();return;
  }
  if(e.key==="Escape"&&stationActive()&&!nowPlaying&&!miniMode&&!e.defaultPrevented&&!app.querySelector("details[open]")&&
   (queueOpen||(!editing&&!queueOpen&&!globalSearch()&&(view==="advanced"||view.startsWith("album:")||view.startsWith("artist:"))&&backStack.length))){
   e.preventDefault();if(!e.repeat)void run(()=>action(stationQueue()?"close-panel":"back"));return;
  }
  if(stationActive()&&chord==="Primary+KeyB"&&(!editing||target.closest(".catalog-search"))){
   const toggle=app.querySelector<HTMLButtonElement>("#toggle-sidebar");
   if(toggle){e.preventDefault();if(!e.repeat)toggle.click();return;}
  }
  if(!editing&&(chord==="Alt+ArrowLeft"||chord==="Primary+BracketLeft"||chord==="Alt+ArrowRight"||chord==="Primary+BracketRight")){
   e.preventDefault();void run(()=>action(chord.endsWith("Left")?"back":"forward"));
  }else if(chord===selectAllKey&&!editing&&!nowPlaying&&!miniMode){
   e.preventDefault();void run(()=>action("select-all"));
  }else if(e.key==="Escape"&&nowPlaying){nowPlaying=false;render();}
 });
}
void start();
