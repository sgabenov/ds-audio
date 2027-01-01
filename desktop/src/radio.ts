import {getLanguage,t} from "./i18n";
import folderIcon from "./icon_folder_24.png";
import folderArtwork from "./shout-folder.svg";
import type {RadioCategory, RadioFilter, Song} from "./mygo";
import type {ViewContext} from "./main";

export type RadioQuery = {
 source:"SHOUTcast"|"browser"|"Favorite"|"UserDefined"|"favorites"|"local";
 category?:RadioCategory;
 keyword?:string;
 filters?:RadioFilter;
 draft?:RadioFilter;
 tagOrder?:string;
 letter?:string;
 tagLimit?:number;
};

// All station sources share a sidebar entry. Keep their routes for history and source-specific actions.
export function isRadioView(view:string){
 return view==="radio"||view==="user-radio"||view==="favorite-radio";
}

export function radioRoute(source:RadioQuery["source"]){
 if(source==="SHOUTcast")return "radio";
 return source==="favorites"||source==="Favorite"?"favorite-radio":"user-radio";
}

export function radioContent(c:ViewContext,table:(songs:Song[])=>string,station?:{artwork:boolean}){
 const artwork=station?.artwork;
 const {radioQuery:q,radioCategories,shownSongs,h,icon,busy,error,radioMore}=c;
 const shout=q.source==="SHOUTcast", browser=q.source==="browser";
 const favorite=radioRoute(q.source)==="favorite-radio";
 const server=q.source==="Favorite"||q.source==="UserDefined";
 const active=shout||browser?q.source:favorite?"favorites":"local";
 const tabs=[
  ["browser","Radio Browser"],
  ...(c.radioProfile?[["SHOUTcast","SHOUTcast"]]:[]),
  ["local",t("User-defined radio")],["favorites",t("My favorite radio")]
 ];
 const label=t(browser||shout?"Search radio":"Filter");
 const search=`<form id="radio-search" role="search">
  <input type="search" name="keyword" placeholder="${h(label)}" aria-label="${h(label)}" value="${h(q.keyword)}" minlength="${shout?3:1}">
  <button aria-label="${h(t("Search"))}">${icon("search")}</button></form>`;
 const bar=`<div class="radio-bar station-sources">
  <div class="radio-sources radio-tabs section-tabs" role="group" aria-label="${t("Internet radio")}">
   ${tabs.map(([id,text])=>`<button data-radio-source="${id}" aria-pressed="${active===id}">${h(text)}</button>`).join("")}
  </div>${browser||station?"":search}</div>`;
 const count=`<span>${shownSongs.length}${radioMore?"+":""}</span>`;
 const status=shout?"":browser?browserPanel(c):stationTools(c,favorite,server,count);
 const heading=bar+status;
 if(busy)return heading+`<p class="muted" role="status">${t("Loading…")}</p>`;
 const retryButton=`<button class="button" data-action="refresh">${t("Retry")}</button>`;
 const retry=error?`<p class="form-error" role="alert">${h(error)}</p>${retryButton}`:"";
 if(radioCategories.length){
  if(shout){
   const header=artwork?"":`<div>${t("Name")}<span>${t("Description")}</span></div>`;
   return heading+`<div class="shout-genres ${artwork?"shout-grid":"shout-list"}">${header}
    ${radioCategories.map((entry,i)=>`<button data-category="${i}" title="${h(entry.name)}">
     <img draggable="false" alt="" src="${artwork?folderArtwork:folderIcon}"><span>${h(entry.name)}</span>
    </button>`).join("")}</div>`;
  }
  return heading+'<div id="tag-catalog"></div>';
 }
 if(shownSongs.length)return heading+table(shownSongs)+retry;
 if(station&&error)return heading+c.emptyPanel("radio","Server unavailable",{error},retryButton);
 if(retry)return heading+retry;
 const saved=favorite&&!server&&!q.keyword;
 const hint="Select the heart next to a station to save it here.";
 return heading+(station?c.emptyPanel("radio",saved?"No favorites yet":"No results",saved?hint:""):`<p class="muted">${t(saved?hint:"No results")}</p>`);
}

// Use ISO 3166-1 codes for saved searches, independent of the display language.
const countryCodes="AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");
let countryLanguage="",countries=new Map<string,string>();
function countryNames(){
 const lang=getLanguage();
 if(countryLanguage!==lang){
  const names=new Intl.DisplayNames(lang,{type:"region"});
  const collator=new Intl.Collator(lang);
  const entries=countryCodes.map(code=>[code,names.of(code)||code] as const);
  countries=new Map(entries.sort((a,b)=>collator.compare(a[1],b[1])));
  countryLanguage=lang;
 }
 return countries;
}

function browserPanel(c:ViewContext){
 const {h,icon,radioQuery:q,shownSongs,radioMore,busy,updatingFeed}=c;
 const f=q.draft||q.filters;
 const option=(value:string|number,text:string,selected?:number|string)=>
  `<option value="${h(value)}" ${selected===value?"selected":""}>${h(text)}</option>`;
 const filters=`<form id="directory-search" role="search" autocapitalize="off" autocorrect="off" spellcheck="false">
  <label>${t("Station name")}<input type="search" name="station" placeholder="${h(t("Search radio"))}" value="${h(f?.name)}"></label>
  <label>${t("Tag")}<input type="search" name="tag" placeholder="rock" value="${h(f?.tag)}"></label>
  <label>${t("Country")}<select name="country">
    ${option("",t("Any"))}${Array.from(countryNames(),([code,text])=>option(code,text,f?.country)).join("")}
  </select></label>
  <label>${t("Minimum bitrate")}<select name="bitrate">
    ${option(0,t("Any"))}${[64,96,128,160,192,256,320].map(n=>option(n,n+" kbps",f?.bitrateMin)).join("")}
  </select></label>
  <label>${t("Codec")}<select name="codec">
    ${option("",t("Any"))}${["MP3","AAC","AAC+","OGG","OPUS","FLAC","MP4"].map(v=>option(v,v,f?.codec)).join("")}
  </select></label>
  <div><button type="submit" class="button primary">${icon("search")}${t("Search")}</button>
   <button type="button" class="button subtle" data-radio-source="browser">${t("Reset")}</button></div>
 </form>`;
 if(!q.filters)return filters+`<div class="radio-heading directory-heading">
  <strong>${t("Tags")}</strong><span id="tag-count"></span>
  <div class="tag-orders" role="group" aria-label="${t("Sort by")}">
   <button data-tag-order="count">${t("Station count")}</button><button data-tag-order="name">A–Z</button>
  </div></div>`;
 const order=q.filters.order;
 return filters+`<div class="radio-heading directory-heading">
  <button id="browse-tags">${icon("chevron-left")}${t("Tags")}</button>
  <strong>${t("Stations")}</strong>${busy?"":`<span>${shownSongs.length}${radioMore?"+":""}</span>`}
  ${radioMore?`<button id="more-stations">${t("Load more")}</button>`:""}
  <label>${t("Sort by")}<select id="station-order">
   ${option("clickcount",t("Popularity"),order)}${option("name","A–Z",order)}${option("bitrate",t("Highest bitrate"),order)}
  </select></label>
  ${shownSongs.length&&feedTitle(q.filters)?`<button data-action="save-radio-query" ${updatingFeed?"disabled":""}>${icon("plus")}${t(updatingFeed?"Loading…":"Save as playlist")}</button>`:""}
 </div>`;
}

export function feedTitle(f:RadioFilter){
 return [f.name,f.country&&countryNames().get(f.country),f.tag&&"#"+f.tag,f.bitrateMin&&"≥ "+f.bitrateMin+" kbps",f.codec].filter(Boolean).join(" · ");
}

export function bindDirectory(c:ViewContext,root:HTMLElement,go:(q:RadioQuery)=>void,more:()=>Promise<void>){
 const form=root.querySelector<HTMLFormElement>("#directory-search");
 if(!form)return;
 const {radioQuery:q,radioCategories:tags,h}=c;
 const order=root.querySelector<HTMLSelectElement>("#station-order");
 function read():RadioFilter {
  const data=new FormData(form!);
  const tag=String(data.get("tag")).trim();
  // Only picking a catalog entry requests an exact tag. Typing also finds related tags.
  const exact=!!q.filters?.exact&&q.filters.tag.toLowerCase()===tag.toLowerCase();
  return {name:String(data.get("station")).trim(),country:String(data.get("country")),tag,exact,
   bitrateMin:Number(data.get("bitrate")),codec:String(data.get("codec")),order:order?.value||"clickcount"};
 }
 const search=(filters:RadioFilter)=>go({source:"browser",filters,tagOrder:q.tagOrder});
 form.onsubmit=e=>{e.preventDefault();search(read());};
 const station=form.elements.namedItem("station") as HTMLInputElement;
 const sidebar=form.elements.namedItem("sidebar-station") as HTMLInputElement|null;
 // Both inputs submit the same filter, including when the sidebar is hidden.
 const syncName=(value:string)=>{
  if(sidebar&&sidebar.value!==value)sidebar.value=value;
  if(station.value!==value)station.value=value;
  q.draft=read();
  if(!value&&q.filters?.name){
   if(feedTitle(q.draft))form.requestSubmit();
   else go({source:"browser",tagOrder:q.tagOrder});
  }
 };
 if(sidebar)sidebar.oninput=()=>syncName(sidebar.value);
 form.oninput=e=>{
  if(e.target===station)return syncName(station.value);
  q.draft=read();
  if((e.target as HTMLInputElement).name==="tag"){q.letter="";q.tagLimit=undefined;draw();}
 };
 if(order){
  order.onchange=()=>search(read());
  root.querySelector<HTMLButtonElement>("#browse-tags")!.onclick=()=>go({source:"browser",tagOrder:q.tagOrder,draft:{...read(),exact:false}});
  const next=root.querySelector<HTMLButtonElement>("#more-stations");
  if(next)next.onclick=async()=>{
   next.disabled=true;next.textContent=t("Loading…");
   try{await more();}finally{next.disabled=false;next.textContent=t("Load more");}
  };
 }
 const list=root.querySelector<HTMLElement>("#tag-catalog");
 if(!list)return;
 const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
 const alpha=tags.map((_,i)=>i).sort((a,b)=>collator.compare(tags[a].name,tags[b].name));
 const initials=tags.map(tag=>{
  const first=tag.name.normalize("NFD").charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first)?first:/[0-9]/.test(first)?"0–9":"#";
 });
 const letters=["0–9",..."ABCDEFGHIJKLMNOPQRSTUVWXYZ","#"];
 const byCount=tags.map((_,i)=>i);
 const sortButtons=root.querySelectorAll<HTMLButtonElement>("[data-tag-order]");
 sortButtons.forEach(b=>b.onclick=()=>{
  q.tagOrder=b.dataset.tagOrder;q.letter="";q.tagLimit=undefined;draw();
 });
 function draw(){
  if(!list)return;
  const sorted=q.tagOrder==="name";
  sortButtons.forEach(b=>b.setAttribute("aria-pressed",String((q.tagOrder||"count")===b.dataset.tagOrder)));
  const term=q.draft?.tag.toLowerCase()||"";
  const matches=(sorted?alpha:byCount).filter(i=>!term||tags[i].name.toLowerCase().includes(term));
  const available=new Set(matches.map(i=>initials[i]));
  const rows=q.letter?matches.filter(i=>initials[i]===q.letter):matches;
  const limit=q.tagLimit||180;
  root.querySelector("#tag-count")!.textContent=rows.length.toLocaleString();
  const index=sorted?`<div class="tag-index">${["",...letters].map(letter=>
   `<button data-letter="${letter}" aria-pressed="${letter===(q.letter||"")}" ${letter&&!available.has(letter)?"disabled":""}>${letter||t("All")}</button>`).join("")}</div>`:"";
  if(!rows.length){
   list.innerHTML=index+(c.stationActive()?c.emptyPanel("radio","No results"):`<p class="muted">${t("No results")}</p>`);
   return;
  }
  const tiles=list.closest('[data-layout="artwork"]');
  list.innerHTML=index+`<div class="${tiles?"shout-genres shout-grid":"radio-categories"}">${rows.slice(0,limit).map(i=>{
   const name=h(tags[i].name),count=tags[i].count?.toLocaleString();
   const label=tiles?`<img draggable="false" alt="" src="${folderArtwork}"><span>${name}${count?` <small>(${count})</small>`:""}</span>`:
    `<strong>${name}</strong><span>${count??""}</span>`;
   return `<button data-tag-index="${i}" title="${name}">${label}</button>`;
  }).join("")}</div>`+
   (rows.length>limit?`<button class="button more-tags">${t("Load more")}</button>`:"");
 }
 list.onclick=e=>{
  const b=(e.target as HTMLElement).closest("button");
  if(!b)return;
  if(b.dataset.tagIndex!==undefined)return search({...read(),tag:tags[Number(b.dataset.tagIndex)].id,exact:true});
  if(b.dataset.letter!==undefined){q.letter=b.dataset.letter;q.tagLimit=undefined;}
  else if(b.classList.contains("more-tags"))q.tagLimit=(q.tagLimit||180)+180;
  draw();
 };
 draw();
}

function stationTools(c:ViewContext,favorite:boolean,server:boolean,count:string){
 const {h,icon,state,radioFeed,updatingFeed,radioProfile}=c;
 const feeds=state.radioFeeds||[];
 const active=!server&&!favorite?feeds.find(feed=>feed.id===radioFeed):undefined;
 const action=(id:string,label:string,glyph:string,disabled=false)=>`<button data-action="${id}" class="button subtle" ${disabled?"disabled":""}>${icon(glyph)}${h(label)}</button>`;
 const option=(id:string,label:string)=>`<option value="${h(id)}" ${(server?"server":radioFeed)===id?"selected":""}>${h(label)}</option>`;
 return `<div class="radio-bar station-tools">
  <select id="radio-feed" aria-label="${t("Music source")}">
   ${option("",favorite?t("On this device"):t("All local stations"))}
   ${!favorite&&feeds.length?option("manual",t("Added manually"))+feeds.map(f=>option(f.id,f.name+" ("+f.stations.length+")")).join(""):""}
   ${radioProfile?option("server",t("Server")+" · "+state.profiles.find(p=>p.id===radioProfile)?.name):""}
  </select>${count}
  ${server?`<span class="muted">${t("Read only")}</span>${action("refresh",t("Refresh"),"refresh-cw")}`:""}
  ${active?`<span class="muted">${h(new Date(active.updated).toLocaleString())}</span>
   ${action("refresh-feed",updatingFeed?t("Loading…"):t("Refresh"),"refresh-cw",updatingFeed)}
   ${action("remove-feed",t("Remove"),"trash-2",updatingFeed)}`:""}
  ${!favorite&&!active&&!server?`<div class="radio-sources">
   ${action("add-station",t("Add station"),"plus")}
   ${action("subscribe-radio","M3U / PLS · URL","link")}
   ${action("import-radio",t("Import playlist"),"folder-open")}</div>`:""}
 </div>`;
}

export function stationRowMenu(c:ViewContext,song:Song){
 if(song.profileID!=="radio")return "";
 const {icon,radioQuery,view,state,radioFeed}=c;
 const editable=view==="user-radio"&&radioQuery.source==="local"&&["","manual"].includes(radioFeed)
  &&state.radioStations?.some(s=>s.id===song.id);
 return editable?`<button data-station-command="edit-station">${icon("pencil")}${t("Edit")}</button>
  <button data-station-command="remove-station">${icon("trash-2")}${t("Remove")}</button>`:
  `<button data-station-command="copy-station">${icon("plus")}${t("Save to user-defined radio")}</button>`;
}
