import {infoNote} from "./info-note";
import {Service} from "./mygo";
import {t} from "./i18n";

export function remotePanel(){
 return `<section id="remote-panel"><h2>${t("Remote control")}</h2><div role="status">${t("Loading…")}</div></section>`;
}
export function bindRemote(root:HTMLElement,h:(text:string)=>string,demo:boolean){
 const panel=root.querySelector<HTMLElement>("#remote-panel [role=status]");
 if(!panel)return;
 if(demo){panel.textContent=t("Available in the desktop app");return}
 const failed=()=>panel.textContent=t("Remote control unavailable");
 async function draw(){
  const state=await Service.remoteStatus();
  if(!panel?.isConnected)return;
  if(!state.running){
   panel.innerHTML=`<label class="setting-row"><span>${t("Access")}</span><select>
    <option value="">${t("This computer only")}</option>${state.addresses.map(ip=>`<option value="${h(ip)}">${t("Local network")} · ${h(ip)}</option>`).join("")}
    </select></label>${infoNote("Choose a private network address to connect a phone. Access ends when DS Audio quits.")}
    <div class="actions"><button class="button primary">${t("Start remote control")}</button></div>`;
  }else{
   panel.innerHTML=state.url?
    `<div class="setting-row"><span>${t("Open on your phone")}</span><strong>${h(state.url)}</strong></div>
     <div class="setting-row"><span>${t("Pairing code")}</span><strong id="pair-code">${state.paired?t("Connected"):h(state.code)||t("Code expired")}</strong></div>
     ${infoNote("Verify the certificate fingerprint before entering the code. The code works once for five minutes.")}
     <small>SHA-256</small><code>${h(state.fingerprint)}</code>`
    :`<p class="setting-note">${t("Local API and CLI are active.")}</p>`;
   panel.insertAdjacentHTML("beforeend",`<div class="actions"><button class="button">${t("Stop remote control")}</button></div>`);
   if(state.code)setTimeout(()=>{if(panel.isConnected&&!panel.querySelector("button")?.disabled)void draw().catch(failed)},3000);
  }
  const button=panel.querySelector("button")!;
  button.onclick=async()=>{
   button.disabled=true;
   try{
    if(state.running)await Service.stopRemote();
    else await Service.startRemote(panel.querySelector("select")!.value);
    await draw();
   }catch{button.disabled=false;panel.querySelector(".remote-error")?.remove();panel.insertAdjacentHTML("beforeend",`<p class="remote-error" role="alert">${t("Remote control unavailable")}</p>`)}
  };
 }
 void draw().catch(failed);
}
