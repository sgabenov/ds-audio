import {equalizerBands, eqFrequencies, eqPresets} from "./audio-effects";
import {outputControls} from "./audio-output";
import {t} from "./i18n";
import "./audio-settings.css";

type Settings=Record<string,string>;
export function soundPanel(settings:Settings,platform:string,icon:(name:string)=>string){
 const bands=equalizerBands(settings);
 const toggle=(key:string,label:string,on=true)=>`<label class="check"><input type="checkbox" name="${key}" ${(settings[key]??String(on))==="true"?"checked":""}>${t(label)}</label>`;
 const select=(key:string,label:string,options:string[][])=>`<select name="${key}" aria-label="${t(label)}">${options.map(([id,text])=>`<option value="${id}" ${id===settings[key]?"selected":""}>${text}</option>`).join("")}</select>`;
 const speed=[.5,.75,1,1.25,1.5,1.75,2];
 return `<header class="sound-heading"><h2>${t("Audio settings")}</h2>
  <button type="button" class="icon-button" data-action="finish-audio-settings" aria-label="${t("Close")}">${icon("x")}</button>
  <button type="reset" class="button" form="audio-settings">${t("Reset audio")}</button></header>
  <div class="sound-content">
   ${outputControls(platform,icon("speaker"))}
   <form id="audio-settings">
    <div class="sound-mix">
     <section class="sound-equalizer">
      <div class="sound-title"><h3>${t("Equalizer")}</h3>
       ${select("equalizer","Preset",[...Object.keys(eqPresets),"Custom"].map(k=>[k,t(k)]))}</div>
      <div class="equalizer-bands">
       <div class="db-scale"><span>dB</span><div><span>+12</span><span>0</span><span>−12</span></div><span>Hz</span></div>
       <div class="sound-bands">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke"/></svg>
        ${eqFrequencies.map((hz,i)=>`<label class="eq-band"><span aria-hidden="true"></span>
         <input name="band${i}" type="range" min="-12" max="12" step="1" value="${bands[i]}" aria-label="${hz} Hz"><span>${hz>=1000?hz/1000+"k":hz}</span></label>`).join("")}
       </div>
      </div>
     </section>
     <div class="sound-levels">
      <label>${t("ReplayGain")}${select("replayGain","ReplayGain",[["off",t("Off")],["track",t("Track")],["album",t("Album")]])}</label>
      <label class="sound-level">${t("Preamp")}<input name="preamp" type="range" min="-12" max="12" step="1" value="${Number(settings.preamp)||0}"><output></output></label>
      <label class="sound-level">${t("Balance")}<input name="balance" type="range" min="-1" max="1" step=".05" value="${Number(settings.balance)||0}"><output></output></label>
      ${toggle("preventClipping","Prevent clipping")}
     </div>
    </div>
    <div class="sound-options">
     <label>${t("Playback speed")}${select("playbackSpeed","Playback speed",speed.map(n=>[String(n),n+"×"]))}</label>
     ${toggle("preservePitch","Preserve pitch")}
     ${toggle("visualizer","Audio visualizer",false)}
    </div>
    <p class="audio-note muted" hidden>${t("ReplayGain uses existing tags; tracks without tags keep their original level.")}</p>
    <footer class="sound-footer"><button type="submit" class="button primary" disabled>${t("Save")}</button></footer>
   </form>
  </div>`;
}

export function bindSoundPanel(settings:Settings,update:(values:Settings)=>void,save:(values:Settings)=>Promise<boolean>,routeDirty:()=>boolean){
 const form=document.querySelector<HTMLFormElement>("#audio-settings")!;
 const field=(key:string)=>form.elements.namedItem(key) as HTMLInputElement;
 const inputs=Array.from(form.querySelectorAll<HTMLInputElement>(".eq-band input"));
 field("playbackSpeed").value=settings.playbackSpeed||"1";
 const dialog=form.closest<HTMLElement>(".modal")!;
 const submit=form.querySelector<HTMLButtonElement>("button[type=submit]")!;
 function read(){
  const values:Settings={};
  for(const key of ["equalizer","preamp","balance","replayGain","playbackSpeed"])values[key]=field(key).value;
  for(const key of ["preservePitch","preventClipping","visualizer"])values[key]=String(field(key).checked);
  values.equalizerBands=JSON.stringify(inputs.map(input=>Number(input.value)));
  return values;
 }
 let saved=JSON.stringify(read());
 function refreshSave(){
  submit.disabled=dialog.inert||(!routeDirty()&&saved===JSON.stringify(read()));
 }
 function paint(){
  const points=inputs.map(input=>50-Number(input.value)*50/12);
  let path="M0 "+points[0]+" H5";
  for(let i=1;i<points.length;i++)path+=` C${10*i} ${points[i-1]} ${10*i} ${points[i]} ${10*i+5} ${points[i]}`;
  form.querySelector("path")!.setAttribute("d",path+" H100");
  for(const input of [...inputs,field("preamp"),field("balance")]){
   const v=Number(input.value),db=(v>0?"+":"")+v;
   const text=input.name==="balance"?(v===0?t("Center"):(v<0?"L ":"R ")+Math.round(Math.abs(v)*100)+"%"):db+" dB";
   input.style.setProperty("--level",50+50*v/Number(input.max)+"%");
   input.setAttribute("aria-valuetext",text);
   if(inputs.includes(input)){
    input.previousElementSibling!.textContent=db;
    input.previousElementSibling!.classList.toggle("adjusted",v!==0);
   }
   else input.nextElementSibling!.textContent=text;
  }
  form.querySelector<HTMLElement>(".audio-note")!.hidden=field("replayGain").value==="off";
 }
 function preview(){paint();refreshSave();update(read())}
 paint();
 form.oninput=event=>{
  const target=event.target as HTMLInputElement;
  if(target.name.startsWith("band"))field("equalizer").value="Custom";
  if(target.name==="equalizer"){
   const preset=equalizerBands({...settings,equalizer:target.value});
   inputs.forEach((input,i)=>input.value=String(preset[i]));
  }
  preview();
 };
 form.onreset=event=>{
  event.preventDefault();
  field("equalizer").value="Flat";
  for(const input of [...inputs,field("preamp"),field("balance")])input.value="0";
  field("replayGain").value="off";
  field("playbackSpeed").value="1";
  field("preservePitch").checked=field("preventClipping").checked=true;
  field("visualizer").checked=false;
  preview();
 };
 form.onsubmit=event=>{
  event.preventDefault();
  if(submit.disabled)return;
  const values=read();
  dialog.inert=true;
  submit.disabled=true;
  void save(values).then(ok=>{if(ok)saved=JSON.stringify(values)}).finally(()=>{
   dialog.inert=false;
   refreshSave();
  });
 };
 return refreshSave;
}
