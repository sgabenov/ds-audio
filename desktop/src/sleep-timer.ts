import {infoNote} from "./info-note";
import {dialogHeading, dialogFooter} from "./dialogs";
import {Service,events} from "./mygo";
import {countLabel, t} from "./i18n";
import "./sleep-timer.css";

type Mode="minutes"|"tracks"|"queue";
type Action="pause"|"sleep"|"shutdown";
type Plan={mode:Mode;amount:number;action:Action;deadline:number;remaining:number};
const actions={pause:"Stop playback",sleep:"Sleep computer",shutdown:"Shut down computer"};
const clock=(ms:number)=>{
 const n=Math.max(0,Math.ceil(ms/1000));
 return [Math.floor(n/3600)||null,Math.floor(n/60)%60,n%60].filter(v=>v!==null)
  .map(v=>String(v).padStart(2,"0")).join(":");
};

export function playbackTimer(demo:boolean,pause:()=>void,notify:(message:string)=>void){
 let plan:Plan|undefined,epoch=0,interval:number|undefined,pendingPower=false;
 let editor:HTMLDialogElement|undefined,warning:HTMLDialogElement|undefined;
 const fail=(err:unknown)=>notify(String(err));
 const schedule=(minutes:number)=>demo?Promise.resolve():Service.setSleepAlarm(epoch,minutes);
 function status(){
  if(!plan)return t("Off");
  const value=plan.mode==="minutes"?clock(plan.deadline-Date.now()):
    plan.mode==="tracks"?countLabel(plan.remaining,"Tracks"):t("End of queue");
  return value+" · "+t(actions[plan.action]);
 }
 function update(){
  const label=t("Sleep timer")+(plan?" · "+status():"");
  for(const btn of document.querySelectorAll<HTMLElement>('[data-action="sleep-timer"]')){
   btn.title=label;
   btn.setAttribute("aria-label",label);
   btn.setAttribute("aria-pressed",String(!!plan));
  }
  document.querySelectorAll("[data-timer-status]").forEach(el=>el.textContent=status());
 }
 function cancel(){
  epoch++;
  pendingPower=false;
  plan=undefined;
  clearInterval(interval);
  warning?.close();
  warning=undefined;
  void schedule(0).catch(fail);
  update();
 }
 function dialog(content:string){
  const node=document.createElement("dialog");
  node.className="sleep-panel";
  node.setAttribute("aria-label",t("Sleep timer"));
  node.innerHTML=content;
  node.addEventListener("close",()=>node.remove(),{once:true});
  document.body.append(node);
  return node;
 }
 async function finish(){
  if(!plan)return;
  const {action,deadline}=plan;
  plan=undefined;
  clearInterval(interval);
  editor?.close();
  pause();
  update();
  const id=++epoch;
  pendingPower=action!=="pause";
  await schedule(0);
  if(id!==epoch)return;
  if(action==="pause"){notify(t("Sleep timer finished"));return;}
  // Never power down on a stale timer after waking from a long sleep.
  if(deadline&&Date.now()-deadline>60000){pendingPower=false;notify(t("Power action cancelled"));return;}
  if(!demo)await Service.beginPowerWarning(action);
  if(id!==epoch)return;
  const node=warning=dialog(`<h2>${t(actions[action])}</h2>
    <p>${t("Playback stopped. Save your work before the countdown ends.")}</p>
    <output class="power-clock">00:30</output>
    <button class="button primary" autofocus>${t("Cancel")}</button>`);
  const abort=()=>{cancel();notify(t("Power action cancelled"));};
  node.oncancel=abort;
  node.querySelector("button")!.onclick=abort;
  node.showModal();
  const due=Date.now()+30000;
  const display=node.querySelector("output")!;
  interval=window.setInterval(()=>{
   const left=due-Date.now();
   display.textContent=clock(left);
   if(left>0)return;
   if(left < -10000||!node.open||document.hidden){abort();return;}
   clearInterval(interval);
   node.close();
   warning=undefined;
   pendingPower=false;
   if(!demo)void Service.finishPowerWarning().catch(fail);
  },250);
 }
 function expire(){
  void finish().catch(err=>{cancel();fail(err);});
 }
 if(!demo)events.sleepAlarm.on(id=>{
  if(id===epoch&&plan?.mode==="minutes")expire();
 });
 async function start(mode:Mode,amount:number,action:Action){
  const id=++epoch;
  clearInterval(interval);
  const minutes=mode==="minutes"?amount:0;
  plan={mode,amount,remaining:amount,action,deadline:minutes?Date.now()+minutes*60000:0};
  update();
  if(minutes)interval=window.setInterval(()=>{
   if(plan&&Date.now()>=plan.deadline)expire();
   else update();
  },1000);
  try{await schedule(minutes);}
  catch(err){if(epoch===id)cancel();throw err;}
  if(epoch===id)notify(t("Sleep timer")+" · "+status());
 }
 function open(canCount:boolean){
  if(pendingPower||editor?.open)return;
  const node=editor=dialog(`<form>
   ${dialogHeading(t("Sleep timer"))}
   ${plan?`<div class="timer-active"><output data-timer-status>${status()}</output><button type="button" class="timer-cancel">${t("Cancel timer")}</button></div>`:""}
   <label>${t("Stop after")}<select name="mode">
    <option value="minutes">${t("Minutes")}</option>
    <option value="tracks" ${canCount?"":"disabled"}>${t("Number of tracks")}</option>
    <option value="queue" ${canCount?"":"disabled"}>${t("End of queue")}</option>
   </select></label>
   <div class="timer-amount"><div></div><input name="amount" type="number" step="1" min="1" required></div>
   ${infoNote("")}
   <label>${t("When finished")}<select name="action">${Object.entries(actions).map(([key,label])=>`<option value="${key}">${t(label)}</option>`).join("")}</select></label>
   <p class="timer-risk">${t("A 30-second countdown lets you cancel. Save your work first.")}</p>
   ${dialogFooter('<button type="submit" class="button primary"></button>')}
  </form>`);
  node.classList.add("modal","standard-dialog");
  const form=node.querySelector("form")!;
  const [mode,action]=form.querySelectorAll("select");
  const amount=form.querySelector("input")!;
  const submit=form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const hint=form.querySelector<HTMLElement>(".info-note span")!;
  const presets=form.querySelector<HTMLElement>(".timer-amount div")!;
  function refreshAction(){
   form.querySelector<HTMLElement>(".timer-risk")!.hidden=action.value==="pause";
   submit.textContent=t(action.value==="shutdown"?"Schedule shutdown":action.value==="sleep"?"Schedule sleep":plan?"Restart timer":"Start timer");
  }
  function refreshMode(){
   const timed=mode.value==="minutes";
   amount.disabled=mode.value==="queue";
   amount.parentElement!.hidden=amount.disabled;
   amount.max=timed?"1440":"99999";
   amount.setAttribute("aria-label",mode.selectedOptions[0].text);
   amount.value=String(mode.value===plan?.mode?plan.amount:timed?30:1);
   presets.innerHTML=(timed?[15,30,45,60,90]:[1,2,3,5,10]).map(n=>`<button type="button">${n}</button>`).join("");
   const mark=()=>presets.querySelectorAll("button").forEach(btn=>btn.setAttribute("aria-pressed",String(amount.value===btn.textContent)));
   presets.querySelectorAll("button").forEach(btn=>btn.onclick=()=>{amount.value=btn.textContent!;mark();});
   amount.oninput=mark;
   mark();
   hint.textContent=t(timed?"Time continues while paused.":amount.disabled?"Stops after one pass, even with repeat on.":"Includes the current track. Skipped tracks do not count.");
  }
  mode.value=canCount&&plan?plan.mode:"minutes";
  action.value=plan?.action||"pause";
  mode.onchange=refreshMode;action.onchange=refreshAction;
  refreshMode();refreshAction();
  form.querySelectorAll<HTMLButtonElement>("[data-action=close-modal]").forEach(button=>button.onclick=()=>node.close());
  const disarm=form.querySelector<HTMLButtonElement>(".timer-cancel");
  if(disarm)disarm.onclick=()=>{cancel();node.close();};
  form.onsubmit=e=>{
   e.preventDefault();
   node.close();
   void start(mode.value as Mode,amount.disabled?0:amount.valueAsNumber,action.value as Action).catch(fail);
  };
  node.showModal();
 }
 return {open,update,
  get queueEnd(){return plan?.mode==="queue";},
  get countingTracks(){return plan?.mode==="tracks";},
  get lastTrack(){return plan?.mode==="tracks"&&plan.remaining===1;},
  stopSession(){
   if(plan||pendingPower){cancel();notify(t("Timer cancelled"));}
  },
  onPlay(live:boolean){if(pendingPower||live&&plan&&plan.mode!=="minutes")cancel();},
  completed(last:boolean){
   if(!plan||plan.mode==="minutes")return false;
   if(plan.mode==="tracks"&&--plan.remaining>0){update();return false;}
   if(plan.mode==="queue"&&!last)return false;
   expire();
   return true;
  }
 };
}
