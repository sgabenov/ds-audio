import type {Song} from "./mygo";
import {t} from "./i18n";

export function miniSubtitle(song:Song){
 return [song.artist||song.albumArtist,song.album,song.year].filter(Boolean).join(" · ");
}

export function miniMetadata(song:Song|undefined,h:(value:string)=>string){
 const title=h(song?.title||t("Ready to listen"));
 const artist=song?song.artist||song.albumArtist:"DS Audio";
 const line=[artist,song?.album].filter(Boolean).join(" — ");
 const year=song?.year?(line?`(${song.year})`:song.year):"";
 const subtitle=h([line,year].filter(Boolean).join(" "));
 return `<strong class="mini-title scroll-label" title="${title}"><i>${title}</i></strong>
  <div class="mini-line scroll-label" title="${subtitle}"><i>${subtitle}</i></div>`;
}

// Compact and expanded windows share their width. Never overwrite the queue
// height with the compact height, or store a position in the scrolling list.
const sizeKey="dsaudio.miniPlayer";
let width=460,expandedHeight=0;
try{
 const saved=JSON.parse(localStorage.getItem(sizeKey)||"{}");
 if(Number.isInteger(saved.width)&&saved.width>0)width=saved.width;
 if(Number.isInteger(saved.expandedHeight)&&saved.expandedHeight>0)expandedHeight=saved.expandedHeight;
}catch{/* Use the first-open size. */}

export function rememberMiniSize(expanded:boolean){
 if(!innerWidth||!innerHeight)return;
 width=innerWidth;
 if(expanded)expandedHeight=innerHeight;
 try{localStorage.setItem(sizeKey,JSON.stringify({width,expandedHeight}));}catch{/* Keep the in-session size. */}
}

export function miniSize(){
 return {width:Math.min(width,screen.availWidth||width),height:Math.min(expandedHeight,screen.availHeight||expandedHeight)};
}
