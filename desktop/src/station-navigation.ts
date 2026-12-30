import {t} from "./i18n";
import {serverName} from "./library-sources";
import {stationGlyph} from "./station-icons";
import type {State} from "./mygo";

export const nav = [["library","Library","library"],["favorites","Favorites","heart"],["playlists","Playlists","list-music"],["albums","Albums","disc-3"],["artists","Artists","mic-2"],["songs","All songs","music-2"],["mixes","Smart mixes","sparkles"],["folders","Folders","folders"],["composers","Composers","pencil"],["genres","Genres","tags"],["local","Local music","folder-open"],["downloads","Downloads","download"],["history","History","history"],["statistics","Listening stats","chart-no-axes-combined"],["duplicates","Possible duplicates","copy"],["radio","Radio","radio"],["podcasts","Podcasts","podcast"]];
export const stationTitles:Record<string,string>={"playing-queue":"Playing Queue",advanced:"Advanced search",library:"Home",songs:"All Music",folders:"By Folder",albums:"By Album",artists:"By Artist",composers:"By Composer",genres:"By Genre","mix:added":"Recently Added",radio:"Stations"};

export type InterfaceItem={id:string;label:string;glyph:string;text?:string};
export type InterfaceGroup={label:string;items:InterfaceItem[]};

export function itemIcon(item:InterfaceItem,icon:(name:string)=>string){
 return item.id==="server"?icon("server"):stationGlyph(item.glyph)||icon(item.glyph);
}

// Preferences and navigation share the same order, source availability and icons.
export function sidebarGroups(state:State,source:string):InterfaceGroup[]{
 const profile=state.profiles.find(p=>p.id===source);
 const extras:Record<string,string[]>={
  "playing-queue":["Playing Queue","playing-queue"],"mix:random":["Random100","shuffle"],
  "mix:added":["Recently Added","added"],shared:["Shared songs","shared"],server:["Server","server"]
 };
 function group(label:string,ids:string[]){
  return {label,items:ids.map(id=>{
   const [name,glyph]=extras[id]||nav.find(item=>item[0]===id)!.slice(1);
   const label=stationTitles[id]||name;
   const text=id==="server"&&profile?serverName(profile):t(label,t(name));
   return {id,label,glyph,text};
  })};
 }
 return [
  group("Main",["library","playing-queue","favorites"]),
  group("My music",["songs","albums","artists","composers","genres","folders"]),
  group("Collections",["playlists","mix:random","mix:added",...(profile?.providerType==="synologyAudioStation"?["shared"]:[]),"mixes"]),
  group("Internet radio",["radio","podcasts"]),
  group("Sources",[...(source==="local"?[]:["server"]),"local","downloads"]),
  group("Activity",["history","statistics","duplicates"])
 ];
}

export const homeSections:InterfaceGroup={label:"Home sections",items:[
 {id:"playing",label:"Now playing",glyph:"circle-play"},
 {id:"recent",label:"Recently played",glyph:"history"},
 {id:"pins",label:"My Pins",glyph:"pin"},
 {id:"genres",label:"Recommended Genre",glyph:"tags"},
 {id:"albums",label:"Albums",glyph:"disc-3"},
 {id:"favorites",label:"Favorites",glyph:"heart"},
 {id:"playlists",label:"Playlists",glyph:"list-music"},
 {id:"added",label:"Recently Added",glyph:"added"},
 {id:"statistics",label:"Listening stats",glyph:"chart-no-axes-combined"}
]};

export function visibilityKey(area:"home"|"sidebar",id:string){return `station.${area}.${id}`;}
