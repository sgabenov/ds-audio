import type {Song} from "./mygo";
import {centerItem} from "./continuous";

// Search the entire queue, including rows outside the virtualized viewport.
// Keep actual positions so a move or removal always affects the visible slot.
export function bindQueueFind(list:HTMLElement,queue:Song[],select:(index:number)=>void){
 const bar=list.closest(".queue-panel")!.querySelector<HTMLElement>(".queue-find")!;
 const input=bar.querySelector("input")!;
 const output=bar.querySelector("output")!;
 const [prev,next,close]=bar.querySelectorAll("button");
 let matches:number[]=[],cursor=0;
 function jump(step:number){
  if(!matches.length)return;
  cursor=(cursor+step+matches.length)%matches.length;
  const index=matches[cursor];
  output.textContent=(cursor+1)+" / "+matches.length;
  centerItem(list,index);
  select(index);
 }
 function search(){
  const terms=input.value.toLocaleLowerCase().trim().split(/\s+/);
  matches=[];
  if(terms[0])queue.forEach((song,index)=>{
   const text=[song.title,song.artist,song.albumArtist,song.album].join(" ").toLocaleLowerCase();
   if(terms.every(term=>text.includes(term)))matches.push(index);
  });
  cursor=0;
  prev.disabled=next.disabled=matches.length<2;
  output.textContent=terms[0]?"0 / 0":"";
  if(matches.length)jump(0);
  else select(-1);
 }
 function dismiss(){
  bar.hidden=true;
  input.value="";output.textContent="";matches=[];prev.disabled=next.disabled=true;
  list.focus({preventScroll:true});
 }
 input.oninput=search;
 input.onkeydown=e=>{
  if(e.isComposing||e.key!=="Enter")return;
  e.preventDefault();jump(e.shiftKey?-1:1);
 };
 prev.onclick=()=>jump(-1);
 next.onclick=()=>jump(1);
 close.onclick=dismiss;
 return {
  open(){
   bar.hidden=false;
   input.focus();input.select();
  },
  dismiss
 };
}
