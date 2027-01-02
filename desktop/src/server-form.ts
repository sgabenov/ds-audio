import appIcon from "./icon.svg";
import {stationGlyph} from "./station-icons";
import {musicServices,serverAddress} from "./account-menu";
import {dialogHeading,submitFooter} from "./dialogs";
import {t} from "./i18n";
import type {Profile} from "./mygo";

const station="synologyAudioStation";
const quickID=/^[a-z](?:[a-z0-9-]*[a-z0-9])?$/i;

export function signInHeading(title:string){
 return `${dialogHeading(title)}
  <div class="signin-brand"><img src="${appIcon}" alt="" width="36" height="36"><strong>DS <span>Audio</span></strong></div>`;
}

export function serverForm(provider:string,profile?:Profile){
 return `${signInHeading(t(profile?"Edit server":"Add server"))}
 <form id="server-form">
  <div class="server-source">
   <select name="providerType" aria-label="${t("Music source")}">${[...musicServices].map(([id,name])=>
    `<option value="${id}" ${provider===id?"selected":""}>${name}</option>`).join("")}</select>
  </div>
  <div class="signin-field">
   ${stationGlyph("nas")}
   <input id="server-host" name="host" autocomplete="off" autocapitalize="none" spellcheck="false" required>
   <select name="addressType" aria-label="${t("Address type")}" hidden>
    <option value="quick">QuickConnect ID</option><option value="direct">${t("Server address")}</option>
   </select>
  </div>
  <label class="signin-field">${stationGlyph("account")}<input name="username" placeholder="${t("Username")}" aria-label="${t("Username")}" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
  <label class="signin-field">${stationGlyph("lock")}<input name="password" type="password" autocomplete="current-password"></label>
  <label class="signin-field" hidden>${stationGlyph("folders")}<input name="folder" placeholder="${t("Share / folder")}" aria-label="${t("Share / folder")}"></label>
  <div class="signin-options">
   <label class="checkbox-label"><input name="savePassword" type="checkbox" checked>${t("Remember password")}</label>
   <label class="checkbox-label"><input name="https" type="checkbox" checked>HTTPS</label>
  </div>
  <details>
   <summary>${t("Advanced")}</summary>
   <label>${t("Name")}<input name="name"></label>
   <label>${t("Library ID (optional)")}<input name="musicLibraryID"></label>
   <label class="checkbox-label"><input name="trust" type="checkbox">${t("Trust self-signed certificate")}</label>
  </details>
  <p class="form-error" role="alert"></p>
  ${submitFooter("Sign in")}
 </form>`;
}

// Short LAN names and QuickConnect IDs overlap. Always expose the choice before connecting.
function shortID(value:string){
 return quickID.test(value)&&value.toLowerCase()!=="localhost";
}
function quickLink(value:string){
 const match=value.match(/^(?:https?:\/\/)?(?:quickconnect\.to\/([^/]+)|([^.]+)\.quickconnect\.to)\/?$/i);
 const id=match?.[1]||match?.[2];
 return id&&quickID.test(id)?id:"";
}

export function bindServerForm(form:HTMLFormElement,profile:Profile|undefined,temporary:boolean,
 connect:(server:Profile,password:string,savePassword:boolean)=>Promise<void>,errorText:(e:unknown)=>string){
 const field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
 const provider=form.querySelector<HTMLSelectElement>('[name=providerType]')!;
 const type=form.querySelector<HTMLSelectElement>('[name=addressType]')!;
 const host=field("host"),username=field("username"),password=field("password"),name=field("name");
 const folder=field("folder"),library=field("musicLibraryID"),trust=field("trust");
 const submit=form.querySelector<HTMLButtonElement>('[type=submit]')!;
 const error=form.querySelector<HTMLElement>(".form-error")!;
 const https=field("https"),savePassword=field("savePassword");
 savePassword.checked=!temporary;
 const original=profile?(profile.quickConnectID||(profile.providerType==="smb"?profile.host:serverAddress(profile))):"";
 host.value=original;
 username.value=profile?.username||"";
 name.value=profile?.name||"";
 library.value=profile?.musicLibraryID||"";
 folder.value=profile?.folder||"";
 trust.checked=!!profile?.ignoreInvalidCertificate;
 let useHTTPS=profile?.scheme!=="http";
 function addressChanged(){
  const value=host.value.trim();
  type.hidden=provider.value!==station||!shortID(value);
  if(type.hidden)type.value="quick";
  const quick=provider.value===station&&(!type.hidden&&type.value==="quick"||!!quickLink(value));
  if(/^https:\/\//i.test(value))useHTTPS=true;
  else if(/^http:\/\//i.test(value))useHTTPS=false;
  https.checked=quick||useHTTPS;
  https.disabled=quick;
  trust.parentElement!.hidden=provider.value==="smb"||!https.checked;
  name.placeholder=quickLink(value)||value;
  const switchedToHost=!!profile?.quickConnectID&&type.value==="direct";
  password.required=profile&&!temporary?provider.value!==profile.providerType||value!==original||switchedToHost||trust.checked!==profile.ignoreInvalidCertificate:
   provider.value===station||provider.value==="plex";
 }
 function refresh(){
  const id=provider.value,smb=id==="smb";
  host.placeholder=t(id===station?"Address or QuickConnect ID":"Server address");
  host.setAttribute("aria-label",host.placeholder);
  https.parentElement!.hidden=smb;
  savePassword.parentElement!.hidden=id!==station;
  username.parentElement!.hidden=id==="plex";
  username.required=id===station||id==="jellyfin"||id==="emby";
  password.placeholder=t(id==="plex"?"Password / token":"Password");
  password.setAttribute("aria-label",password.placeholder);
  folder.parentElement!.hidden=!smb;
  folder.required=smb;
  library.parentElement!.hidden=!["jellyfin","emby","plex","webDAV"].includes(id);

  addressChanged();
 }
 provider.onchange=refresh;
 https.onchange=()=>{
  useHTTPS=https.checked;
  host.value=host.value.trim().replace(/^https?:\/\//i,https.checked?"https://":"http://");
  addressChanged();
 };
 host.oninput=addressChanged;
 type.onchange=addressChanged;
 trust.onchange=addressChanged;
 refresh();
 host.focus();
 form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled)return;
  addressChanged();
  if(!form.reportValidity())return;
  const value=host.value.trim(),id=provider.value,smb=id==="smb";
  const qc=id===station?(!type.hidden&&type.value==="quick"?value:quickLink(value)):"";
  let address=value,scheme=https.checked?"https":"http",port=0,basePath="";
  if(smb){
   port=profile?.providerType==="smb"?profile.port:0;
  }else if(!qc){
   try{
    const raw=/^[0-9a-f:]+$/i.test(value)&&value.split(":").length>2?`[${value}]`:value;
    const url=new URL(raw.includes("://")?raw:scheme+"://"+raw);
    if(!/^https?:$/.test(url.protocol)||url.username||url.password||url.search||url.hash||!url.hostname||
       id===station&&/(^|\.)quickconnect\.to$/i.test(url.hostname))throw new Error();
    scheme=url.protocol.slice(0,-1);
    address=url.hostname.replace(/^\[|\]$/g,"");
    port=Number(url.port);
    basePath=decodeURIComponent(url.pathname.replace(/\/+$/,""));
   }catch{
    error.textContent=t("invalid HTTP(S) server address");
    host.focus();
    return;
   }
  }
  const saved:Profile={id:profile?.id||"",providerType:id,name:name.value.trim()||qc||address,host:qc||address,
   scheme,basePath,port,username:id==="plex"?"":username.value.trim(),
   quickConnectID:qc,isQuickConnect:!!qc,folder:smb?folder.value.trim():"",
   musicLibraryID:library.parentElement!.hidden?"":library.value.trim(),ignoreInvalidCertificate:!smb&&scheme==="https"&&trust.checked};
  error.textContent="";
  const controls=form.querySelectorAll<HTMLInputElement|HTMLSelectElement>("input,select");
  controls.forEach(el=>el.disabled=true);
  submit.disabled=true;
  submit.textContent=t("Fetching your music…");
  try{await connect(saved,password.value,id!==station||savePassword.checked);}
  catch(e){error.textContent=errorText(e);}
  finally{
   controls.forEach(el=>el.disabled=false);
   refresh();
   submit.disabled=false;
   submit.textContent=t("Sign in");
  }
 };
}
