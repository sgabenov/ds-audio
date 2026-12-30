import {Service} from "./mygo";
import {t} from "./i18n";

// Only show the headings and change list. Keep images, links and raw HTML out of the webview.
function renderChanges(root:HTMLElement,body:string){
 root.replaceChildren();
 let list:HTMLUListElement|undefined;
 for(const line of body.split(/\r?\n/)){
  if(/^## Updating\b/i.test(line))break;
  const match=/^(### |[-*] )(.+)/.exec(line);
  if(!match)continue;
  const heading=match[1]==="### ";
  if(heading)list=undefined;
  else if(!list){list=document.createElement("ul");root.append(list);}
  const item=document.createElement(heading?"h3":"li");
  const text=match[2].replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replaceAll("`","");
  text.split("**").forEach((part,i)=>{
   if(i%2===0)item.append(part);
   else{const bold=document.createElement("strong");bold.textContent=part;item.append(bold);}
  });
  (list||root).append(item);
 }
 if(!root.childElementCount)root.textContent=body;
 root.scrollTop=0;
}

export function bindChangelog(panel:HTMLElement,preferred:string,demo:boolean,expanded:boolean){
 const toggle=panel.querySelector<HTMLButtonElement>("[aria-controls=release-notes]")!;
 const notes=panel.querySelector<HTMLElement>("#release-notes")!;
 const picker=notes.querySelector("select")!;
 const body=notes.querySelector<HTMLElement>(".release-body")!;
 const link=notes.querySelector<HTMLAnchorElement>("a")!;
 const releases=link.href;
 if(!demo)link.onclick=event=>{event.preventDefault();void Service.openLink(link.href);};
 let loading=false;
 async function show(open:boolean){
  notes.hidden=!open;
  toggle.setAttribute("aria-expanded",String(open));
  if(!open||loading||picker.options.length)return;
  loading=true;
  body.textContent=t("Loading…");
  try{
   const entries=await Service.releaseNotes();
   if(!entries?.length)throw new Error("No releases");
   for(const entry of entries)picker.add(new Option(entry.version,entry.version));
   const index=entries.findIndex(entry=>entry.version===preferred);
   picker.selectedIndex=index<0?0:index;
   function select(){
    const entry=entries[picker.selectedIndex];
    link.href=releases+"/tag/"+entry.version;
    renderChanges(body,entry.body);
   }
   picker.hidden=false;
   picker.onchange=select;
   select();
  }catch{
   body.textContent=t("Could not load the changelog.");
  }finally{loading=false;}
 }
 toggle.onclick=()=>void show(notes.hidden);
 if(expanded)void show(true);
}
