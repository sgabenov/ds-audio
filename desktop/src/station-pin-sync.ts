import {Service,type AudioPin,type Song} from "./mygo";
import {folderView,stationFolderView,folderLocation} from "./folders";
import type {StationPin} from "./station-pins";
import type {StationContext} from "./main";

type Library=Pick<StationContext,"source"|"songs"|"albumID">;

export function remotePins(records:AudioPin[],{songs,albumID}:Library):StationPin[]{
 const result:StationPin[]=[];
 const paths=songs.some(s=>s.libraryPath?.includes("/"));
 for(const {type,name,id,criteria:c} of records){
  let target="",song:Song|undefined;
  switch(type){
   case "album":{
    if(c.album===undefined){target=c.artist?"artist:"+c.artist:"songs";break;}
    const releases=songs.filter(s=>s.album===c.album&&(!c.artist||s.artist===c.artist||s.albumArtist===c.artist));
    song=releases.find(s=>(s.albumArtist||"")===(c.album_artist||""))||
     releases.find(s=>s.artist===c.album_artist);
    if(!song&&!c.album_artist&&releases.length&&releases.every(s=>albumID(s)===albumID(releases[0])))song=releases[0];
    if(song)target="album:"+albumID(song);
    break;
   }
   case "artist":
   case "composer":
   case "genre":
    target=c[type]===undefined?(type==="artist"?"albums":"songs"):type+":"+c[type];
    song=songs.find(s=>s[type]===c[type]||type==="artist"&&!!c.artist&&s.albumArtist===c.artist);
    break;
   case "folder":
    if(c.path&&paths)target=stationFolderView(songs,c.path);
    else if(c.folder&&!paths)target=folderView([{id:c.folder,name}]);
    break;
   case "playlist":if(c.playlist)target="server-playlist:"+c.playlist;break;
   case "random_100":target="mix:random";break;
   case "recently_added":target="mix:added";break;
  }
  if(target&&id)result.push({target,name,remoteID:id,songID:song?.id});
 }
 return result;
}

export async function pinRecord(pin:StationPin,{songs,source,albumID}:Library):Promise<AudioPin|undefined>{
 const {target,name}=pin;
 if(pin.songID&&!songs.some(song=>song.id===pin.songID))return;
 const i=target.indexOf(":"),type=target.slice(0,i),value=target.slice(i+1);
 switch(type){
  case "album":{
   const song=songs.find(s=>s.id===pin.songID)||songs.find(s=>albumID(s)===value);
   if(!song?.album)return;
   const criteria:Record<string,string>={album:song.album,album_artist:song.albumArtist||""};
   if(!song.albumArtist&&song.artist)criteria.artist=song.artist;
   return {name,type,criteria};
  }
  case "artist":case "composer":case "genre":return {name,type,criteria:{[type]:value}};
  case "server-playlist":return {name,type:"playlist",criteria:{playlist:value}};
  case "folder":{
   const {root,parts}=folderLocation(target);
   if(root==="local"||!parts.length)return;
   const folder=songs.some(s=>s.libraryPath?.includes("/"))?
    await Service.stationPinFolderID(source,parts.map(part=>part.name)):parts.at(-1)?.id;
   if(!folder)throw new Error("Folder not found in Audio Station");
   return {name,type,criteria:{folder}};
  }
  case "mix":
   if(value==="random"||value==="added")return {name,type:value==="random"?"random_100":"recently_added",criteria:{}};
 }
}

// A remote refresh must never delete local-only pins or upload a stale snapshot.
export function mergedPins(local:StationPin[],remote:StationPin[]){
 const targets=new Set(remote.map(pin=>pin.target));
 return [...remote,...local.filter(pin=>!pin.remoteID&&!targets.has(pin.target))];
}
