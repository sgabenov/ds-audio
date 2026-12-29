import { getLanguage, t } from "./i18n";
import type { Song, SongStats } from "./mygo";

export type ListeningGroup="tracks"|"artists"|"albums";

export function listeningArtist(song:Song){
 return song.artist?.trim()||song.albumArtist?.trim()||"";
}

// Count the same tracks that can be played from the list, before pagination.
export function listeningSummary(tracks:Song[],stats:Record<string,SongStats>,albumID:(song:Song)=>string,active?:ListeningGroup){
 const artists=new Set<string>(),albums=new Set<string>();
 let plays=0;
 for(const song of tracks){
  plays+=stats[song.id].playCount;
  const artist=listeningArtist(song);
  if(artist)artists.add(artist);
  if(song.album?.trim())albums.add(albumID(song));
 }
 const metric=(label:string,count:number,group?:ListeningGroup)=>{
  const content=`<strong>${count.toLocaleString(getLanguage())}</strong><span>${t(label)}</span>`;
  return group&&active?`<button type="button" data-listening="${group}" aria-pressed="${group===active}">${content}</button>`:`<div>${content}</div>`;
 };
 return `<div class="stats-summary">${metric("Play count",plays)}${metric("Tracks",tracks.length,"tracks")}${metric("Artists",artists.size,"artists")}${metric("Albums",albums.size,"albums")}</div>`;
}

export function lastPlayCell(){
 const date=new Intl.DateTimeFormat(getLanguage(),{dateStyle:"medium"});
 const timestamp=new Intl.DateTimeFormat(getLanguage(),{dateStyle:"long",timeStyle:"short"});
 return (time:number)=>time?`<span class="track-value last-played" title="${timestamp.format(time)}">${date.format(time)}</span>`:"<span>—</span>";
}

export function playMeter(count:number,peak:number){
 const width=Math.max(2,peak.toLocaleString(getLanguage()).length);
 return `<span class="play-meter"><b style="min-width:${width}ch">${count.toLocaleString(getLanguage())}</b><span aria-hidden="true"><i style="width:${100*count/peak}%"></i></span></span>`;
}
