import { getLanguage, t } from "./i18n";
import type { Song, SongStats } from "./mygo";

// Count the same tracks that can be played from the list, before pagination.
export function listeningSummary(tracks:Song[],stats:Record<string,SongStats>,albumID:(song:Song)=>string){
 const artists=new Set<string>(),albums=new Set<string>();
 let plays=0;
 for(const song of tracks){
  plays+=stats[song.id].playCount;
  const artist=song.artist?.trim()||song.albumArtist?.trim();
  if(artist)artists.add(artist);
  if(song.album?.trim())albums.add(albumID(song));
 }
 const metric=(label:string,count:number)=>`<div><strong>${count.toLocaleString(getLanguage())}</strong><span>${t(label)}</span></div>`;
 return `<div class="stats-summary">${metric("Play count",plays)}${metric("Tracks",tracks.length)}${metric("Artists",artists.size)}${metric("Albums",albums.size)}</div>`;
}

export function playMeter(count:number,peak:number){
 const width=Math.max(2,peak.toLocaleString(getLanguage()).length);
 return `<span class="play-meter"><b style="min-width:${width}ch">${count.toLocaleString(getLanguage())}</b><span aria-hidden="true"><i style="width:${100*count/peak}%"></i></span></span>`;
}
