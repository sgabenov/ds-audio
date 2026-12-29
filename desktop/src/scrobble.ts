import type {Song} from "./mygo";

// A playback session starts only after successful playback, including gapless switches.
export function scrobbler(send:(song:Song,start:number,seconds:number,now:boolean)=>Promise<void>,failed:()=>void){
 let session:{id:string;start:number;sent:boolean}|undefined;
 let warned=false;
 function report(song:Song,seconds:number,now:boolean){
  if(!session)return;
  const {id,artist,title,album,albumArtist,duration,profileID}=song;
  void send({id,artist,title,album,albumArtist,duration,profileID} as Song,session.start,seconds,now).then(()=>{warned=false},()=>{
   if(!warned)failed();
   warned=true;
  });
 }
 return {
  stop(){session=undefined},
  start(song:Song,cfg:Record<string,string>){
   session=undefined;
   if(cfg.scrobble!=="true"||cfg.libraryOffline==="true"||!song.artist?.trim()||!song.title?.trim()||["radio","podcast"].includes(song.profileID))return;
   session={id:song.id,start:Math.floor(Date.now()/1000),sent:false};
   if(cfg.lastNow==="true")report(song,0,true);
  },
  tick(song:Song,duration:number,listened:number){
   if(!session||session.id!==song.id||session.sent||!Number.isFinite(duration)||duration<=30||listened<Math.min(240,duration/2))return;
   session.sent=true;
   report({...song,duration},listened,false);
  }
 };
}
