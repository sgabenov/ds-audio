import {t} from "./i18n";
import {recordFailure} from "./diagnostics";
import {Service,type AudioDevice} from "./mygo";
import type {AudioEffects} from "./audio-effects";

type Choice={engine:string,id:string,name:string,pair:number};
type Devices=MediaDevices&{selectAudioOutput?:()=>Promise<MediaDeviceInfo>};
type SinkContext=AudioContext&{setSinkId?:(id:string)=>Promise<void>};
const engines:Record<string,string>={web:"System default",coreaudio:"Core Audio",pipewire:"PipeWire",alsa:"ALSA",asio:"ASIO"};
const storageKey="dsaudio.output.v1";

export function audioOutput(elements:HTMLAudioElement[],effects:AudioEffects,platform:()=>string,demo:boolean,failed:()=>void,notify:(message:string)=>void){
 const media=navigator.mediaDevices as Devices|undefined;
 const systems=()=>platform()==="darwin"?["coreaudio"]:platform()==="windows"?["web","asio"]:["pipewire","alsa","web"];
 const defaults=(engine=systems()[0]):Choice=>({engine,id:"",name:"",pair:0});
 let selected=defaults(),channels=0,problem="",active=false,revision=0,scan=0;
 let pending:Promise<void>|undefined;
 let preview:{saved:Choice,changed:()=>void}|undefined;
 let idle=0;
 let dispose=()=>{};
 // Do not monopolize a DAC or an exclusive driver while the player is idle.
 function releaseWhenIdle(){
  clearTimeout(idle);
  if(elements.some(el=>!el.paused))return;
  idle=window.setTimeout(()=>{
   if(active&&!pending&&preferred()&&selected.engine!=="web"&&elements.every(el=>el.paused))disconnect();
  },3000);
 }
 elements.forEach(el=>el.addEventListener("pause",releaseWhenIdle));
 const preferred=()=>selected.engine==="asio"||!!selected.id;
 const current=()=>selected.name||(selected.engine==="asio"?"ASIO":t("System default"));
 function restore(){
  selected=defaults();
  if(demo)return;
  try{
   const item=JSON.parse(localStorage.getItem(storageKey)||"null");
   if(item&&systems().includes(item.engine)&&typeof item.name==="string"&&typeof item.id==="string"&&Number.isInteger(item.pair)&&item.pair>=0&&item.pair<=126&&item.pair%2===0)selected=item;
  }catch{/* No persisted route. */}
 }
 function disconnect(){
  clearTimeout(idle);
  revision++;
  dispose();dispose=()=>{};active=false;
  if(effects.outputContext)effects.outputBus(elements).disconnect();
 }
 function fault(message:string){
  disconnect();problem=message;
  recordFailure("audio-output");
  failed();notify(message);
  void refresh();
 }
 async function native(bus:GainNode,version:number){
  const context=effects.outputContext!;
  const token=Date.now()+"-"+version;
  const count=await Service.openAudioOutput(token,selected.engine,selected.id,selected.pair,context.sampleRate);
  channels=count;
  const stop=()=>void Service.closeAudioOutput(token).catch(()=>{});
  dispose=stop;
  // The default WebView destination only receives silence. PCM from both
  // decks travels in ordered, bounded blocks to a single native endpoint.
  const tap=context.createScriptProcessor(2048,2,2);
  let buffered=0,tail=Promise.resolve(),lastPlaying=0;
  tap.onaudioprocess=event=>{
   if(version!==revision)return;
   if(elements.some(el=>!el.paused))lastPlaying=context.currentTime;
   else if(!lastPlaying||context.currentTime-lastPlaying>.12)return;
   if(buffered>=6){fault(t("Output unavailable or busy."));return}
   const left=event.inputBuffer.getChannelData(0),right=event.inputBuffer.getChannelData(1);
   const block=new Float32Array(left.length*2);
   for(let i=0;i<left.length;i++){block[i*2]=left[i];block[i*2+1]=right[i]}
   const data=btoa(String.fromCharCode(...new Uint8Array(block.buffer)));
   buffered++;
   tail=tail.then(async()=>{
    if(version===revision)await Service.writeAudioOutput(token,data);
   }).catch(()=>{if(version===revision)fault(t("Output unavailable or busy."))}).finally(()=>buffered--);
  };
  dispose=()=>{tap.onaudioprocess=null;tap.disconnect();stop()};
  bus.connect(tap).connect(context.destination);
 }
 async function browser(bus:GainNode){
  const ctx=effects.outputContext as SinkContext;
  if(!ctx.setSinkId){
   // Older WebViews only expose setSinkId on the media element.
   const player=new Audio(),stream=ctx.createMediaStreamDestination();
   if(!player.setSinkId||selected.pair)throw Error();
   channels=2;
   dispose=()=>{player.pause();player.srcObject=null;stream.stream.getTracks().forEach(track=>track.stop())};
   await player.setSinkId(selected.id);
   player.srcObject=stream.stream;
   bus.connect(stream);
   await player.play();
   return;
  }
  await ctx.setSinkId(selected.id);
  const dest=ctx.destination;
  channels=Math.min(dest.maxChannelCount||2,128);
  if(selected.pair+2>channels)throw Error();
  dest.channelCount=selected.pair+2;
  if(!selected.pair){bus.connect(dest);return}
  const split=ctx.createChannelSplitter(2),join=ctx.createChannelMerger(selected.pair+2);
  bus.connect(split);
  split.connect(join,0,selected.pair);
  split.connect(join,1,selected.pair+1);
  join.connect(dest);
  dispose=()=>{split.disconnect();join.disconnect()};
 }
 async function connect(){
  disconnect();
  problem="";
  if(demo)return;
  if(!preferred()&&!effects.outputContext)return;
  const bus=effects.outputBus(elements);
  bus.disconnect();
  const context=effects.outputContext as SinkContext;
  if(!preferred()){
   if(context.setSinkId)await context.setSinkId("");
   context.destination.channelCount=2;
   bus.connect(context.destination);
  }else if(!selected.id){
   problem=t("Choose an ASIO driver to play.");
   failed();
   return;
  }else if(selected.engine==="web")await browser(bus);
  else await native(bus,revision);
  await effects.resume();
  active=true;
  releaseWhenIdle();
 }
 function persist(choice:Choice){
  if(!demo)localStorage.setItem(storageKey,JSON.stringify(choice));
 }
 // Playback preferences still route immediately. Only the dialog previews a device.
 function previewRoute(changed:()=>void){
  const session={saved:selected,changed};
  preview=session;
  const dirty=()=>selected.engine!==session.saved.engine||selected.id!==session.saved.id||selected.pair!==session.saved.pair;
  return {
   dirty,
   save(){
    if(dirty())persist(selected);
    session.saved=selected;
   },
   close(){
    preview=undefined;
    if(!dirty())return;
    if(pending)void pending.then(()=>route(session.saved,false));
    else void route(session.saved,false);
   }
  };
 }
 function route(choice:Choice,remember=true){
  if(pending)return pending;
  if(selected.engine!==choice.engine||selected.id!==choice.id)channels=0;
  selected=choice;
  if(preview)preview.changed();
  else if(remember)try{persist(choice)}catch{/* Session-only selection. */}
  pending=connect().catch(()=>fault(t("Output unavailable or busy."))).finally(()=>{pending=undefined;void refresh()});
  void refresh();
  return pending;
 }
 async function prepare(){
  clearTimeout(idle);
  if(pending)await pending;
  else if(!active&&preferred())await route(selected);
  return !problem;
 }
 async function available(engine:string):Promise<AudioDevice[]>{
  if(demo)return [];
  if(engine!=="web")return (await Service.audioDevices(engine))||[];
  if(!media?.enumerateDevices)return [];
  const devices=await media.enumerateDevices();
  return devices.filter(d=>d.kind==="audiooutput"&&d.deviceId&&d.deviceId!=="default")
   .map((d,i)=>({id:d.deviceId,name:d.label||t("Output device")+" "+(i+1),channels:0}));
 }
 async function refresh(){
  const key=++scan;
  const panels=Array.from(document.querySelectorAll<HTMLElement>("[data-audio-route]"));
  if(!panels.length)return;
  const {engine,id,pair}=selected,asio=engine==="asio";
  let list:AudioDevice[]=[],unavailable=false;
  try{list=await available(engine)}catch{unavailable=true}
  if(scan!==key)return;
  const found=list.find(d=>d.id===id),systemName=list.find(d=>d.system)?.name;
  const count=channels||found?.channels||0;
  for(const panel of panels){
   if(!panel.isConnected)continue;
   const select=(s:string)=>panel.querySelector<HTMLSelectElement>(s)!;
   const system=select(".output-engine"),dev=select(".output-device"),pairs=select(".output-pair");
   system.replaceChildren(...systems().map(e=>new Option(e==="web"?(platform()==="windows"?"Windows":t("System default")):engines[e],e)));
   system.value=engine;
   system.disabled=!!pending;
   system.hidden=systems().length===1;
   system.onchange=()=>void route(defaults(system.value));
   const detail=panel.querySelector<HTMLElement>(".output-detail");
   panel.querySelector("label.output-name")!.textContent=asio?t("ASIO driver"):detail?t("Audio output"):t("Output device");
   if(detail){
    const deviceName=!id&&!asio?systemName:"";
    detail.textContent=[deviceName,system.hidden?engines[engine]:""].filter(Boolean).join(" · ");
   }
   const defaultName=t("System default")+(!detail&&systemName?" · "+systemName:"");
   dev.replaceChildren(new Option(asio?t("Choose driver later"):defaultName,""));
   for(const d of list)dev.add(new Option(d.name,d.id));
   if(id&&!found)dev.add(new Option(current(),id));
   if(engine==="web"&&media?.selectAudioOutput)dev.add(new Option(t("Choose device"),"choose"));
   dev.value=id;
   dev.disabled=!!pending||dev.options.length<2;
   dev.onchange=async()=>{
    if(dev.value==="choose"){
     try{
      const d=await media!.selectAudioOutput!();
      if(!panel.isConnected||panel.closest("[inert]"))return;
      await route({engine,id:d.deviceId,name:d.label||t("Output device"),pair:0});
     }catch{void refresh()}
    }else void route(dev.value?{engine,id:dev.value,name:dev.selectedOptions[0].text,pair:0}:defaults(engine));
   };
   pairs.replaceChildren();
   for(let i=0;i+1<count;i+=2)pairs.add(new Option((i+1)+"–"+(i+2),String(i)));
   pairs.value=String(pair);
   pairs.parentElement!.hidden=!id||count<4;
   pairs.disabled=!!pending;
   pairs.onchange=()=>void route({...selected,pair:Number(pairs.value)});
   const message=problem||(unavailable||id&&!found?t("Output unavailable or busy."):asio&&!id?t("Choose an ASIO driver to play."):"");
   const status=panel.querySelector<HTMLElement>(".output-status")!;
   status.hidden=!message;
   status.querySelector("span")!.textContent=message;
   const retry=status.querySelector<HTMLButtonElement>(".output-retry")!;
   retry.onclick=()=>void (id?route(selected):refresh());
   const reset=status.querySelector<HTMLButtonElement>(".output-default")!;
   reset.hidden=!preferred()&&engine===systems()[0];
   reset.onclick=()=>void route(defaults());
   const sound=panel.querySelector<HTMLButtonElement>("#system-sound");
   if(sound)sound.hidden=!dev.disabled;
  }
 }
 media?.addEventListener("devicechange",async()=>{
  const version=revision;
  if(active&&selected.engine==="web"&&selected.id){
   const outputs=await available("web").catch(()=>[]);
   if(version===revision&&!outputs.some(d=>d.id===selected.id))fault(t("Output unavailable or busy."));
  }
  void refresh();
 });
 window.addEventListener("pagehide",disconnect);
 return {refresh,prepare,current,restore,previewRoute};
}

export function outputControls(platform:string,dialogIcon?:string){
 const id=dialogIcon?"sound-output":"audio-output";
 return `<div data-audio-route class="sound-route" data-preference="Output device">
  <div class="sound-devices">
   ${dialogIcon?`<span class="sound-speaker">${dialogIcon}</span>`:""}
   <div><label class="output-name" for="${id}">${t("Output device")}</label>
    <select class="output-device" id="${id}" disabled><option>${t("System default")}</option></select>
    ${dialogIcon?'<span class="output-detail"></span>':""}</div>
   <label hidden>${t("Channels")}<select class="output-pair"></select></label>
   <select aria-label="${t("Audio system")}" class="output-engine" hidden></select>
   ${platform==="darwin"&&!dialogIcon?`<button class="button" id="system-sound" data-action="system-sound" hidden>${t("Sound settings")}</button>`:""}
  </div>
  <div class="output-status" role="status" hidden><span></span><button type="button" class="button output-retry">${t("Retry")}</button>
  <button type="button" class="button output-default">${t("System default")}</button></div>
 </div>`;
}
