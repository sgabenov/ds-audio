import type {PluginPackage,Song} from "../mygo";
import type {Skin} from "../skins";

export const permissions={
 "tracks.read":"Read track metadata",
 "album.read":"Read missing album details",
 "queue.write":"Control the queue",
 "links.open":"Suggest HTTPS links",
 "queue.filter":"Modify Play all and Shuffle",
} as const;
type Permission=keyof typeof permissions;
export type Target="tracks"|"missingAlbum";
type Command={id:string;title:string;target:Target};
export type Extension={
 id:string;digest:string;name:string;version:string;description:string;
 permissions:Permission[];commands:Command[];script:string;skin?:Skin;enabled:boolean;
};
export type Album={artist:string;album:string;year:number;kind:string};
function valid(condition:unknown):asserts condition{
 if(!condition)throw Error("Invalid plugin package");
}
function label(value:unknown,limit=60):value is string{
 return typeof value==="string"&&!!value.trim()&&value.length<=limit&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(value);
}
function colors(values:unknown,n:number){
 return Array.isArray(values)&&values.length===n&&values.every(x=>typeof x==="string"&&/^#[a-f0-9]{6}$/i.test(x));
}
export function parsePackage(pkg:PluginPackage):Extension{
 const m=JSON.parse(pkg.manifest);
 valid(m && m.apiVersion===1 && m.id===pkg.id && /^[a-z][a-z0-9-]{0,30}(\.[a-z][a-z0-9-]{0,30}){1,4}$/.test(pkg.id));
 valid(label(m.name)&&label(m.version,32)&&/^\d+\.\d+\.\d+$/.test(m.version));
 valid(m.description===undefined||label(m.description,240));
 const access:Permission[]=m.permissions??[],commands:Command[]=m.commands??[];
 valid(Array.isArray(access)&&access.every(p=>typeof p==="string"&&Object.hasOwn(permissions,p))&&new Set(access).size===access.length);
 valid(Array.isArray(commands)&&commands.length<=16);
 const ids=new Set<string>();
 for(const c of commands){
  valid(c&&label(c.id,40)&&/^[a-z][a-z0-9-]*$/.test(c.id)&&!ids.has(c.id)&&label(c.title));
  valid(c.target==="tracks"?access.includes("tracks.read"):c.target==="missingAlbum"&&access.includes("album.read"));
  ids.add(c.id);
 }
 const filter=access.includes("queue.filter");
 valid(!filter||access.includes("tracks.read"));
 valid(!!pkg.script===(commands.length>0||filter));
 valid(!!pkg.script||m.skin&&access.length===0);
 let skin:Skin|undefined;
 if(m.skin!==undefined){
  const s=m.skin;
  // Keep the original API v1 layout identifier valid for third-party skins.
  const layout=s?.base==="syno"?"classic":s?.base;
  valid((layout==="station"||layout==="classic")&&Number.isInteger(s.radius)&&s.radius>=0&&s.radius<=24);
  const list=s.schemes===undefined?[{id:"custom",name:m.name,light:s.light,dark:s.dark,bar:s.bar}]:s.schemes;
  valid(Array.isArray(list)&&list.length>0&&list.length<=32);
  const ids=new Set<string>();
  const schemes=list.map(entry=>{
   valid(entry&&label(entry.id,40)&&/^[a-z][a-z0-9-]*$/.test(entry.id)&&!ids.has(entry.id)&&label(entry.name));
   ids.add(entry.id);
   valid(colors(entry.light,9)&&colors(entry.dark,9)&&(entry.bar===undefined||colors(entry.bar,2)));
   return {id:entry.id,name:entry.name,light:entry.light,dark:entry.dark,bar:entry.bar};
  });
  skin={id:layout,key:s.base+":"+pkg.id,name:m.name,radius:s.radius,schemes,
   version:m.version,description:m.description,designer:label(m.designer)?m.designer:label(m.author)?m.author:undefined};
 }
 return {id:pkg.id,digest:pkg.digest,script:pkg.script,name:m.name,description:m.description??"",
  version:m.version,permissions:access,commands,skin,enabled:false};
}

// No paths, opaque song IDs, credentials, cover URLs or server details cross this boundary.
export function metadata(tracks:Song[]){
 return tracks.map(({title,artist,album,genre,composer,year,trackNumber,discNumber,duration})=>
  ({title,artist,album,genre,composer,year,trackNumber,discNumber,duration}));
}
export function pickTracks(tracks:Song[],indices:unknown):Song[]{
 valid(Array.isArray(indices)&&indices.length>0&&indices.length<=tracks.length&&new Set(indices).size===indices.length);
 return indices.map(i=>{valid(Number.isInteger(i)&&i>=0&&i<tracks.length);return tracks[i]});
}
