// The visible sequence is authoritative. Positions distinguish duplicate songs.
export function shuffled<T>(items: readonly T[], start=0, random=Math.random):T[] {
 const result=items.slice();
 for(let i=result.length-1;i>start;i--){
  const j=start+Math.floor(random()*(i-start+1));
  [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}

export function nextPosition(current:number,length:number,repeatAll:boolean){
 if(current+1<length)return current+1;
 return repeatAll&&length?0:-1;
}

export function insertTracks<T>(queue:T[],current:number,items:T[],next:boolean){
 const at=next?Math.max(0,current+1):queue.length;
 return queue.slice(0,at).concat(items,queue.slice(at));
}

// Track the playing slot, not the song ID. A queue may contain duplicates.
export function movedPosition(current:number,from:number,to:number){
 if(current===from)return to;
 if(from<current&&to>=current)return current-1;
 if(from>current&&to<=current)return current+1;
 return current;
}

export function queueTime(items:readonly {duration:number;profileID:string}[],current:number){
 let seconds=0;
 for(let i=current+1;i<items.length;i++){
  const song=items[i];
  if(song.profileID==="radio"||!(song.duration>0))return null;
  seconds+=song.duration;
 }
 return seconds;
}

export function timeLeft(upcoming:number|null,total:number,elapsed:number){
 if(upcoming===null||!Number.isFinite(total)||total<=0)return "—";
 const seconds=Math.ceil(upcoming+Math.max(0,total-elapsed));
 const hours=Math.floor(seconds/3600);
 const minutes=String(Math.floor(seconds/60)%60);
 return (hours?hours+":"+minutes.padStart(2,"0"):minutes)+":"+String(seconds%60).padStart(2,"0");
}
