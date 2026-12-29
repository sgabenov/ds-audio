import type {Song} from "./mygo";
import {t} from "./i18n";

function albumLine(song:Song){
 return [song.album,song.year].filter(Boolean).join(" · ");
}

export function miniSubtitle(song:Song){
 return [song.artist||song.albumArtist,albumLine(song)].filter(Boolean).join(" · ");
}

export function miniMetadata(song:Song|undefined,icon:(name:string)=>string,h:(value:string)=>string){
 const line=(glyph:string,label:string,text?:string,tag="span")=>text?
  `<div class="mini-line" title="${h(t(label)+" · "+text)}">${icon(glyph)}<${tag} class="scroll-label"><i>${h(text)}</i></${tag}></div>`:"";
 return line("music","Title",song?.title||t("Ready to listen"),"strong")+
  line("mic-vocal","Artist",song?song.artist||song.albumArtist:"DS Audio")+
  line("disc-3","Album",song&&albumLine(song));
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
