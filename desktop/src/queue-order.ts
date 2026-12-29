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
 let seconds=0,partial=false;
 for(let i=current+1;i<items.length;i++){
  const song=items[i];
  if(song.profileID==="radio")return null;
  if(!(song.duration>0)){partial=true;continue;}
  seconds+=song.duration;
 }
 return {seconds,partial};
}

export function timeLeft(upcoming:ReturnType<typeof queueTime>,total:number,elapsed:number){
 if(!upcoming)return "—";
 const known=Number.isFinite(total)&&total>0;
 return queueLength({seconds:upcoming.seconds+(known?Math.max(0,total-elapsed):0),partial:upcoming.partial||!known});
}

export function queueLength(group:ReturnType<typeof queueTime>){
 if(!group)return "—";
 const {seconds:value,partial}=group;
 const seconds=partial?Math.floor(value):Math.ceil(value);
 if(partial&&!seconds)return "—";
 const hours=Math.floor(seconds/3600);
 const minutes=String(Math.floor(seconds/60)%60);
 return (partial?"≥ ":"")+(hours?hours+":"+minutes.padStart(2,"0"):minutes)+":"+String(seconds%60).padStart(2,"0");
}
