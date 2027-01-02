import {combinedSource} from "./library-sources.ts";
import type { Song, SongStats, SmartPlaylist, PlaylistRule } from "./mygo";

/** 根据真实评分、播放记录与音频标签取得规则字段。 */
function ruleValue(song:Song,field:string,stats:Record<string,SongStats>,favorites:Set<string>,downloads:Set<string>):string|number|boolean {
 if(field==="favorite")return favorites.has(song.id);
 if(field==="downloaded")return downloads.has(song.id);
 if(["rating","playCount","lastPlayed"].includes(field))return stats[song.id]?.[field as "rating"|"playCount"|"lastPlayed"]||0;
 return song[field as keyof Song] as string|number||"";
}

// Compile the operands once per query, including the fields used by quick search.
function predicate(rule:PlaylistRule,read:(song:Song,field:string)=>string|number|boolean){
 const target=rule.value.trim().toLocaleLowerCase();
 const fields=rule.field==="any"?["title","artist","albumArtist","album","genre","composer"]:[rule.field];
 const negative=rule.operator==="notContains"||rule.operator==="notEquals";
 const cutoff=Date.now()-Math.max(0,Number(target))*86400000;
 const test=(value:string|number|boolean)=>{
  switch(rule.operator){
   case "between":return value!==""&&(!target||Number(value)>=Number(target))&&(!rule.upper||Number(value)<=Number(rule.upper));
   case "atLeast":return value!==""&&Number(value)>=Number(target);
   case "atMost":return value!==""&&Number(value)<=Number(target);
   case "greater":return value!==""&&Number(value)>Number(target);
   case "less":return value!==""&&Number(value)<Number(target);
   case "withinDays":return Number(value)>0&&Number(value)>=cutoff;
   case "olderDays":return !Number(value)||Number(value)<cutoff;
  }
  const text=String(value).toLocaleLowerCase();
  switch(rule.operator){
   case "startsWith":return text.startsWith(target);
   case "endsWith":return text.endsWith(target);
   case "contains":case "notContains":return text.includes(target);
   case "equals":case "notEquals":return text===target;
   default:return false;
  }
 };
 return (song:Song)=>fields.some(field=>test(read(song,field)))!==negative;
}

/** 动态筛选并排序智能歌单，每次查看都反映当前资料库和评分。 */
export function smartSongs(songs:Song[],smart:SmartPlaylist,stats:Record<string,SongStats>,favorites:string[],downloads:Set<string>):Song[] {
 const liked=new Set(favorites);
 const read=(song:Song,field:string)=>ruleValue(song,field,stats,liked,downloads);
 const tests=smart.rules.map(rule=>predicate(rule,read));
 const accepts=(song:Song)=>{
  if(smart.sourceID!==combinedSource&&song.profileID!==smart.sourceID)return false;
  return !tests.length||(smart.match==="any"?tests.some(test=>test(song)):tests.every(test=>test(song)));
 };
 const result=songs.filter(accepts);
 const direction=smart.descending?-1:1;
 if(smart.sort==="default"){
  if(smart.descending)result.reverse();
 }else{
  const compare=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"}).compare;
  const key=smart.sort;
  const numeric=["duration","year","trackNumber","discNumber","bpm","rating","playCount","lastPlayed"].includes(key);
  const get=(song:Song)=>read(song,key);
  result.sort((a,b)=>{
   const x=get(a),y=get(b);
   if((x==="")!==(y===""))return x===""?1:-1;
   const difference=numeric?Number(x)-Number(y):compare(String(x),String(y));
   return direction*difference||compare(a.album||"",b.album||"")||
    (a.discNumber||0)-(b.discNumber||0)||a.trackNumber-b.trackNumber||compare(a.title,b.title);
  });
 }
 return smart.limit>0?result.slice(0,smart.limit):result;
}

export const duplicateHint="Tracks match if the title and artist are the same and durations differ by up to 2 seconds. Original files stay unchanged.";

/** 按标题、艺人和相近时长列出可能重复项，不自动合并或删除任何文件。 */
export function possibleDuplicates(songs:Song[]):Song[] {
 const groups=new Map<string,Song[]>();
 for(const song of songs){
  const key=[song.title,song.artist].map(value=>value.normalize("NFKC").toLocaleLowerCase().replace(/[\s\p{P}]+/gu,"")).join("\0");
  if(!song.title||!song.artist)continue;
  const group=groups.get(key)||[];group.push(song);groups.set(key,group);
 }
 return [...groups.values()].flatMap(group=>group.filter(song=>group.some(other=>other.id!==song.id&&song.duration>0&&other.duration>0&&Math.abs(song.duration-other.duration)<=2)));
}

export function newReleases(songs:Song[],year=new Date().getFullYear()):Song[] {
 return songs.filter(song=>song.year===year||song.year===year-1)
  .sort((a,b)=>(b.year??0)-(a.year??0));
}

export function mostPlayed(songs:Song[],stats:Record<string,SongStats>):Song[] {
 return songs.filter(song=>stats[song.id]?.playCount>0).sort((a,b)=>
  stats[b.id].playCount-stats[a.id].playCount || stats[b.id].lastPlayed-stats[a.id].lastPlayed);
}
