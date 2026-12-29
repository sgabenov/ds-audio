import type {Song} from "./mygo";

export const trackFields={
 title:"Track title",artist:"Artist",album:"Album",year:"Year",genre:"Genre",composer:"Composer",
 albumArtist:"Album Artist",trackNumber:"Track number",discNumber:"Disc number",duration:"Duration",bpm:"BPM"
};
export const trackIcons={none:"No icon",music:"Music",mic:"Microphone",user:"Artist",disc:"Album",calendar:"Year",hash:"Number",heart:"Heart"};
export const separators={" — ":"—"," · ":"·"," / ":"/"," | ":"|"," ":"Space",", ":",","":"None"};
export const frames={"":"Plain","()":"( )","[]":"[ ]"};
export const presets={standard:"Standard",icons:"With icons",compact:"Compact",album:"Album first"};
export type Field=keyof typeof trackFields;
export type Part={field:Field;icon:keyof typeof trackIcons;before:keyof typeof separators;frame:keyof typeof frames};
export type Layout=[Part[],Part[]];

export function part(field:Field,icon:Part["icon"]="none"):Part {
 return {field,icon,before:field==="year"?" ":" — ",frame:field==="year"?"()":""};
}
export function preset(name:keyof typeof presets):Layout {
 const artist=part("artist",name==="icons"?"mic":"none"),album=part("album",name==="icons"?"disc":"none");
 return [[part("title")],name==="compact"?[artist]:name==="album"?[album,part("year"),artist]:[artist,album,part("year")]];
}

function known(map:object,key:unknown){
 return typeof key==="string"&&Object.hasOwn(map,key);
}
function validRow(row:unknown):row is Part[]{
 return Array.isArray(row)&&row.length<=Object.keys(trackFields).length&&row.every(p=>
  p&&known(trackFields,p.field)&&known(trackIcons,p.icon)&&known(separators,p.before)&&known(frames,p.frame)
 )&&new Set(row.map(p=>p.field)).size===row.length;
}

// The serialized preference is shared across skins. Parse once, including for virtual queue rows.
let cachedKey:string|undefined,cachedLayout:Layout;
export function trackLayout(settings:Record<string,string>):Layout {
 const key=settings.trackDisplay||(settings.showAlbumYear==="false"?"no-year":"standard");
 if(key===cachedKey)return cachedLayout;
 cachedKey=key;
 cachedLayout=preset("standard");
 if(key==="no-year")cachedLayout[1].pop();
 else if(key!=="standard"){
  try{
   const rows=JSON.parse(key);
   if(Array.isArray(rows)&&rows.length===2&&rows.every(validRow)&&rows[0].length)cachedLayout=[rows[0],rows[1]];
  }catch{/* Fall back to Standard for incompatible preferences. */}
 }
 return cachedLayout;
}

export function duration(seconds:number):string {
 if(!Number.isFinite(seconds)||seconds<0)return "0:00";
 return `${Math.floor(seconds/60)}:${Math.floor(seconds%60).toString().padStart(2,"0")}`;
}

type Metadata=Partial<Song>;
function value(song:Metadata,key:Field):string{
 if(key==="artist")return song.artist?.trim()||song.albumArtist?.trim()||"";
 const raw=song[key];
 if(typeof raw==="number")return raw>0?(key==="duration"?duration(raw):String(raw)):"";
 return raw?.trim()||"";
}

// Dedicated metadata and notification fields keep their own semantics.
export function trackCaption(song:Metadata|undefined,settings:Record<string,string>){
 const artist=value(song||{},"artist"),album=value(song||{},"album");
 const year=album&&trackLayout(settings).some(row=>row.some(p=>p.field==="year"))?value(song||{},"year"):"";
 const release=year?`${album} (${year})`:album;
 return {artist,album,release,year,text:[artist,release].filter(Boolean).join(" — ")};
}

type Escape=(text:string)=>string;
type Link=(field:Field,html:string,text:string)=>string;
export function trackLines(song:Metadata|undefined,layout:Layout,h:Escape,icon:(name:string)=>string,link?:Link) {
 const rows=layout.map(row=>{
  let text="",html="";
  for(const p of row){
   const raw=song&&value(song,p.field);
   if(!raw)continue;
   const separator=text?p.before:"";
   const label=(p.frame[0]||"")+raw+(p.frame[1]||"");
   const field=(p.icon==="none"?"":icon(p.icon))+h(label);
   text+=separator+label;
   html+=h(separator)+(link?link(p.field,field,label):field);
  }
  return {text,html};
 }).filter(row=>row.text);
 if(!rows.length&&song?.title)rows.push({text:song.title,html:h(song.title)});
 const [first={text:"",html:""},second={text:"",html:""}]=rows;
 return {first,second,tooltip:h(rows.map(row=>row.text).join(" — "))};
}

export function playerMetadata(song:Song,settings:Record<string,string>,h:Escape,icon:(name:string)=>string,mini=false){
 const {first,second}=trackLines(song,trackLayout(settings),h,icon);
 const tag=mini?"div":"span";
 return `<strong class="track-line scroll-label${mini?" mini-title":""}" title="${h(first.text)}"><i>${first.html}</i></strong>
  <${tag} class="track-line scroll-label${mini?" mini-line":""}" title="${h(second.text)}"><i>${second.html}</i></${tag}>`;
}

export function compactMetadata(song:Metadata,settings:Record<string,string>,h:Escape,icon:(name:string)=>string){
 const {first,second,tooltip}=trackLines(song,trackLayout(settings),h,icon);
 return `<span class="track-lines" title="${tooltip}"><strong class="track-line">${first.html}</strong><small class="track-line">${second.html}</small></span>`;
}
