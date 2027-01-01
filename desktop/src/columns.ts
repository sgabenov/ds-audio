import { t } from "./i18n";
import { trackSpeaker } from "./station-icons";

export const fields = {
  title:"Title", album:"Album", artist:"Artist", albumArtist:"Album Artist",
  composer:"Composer", genre:"Genre", duration:"Duration", year:"Year",
  discNumber:"Disc", trackNumber:"Track", rating:"Rating", profileID:"Source",
};
type TrackField = keyof typeof fields;
export type Field = TrackField | "codec" | "bitrate";
const defaults: TrackField[] = ["title","album","artist","duration","year","trackNumber","rating"];
const sizing: Record<TrackField,[number,number]> = {
  title:[128,3], album:[112,2], artist:[108,2], albumArtist:[112,2], composer:[112,2],
  genre:[94,1], duration:[84,0], year:[62,0], discNumber:[58,0], trackNumber:[44,0],
  profileID:[100,0], rating:[136,0], // Five 24px targets and 8px padding on either side.
};
type Leading = {playback:boolean;index:boolean};
type Layout<K extends string> = {sourceExplicit?:boolean;tracks?:Leading;folders?:Leading;leading?:Record<string,Leading>;order:K[]; visible:K[]; widths:Partial<Record<K,number>>};
type Sizing = [number,number];

// Each kind of list owns its preferences. Repeated sections can share a layout.
export function columnSet<K extends string>(kind:string,labels:Record<K,string>,initial:K[],sizes:Record<K,Sizing>) {
 const queue=kind==="queue";
 const songList=kind==="track"||kind==="episodes"||kind==="favorite-episodes"||queue;
 const keys=Object.keys(labels) as K[];
 const previousKey=`dsaudio.${kind}Columns.v1`;
 const storageKey=kind==="track"?"dsaudio.trackColumns.v2":previousKey;
 const selector=`.track-list[data-columns="${kind}"]`;
 function defaultLayout():Layout<K> { return {order:queue?[...initial,...keys.filter(key=>!initial.includes(key))]:[...keys],visible:[...initial],widths:{}}; }
 function readLayout():Layout<K> {
   try {
     const current=localStorage.getItem(storageKey);
     const migrate=kind==="track"&&current===null;
     const saved:Layout<K>=JSON.parse((migrate?localStorage.getItem(previousKey):current)||"null");
     if(kind==="track"&&saved){
       // Retire Codec without dropping the user's column order or widths.
       saved.order=saved.order.filter(k=>k!=="codec");
       saved.visible=saved.visible.filter(k=>k!=="codec");
     }
     if (saved && Array.isArray(saved.visible) && saved.visible.length && saved.visible.every(k=>keys.includes(k)) &&
        Array.isArray(saved.order) && saved.order.every(k=>keys.includes(k)) &&
        new Set(saved.order).size===saved.order.length && saved.widths && typeof saved.widths==="object") {
       saved.order.push(...keys.filter(k=>!saved.order.includes(k)));
       // Old layouts could show only the unlabeled heart. Allow hiding Rating again after upgrading.
       if(migrate){
         const rating=keys.find(k=>k==="rating");
         if(rating&&!saved.visible.includes(rating)){
           saved.visible.push(rating);
           delete saved.widths[rating];
         }
         localStorage.setItem(storageKey,JSON.stringify(saved));
       }
       return saved;
     }
   } catch { /* Invalid preferences revert to the standard layout. */ }
   return defaultLayout();
 }
 let layout=readLayout();
 // Respect an explicit choice even when a server goes offline or imports change.
 function showSource(show:boolean){
   const key=keys.find(k=>k==="profileID");
   if(!key||layout.sourceExplicit||layout.visible.includes(key)===show)return;
   if(show)layout.visible.push(key);
   else if(layout.visible.length>1)layout.visible=layout.visible.filter(k=>k!==key);
 }
 function columns() { return layout.order.filter(k=>layout.visible.includes(k)); }
 function clamp(key:K,width:number){
   const min=songList&&key==="rating"?sizes[key][0]:30;
   return Math.max(min,Math.min(1600,Math.round(width)));
 }
 const trackList=songList||kind.startsWith("statistics")||["radio","favorite-radio","shoutcast"].includes(kind);
 function leading(scope:string):Leading{
   if(!scope)return {playback:false,index:false};
   // Previously all track lists shared the All Music switches.
   const previous=scope==="songs"?layout.tracks:scope==="folders"?layout.folders:undefined;
   return layout.leading?.[scope]??previous??{playback:true,index:queue||scope==="songs"};
 }
 function grid(scope:string) {
   const visible=columns();
   // Fit even the full metadata set in the minimum desktop window.
   const compact=songList&&visible.length>=10;
   const widths=visible.map(k=>{
     const [min,weight]=sizes[k],width=layout.widths[k];
     // Shrink text fields first. A saved width is the preferred size, not a hard minimum.
     const floor=k==="rating"?136:k==="title"?(compact?76:88):compact?38:weight?52:44;
     if(width && Number.isFinite(width)){
       const preferred=clamp(k,width);
       return `minmax(${Math.min(floor,preferred)}px,${preferred}px)`;
     }
     if(k==="rating")return `${min}px`;
     if(kind.startsWith("statistics")&&(k==="playCount"||k==="lastPlayed")){
       // Allow for translated labels, the sort arrow and cell padding.
       const labelWidth=t(labels[k]).length*8+42;
       return weight?`minmax(${labelWidth}px,${weight}fr)`:`${Math.max(min,labelWidth)}px`;
     }
     return weight?`minmax(${floor}px,${weight}fr)`:`minmax(${floor}px,${min}px)`;
   });
   const {playback,index}=leading(scope);
   const start=(queue?"28px ":"")+(playback?"34px ":"")+(index?"var(--index-width,32px) ":"");
   return start+(trackList?"":"42px ")+widths.join(" ")+(trackList?" var(--song-actions-width,70px)":" var(--catalog-actions,36px)");
 }
 function header(sort:string,descending:boolean,scope:string) {
   const flags=leading(scope);
   const start=(queue?'<span aria-hidden="true"></span>':"")+(flags.playback?`<span class="station-control-slot">${trackSpeaker}</span>`:"")+
     (flags.index?'<span class="station-index">#</span>':"")+(trackList?"":"<span></span>");
   const switches=scope&&(songList||!trackList)?([["playback","Playback indicator"],["index","Row number"]] as const).map(([key,label])=>
     `<div class="column-option"><label><input type="checkbox" data-leading="${key}" ${flags[key]?"checked":""}>${t(label)}</label></div>`
   ).join("")+"<hr>":"";
   const headings=columns().map(k=>{
     const label=t(k==="trackNumber"?"Track number":labels[k]);
     return `<div class="column" role="columnheader" aria-sort="${sort===k?(descending?"descending":"ascending"):"none"}" data-field="${k}">
       <button type="button" title="${label}" aria-label="${label}" data-sort="${k}">${k==="trackNumber"?"№":label}</button>
       <span class="resize-column" role="separator" aria-orientation="vertical" aria-label="${label}" tabindex="0"></span>
     </div>`;
   }).join("");
   return `<div class="song-row table-header">${start}${headings}<details class="track-menu column-menu"><summary title="${t("Columns")}" aria-label="${t("Columns")}"></summary><div>
   ${switches}${layout.order.map(key=>`<div class="column-option"><label><input type="checkbox" data-column="${key}" ${layout.visible.includes(key)?"checked":""} ${layout.visible.length===1&&layout.visible[0]===key?"disabled":""}>${t(labels[key])}</label></div>`).join("")}
   </div></details></div>`;
 }
 function move(from:K,to:K,after:boolean) {
   layout.order.splice(layout.order.indexOf(from),1);
   layout.order.splice(layout.order.indexOf(to)+Number(after),0,from);
 }
 function bind(render:()=>void,sort?:(key:K)=>void) {
  document.querySelectorAll<HTMLElement>(selector).forEach((table,index)=>{
   const scope=table.dataset.columnScope||"";
   const scroller=table.querySelector<HTMLElement>(".table-scroll")||table;
   const menu=table.querySelector<HTMLDetailsElement>(".column-menu")!;
   table.querySelector<HTMLElement>(".table-header")!.oncontextmenu=event=>{
    event.preventDefault();menu.open=true;
   };
   const save=(open=false)=>{
     localStorage.setItem(storageKey,JSON.stringify(layout));
     const left=scroller.scrollLeft;
     const popup=menu.querySelector("div")!;
     const scroll=popup.scrollTop;
     const focus=Array.from(popup.querySelectorAll("input,button")).indexOf(document.activeElement as HTMLElement);
     render();
     const next=document.querySelectorAll<HTMLElement>(selector)[index];
     if(!next)return;
     (next.querySelector<HTMLElement>(".table-scroll")||next).scrollLeft=left;
     if(open){
       const updated=next.querySelector<HTMLDetailsElement>(".column-menu")!;
       updated.open=true;
       updated.querySelector<HTMLElement>("div")!.scrollTop=scroll;
       updated.querySelectorAll<HTMLElement>("input,button")[focus]?.focus({preventScroll:true});
     }
   };
   table.querySelectorAll<HTMLInputElement>("[data-leading]").forEach(box=>{
     box.onchange=()=>{
       layout.leading??={};
       layout.leading[scope]={...leading(scope),[box.dataset.leading!]:box.checked};
       save(true);
     };
   });
   table.querySelectorAll<HTMLInputElement>("[data-column]").forEach(box=>{
     const key=box.dataset.column as K;
     box.onchange=()=>{
       if(key==="profileID")layout.sourceExplicit=true;
       layout.visible=box.checked?[...layout.visible,key]:layout.visible.filter(k=>k!==key);
       save(true);
     };
   });
   const heads=[...table.querySelectorAll<HTMLElement>(".column")];
   heads.forEach(head=>{
     const key=head.dataset.field as K, grip=head.querySelector<HTMLElement>(".resize-column")!;
     const label=head.querySelector<HTMLButtonElement>("button")!;
     const resize=(width:number)=>{
       layout.widths[key]=clamp(key,width);
       table.style.setProperty("--columns",grid(scope));
       localStorage.setItem(storageKey,JSON.stringify(layout));
     };
     grip.ondblclick=()=>{delete layout.widths[key];save();};
     grip.onkeydown=e=>{
       if(!["ArrowLeft","ArrowRight"].includes(e.key))return;
       e.preventDefault();resize(head.offsetWidth+(e.key==="ArrowLeft"?-12:12));
     };
     label.onkeydown=e=>{
       if(e.altKey&&e.key==="Home"){
         e.preventDefault();layout=defaultLayout();save();return;
       }
       if(!e.altKey||!["ArrowLeft","ArrowRight"].includes(e.key))return;
       e.preventDefault();
       const right=e.key==="ArrowRight", other=heads[heads.indexOf(head)+(right?1:-1)];
       if(!other)return;
       move(key,other.dataset.field as K,right);save();
       document.querySelectorAll<HTMLElement>(selector)[index]?.querySelector<HTMLElement>(`[data-sort="${key}"]`)?.focus();
     };
     let dragged=false;
     label.onclick=e=>{if(!dragged||!e.detail)sort?.(key);dragged=false;};
     head.onpointerdown=e=>{
       if(e.button!==0||!e.isPrimary)return;
       const resizing=e.target===grip, start=e.clientX, rect=head.getBoundingClientRect();
       const target=resizing?grip:label;
       dragged=false;
       target.setPointerCapture(e.pointerId);
       const marker=document.createElement("div");
       marker.className=resizing?"column-guide":"column-insert";
       const ghost=document.createElement("div");
       ghost.className="column-ghost";
       ghost.textContent=t(labels[key]);
       let destination:HTMLElement|undefined, after=false, newWidth=rect.width;
       const finish=(commit:boolean)=>{
         target.onpointerup=target.onpointercancel=target.onlostpointercapture=target.onpointermove=null;
         document.removeEventListener("keydown",cancel,true);
         window.removeEventListener("blur",abort);
         marker.remove();ghost.remove();
         if(target.hasPointerCapture(e.pointerId))target.releasePointerCapture(e.pointerId);
         if(!commit||!dragged)return;
         if(resizing)resize(newWidth);
         else if(destination){move(key,destination.dataset.field as K,after);save();}
       };
       const abort=()=>finish(false);
       const cancel=(key:KeyboardEvent)=>{if(key.key==="Escape"){key.stopPropagation();abort();}};
       document.addEventListener("keydown",cancel,true);
       window.addEventListener("blur",abort);
       target.onpointermove=event=>{
         const delta=event.clientX-start;
         if(!dragged){
           if(Math.abs(delta)<4)return;
           dragged=true;
           document.body.append(marker);
           marker.style.top=rect.top+"px";
           const bottom=(table.closest(".content")??table).getBoundingClientRect().bottom;
           marker.style.height=(resizing?Math.min(table.getBoundingClientRect().bottom,bottom)-rect.top:rect.height)+"px";
           if(!resizing)document.body.append(ghost);
         }
         if(resizing){
           newWidth=clamp(key,rect.width+delta);
           marker.style.left=rect.left+newWidth+"px";
           return;
         }
         const x=event.clientX,y=event.clientY;
         ghost.style.left=x+12+"px";ghost.style.top=y+12+"px";
         const bounds=table.getBoundingClientRect();
         if(x<bounds.left+20)scroller.scrollLeft-=16;
         if(x>bounds.right-20)scroller.scrollLeft+=16;
         // Use the nearest header boundary, excluding either edge of the source.
         const slot=heads.findIndex(el=>x<el.getBoundingClientRect().left+el.offsetWidth/2);
         const at=slot<0?heads.length:slot;
         const here=heads.indexOf(head);
         after=at>here;
         const valid=at!==here&&at!==here+1&&y>=rect.top-8&&y<=rect.bottom+8&&x>=bounds.left&&x<=bounds.right;
         destination=valid?heads[at-Number(after)]:undefined;
         marker.hidden=!destination;
         ghost.classList.toggle("allowed",!!destination);
         if(destination)marker.style.left=destination.getBoundingClientRect()[after?"right":"left"]+"px";
       };
       target.onpointerup=()=>finish(true);
       target.onpointercancel=target.onlostpointercapture=abort;
     };
   });
  });
 }
 return {kind,columns,leading,grid,header,bind,showSource};
}
export const trackColumns=columnSet("track",fields,defaults,sizing);
export const queueColumns=columnSet("queue",fields,["title","artist","album","duration"],sizing);

const statSizes={playCount:[160,1.6],lastPlayed:[138,0],tracks:[98,0],albums:[90,0]} satisfies Record<string,Sizing>;
export const artistStatsColumns=columnSet("statistics-artists",
 {playCount:"Play count",artist:"Artist",tracks:"Tracks",albums:"Albums",lastPlayed:"Last play"},
 ["playCount","artist","tracks","albums","lastPlayed"],{...statSizes,artist:sizing.title});
export const albumStatsColumns=columnSet("statistics-albums",
 {playCount:"Play count",album:"Album",artist:"Artist",tracks:"Tracks",lastPlayed:"Last play"},
 ["playCount","album","artist","tracks","lastPlayed"],{...statSizes,album:sizing.title,artist:sizing.artist});
export const statsColumns=columnSet("statistics",
 {playCount:"Play count",title:"Title",artist:"Artist",album:"Album",lastPlayed:"Last play"},
 ["playCount","title","artist","album","lastPlayed"],
 {...statSizes,title:sizing.title,artist:sizing.artist,album:sizing.album});

export const episodeColumns=columnSet("episodes",
 {title:"Title",publishedAt:"Date",duration:"Duration"},
 ["title","publishedAt","duration"],{title:[180,3],publishedAt:[130,0],duration:[96,0]});

export const favoriteEpisodeColumns=columnSet<"title"|"album"|"artist"|"publishedAt"|"duration">("favorite-episodes",
 {title:"Title",album:"Podcast",artist:"Author",publishedAt:"Date",duration:"Duration"},
 ["title","album","publishedAt","duration"],
 {title:[180,3],album:[140,2],artist:[120,1],publishedAt:[130,0],duration:[96,0]});

export const radioColumns=columnSet("radio",
 {title:"Station",artist:"Country / Info",genre:"Tags",codec:"Format"},
 ["title","artist","genre","codec"],{title:[155,3],artist:[130,1],genre:[100,1],codec:[146,0]});

export const favoriteRadioColumns=columnSet("favorite-radio",
 {title:"Station",artist:"Country",genre:"Genre",codec:"Codec",bitrate:"Bitrate"},
 ["title","artist","genre","codec","bitrate"],
 {title:[155,3],artist:[110,2],genre:[100,2],codec:[84,1],bitrate:[98,1]});

export const shoutColumns=columnSet<"title"|"artist"|"genre"|"codec">("shoutcast",
 {title:"Name",artist:"Description",genre:"Genre",codec:"Format"},
 ["title","artist"],{title:[155,1],artist:[130,1],genre:[100,1],codec:[146,0]});
