import {version} from "../package.json";
import {t} from "./i18n";
import {Service} from "./mygo";

// Only retain bounded, predefined error categories. Never collect exception text.
const errors:string[]=[];
export function recordFailure(type:"library-sync"|"audio-output"|"playback",mediaCode?:number){
 errors.push(type+(mediaCode&&[1,2,3,4].includes(mediaCode)?"-"+mediaCode:""));
 if(errors.length>10)errors.shift();
}

type Snapshot={
 connection:"local"|"checking"|"online"|"offline";
 playback:"playing"|"paused"|"idle";
 tracks:number; albums:number; downloads:number; queue:number;
};
export function bindDiagnostics(app:HTMLElement,demo:boolean,platform:string,snapshot:()=>Snapshot,
 modal:(content:string)=>void,close:()=>void,run:(task:()=>Promise<unknown>)=>Promise<void>){
 const form=app.querySelector<HTMLFormElement>("#diagnostics");
 if(!form)return;
 const preview=form.querySelector("button")!;
 form.onchange=()=>{preview.disabled=!form.querySelector("input:checked")};
 form.onsubmit=e=>{
  e.preventDefault();
  const options=new FormData(form);
  if(![...options.keys()].length||preview.disabled)return;
  preview.disabled=true;
  const inputs=form.querySelectorAll("input");
  inputs.forEach(box=>box.disabled=true);
  void run(async()=>{
   const report:Record<string,unknown>={};
   if(options.has("system"))report.system={version,platform,architecture:demo?"demo":await Service.architecture()};
   if(options.has("library"))report.library={...snapshot(),downloadCacheBytes:demo?0:await Service.downloadCacheBytes().catch(()=>null)};
   if(options.has("errors"))report.recentErrorCodes=[...errors];
   if(!form.isConnected)return;
   const text=JSON.stringify(report,null,2);
   modal(`<h2>${t("Diagnostics")}</h2><pre class="support-preview"></pre><div class="actions">
    <button class="button" data-action="close-modal">${t("Cancel")}</button>
    <button class="button primary" id="export-report" ${demo?"disabled":""}>${t("Export report")}</button></div>`);
   document.querySelector(".support-preview")!.textContent=text;
   const save=document.querySelector<HTMLButtonElement>("#export-report")!;
   save.onclick=()=>void run(async()=>{
    save.disabled=true;
    try{if(await Service.exportDiagnostics(text)&&save.isConnected)close();}
    finally{save.disabled=false;}
   });
  }).finally(()=>{preview.disabled=false;inputs.forEach(box=>box.disabled=false)});
 };
}
