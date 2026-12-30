import {countLabel,t} from "./i18n";
import {dialogHeading,submitFooter} from "./dialogs";
import {stationGlyph} from "./station-icons";
import type {Playlist,Song} from "./mygo";
import "./playlist-editor.css";

type Escape=(value:string)=>string;
type Editor={
 playlist?:Playlist;
 name?:string;
 items?:Song[];
 library:Song[];
 modal:(html:string)=>void;
 h:Escape;
 save:(draft:Playlist)=>Promise<void>;
};

export function playlistFields(name:string,h:Escape){
 return `<div class="playlist-fields">
  <label>${t("Name")}<input name="name" required value="${h(name)}" autocomplete="off"></label>
  <div class="playlist-art-preview"></div>
  <div class="playlist-art-actions">
   <input type="file" accept="image/jpeg,image/png,image/webp" hidden>
   <button type="button" class="button" data-choose-art>${t("Choose artwork")}</button>
   <button type="button" class="button" data-clear-art>${t("Remove artwork")}</button>
  </div></div>`;
}

// Keep a bounded, self-contained thumbnail. The original file can move or disappear.
async function thumbnail(file:File){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  image.src=url;
  await image.decode();
  const edge=Math.min(image.naturalWidth,image.naturalHeight);
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=Math.min(480,edge);
  const ctx=canvas.getContext("2d")!;
  ctx.fillStyle="white";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,(image.naturalWidth-edge)/2,(image.naturalHeight-edge)/2,edge,edge,0,0,canvas.width,canvas.height);
  return canvas.toDataURL("image/jpeg",.9);
 }finally{URL.revokeObjectURL(url)}
}

export function bindPlaylistFields(form:HTMLFormElement,initial?:string){
 const file=form.querySelector<HTMLInputElement>('[type=file]')!;
 const preview=form.querySelector<HTMLElement>('.playlist-art-preview')!;
 const clear=form.querySelector<HTMLButtonElement>('[data-clear-art]')!;
 const choose=form.querySelector<HTMLButtonElement>('[data-choose-art]')!;
 const save=form.querySelector<HTMLButtonElement>('[type=submit]')!;
 const name=form.querySelector<HTMLInputElement>('[name=name]')!;
 const error=form.querySelector<HTMLElement>('.form-error')!;
 let art=initial;
 const refresh=()=>{
  if(art){
   const img=new Image();img.src=art;img.alt="";
   preview.replaceChildren(img);
  }else preview.innerHTML=stationGlyph("list-music");
  clear.disabled=!art||choose.disabled;
  save.disabled=!name.value.trim()||choose.disabled;
 };
 choose.onclick=()=>file.click();
 clear.onclick=()=>{art=undefined;refresh()};
 file.onchange=async()=>{
  const selected=file.files?.[0];if(!selected)return;
  file.value="";choose.disabled=true;error.textContent="";refresh();
  try{art=await thumbnail(selected)}
  catch{error.textContent=t("Unable to load image")}
  finally{choose.disabled=false;refresh()}
 };
 name.oninput=()=>{save.disabled=!name.value.trim()||choose.disabled};
 refresh();
 return ()=>art;
}

function arrow(up:boolean){
 return `<svg viewBox="0 0 20 20" aria-hidden="true" fill="currentColor"><path transform="rotate(${up?0:180} 10 10)" d="M3 12 10 5 17 12 15.4 13.6 10 8.2 4.6 13.6Z"/></svg>`;
}

export function playlistEditor({playlist,name,items,library,modal,h,save}:Editor){
 const tracks=[...(playlist?.songs??items??[])];
 modal(`${dialogHeading(t(playlist?"Edit playlist":"Create playlist"))}
 <form id="playlist-editor">
  ${playlistFields(playlist?.name??name??"",h)}
  <div class="playlist-panes">
   <section><input type="search" placeholder="${h(t("Search your library"))}" aria-label="${h(t("Search your library"))}">
    <div class="editor-results"></div></section>
   <section><h3 aria-live="polite"></h3><div class="editor-order"></div></section>
  </div>
  <p class="form-error" role="alert"></p>${submitFooter()}
 </form>`);
 const form=document.querySelector<HTMLFormElement>("#playlist-editor")!;
 const artwork=bindPlaylistFields(form,playlist?.artwork);
 const query=form.querySelector<HTMLInputElement>("[type=search]")!;
 const results=form.querySelector<HTMLElement>(".editor-results")!;
 const order=form.querySelector<HTMLElement>(".editor-order")!;
 const display=(s:Song)=>`<span title="${h([s.title,s.artist,s.album].filter(Boolean).join(" — "))}"><strong>${h(s.title)}</strong><small>${h([s.artist,s.album].filter(Boolean).join(" — "))}</small></span>`;
 const moreLabel=t("Show more");
 let limit=60;
 function search(){
  const needle=query.value.trim().toLocaleLowerCase();
  const terms=needle.split(/\s+/);
  const included=new Set(tracks.map(song=>song.id));
  const html:string[]=[];
  for(let i=0;i<library.length;i++){
   const s=library[i];
   if(needle){
    const text=[s.title,s.artist,s.album,s.albumArtist].join(" ").toLocaleLowerCase();
    if(!terms.every(term=>text.includes(term)))continue;
   }
   if(html.length===limit){
    html.push(`<button type="button" class="button" data-more>${moreLabel}</button>`);break;
   }
   const added=included.has(s.id);
   html.push(`<button type="button" data-add-song="${i}" class="draft-row" ${added?"disabled":""} title="${t(added?"Added":"Add")}">
    ${display(s)}${stationGlyph(added?"check":"plus")}</button>`);
  }
  results.innerHTML=html.join("")||`<p>${t("No results")}</p>`;
 }
 function draw(){
  form.querySelector("h3")!.textContent=countLabel(tracks.length,"Tracks");
  order.innerHTML=tracks.map((song,i)=>`<div class="draft-row" data-position="${i}">
    <small>${i+1}</small>${display(song)}
    <button type="button" data-shift="-1" aria-label="${t("Move up")}" title="${t("Move up")}" ${i?"":"disabled"}>${arrow(true)}</button>
    <button type="button" data-shift="1" aria-label="${t("Move down")}" title="${t("Move down")}" ${i===tracks.length-1?"disabled":""}>${arrow(false)}</button>
    <button type="button" data-remove-song aria-label="${t("Remove")}" title="${t("Remove")}">${stationGlyph("close")}</button>
   </div>`).join("")||`<div class="draft-empty">${stationGlyph("list-music")}<p>${t("Add tracks from your library.")}</p></div>`;
  search();
 }
 query.oninput=()=>{limit=60;results.scrollTop=0;search()};
 query.onkeydown=e=>{
  if(e.key!=="Enter")return;
  e.preventDefault();results.querySelector<HTMLButtonElement>("[data-add-song]:enabled")?.click();
 };
 results.onclick=e=>{
  const button=(e.target as Element).closest("button");
  if(!button)return;
  if(button.hasAttribute("data-more")){limit+=60;search();return}
  const song=library[Number(button.dataset.addSong)];
  if(!song||tracks.some(s=>s.id===song.id))return;
  tracks.push(song);draw();order.scrollTop=order.scrollHeight;
 };
 order.onclick=e=>{
  const button=(e.target as Element).closest("button");
  if(!button)return;
  const i=Number(button.closest<HTMLElement>("[data-position]")!.dataset.position);
  const j=i+Number(button.dataset.shift||0);
  if(j<0||j>=tracks.length)return;
  if(i===j)tracks.splice(i,1);
  else [tracks[i],tracks[j]]=[tracks[j],tracks[i]];
  draw();order.children[j]?.scrollIntoView({block:"nearest"});
 };
 draw();
 form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector<HTMLButtonElement>("[type=submit]")!;
  const name=String(new FormData(form).get("name")||"").trim();
  if(button.disabled||!name||form.inert)return;
  button.disabled=true;form.inert=true;
  try{await save({id:playlist?.id||"",name,artwork:artwork(),songs:tracks.slice()})}
  catch(error){form.querySelector<HTMLElement>(".form-error")!.textContent=String(error);button.disabled=false;form.inert=false}
 };
}
