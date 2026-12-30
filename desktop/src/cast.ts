import {stationGlyph} from "./station-icons";
import {dialogHeading, dialogFooter} from "./dialogs";
import {Service,type CastDevice,type Status} from "./mygo";
import {t} from "./i18n";

// Keep the sender's queue authoritative. Only the current song goes to Cast.
export class CastPlayer {
 device?:CastDevice;
 paused=true;
 src="";
 currentTime=0;
 duration=NaN;
 readonly playbackRate=1;
 get readyState(){return this.src?1:0;}
 private epoch=0;
 private timer=0;
 private levelTimer=0;
 private seekTimer=0;
 private pending=Promise.resolve();

 constructor(private events:{progress:()=>void;changed:()=>void;ended:()=>void;failed:()=>void}){}

 private send(request:()=>Promise<Status>,epoch=this.epoch){
  const perform=async()=>{
   if(epoch!==this.epoch)return;
   try{
    const status=await request();
    if(epoch!==this.epoch)return;
    if(status.state==="FINISHED"){
     this.reset();
     this.events.ended();return;
    }
    const previous=this.paused;
    this.paused=status.state==="PAUSED";
    if(!this.seekTimer)this.currentTime=status.position;
    if(status.duration>0)this.duration=status.duration;
    if(previous!==this.paused)this.events.changed();
    this.events.progress();
    clearTimeout(this.timer);
    this.timer=window.setTimeout(()=>this.control("GET_STATUS"),900);
   }catch{
    if(epoch!==this.epoch)return;
    this.device=undefined;
    this.reset();
    this.events.failed();
   }
  };
  this.pending=this.pending.then(perform);
  return this.pending;
 }

 async load(id:string,position:number,volume:number){
  const device=this.device!;
  this.reset();
  const epoch=this.epoch;
  this.currentTime=position;
  this.src=id;
  await this.send(()=>Service.castTrack(device.id,id,position));
  if(epoch!==this.epoch)return false;
  this.control("SET_VOLUME",volume);
  return true;
 }

 control(command:string,value=0){
  if(this.src)void this.send(()=>Service.castControl(command,value));
 }
 volume(level:number){
  clearTimeout(this.levelTimer);
  this.levelTimer=window.setTimeout(()=>this.control("SET_VOLUME",level),100);
 }
 seek(position:number){
  this.currentTime=position;
  clearTimeout(this.seekTimer);
  this.seekTimer=window.setTimeout(()=>{
   this.seekTimer=0;this.control("SEEK",position);
  },140);
 }
 private reset(){
  this.epoch++;
  clearTimeout(this.timer);clearTimeout(this.levelTimer);clearTimeout(this.seekTimer);
  this.seekTimer=0;this.src="";this.paused=true;this.duration=NaN;
 }
 stop(){
  this.reset();
  this.pending=this.pending.then(()=>Service.stopCast()).catch(()=>{});
  return this.pending;
 }
}

export async function chooseCastDevice(demo:boolean,current:CastDevice|undefined,modal:(html:string)=>void,select:(device:CastDevice)=>void){
 modal(`${dialogHeading(`Chromecast`)}<div class="cast-devices" role="status">${t("Loading…")}</div>
  ${dialogFooter(`<button class="button primary" data-action="chromecast">${t("Refresh")}</button>`)}`);
 const list=document.querySelector<HTMLElement>(".cast-devices")!;
 try{
  const devices=demo?[]:await Service.castDevices();
  list.textContent=devices.length?"":t("No Chromecast devices found on this network.");
  if(!devices.length)list.insertAdjacentHTML("afterbegin",stationGlyph("cast"));
  for(const device of devices){
   const button=document.createElement("button");
   button.type="button";
   button.textContent=device.name;
   if(device.id===current?.id)button.insertAdjacentHTML("afterbegin",stationGlyph("check"));
   button.onclick=()=>select(device);
   list.append(button);
  }
 }catch{list.textContent=t("Chromecast unavailable");}
}
