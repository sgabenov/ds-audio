import { showLocalFolders } from "./music-folders";
import { Service, events } from "./mygo";
import { t } from "./i18n";

const sidebarKey = "dsaudio.station.sidebarHidden";
let collapsed = false;
try { collapsed = localStorage.getItem(sidebarKey) === "true"; } catch { /* Session only. */ }

export function bindStationSidebar(app: HTMLElement, inQueue: boolean, closeQueue: () => void, refresh: () => void) {
 const button = app.querySelector<HTMLButtonElement>("#toggle-sidebar");
 if (!button) return;
 const sidebar = app.querySelector<HTMLElement>("#station-sidebar")!;
 const search = app.querySelector<HTMLElement>(".catalog-search");
 // Opening settings must expose its navigation even when the library is collapsed.
 const preferences=search?.classList.contains("preferences-search");
 let hiddenByUser = search && !preferences ? collapsed : false;
 const heading = app.querySelector<HTMLElement>(".toolbar .breadcrumbs")!;
 const sync = () => {
  const hidden = inQueue || hiddenByUser;
  button.setAttribute("aria-expanded", String(!hidden));
  button.title = t(hidden ? "Show sidebar" : "Hide sidebar");
  button.setAttribute("aria-label", button.title);
  app.classList.toggle("station-sidebar-hidden", hiddenByUser);
  if (inQueue) return;
  sidebar.inert = hidden;
  if (!search) return;
  const focused = search.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
  if (hiddenByUser) heading.after(search);
  else if (!sidebar.contains(search)) sidebar.prepend(search);
  focused?.focus({preventScroll:true});
 };
 if(preferences)search?.addEventListener("focusin",()=>{
  if(hiddenByUser){hiddenByUser=false;sync();refresh();}
 });
 button.onmousedown = event => {
  if (search?.contains(document.activeElement)) event.preventDefault();
 };
 button.onclick = () => {
  hiddenByUser = inQueue ? false : !hiddenByUser;
  if (search && !preferences) {
   collapsed = hiddenByUser;
   try { localStorage.setItem(sidebarKey, String(collapsed)); } catch { /* Session only. */ }
  }
  if (inQueue) closeQueue();
  else { sync(); refresh(); }
 };
 sync();
}

// Reuse the web toolbar's localized commands and permissions. Only display
// labels and small integer IDs cross the bridge, never connection credentials.
export function nativeStationToolbar(app: HTMLElement) {
 const ids = new Map<string, number>();
 const buttons = new Map<number, HTMLButtonElement>();
 events.stationToolbarCommand.on(id => {
  const button = buttons.get(id);
  if (button?.isConnected && !button.closest("[inert]")) button.click();
 });

 let desired: string | undefined, pending = false;
 async function apply() {
  pending = true;
  try {
   let sent: string;
   do {
    sent = desired ?? "";
    const active = await Service.setStationToolbar(sent);
    app.classList.toggle("station-native", active);
   } while (sent !== desired);
  } catch {
   app.classList.remove("station-native");
   desired = "";
  } finally { pending = false; }
 }

 return () => {
  const strip = app.querySelector<HTMLElement>(".window-strip");
  buttons.clear();
  let next = app.querySelector(".station-mini")?"mini":"";
  if (strip) {
   const action = (node: Element | null) => {
    if (!(node instanceof HTMLButtonElement)) return {id:-1,label:"",checked:false};
    const key = node.id||node.dataset.action||"view:"+node.dataset.view;
    if (!ids.has(key)) ids.set(key, ids.size);
    const id = ids.get(key)!;
    buttons.set(id, node);
    const label = node.textContent?.trim() || node.getAttribute("aria-label") || node.title;
    const checked = node.getAttribute("aria-pressed")==="true"||node.getAttribute("aria-expanded")==="true";
    return {id,label,checked,action:node.dataset.action||node.id};
   };
   const item = (selector: string) => action(strip.querySelector(selector));
   const info=strip.querySelector<HTMLElement>(".station-connection")!;
   // Keep the same alignment when Search moves out of the collapsed sidebar.
   const sidebar = getComputedStyle(app.querySelector<HTMLElement>("#station-sidebar")!);
   const searchRight = parseFloat(sidebar.getPropertyValue("--station-sidebar"))
    - parseFloat(sidebar.paddingRight) - parseFloat(sidebar.borderRightWidth);
   next = JSON.stringify({
    brand:strip.querySelector(".brand")?.textContent?.trim(), sidebar:item("#toggle-sidebar"),
    preferences:item("#preferences-btn"), details:item("#connection-info"), update:item("#update-button:not([hidden])"),
    source:info.dataset.service||"",
    settings:Array.from(strip.querySelectorAll("#preferences-menu > *"),action),
    connection:info.dataset.connection||"", status:info.dataset.status||"",
    searchRight,
    appearance:document.documentElement.dataset.appearance || "system", blocked:strip.inert
   });
  }
  if (desired === next) return;
  desired = next;
  if (!pending) void apply();
 };
}

// Keep the indicator independent of cached songs, user navigation and playback.
export function stationConnection(app:HTMLElement, refresh:()=>void, resync:()=>void) {
 let manual=false;
 let profile="", serial=0, lastCheck=0, retryAt=0;
 let checkedAt=0, latency=0, openSource="", probing=false;
 let status:"checking"|"online"|"offline"="checking";
 function show(id:string){
  openSource=id;
  const panel=app.querySelector<HTMLElement>("#connection-stats");
  if(panel)panel.hidden=!id;
  app.querySelector("#connection-info")?.setAttribute("aria-expanded",String(!!id));
  refresh();
 }
 document.addEventListener("click",event=>{
  if(openSource&&!(event.target as Element).closest("#connection-info,#connection-stats"))show("");
 },true);
 document.addEventListener("keydown",event=>{
  if(openSource&&event.key==="Escape"){
   event.preventDefault();
   event.stopImmediatePropagation();
   show("");
   app.querySelector<HTMLButtonElement>("#connection-info")?.focus();
  }
 },true);
 window.addEventListener("blur",()=>{if(openSource)show("");});
 function paint(){
  const info=app.querySelector<HTMLElement>(".station-connection");
  app.classList.toggle("server-offline",!!profile&&status==="offline");
  if(!profile)return;
  const label=t(manual?"Offline mode":status==="online"?"Server online":status==="offline"?"Server unavailable":"Checking connection…");
  const current=app.querySelector<HTMLElement>("[data-connection-status]");
  if(current){current.dataset.connection=status;current.textContent=manual?t("Offline"):status==="online"?t("Connected"):label;}
  if(!info)return;
  info.dataset.connection=status;
  info.dataset.status=label;
  info.title=[info.dataset.service,label].filter(Boolean).join(" · ");
  info.setAttribute("aria-label",info.title);
  const panel=app.querySelector<HTMLElement>("#connection-stats");
  if(!panel)return;
  panel.dataset.connection=status;
  const badge=panel.querySelector<HTMLElement>("[role=status]");
  if(badge)badge.textContent=label;
  const retry=panel.querySelector<HTMLButtonElement>("[data-probe]");
  if(!retry)return;
  retry.disabled=manual||probing||status==="checking";
  panel.querySelector("[data-latency]")!.textContent=latency&&status==="online"?latency+" ms":"—";
  panel.querySelector("[data-last-check]")!.textContent=checkedAt?new Date(checkedAt).toLocaleTimeString():"—";
 }
 function update(value:typeof status){
  status=value;
  lastCheck=Date.now();
  paint();
  refresh();
 }
 async function load(id:string,reuseRecent=false){
  const request=++serial;
  retryAt=0;
  checkedAt=latency=0;
  probing=false;
  profile=id==="local"?"":id;
  update("checking");
  // A large library can take a while to sync. Confirm access as soon as the
  // session is ready, without treating pending authentication as an outage.
  const probe=window.setTimeout(async()=>{
   if(!profile||request!==serial||!app.querySelector("#connection-stats [data-probe]"))return;
   await probeSource(true);
  },2000);
  try{
   const songs=await Service.refreshLibrary(id,reuseRecent);
   if(request===serial){
    update("online");
    if(openSource===id&&!checkedAt)void check(true);
   }
   return songs;
  }catch(error){
   if(request===serial){
    // Retry transport failures only. Authentication and OTP require user action.
    if(String(error).includes("server unreachable"))retryAt=Date.now()+60000;
    update("offline");
   }
   throw error;
  }finally{window.clearTimeout(probe);}
 }
 async function probeSource(duringLoad=false){
  if(probing)return;
  const request=serial;
  probing=true;
  paint();
  const start=performance.now();
  const available=await Service.sourceAvailable(profile).catch(()=>false);
  if(request!==serial)return;
  probing=false;
  if(duringLoad&&(!available||status==="offline")){paint();return;}
  checkedAt=Date.now();
  latency=available?Math.max(1,Math.round(performance.now()-start)):0;
  const recovered=available&&status==="offline";
  update(available?"online":"offline");
  if(recovered)resync();
 }
 async function check(force=false){
  if(manual||!profile||document.hidden||!app.querySelector("#connection-stats [data-probe]")||status==="checking")return;
  if(!force&&Date.now()-lastCheck<15000)return;
  if(retryAt&&(force||Date.now()>=retryAt)){resync();return;}
  await probeSource();
 }
 return {load,check,status:()=>status,offline:(id:string)=>!!profile&&profile===id&&status==="offline",bind(id:string,demo:boolean,offline=false){
  const trigger=app.querySelector<HTMLButtonElement>("#connection-info");
  const panel=app.querySelector<HTMLElement>("#connection-stats");
  if(openSource!==id||!trigger||trigger.closest("[inert]"))openSource="";
  const next=id==="local"?"":id;
  if(profile!==next||manual!==offline){
   manual=offline;
   profile=next;status=offline?"offline":demo?"online":"checking";serial++;
   probing=false;checkedAt=latency=lastCheck=retryAt=0;
  }
  if(!trigger||!panel){paint();return;}
  panel.hidden=!openSource;
  trigger.setAttribute("aria-expanded",String(!!openSource));
  const retry=panel.querySelector<HTMLButtonElement>("[data-probe]");
  if(retry){
   if(demo){retry.remove();panel.querySelector(".connection-probe")?.remove();}
   else retry.onclick=()=>void check(true);
  }
  if(!next){
   if(openSource)void showLocalFolders(panel,demo);
   panel.addEventListener("click",event=>{
    if((event.target as Element).closest("[data-action]")){
     show("");
     trigger.focus({preventScroll:true});
    }
   },true);
  }
  trigger.onclick=()=>{
   if(panel.hidden&&!app.classList.contains("station-native")){
    const icon=trigger.querySelector(".source-icon")!.getBoundingClientRect();
    panel.style.setProperty("--connection-anchor", (window.innerWidth-icon.left-icon.width/2)+"px");
   }
   show(panel.hidden?id:"");
   if(!openSource)return;
   if(!next)void showLocalFolders(panel,demo);
   else if(!demo)void check(true);
  };
  paint();
 }};
}
