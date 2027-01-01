import {countLabel, t} from "./i18n";
import type {Song,Playlist} from "./mygo";
import {searchKey,selectAllKey,shortcutLabel,undoKey} from "./shortcuts";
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
const actionKeys:Record<string,string>={
 "select-all":selectAllKey,"clear-selection":"Escape","queue-find":searchKey,"queue-undo":undoKey
};
type Options={
 platform:string;manualStations:boolean;localOnly:boolean;
 favoriteSection?:string;playlistSelected?:boolean;groupLiked?:boolean;trackSelection?:boolean;
 selectionState?:{any:boolean;all:boolean};
 home?:boolean;queueDownloadable?:boolean;random100?:boolean;downloads?:boolean;advanced?:boolean;canUndoQueue?:boolean;queuePage?:boolean;
 stationQueueTarget:boolean;queueHasStation:boolean;stationTarget:boolean; editableStation:boolean; items:Song[]; total:number; playlists:Playlist[]; rating:(id:string)=>number;
 escape:(text:string)=>string; collection:boolean; radio:string; favorites:string[]; playlistsPage:boolean; podcastsPage:boolean;episodes?:boolean;folder:boolean;hasSubfolders?:boolean;folderSelection:boolean;pinLabel:string; queueIndex?:number; queueSize?:number;
};
export function musicActionMenu({platform,manualStations,localOnly,episodes,home,queuePage,queueDownloadable,groupLiked,trackSelection,favoriteSection,playlistSelected,selectionState,downloads,canUndoQueue,stationQueueTarget,queueHasStation,stationTarget,editableStation,items,total,playlists,rating,escape,collection,radio,favorites,playlistsPage,podcastsPage,folder,folderSelection,pinLabel,queueIndex,queueSize=0}:Options):string {
 const active=items.length>0, single=items.length===1, queue=queueIndex!==undefined;
 const score=active&&items.every(song=>rating(song.id)===rating(items[0].id))?rating(items[0].id):-1;
 const command=(name:string,label:string,enabled=active)=>{
  const chord=actionKeys[name];
  const hint=chord==="Escape"?"Esc":chord?shortcutLabel(chord,platform).replace("⌘ ","⌘"):"";
  return `<button role="menuitem" data-action="${name}"${hint?` data-shortcut-label="${hint}"`:""}${enabled?"":" disabled"}>${t(label)}</button>`;
 };
 const branch=(label:string,content:string,enabled=active)=>
  `<section class="station-branch"><button role="menuitem" aria-haspopup="menu" aria-expanded="false" ${enabled?"":"disabled"}>${t(label)}</button>
   <div role="menu" aria-label="${escape(t(label))}" class="station-submenu" hidden>${enabled?content:""}</div></section>`;
 const favoriteLabel=(song:Song)=>t(favorites.includes(song.id)?"Remove from favorites":"Add to favorites");
 const grouped=collection||groupLiked!==undefined;
 const podcast=episodes||favoriteSection==="favorites:podcasts";
 const savedTracks=trackSelection?new Set(favorites):undefined;
 const saved=groupLiked??(savedTracks?items.every(song=>savedTracks.has(song.id)):single&&favorites.includes(items[0].id));
 const canFavorite=groupLiked!==undefined||trackSelection||single&&!collection&&items[0].profileID!=="radio";
 const favoriteAction=command("selection-favorite",saved?"Remove from favorites":"Add to favorites",canFavorite);
 const track=single&&!["radio","podcast"].includes(items[0].profileID)?items[0]:undefined;
 const links=branch("Go to",
  command("selection-go-song",track?.album?"Show song in album":"Show song in library",!!track)+
  command("selection-go-album","Go to album",!!track?.album)+
  command("selection-go-artist","Go to artist",!!(track?.artist||track?.albumArtist)),!!track);
 const info=(podcast?"":links)+command("selection-info","Song information",single)+
  (home||podcast?"":command("selection-search","Search information online",!!track))+
  (queue?command("selection-folder","Open containing folder",!!track&&(track.profileID==="local"||!!track.libraryPath)):"")+
  (podcast?"":branch("Rating",ratingChoices(false,score),active&&items.every(s=>s.profileID!=="radio"&&s.profileID!=="podcast")));
 const save=branch("Save to personal playlist",playlists.filter(p=>!p.smart).map(p=>
  `<button role="menuitem" data-playlist-target="${escape(p.id)}" title="${escape(p.name)}">${escape(p.name)}</button>`
 ).join("")+(queue&&stationTarget?command("nas-personal","Audio Station…",true)+"<hr>":"")+command("selection-playlist","New Playlist"));
 const downloadable=items.some(s=>!["radio","local","podcast"].includes(s.profileID));
 const download=downloads?command("selection-reveal-download","Show in file manager",single):
  localOnly||podcast?"":command("selection-download","Download selected song(s)",downloadable);
 const pin=command(pinLabel==="Unpin"?"unpin-selection":"pin-selection",pinLabel||"Pin to My Pins",!!pinLabel);
 const saveQueue=queue&&stationQueueTarget?branch("Save playing queue",
  command("save-queue","Local",true)+command("nas-queue-personal","Save to personal playlist",true)+command("nas-queue-shared","Save to group playlist",true),true)
  :command("save-queue","Save playing queue",queueSize>0);
 const folderIndex=folder&&!total&&!ratings.size;
 const favoriteItem=(song?:Song)=>song?
  `<button role="menuitem" class="station-favorite" data-action="favorite-station">
   <span>${favoriteLabel(song)}<small>${t("Selected")} · ${escape(song.title)}</small></span></button>`:command("favorite-station","Add to favorites",false);
 const sections=(...groups:string[])=>groups.filter(Boolean).join("<hr>");
 const selection=selectionState&&!home?
  command("select-all","Select all",!selectionState.all)+
  command("clear-selection","Clear selection",selectionState.any):"";
 const canPlay=active||folderSelection;
 const playbackActions=command("selection-play","Play",canPlay)+
  command("selection-last","Add selections to queue",canPlay)+
  command("selection-next","Add selections next to current",canPlay);
 const addStation=radio==="user-radio"?command("add-station","Add station",true):"";
 const refresh=command("refresh","Refresh",true);

 function commands(){
  if(favoriteSection==="favorites:playlists")return command("playlist-open","Open",playlistSelected)+command("playlist-edit","Edit",playlistSelected);
  if(favoriteSection==="favorites:podcasts"&&!total)return command("search-podcasts","Search podcasts",true);
  if(playlistsPage)return command("new-smart-playlist","New smart playlist",true)+command("import-playlist","Import playlist",true);
  if(podcastsPage)return command("search-podcasts","Search podcasts",true)+refresh;
  if(radio){
   const favorite=favoriteItem(single?items[0]:undefined);
   if(radio==="favorites:radio")return command("selection-play","Play")+favorite+command("selection-info","Song information",single);
   const manage=manualStations?command("edit-station","Edit",editableStation)+command("remove-station","Remove",editableStation):
    command("copy-station","Save to user-defined radio",single);
   return sections(playbackActions,favorite+save,addStation+manage,refresh);
  }
  if(folderIndex)return sections(playbackActions,pin,refresh);
  if(queue){
   const manage=command("queue-find","Find in queue",queueSize>0)+command("queue-undo","Undo",!!canUndoQueue);
   const whole=saveQueue+command("download-queue","Download playlist",!!queueDownloadable)+
    (queuePage?"":command("clear-queue","Remove all",queueSize>0));
   const move=command("selection-up","Up",active&&queueIndex>0)+
    command("selection-down","Down",active&&queueIndex<queueSize-1);
   return sections(
    command("selection-play","Play")+move+command("selection-remove","Remove"),
    (items[0]?.profileID==="radio"?favoriteItem(items[0]):favoriteAction)+info+pin,
    save+(queueHasStation?command("nas-shared","Save to group playlist",stationTarget):"")+download,
    manage,whole
   );
  }
  if(home&&!active)return "";
  return sections(playbackActions+favoriteAction,grouped?"":info,save+download,pin);
 }
 const content=sections(selection,commands());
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
