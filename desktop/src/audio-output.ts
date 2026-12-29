import {t} from "./i18n";
import {recordFailure} from "./diagnostics";

type Output=Pick<HTMLMediaElement,"setSinkId">;
type Devices=MediaDevices&{selectAudioOutput?:()=>Promise<MediaDeviceInfo>};

// Sink identifiers are scoped to this WebView. Never sync them with the library.
export function audioOutput(elements:HTMLAudioElement[],context:()=>AudioContext|undefined,notify:(message:string)=>void){
 let selected="",label="",pending=false;
 const devices=navigator.mediaDevices as Devices|undefined;
 const targets=():Output[]=>{
  const graph=context() as (AudioContext&Partial<Output>)|undefined;
  if(graph)return typeof graph.setSinkId==="function"?[graph as Output]:[];
  return elements.every(el=>typeof el.setSinkId==="function")?elements:[];
 };
 function failure(){
  selected=label="";
  recordFailure("audio-output");notify(t("Output unavailable. Using the system default."));
 }
 async function route(id:string,name:string){
  if(pending)return;
  pending=true;
  const outputs=targets();
  try{
   if(!outputs.length)throw Error();
   for(const output of outputs)await output.setSinkId(id);
   selected=id;label=id?name:"";
  }catch{
   await Promise.allSettled(outputs.map(o=>o.setSinkId("")));
   failure();
  }finally{pending=false;}
 }
 async function refresh(){
  const select=document.querySelector<HTMLSelectElement>("#audio-output");
  if(!select)return;
  const available=targets().length&&devices?.enumerateDevices?await devices.enumerateDevices().catch(()=>null):null;
  const outputs=available?.filter(d=>d.kind==="audiooutput"&&d.deviceId&&d.deviceId!=="default")??[];
  if(!select?.isConnected)return;
  select.replaceChildren(new Option(t("System default"),""));
  for(const [i,d] of outputs.entries())select.add(new Option(d.label||t("Output device")+" "+(i+1),d.deviceId));
  if(selected&&!outputs.some(d=>d.deviceId===selected))select.add(new Option(label,selected));
  if(targets().length&&devices?.selectAudioOutput)select.add(new Option(t("Choose device"),"choose"));
  select.value=selected;select.disabled=pending||select.options.length<2;
  const system=document.querySelector<HTMLElement>("#system-sound");
  if(system)system.hidden=!select.disabled;
  select.onchange=async()=>{
   const value=select.value;
   select.disabled=true;
   try{
    if(value==="choose"){
     const d=await devices!.selectAudioOutput!();
     await route(d.deviceId,d.label||t("Output device"));
    }else await route(value,select.selectedOptions[0].text);
   }catch{/* Closing the native picker keeps the current selection. */}
   finally{void refresh();}
  };
 }
 devices?.addEventListener("devicechange",async()=>{
  if(selected&&!pending&&devices.enumerateDevices){
   const list=await devices.enumerateDevices().catch(()=>null);
   if(list&&!list.some(d=>d.kind==="audiooutput"&&d.deviceId===selected)){
    await route("","");failure();
   }
  }
  void refresh();
 });
 return {
  refresh,
  graphStarted(){if(selected)void route(selected,label).then(refresh);else void refresh()},
  current:()=>label||t("System default")
 };
}
