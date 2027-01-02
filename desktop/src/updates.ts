import {Service, events, type UpdateInfo} from "./mygo";
import {t} from "./i18n";

export function desktopUpdates(root:HTMLElement, demo:boolean, refreshMenu:()=>void, save:()=>Promise<void>){
 let offer:UpdateInfo|undefined;
 let status="", busy=false, installed=false, percent=0;
 function draw(){
  const available=offer?.version ? t("Update available")+" · "+offer.version : "";
  const indicator=root.querySelector<HTMLButtonElement>("#update-button");
  if(indicator){
   indicator.hidden=!available;
   indicator.title=available;
   indicator.setAttribute("aria-label",available);
  }
  for(const label of root.querySelectorAll("[data-update-label]")){
   label.textContent=available||t("Check for updates");
  }
  const check=root.querySelector<HTMLButtonElement>('[data-action="check-updates"]');
  if(check)check.disabled=busy||demo||installed;
  for(const install of root.querySelectorAll<HTMLButtonElement>('[data-action="install-update"]')){
   install.hidden=!offer?.version;
   install.disabled=busy;
   install.textContent=t(installed?"Restart DS Audio":offer?.inPlace?"Update and restart":"Open installer");
  }
  const panel=root.querySelector<HTMLElement>("#update-panel");
  if(panel){
   const target=panel.querySelector<HTMLElement>(".update-version span")!;
   target.hidden=!offer?.version;
   target.querySelector("b")!.textContent=offer?.version||"";
   const downloading=status==="Downloading update";
   const progress=panel.querySelector("progress")!;
   progress.hidden=!downloading;
   progress.value=percent;
   const message=panel.querySelector<HTMLElement>(".update-state [role=status]")!;
   const label=t(status||(offer?.version?"Update available":""));
   if(message.textContent!==label)message.textContent=label;
   message.nextElementSibling!.textContent=downloading?percent+"%":"";
  }
  for(const message of root.querySelectorAll("[data-update-status]"))message.textContent=[available,t(status)+(status==="Downloading update"?" · "+percent+"%":"")].filter(Boolean).join(" — ");
 }
 async function check(automatic=false){
  if(busy||demo||installed)return;
  busy=true;
  status="Checking for updates…";
  draw();
  try{
   offer=await Service.checkForUpdates();
   status=offer.managedBy ? t("Software updates")+" · "+offer.managedBy : offer.version?"":"DS Audio is up to date";
  }catch{
   status=automatic?"":"Could not check for updates";
  }finally{
   busy=false;
   draw();
   refreshMenu();
  }
 }
 async function install(){
  if(busy||demo||!offer?.version)return;
  busy=true;
  percent=0;
  status=installed?"":"Downloading update";
  draw();
  const off=events.updateProgress.on(value=>{percent=value;draw();});
  try{
   if(!installed){
    await save();
    await Service.installUpdate(offer.version);
    installed=offer.inPlace;
   }
   status="";
   if(installed){
    await save();
    await Service.restartAfterUpdate();
   }
  }catch(error){
   status=installed?"Restart DS Audio":"Update failed";
   throw error;
  }finally{
   off();
   busy=false;
   draw();
  }
 }
 return {draw,check,install,availableVersion:()=>offer?.version,show:()=>offer?.version?undefined:check()};
}
