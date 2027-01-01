import {countLabel, t} from "./i18n";
import type {Song,Playlist} from "./mygo";
import {playerIcon,stationGlyph} from "./station-icons";

export const ratings=new Set<number>();
const filterIcon=`<svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" fill="currentColor">
 <path fill-rule="evenodd" d="M1 0h16v3h-1.6L10 9v6l-2-1.6V9L2.6 3H1zm4.2 3L9 7.1 12.8 3z"/>
 <path d="m15.4 6.1 1.3 3.2 3.3.2-2.6 2.2.9 3.4-2.9-1.9-2.9 1.9.9-3.4-2.6-2.2 3.4-.2z"/>
</svg>`;
function ratingChoices(filter:boolean,score=-1){
 return [0,1,2,3,4,5].map(n=>{
  const label=n?countLabel(n,"stars"):t("No rating");
  if(filter)return `<label><input type="checkbox" data-filter-rating="${n}" ${ratings.has(n)?"checked":""}>${label}</label>`;
  return `${n===1?"<hr>":""}<button role="menuitemradio" aria-checked="${score===n}" data-action="selection-rate-${n}"><span class="station-check"></span>${label}</button>`;
 }).join("");
}
type Options={
 favoriteSection?:string;playlistSelected?:boolean;groupLiked?:boolean;trackSelection?:boolean;
 selectionState?:{any:boolean;all:boolean};
 home?:boolean;queueDownloadable?:boolean;random100?:boolean;downloads?:boolean;advanced?:boolean;canUndoQueue?:boolean;queuePage?:boolean;
 nowPlaying:boolean;stationQueueTarget:boolean;stationTarget:boolean;currentStation?:Song; editableStation:boolean; items:Song[]; total:number; playlists:Playlist[]; rating:(id:string)=>number;
 escape:(text:string)=>string; collection:boolean; radio:string; favorites:string[]; playlistsPage:boolean; podcastsPage:boolean;episodes?:boolean;folder:boolean;hasSubfolders?:boolean;folderSelection:boolean;pinLabel:string; queueIndex?:number; queueSize?:number;
};
export function musicActionMenu({home,queuePage,queueDownloadable,groupLiked,trackSelection,favoriteSection,playlistSelected,selectionState,downloads,canUndoQueue,nowPlaying,stationQueueTarget,stationTarget,currentStation,editableStation,items,total,playlists,rating,escape,collection,radio,favorites,playlistsPage,podcastsPage,folder,folderSelection,pinLabel,queueIndex,queueSize=0}:Options):string {
 const active=items.length>0, single=items.length===1, queue=queueIndex!==undefined;
 const score=active&&items.every(song=>rating(song.id)===rating(items[0].id))?rating(items[0].id):-1;
 const command=(name:string,label:string,enabled=active)=>
  `<button role="menuitem" data-action="${name}" ${enabled?"":"disabled"}>${t(label)}</button>`;
 const branch=(label:string,content:string,enabled=active)=>
  `<section class="station-branch"><button role="menuitem" aria-haspopup="menu" aria-expanded="false" ${enabled?"":"disabled"}>${t(label)}</button>
   <div role="menu" aria-label="${escape(t(label))}" class="station-submenu" hidden>${content}</div></section>`;
 const favoriteLabel=(song:Song)=>t(favorites.includes(song.id)?"Remove from favorites":"Add to favorites");
 const savedTracks=trackSelection?new Set(favorites):undefined;
 const saved=groupLiked??(savedTracks&&items.every(song=>savedTracks.has(song.id)));
 const favoriteAction=saved!==undefined?command("selection-favorite",saved?"Remove from favorites":"Add to favorites"):
  single&&(!collection||nowPlaying)&&items[0].profileID!=="radio"?command("selection-favorite",favoriteLabel(items[0])):"";
 const track=single&&!["radio","podcast"].includes(items[0].profileID)?items[0]:undefined;
 const links=track?branch("Go to",
  command("selection-go-song",track.album?"Show song in album":"Show song in library")+
  command("selection-go-album","Go to album",!!track.album)+
  command("selection-go-artist","Go to artist",!!(track.artist||track.albumArtist))):"";
 const info=links+
  (single?command("selection-info","Song information"):"")+
  (!home&&track?command("selection-search","Search information online"):"")+
  (queue&&track&&(track.profileID==="local"||track.libraryPath)?command("selection-folder","Open containing folder"):"")+
  (active&&items.every(s=>s.profileID!=="radio"&&s.profileID!=="podcast")?branch("Rating",ratingChoices(false,score)):"");
 const save=branch("Save to personal playlist",playlists.filter(p=>!p.smart).map(p=>
  `<button role="menuitem" data-playlist-target="${escape(p.id)}" title="${escape(p.name)}">${escape(p.name)}</button>`
 ).join("")+(queue&&stationTarget?command("nas-personal","Audio Station…",true)+"<hr>":"")+command("selection-playlist","New Playlist",active||queueSize>0),active||queueSize>0);
 const downloadable=items.some(s=>!["radio","local","podcast"].includes(s.profileID));
 const download=downloads?(single?command("selection-reveal-download","Show in file manager"):""):
  downloadable?command("selection-download","Download selected song(s)"):"";
 const pin=pinLabel?command(pinLabel==="Unpin"?"unpin-selection":"pin-selection",pinLabel,true):"";
 const saveQueue=queue&&stationQueueTarget?branch("Save playing queue",
  command("save-queue","Local",true)+command("nas-queue-personal","Save to personal playlist",true)+command("nas-queue-shared","Save to group playlist",true),true)
  :command("save-queue","Save playing queue",queueSize>0);
 const folderIndex=folder&&!total&&!ratings.size;
 const favoriteItem=(song:Song,playing:boolean)=>
  `<button role="menuitem" class="station-favorite" data-action="${playing?"favorite-playing":"favorite-station"}">
   <span>${favoriteLabel(song)}<small>${t(playing?"Now playing":"Selected")} · ${escape(song.title)}</small></span></button>`;
 const sections=(...groups:string[])=>groups.filter(Boolean).join("<hr>");
 const playing=queue?"":nowPlaying&&!currentStation?
  `<div class="action-current" title="${escape(items[0].title)}">${t("Now playing")} · ${escape(items[0].title)}</div>`:
  currentStation?favoriteItem(currentStation,true):"";
 const selection=selectionState&&!home?
  (selectionState.all?"":command("select-all","Select all",true))+
  (selectionState.any?command("clear-selection","Clear selection",true):""):"";
 const playbackActions=command("selection-play","Play",true)+
  command("selection-last","Add selections to queue",true)+
  command("selection-next","Add selections next to current",true);
 const addStation=radio==="user-radio"?command("add-station","Add station",true):"";
 const refresh=command("refresh","Refresh",true);

 function commands(){
  if(favoriteSection==="favorites:playlists")return command("playlist-open","Open",playlistSelected)+command("playlist-edit","Edit",playlistSelected);
  if(favoriteSection==="favorites:podcasts"&&!total)return command("search-podcasts","Search podcasts",true);
  if(playlistsPage)return command("new-smart-playlist","New smart playlist",true)+command("import-playlist","Import playlist",true);
  if(podcastsPage)return command("search-podcasts","Search podcasts",true)+refresh;
  if(radio){
   const favorite=single&&items[0].id!==currentStation?.id?favoriteItem(items[0],false):"";
   if(radio==="favorites:radio")return active?command("selection-play","Play")+favorite+(single?command("selection-info","Song information"):""):"";
   if(!active)return addStation+refresh;
   const manage=editableStation?command("edit-station","Edit")+command("remove-station","Remove"):
    single?command("copy-station","Save to user-defined radio"):addStation;
   return sections(playbackActions,favorite+save,manage,refresh);
  }
  if(folderSelection)return sections(playbackActions,pin);
  if(folderIndex)return sections(pin,refresh);
  if(queue){
   const undo=canUndoQueue?command("queue-undo","Undo",true):"";
   if(!queueSize)return undo;
   const manage=command("queue-find","Find in queue",true)+undo;
   const whole=saveQueue+(queueDownloadable?command("download-queue","Download playlist",true):"")+
    (queuePage?"":command("clear-queue","Remove all",true));
   if(nowPlaying||!active)return sections(manage,whole);
   const move=(queueIndex>0?command("selection-up","Up"):"")+
    (queueIndex<queueSize-1?command("selection-down","Down"):"");
   return sections(
    command("selection-play","Play")+move+command("selection-remove","Remove"),
    (items[0].profileID==="radio"?favoriteItem(items[0],false):favoriteAction)+info+pin,
    save+(stationTarget?command("nas-shared","Save to group playlist"):"")+download,
    manage,whole
   );
  }
  if(!active)return pin;
  if(home&&nowPlaying)return currentStation?"":sections(favoriteAction,links+command("selection-info","Song information"),pin);
  return sections(playbackActions+favoriteAction,groupLiked!==undefined||collection&&!nowPlaying?"":info,save+download,pin);
 }
 const content=sections(selection,playing,commands());
 return `<details class="track-menu action-menu" ${content?"":favoriteSection?'inert aria-disabled="true"':"hidden"}>
   <summary aria-haspopup="menu">${t("Action")}</summary>
   <div role="menu">${content}</div>
  </details>`;
}

export function musicActions(options:Options):string {
 const {random100,total,queueIndex,playlistsPage,folder,radio,collection,escape}=options;
 if(options.favoriteSection){
  const playlist=options.favoriteSection==="favorites:playlists";
  return `<div class="music-actions">
   <button class="button primary" data-action="${playlist?"playlist-play":"play-all"}" ${total?"":"disabled"}>${playerIcon("play")}<span>${t("Play")}</span></button>
   ${musicActionMenu(options)}</div>`;
 }
 const queue=queueIndex!==undefined, folderIndex=folder&&!total&&!ratings.size;
 const canPlay=total||options.hasSubfolders;
 const filterTitle=escape(t("Filter by rating"));
 return `<div class="music-actions">
  ${playlistsPage?`<button class="button primary" data-action="playlist-play" disabled>${playerIcon("play")}<span>${t("Play")}</span></button>
   <button class="button" data-action="new-playlist">${stationGlyph("plus")}<span>${t("Create")}</span></button>
   <button class="button" data-action="playlist-edit" disabled>${stationGlyph("pencil")}<span>${t("Edit")}</span></button>`:""}
  ${queue||radio||playlistsPage||options.podcastsPage||folderIndex&&!canPlay?"":`<button class="button primary" data-action="play-all" ${canPlay?"":"disabled"}>${playerIcon("play")}<span>${t("Play all")}</span></button>
  ${options.episodes?"":random100?`<button class="button" data-action="regenerate-random" title="${escape(t("Regenerate"))}">${stationGlyph("regenerate")}<span>${t("Regenerate")}</span></button>`:
   `<button class="button" data-action="shuffle-all" ${canPlay?"":"disabled"}>${playerIcon("shuffle")}<span>${t("Shuffle")}</span></button>`}`}
  ${random100||options.episodes||queue||radio||options.advanced||collection||playlistsPage||options.podcastsPage||folderIndex?"":`<details class="track-menu rating-filter ${ratings.size?"filtered":""}">
   <summary title="${filterTitle}" aria-label="${filterTitle}">${filterIcon}</summary>
   <div>${ratingChoices(true)}</div>
  </details>`}
  ${options.downloads?`<button class="button" data-action="open-download-folder">${t("Open folder")}</button>`:""}
  ${options.queuePage?`<button class="button" data-action="clear-queue" ${options.queueSize?"":"disabled"}>${t("Clear queue")}</button>`:""}
  ${musicActionMenu(options)}
 </div>`;
}

export function bindRatingFilter(root:HTMLElement, refresh:()=>void){
 root.querySelectorAll<HTMLInputElement>("[data-filter-rating]").forEach(input=>input.onchange=()=>{
  const n=Number(input.dataset.filterRating);
  if(input.checked)ratings.add(n);else ratings.delete(n);
  refresh();
  const menu=root.querySelector<HTMLDetailsElement>(".rating-filter");
  if(menu){
   menu.open=true;
   menu.querySelector<HTMLInputElement>(`[data-filter-rating="${n}"]`)?.focus({preventScroll:true});
  }
 });
}

// Flyouts share an edge with their parent so the pointer never crosses a gap.
export function bindFlyouts(menu:HTMLElement){
 const details=menu instanceof HTMLDetailsElement?menu:null;
 const popup=details?details.querySelector<HTMLElement>(":scope > div")!:menu;
 let current:HTMLElement|undefined;
 function hide(){
  if(!current)return;
  current.querySelector("button")!.setAttribute("aria-expanded","false");
  current.querySelector<HTMLElement>(".station-submenu")!.hidden=true;
  current=undefined;
 }
 function show(branch:HTMLElement){
  if(current===branch)return;
  hide();
  const trigger=branch.querySelector("button")!;
  if(trigger.disabled)return;
  current=branch;
  trigger.setAttribute("aria-expanded","true");
  const sub=branch.querySelector<HTMLElement>(".station-submenu")!;
  sub.hidden=false;
  const r=branch.getBoundingClientRect();
  const left=r.right+sub.offsetWidth<=innerWidth-6?r.right:r.left-sub.offsetWidth;
  sub.style.left=`${Math.max(4,left)}px`;
  sub.style.top=`${Math.max(4,Math.min(r.top,innerHeight-4-sub.offsetHeight))}px`;
 }
 for(const item of popup.children){
  if(!(item instanceof HTMLElement))continue;
  const branch=item.classList.contains("station-branch");
  item.onpointerenter=()=>branch?show(item):hide();
  if(branch)item.querySelector("button")!.onclick=()=>show(item);
 }
 details?.addEventListener("toggle",()=>{if(!details.open)hide();});
 menu.addEventListener("keydown",event=>{
  const target=event.target as HTMLElement;
  const sub=target.closest<HTMLElement>(".station-submenu");
  const parent=target.closest<HTMLElement>(".station-branch");
  const key=event.key;
  if((key==="Escape"||key==="ArrowLeft")&&current){
   const trigger=current.querySelector("button")!;
   hide();trigger.focus();
  }else if(key==="ArrowRight"&&parent&&!sub){
   show(parent);
   parent.querySelector<HTMLElement>(".station-submenu button:enabled")?.focus();
  }else if(["ArrowDown","ArrowUp","Home","End"].includes(key)){
   const items=Array.from((sub||popup).querySelectorAll<HTMLElement>(":scope > button:enabled,:scope > section > button:enabled,:scope > label input"));
   if(!items.length)return;
   if(details)details.open=true;
   if(!sub)hide();
   const i=items.indexOf(target);
   const next=key==="Home"?0:key==="End"?items.length-1:key==="ArrowDown"?(i+1)%items.length:i<=0?items.length-1:i-1;
   items[next].focus();
  }else return;
  event.preventDefault();event.stopPropagation();
 });
 return hide;
}
