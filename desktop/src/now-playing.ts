import type {Song,SourceFormat} from "./mygo";
import {duration} from "./track-caption";
import {t} from "./i18n";

type Escape=(value:string)=>string;

export function signalRows(song:Song,h:Escape,format?:SourceFormat){
 const channels=format?.channels,rate=format?.sampleRate||song.sampleRate,bitrate=format?.bitrate||song.bitrate;
 const channel=channels===1?t("Mono"):channels===2?t("Stereo"):channels?t("Channels")+" · "+channels:"";
 const group=(values:string[])=>values.filter(Boolean).join('<i aria-hidden="true">·</i>');
 const codec=song.codec?.trim().toUpperCase();
 return [
  group([codec?"<b>"+h(codec)+"</b>":"",format?.bitDepth?format.bitDepth+" bit":"",h(channel)]),
  group([bitrate&&bitrate>0?Math.round(bitrate/(song.profileID==="radio"?1:1000))+" kbps":"",rate&&rate>0?rate/1000+" kHz":""])
 ];
}

export function updateSignal(host:HTMLElement,values:string[]){
 host.querySelectorAll<HTMLElement>(".signal-data").forEach((line,i)=>{
  line.innerHTML=values[i];
  line.parentElement!.hidden=!values[i];
 });
 host.hidden=!values.some(Boolean);
}

// Sample a small thumbnail. Ignore nearly black margins, transparent pixels and
// white lettering. Keep the text on dark shades even for very bright covers.
type Palette={start:string;end:string;accent:string;ink:string[];reactiveInk:string[]};
let lastPalette:Palette|undefined;
function sampleCover(image:HTMLImageElement){
 const canvas=document.createElement("canvas");
 canvas.width=canvas.height=32;
 const ctx=canvas.getContext("2d")!;
 ctx.drawImage(image,0,0,32,32);
 const pixels=ctx.getImageData(0,0,32,32).data;
 const buckets=new Array<number>(24).fill(0);
 for(let i=0;i<pixels.length;i+=4){
  if(pixels[i+3]<160)continue;
  const r=pixels[i],g=pixels[i+1],b=pixels[i+2],max=Math.max(r,g,b),diff=max-Math.min(r,g,b);
  if(diff<20||max<40)continue;
  const hue=max===r?(g-b)/diff:max===g?2+(b-r)/diff:4+(r-g)/diff;
  buckets[(Math.round(hue*4)+24)%24]+=diff;
 }
 const main=buckets.indexOf(Math.max(...buckets));
 if(!buckets[main])return;
 const others=buckets.map((n,i)=>Math.abs(i-main)<3||Math.abs(i-main)>21?0:n);
 const second=Math.max(...others)>buckets[main]*.08?others.indexOf(Math.max(...others))*15:main*15+26;
 return {start:'hsl('+main*15+' 38% 17%)',end:'hsl('+second+' 36% 14%)',accent:'hsl('+main*15+' 82% 75%)',
  ink:[main*15,second,main*15+12,main*15].map((h,i)=>'hsl('+h+' 90% '+[61,65,69,82][i]+'%)'),
  // Keep a contrasting beat accent even when the cover has only one hue.
  reactiveInk:[main*15,second,main*15+155,main*15-28].map(h=>'hsl('+h+' 88% 66%)')};
}

export function colorCard(card:HTMLElement,source:string,palette:(colors?:string[],reactiveColors?:string[])=>void){
 function apply(colors:Palette){
  card.style.setProperty("--np-start",colors.start);
  card.style.setProperty("--np-end",colors.end);
  card.style.setProperty("--np-accent",colors.accent);
  palette(colors.ink,colors.reactiveInk);
 }
 if(!source){lastPalette=undefined;return;}
 if(lastPalette)apply(lastPalette);
 const image=new Image();
 image.crossOrigin="anonymous";
 function reset(){
  if(!card.isConnected)return;
  lastPalette=undefined;
  palette();
  for(const key of ["--np-start","--np-end","--np-accent"])card.style.removeProperty(key);
 }
 image.onerror=reset;
 image.onload=()=>{
  if(!card.isConnected)return;
  try{
   const colors=sampleCover(image);
   if(!colors){reset();return;}
   lastPalette=colors;
   requestAnimationFrame(()=>{if(card.isConnected)apply(colors);});
  }catch{reset();}
 };
 image.src=source;
}

export function updateTimeline(bar:HTMLElement,elapsed:number,total:number){
 const range=bar.querySelector("input")!;
 range.disabled=!(total>0);
 range.max=String(total||1);
 range.value=String(elapsed);
 bar.style.setProperty("--played",Number(range.value)/Number(range.max)*100+"%");
 const start=duration(elapsed),end=total>0?"−"+duration(Math.ceil(Math.max(0,total-elapsed))):"—";
 bar.querySelector(".np-elapsed")!.textContent=start;
 bar.querySelector(".np-remaining")!.textContent=end;
 range.setAttribute("aria-valuetext",start+" / "+end);
}
