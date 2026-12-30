import {confirmChange} from "./dialogs";
import {Service,type ServiceAccounts,type State,type OnlineReview} from "./mygo";
import {enabledTypes,releaseTypes} from "./release-types";
import {t} from "./i18n";
import "./online-settings.css";

const kinds=[
 ["artist","Artist details","mic",["MusicBrainz","Last.fm"]],
 ["releases","Discography","disc-3",["MusicBrainz","Deezer"]],
 ["photos","Artist photos","user-round",["Deezer","fanart.tv"]],
 ["covers","Album covers","image",["Cover Art Archive","Deezer","fanart.tv"]],
 ["lyrics","Lyrics","captions",["LRCLIB"]]
] as const;
const tabs=["Source priority","Online discography","Library update","Services"];
const extra=["Last.fm","fanart.tv"];
const builtIn=["MusicBrainz","Deezer","Cover Art Archive","LRCLIB"];
let tab=0;
export function openDiscographySettings(){tab=1}
type Escape=(s:string)=>string;
const button=(action:string,label:string,primary=false)=>`<button type="button" class="button ${primary?"primary":""}" data-online="${action}">${t(label)}</button>`;
const option=(key:string,label:string)=>`<option value="${key}">${t(label)}</option>`;
const row=(name:string,html:string)=>`<label class="setting-row" data-preference="${name}"><span>${t(name)}</span>${html}</label>`;
const checkbox=(name:string)=>`<input type="checkbox" name="${name}">`;
const photos=[["artist","With online discography"],["visible","Visible artists"],["local","Local photos only"]];
function uses(service:string){return kinds.filter(k=>k[3].some(v=>v===service)).map(k=>t(k[1])).join(" · ")}
export function onlineSettings(state:State,icon:(name:string)=>string,h:Escape){
 return `<form id="discography-preferences">
 <nav class="online-tabs section-tabs">${tabs.map((label,i)=>`<button type="button" data-tab="${i}" data-preference="${label}" aria-pressed="${tab===i}">${t(label)}</button>`).join("")}</nav>
 <section data-panel="0">
  <div class="online-matrix">
   <div><span>${t("Type")}</span><span>${t("First choice")}</span><span>${t("Fallback")}</span></div>
   ${kinds.map(([id,label,glyph])=>`<div data-preference="${label}"><span>${icon(glyph)}${t(label)}</span>
   <select name="first.${id}" aria-label="${h(t(label)+" · "+t("First choice"))}"></select>
   <select name="fallback.${id}" aria-label="${h(t(label)+" · "+t("Fallback"))}"></select></div>`).join("")}
  </div>
  <p class="setting-note">${t("Any tries the other connected sources in order. Local and server data always come first.")}</p>
 </section>
 <section data-panel="1" hidden>
  ${row("Load artist details and discography automatically",checkbox("autoArtist"))}
  ${row("Artist photos",`<select name="artistPhotos">${photos.map(([v,l])=>option(v,l)).join("")}</select>`)}
  <div class="setting-row" data-preference="Default release types"><span>${t("Default release types")}</span>
   <button type="button" class="types-choice" aria-expanded="true" aria-controls="release-types"><span></span>${icon("chevron-up")}</button>
  </div>
  <div id="release-types" role="group" aria-label="${t("Default release types")}">
   <label>${checkbox("all")}${t("All release types")}<small aria-live="polite"></small></label>
   <div>${releaseTypes.map(([id,label,glyph])=>`<label><input type="checkbox" name="kind" value="${id}">${icon(glyph)}${t(label)}</label>`).join("")}</div>
  </div>
 </section>
 <section data-panel="2" hidden>
  <div data-setup>
   ${row("Library",`<select name="scope">${option("all","Entire library")}${option("local","Local music")}${state.profiles.map(p=>`<option value="${h(p.id)}">${h(p.name||p.providerType)}</option>`).join("")}</select>`)}
   ${row("Update mode",`<select name="mode">${option("missing","Missing data only")}${option("stale","Missing and outdated data")}${option("all","All online data")}</select>`)}
   <h2>${t("What to update")}</h2>
   ${kinds.map(([id,label])=>`<label class="setting-row"><span>${t(label)}<small data-order="${id}"></small></span><input type="checkbox" name="include" value="${id}" ${id==="lyrics"?"":"checked"}></label>`).join("")}
   <p class="setting-note">${t("Selected services receive artist, album or track names. Only the DS Audio cache is updated after review.")}</p>
   <div class="actions"><span data-check-note></span>${button("check","Check library",true)}</div>
  </div>
  <div data-review hidden></div>
 </section>
 <section data-panel="3" hidden>
  <h2>${t("No sign-in required")}</h2>
  ${builtIn.map(name=>`<div class="setting-row" data-preference="${name}"><span>${name}<small>${uses(name)}</small></span>${icon("check")}</div>`).join("")}
  <h2>${t("Additional services")}</h2>
  ${extra.map((name,i)=>`<div class="setting-row" data-preference="${name}"><span>${name} <em data-user="${i}"></em><small>${uses(name)}${i?"":" · "+t("Scrobbling")}</small></span>${button("account"+i,"Connect")}</div>`).join("")}
  <div data-auth hidden></div>
  ${row("Scrobble to Last.fm",checkbox("scrobble"))}
  ${row("Share now playing",checkbox("lastNow"))}
  <p class="setting-note">${t("Only new plays are shared. Skips, radio and podcasts are excluded.")}</p>
 </section>
 <div class="actions" data-footer><span role="status"></span>${button("reset","Cancel")}<button type="submit" class="button primary">${t("Save")}</button></div>
 <p role="alert"></p>
 </form>`;
}

export function bindOnlineSettings(form:HTMLFormElement,state:State,h:Escape,demo:boolean,save:(values:Record<string,string>)=>Promise<void>,updated:()=>void){
 const get=<T extends HTMLElement=HTMLElement>(s:string)=>form.querySelector<T>(s)!;
 const fields=(name:string)=>Array.from(form.querySelectorAll<HTMLInputElement>(`[name="${name}"]`));
 const input=(name:string)=>get<HTMLInputElement>(`[name="${name}"]`);
 const select=(name:string)=>get<HTMLSelectElement>(`[name="${name}"]`);
 const action=(name:string)=>get<HTMLButtonElement>(`[data-online="${name}"]`);
 const submit=get<HTMLButtonElement>("[type=submit]"),message=get("[role=status]"),error=get("[role=alert]"),auth=get("[data-auth]");
 const offline=state.settings.libraryOffline==="true";
 let accounts:ServiceAccounts={last:"",fan:false,pending:false},baseline="",busy=false,ready=false,reviewing=false;
 const connected=(name:string)=>name==="Last.fm"?!!accounts.last:name==="fanart.tv"?accounts.fan:true;
 const selected=()=>fields("kind").filter(el=>el.checked).map(el=>el.value);
 function values(){
  const result:Record<string,string>={discographyTypes:selected().length===releaseTypes.length?"all":selected().join(","),artistPhotos:select("artistPhotos").value};
  for(const key of ["autoArtist","scrobble","lastNow"])result[key]=String(input(key).checked);
  for(const [id] of kinds)for(const prefix of ["first.","fallback."])result[prefix+id]=select(prefix+id).value;
  result.onlineLyrics=String(result["first.lyrics"]!=="off");
  result.discographySource=result["first.releases"];
  return result;
 }
 function choices(reset:boolean){
  const cfg=state.settings;
  for(const [id,,,list] of kinds){
   const a=select("first."+id),b=select("fallback."+id),available=list.filter(connected);
   let first=reset?cfg["first."+id]:a.value;
   if(reset&&id==="lyrics")first=cfg.onlineLyrics==="false"?"off":"LRCLIB";
   if(!first&&id==="releases")first=cfg.discographySource;
   const second=reset?cfg["fallback."+id]||"any":b.value;
   a.replaceChildren(...available.map(n=>new Option(n,n)),new Option(t("Off"),"off"));
   a.value=first==="off"||available.some(n=>n===first)?first:available[0];
   const rest=available.filter(n=>n!==a.value);
   b.replaceChildren(new Option(t("Any"),"any"),new Option(t("None"),"none"),...rest.map(n=>new Option(n,n)));
   b.value=second==="none"||rest.some(n=>n===second)?second:"any";
   b.disabled=a.value==="off";
   const order=[a.value,...rest.filter(n=>b.value==="any"||b.value===n)];
   const box=get<HTMLInputElement>(`[name=include][value="${id}"]`);
   box.disabled=b.disabled||id==="photos"&&select("artistPhotos").value==="local";
   get(`[data-order="${id}"]`).textContent=box.disabled?t("Off"):order.join(" → ");
   b.title=b.value==="any"?order.slice(1).join(" → "):"";
  }
 }
 function reset(){
  const cfg=state.settings;
  select("artistPhotos").value=cfg.artistPhotos||"artist";
  for(const el of fields("kind"))el.checked=enabledTypes(cfg).some(([id])=>id===el.value);
  input("autoArtist").checked=cfg.autoArtist==="true";
  input("scrobble").checked=!!accounts.last&&cfg.scrobble==="true";
  input("lastNow").checked=input("scrobble").checked&&cfg.lastNow==="true";
  choices(true);baseline=JSON.stringify(values());sync();
 }
 const included=()=>fields("include").filter(el=>!el.disabled&&el.checked).map(el=>el.value);
 function sync(status=""){
  const n=selected().length,all=input("all");
  all.checked=n===releaseTypes.length;all.indeterminate=n>0&&!all.checked;
  get("#release-types small").textContent=n+" / "+releaseTypes.length;
  get(".types-choice span").textContent=all.checked?t("All types"):n+" / "+releaseTypes.length;
  input("scrobble").disabled=!accounts.last;
  input("lastNow").disabled=!input("scrobble").checked;
  const dirty=baseline!==JSON.stringify(values());
  message.textContent=n?status:t("Select at least one type.");
  submit.disabled=!ready||!dirty||busy||!n;
  action("reset").disabled=!dirty||busy;
  get("[data-footer]").hidden=tab===2&&!dirty;
  action("check").disabled=dirty||offline||!included().length||!ready||busy;
  get("[data-check-note]").textContent=offline?t("Offline mode"):dirty?t("Save changes first"):status;
  for(const [i,name] of extra.entries()){
   action("account"+i).disabled=busy||dirty||!ready||offline&&!connected(name);
   action("account"+i).textContent=t(connected(name)?"Disconnect":"Connect");
   get(`[data-user="${i}"]`).textContent=i?accounts.fan?t("Connected"):"":accounts.last;
  }
 }
 function show(i:number){
  tab=i;
  form.querySelectorAll<HTMLElement>("[data-panel]").forEach(el=>el.hidden=Number(el.dataset.panel)!==i);
  form.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach(el=>el.setAttribute("aria-pressed",String(Number(el.dataset.tab)===i)));
  if(i!==3){auth.hidden=true;auth.replaceChildren()}
  if(i===3&&accounts.pending)connectForm(0);
  sync();
 }
 function connectForm(i:number){
  const last=i===0,pending=last&&accounts.pending;
  auth.hidden=false;
  action("account"+i).closest(".setting-row")!.after(auth);
  auth.innerHTML=`<strong>${extra[i]}</strong>
  ${pending?`<p class="setting-note">${t("Approve access in your browser, then finish connecting.")}</p>`:`
   ${row("API key",'<input type="password" name="apiKey" autocomplete="new-password" maxlength="256">')}
   ${row(last?"Shared secret":"Personal key (optional)",'<input type="password" name="secret" autocomplete="new-password" maxlength="256">')}`}
  <div class="actions">${pending?"":button("keys","Get API key")}${button("cancel","Cancel")}${button("connect",pending?"Finish connecting":"Connect",true)}</div>`;
  auth.dataset.index=String(i);
  if(!pending)input("apiKey").focus();
 }
 function display(review:OnlineReview){
  reviewing=true;
  const panel=get("[data-review]");
  get("[data-setup]").hidden=true;panel.hidden=false;
  const summary=`${review.checked} / ${review.total} · ${t("Errors")} ${review.failed}`;
  if(review.running){
   panel.innerHTML=`<p role="status">${t("Checking for updates…")} ${summary}</p><progress max="${review.total||1}" value="${review.checked}"></progress><div class="actions">${button("stop","Stop")}</div>`;
   setTimeout(()=>{if(form.isConnected&&reviewing)void poll().catch(fail)},750);return;
  }
  const matches=review.choices||[];
  panel.innerHTML=`<h2>${t("Review changes")}</h2><p class="setting-note">${summary}</p>
   ${kinds.map(([id,label])=>review.found[id]||id==="releases"&&matches.length?`<label class="setting-row"><span>${t(label)} · ${review.found[id]||0}</span><input type="checkbox" name="apply" value="${id}" data-count="${review.found[id]||0}" checked></label>`:"").join("")||t("No results")}
   ${matches.length?`<h2>${t("Choose artist")}</h2>`:""}
   ${matches.map(m=>`<label class="setting-row"><span>${h(m.artist)} · ${h(m.provider)}</span><select name="match" data-artist="${h(m.artist)}"><option value="">${t("Skip")}</option>${m.candidates.map(c=>`<option value="${h(c.id)}">${h(c.name+" · "+c.detail)}</option>`).join("")}</select></label>`).join("")}
   <div class="actions">${button("stop","Cancel")}${button("apply","Apply changes",true)}</div>`;
  canApply();
 }
 function canApply(){
  if(!form.querySelector('[data-online="apply"]'))return;
  const releases=fields("apply").find(el=>el.value==="releases")?.checked;
  for(const m of fields("match"))m.disabled=!releases;
  action("apply").disabled=!fields("apply").some(el=>el.checked&&Number(el.dataset.count)>0)&&!fields("match").some(el=>!el.disabled&&el.value);
 }
 async function poll(){
  const result=await Service.onlineProgress();
  if(!form.isConnected||!reviewing)return;
  if(result.running||result.total||result.failed)display(result);
  else{await Service.cancelOnlineScan();finish(t("No results"))}
 }
 function finish(text:string){
  reviewing=false;get("[data-review]").hidden=true;get("[data-review]").replaceChildren();get("[data-setup]").hidden=false;sync(text);
 }
 function fail(e:unknown){error.textContent=t("Update failed")+" · "+String(e)}
 async function perform(name:string){
  if(busy)return;
  if(name==="reset"){reset();return}
  if(demo&&name!=="save"){error.textContent=t("Available in the desktop app");return}
  busy=true;sync();error.textContent="";
  try{
   if(name==="save"){
    const current=values();
    await save(current);
    baseline=JSON.stringify(current);message.textContent=t("Saved in DS Audio");
   }else if(name==="check"){
    await Service.startOnlineScan(select("scope").value,select("mode").value,included());
    reviewing=true;await poll();
   }else if(name==="stop"){
    reviewing=false;await Service.cancelOnlineScan();finish("");
   }else if(name==="apply"){
    const count=await Service.applyOnlineScan(fields("apply").filter(el=>el.checked).map(el=>el.value),Object.fromEntries(fields("match").filter(el=>el.value&&!el.disabled).map(el=>[el.dataset.artist!,el.value])));
    updated();finish(t("Saved in DS Audio")+" · "+count);
   }else{
    const i=Number(name.startsWith("account")?name.slice(-1):auth.dataset.index);
    const provider=extra[i];
    if(name==="keys"){await Service.openLink(i?"https://fanart.tv/get-an-api-key/":"https://www.last.fm/api/account/create");return}
    if(name==="cancel"){
     if(!i&&accounts.pending)await Service.disconnectOnline("cancel");
    }else if(name==="connect"){
     const pending=!i&&accounts.pending;
     const key=pending?"":input("apiKey").value.trim(),secret=pending?"":input("secret").value.trim();
     if(!pending&&(!key||!i&&!secret)){error.textContent=t("API key")+" · "+t(i?"Personal key (optional)":"Shared secret");return}
     await Service.connectOnline(provider,key,secret);
    }else if(connected(provider)){
     if(!await confirmChange(i?"Disconnect fanart.tv?":"Disconnect Last.fm?",i?t("Disconnect fanart.tv from DS Audio."):t("Disconnect Last.fm and turn off scrobbling and Now Playing updates."),"Disconnect"))return;
     const next=values();
     if(!i)next.scrobble=next.lastNow="false";
     for(const [kind,,,options] of kinds){
      if(next["first."+kind]===provider)next["first."+kind]=options[0];
      if(next["fallback."+kind]===provider||next["fallback."+kind]===next["first."+kind])next["fallback."+kind]="any";
     }
     await save(next);await Service.disconnectOnline(provider);
     if(reviewing)await poll();
    }else{connectForm(i);return}
    auth.replaceChildren();auth.hidden=true;accounts=await Service.onlineAccounts();reset();
    if(accounts.pending&&i===0)connectForm(0);
   }
  }catch(e){fail(e)}
  finally{busy=false;sync(message.textContent||"")}
 }
 form.onchange=e=>{
  if(auth.contains(e.target as Node))return;
  if(e.target===input("all"))fields("kind").forEach(el=>el.checked=input("all").checked);
  if(!input("scrobble").checked)input("lastNow").checked=false;
  choices(false);sync();canApply();
 };
 form.onclick=e=>{
  const b=(e.target as HTMLElement).closest<HTMLButtonElement>("button");
  if(!b||busy)return;
  if(b.dataset.tab)show(Number(b.dataset.tab));
  if(b.dataset.online)void perform(b.dataset.online);
  if(b.classList.contains("types-choice")){
   const p=get("#release-types");p.hidden=!p.hidden;b.setAttribute("aria-expanded",String(!p.hidden));
  }
 };
 form.onsubmit=e=>{e.preventDefault();if(!auth.hidden)void perform("connect");else if(!submit.disabled)void perform("save")};
 reset();show(tab);
 if(demo){ready=true;sync();return}
 void Promise.all([Service.onlineAccounts(),Service.onlineProgress()]).then(([a,r])=>{
  if(!form.isConnected)return;
  accounts=a;ready=true;reset();if(accounts.pending&&tab===3)connectForm(0);
  if(r.running||r.total||r.failed)display(r);
 }).catch(fail);
}
