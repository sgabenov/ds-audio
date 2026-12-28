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
