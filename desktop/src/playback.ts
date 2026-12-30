import type {QueueSnapshot, Song} from "./mygo";
import type {QueueOrigin} from "./main";

type Playback = {
 origin?:QueueOrigin;
 queue:Song[]; queueTitle:string; current:number; position:number;
 shuffle:boolean; repeat:"off"|"all"|"one";
};
type StorageService = {
 loadPlaybackQueue():Promise<QueueSnapshot>;
 savePlaybackQueue(snapshot:QueueSnapshot):Promise<void>;
};

const cursorKey="dsaudio.playback.sqlite";

// Queue edits replace the array. Only these edits cross the native bridge.
// Frequent position updates and pagehide only need a small synchronous write.
export function playbackStore(service:StorageService,report:(error:unknown)=>void){
 let savedQueue:Song[]|undefined;
 let revision="";
 let pending:Playback|undefined;
 let writing=false, warned=false;
 let writes=Promise.resolve();

 function warn(error:unknown){
  if(!warned)report(error);
  warned=true;
 }

 async function load(known:Map<string,Song>):Promise<Playback|undefined>{
  const disk=await service.loadPlaybackQueue();
  if(!disk.id)return;
  let cursor;
  try{cursor=JSON.parse(localStorage.getItem(cursorKey)||"null");}catch(error){warn(error);}
  const raw=disk.songs;
  if(!Array.isArray(raw))return;
  const queue=raw.map(song=>{
   if(!song||typeof song.id!=="string"||typeof song.profileID!=="string"||typeof song.title!=="string")
    throw new Error("Invalid saved track");
   return known.get(song.id)??song;
  });
  revision=disk.id;
  savedQueue=queue;
  if(cursor?.revision!==revision)cursor=disk;
  const current=queue.length?Math.min(queue.length-1,Math.max(0,Math.trunc(Number(cursor.current)||0))):-1;
  const song=queue[current];
  const pos=Number(cursor.position);
  const position=song&&song.profileID!=="radio"&&Number.isFinite(pos)&&pos>0&&(!song.duration||pos<song.duration)?pos:0;
  const shuffle=cursor.shuffle===true;
  // Only a cursor matching this queue revision can restore its source.
  const origin=typeof cursor.origin?.view==="string"&&typeof cursor.origin.source==="string"?cursor.origin:undefined;
  return {queue,current,position,shuffle,origin,
   queueTitle:disk.title,
   repeat:cursor.repeat==="all"||cursor.repeat==="one"?cursor.repeat:"off"};
 }

 function saveCursor(p:Playback){
  const {current,position,shuffle,repeat,origin}=p;
  localStorage.setItem(cursorKey,JSON.stringify({revision,current,position,shuffle,repeat,origin}));
 }

 async function flush(){
  writing=true;
  try{
   while(pending){
    const p:Playback=pending;
    pending=undefined;
    if(savedQueue!==p.queue){
     const id=crypto.randomUUID();
     await service.savePlaybackQueue({id,title:p.queueTitle,createdAt:Date.now(),songs:p.queue,current:p.current,position:p.position});
     savedQueue=p.queue;
     revision=id;

    }
    saveCursor(p);
    warned=false;
   }
  }catch(error){warn(error);}
  finally{
   writing=false;
   if(pending)writes=flush();
  }
 }
 return {load,async drain(){
  while(writing)await writes;
  if(warned)throw new Error("Could not save the playback queue");
 },save(p:Playback){
  pending=p;
  if(!writing)writes=flush();
 }};
}
