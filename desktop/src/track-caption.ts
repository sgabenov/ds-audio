import type {Song} from "./mygo";

// Keep display text separate from the raw tags used for navigation and matching.
export function trackCaption(song:Song|undefined,settings:Record<string,string>){
 const artist=song?.artist?.trim()||song?.albumArtist?.trim()||"";
 const album=song?.album?.trim()||"";
 const year=album&&settings.showAlbumYear!=="false"&&song?.year&&song.year>0?String(song.year):"";
 const release=year?`${album} (${year})`:album;
 return {artist,album,release,year,text:[artist,release].filter(Boolean).join(" — ")};
}
