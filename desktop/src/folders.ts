import type { Song, FolderEntry } from "./mygo";

type Folder = {id:string;name:string;root?:"local"|"server"};
export type Child = Folder & { tracks?:{song:Song;path:string}[]};
type Directory = {rootName?:string; children:Child[]; files:Song[]; names:Map<string,string>};
export type Trail = Folder[];
export function isFolder(view:string) { return view==="folders"||view.startsWith("folder:"); }
export function trail(view:string):Trail { return view==="folders"?[]:JSON.parse(view.slice(7)); }
export function folderView(path:Trail) { return path.length?"folder:"+JSON.stringify(path):"folders"; }

// A virtual source root must never become part of a path sent to DSM.
// Unmarked trails (old pins and "open containing folder") are provider-relative.
export function folderLocation(view:string){
 const path=trail(view),root=path[0]?.root;
 return {root,parts:root?path.slice(1):path};
}

export function sourceRoots(server:Song[],local:Song[],serverLabel:string,localLabel:string):Directory{
 const root=(root:"local"|"server",name:string,list:Song[]):Child=>({
  id:root,name,root,tracks:list.map(song=>({song,path:song.libraryPath||song.path||song.title}))
 });
 return {children:[root("server",serverLabel,server),root("local",localLabel,local)],files:[],names:new Map()};
}

// A provider's playback key is not necessarily a filesystem path.
function parts(song:Song,provider:string) {
  let path=song.libraryPath||(["local","smb","webDAV"].includes(provider)?song.path:"")||"";
  if(/^\w+:\/\//.test(path)){
    try{return new URL(path).pathname.split("/").filter(Boolean).map(decodeURIComponent);}
    catch{return [];}
  }
  const segments=path.replace(/\\/g,"/").split("/").filter(Boolean);
  // Some DSM paths include a physical volume before the shared folder.
  if(provider==="synologyAudioStation"&&segments.length>2&&/^volume\d+$/.test(segments[0]))segments.shift();
  return segments;
}
// Cache only the shared folder name, not another copy of the library paths.
const stationRoots=new WeakMap<Song[],string>();
export function stationRoot(songs:Song[]):string {
  const cached=stationRoots.get(songs);
  if(cached!==undefined)return cached;
  let root="";
  for(const song of songs){
    const path=parts(song,"synologyAudioStation");
    if(!path.length)continue;
    if(path.length<2||root&&root!==path[0]){root="";break;}
    root=path[0];
  }
  stationRoots.set(songs,root);
  return root;
}
function directoryPaths(songs:Song[],provider:string){
  const paths=songs.map(song=>({song,parts:parts(song,provider)})).filter(item=>item.parts.length);
  const first=paths[0]?.parts||[];
  // On DSM only the share is the root, even if all tracks belong to one artist.
  const station=provider==="synologyAudioStation";
  const limit=station?Math.min(1,first.length-1):first.length-1;
  let base=0;
  while(base<limit && paths.every(p=>p.parts.length>base+1 && p.parts[base]===first[base]))base++;
  return {paths,base,station,first};
}
export function containingFolder(songs:Song[],provider:string,id:string,prefix:Trail){
  const {paths,base}=directoryPaths(songs,provider);
  const track=paths.find(entry=>entry.song.id===id);
  if(!track)return;
  const parents=track.parts.slice(base,-1).map(name=>({name,id:name}));
  return folderView([...prefix,...parents]);
}
export function localDirectory(songs:Song[],provider:string,path:Trail):Directory {
  const {paths,base,station,first}=directoryPaths(songs,provider);
  const depth=base+path.length;
  const children=new Map<string,Child>(),files:Song[]=[],names=new Map<string,string>();
  for(const entry of paths){
    if(!path.every((p,i)=>entry.parts[base+i]===p.id))continue;
    const name=entry.parts[depth];
    if(entry.parts.length===depth+1){
      names.set(entry.song.id,name);
      files.push(entry.song);
    }else if(entry.parts.length>depth+1){
      let child=children.get(name);
      if(!child)children.set(name,child={id:name,name,tracks:[]});
      child.tracks!.push({song:entry.song,path:entry.parts.slice(depth+1).join("/")});
    }
  }
  return {rootName:station&&base===1?first[0]:undefined,children:[...children.values()],files,names};
}
export function remoteDirectory(entries:FolderEntry[],songs:Song[]):Directory {
  const index=new Map(songs.map(song=>[song.id,song]));
  const children:Child[]=[],files:Song[]=[],names=new Map<string,string>();
  for(const entry of entries){
    if(!entry.songID){children.push({id:entry.id,name:entry.name});continue;}
    const track=index.get(entry.songID);
    if(track){files.push(track);names.set(track.id,entry.name);}
  }
  return {children,files,names};
}

// Resolve the selection before changing the queue. Only old pathless caches need NAS calls.
export async function folderTracks(children:Child[],songs:Song[],fetchChildren:(id:string)=>Promise<FolderEntry[]>,collator:Intl.Collator){
  const result=new Map<string,Song>(),visited=new Set<string>();
  const index=children.some(c=>!c.tracks)?new Map(songs.map(song=>[song.id,song])):null;
  async function visit(id:string):Promise<void>{
    if(visited.has(id))return;
    visited.add(id);
    const entries=await fetchChildren(id);
    for(const entry of entries.sort((a,b)=>collator.compare(a.name,b.name))){
      if(!entry.songID)await visit(entry.id);
      else{
        const song=index?.get(entry.songID);
        if(song)result.set(song.id,song);
      }
    }
  }
  for(const child of children){
    if(child.tracks){
      for(const {song} of child.tracks.sort((a,b)=>collator.compare(a.path,b.path)))result.set(song.id,song);
    }else await visit(child.id);
  }
  return [...result.values()];
}

// Share the same root stripping between folder navigation, NAS pins and the queue.
const roots=new WeakMap<Song[],string>();
export function stationFolderView(songs:Song[],path:string){
 if(!roots.has(songs)){
  const first= songs.find(s=>s.libraryPath);
  const root=first&&parts(first,"synologyAudioStation")[0];
  roots.set(songs,root&&songs.every(s=>!s.libraryPath||parts(s,"synologyAudioStation")[0]===root)?root:"");
 }
 const names=path.split("/").filter(Boolean);
 if(/^volume\d+$/.test(names[0]))names.shift();
 if(names[0]===roots.get(songs))names.shift();
 return folderView(names.map(name=>({name,id:name})));
}
