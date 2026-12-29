import { lyricSize } from "./lyrics";
import { t, getLanguage, languages } from "./i18n";
import { previewStyle, selectedScheme, selectedSkin, skins } from "./skins";
import type { State } from "./mygo";
import {remotePanel} from "./remote";
import {pluginSettings} from "./plugins/ui";
import {onlineSettings} from "./release-types";
import { version } from "../package.json";

const sections = [
 ["servers","Connections","server"],
 ["general","General","settings-2"],
 ["appearance","Appearance","palette"],
 ["playback","Playback","sliders-horizontal"],
 ["lyrics","Lyrics","captions"],
 ["radio","Internet radio","radio"],
 ["online","Online discography","globe"],
 ["remote","Remote control","smartphone"],
 ["plugins","Plugins","puzzle"],
 ["cloud","iCloud","cloud"],
] as const;
export type SettingsSection = typeof sections[number][0];
type Icon = (name:string)=>string;

export function settingsNavigation(section:SettingsSection,cloud:boolean,icon:Icon) {
 return `<h2 class="settings-heading">${t("Settings")}</h2>
  <nav class="settings-navigation" aria-label="${t("Settings")}">
   ${sections.filter(([id])=>id!=="cloud"||cloud).map(([id,label,glyph])=>
    `<button type="button" class="nav-item ${section===id?"selected":""}" data-section="${id}" ${section===id?'aria-current="page"':""}>
      ${icon(glyph)}<span>${t(label)}</span></button>`).join("")}
  </nav>`;
}

function appearance(prefs:Record<string,string>,icon:Icon,h:(s:string)=>string) {
 const active=selectedSkin(prefs.skin);
 const current=selectedScheme(active,prefs);
 return `<section class="skin-settings">
  <div class="skin-settings-heading">
   <h2>${t("Skins")}</h2>
   <label>${t("Appearance")}<select data-setting="appearance">
    ${["system","light","dark"].map(mode=>`<option value="${mode}" ${(prefs.appearance||"system")===mode?"selected":""}>${t(mode[0].toUpperCase()+mode.slice(1))}</option>`).join("")}
   </select></label>
  </div>
  <div class="skin-grid" role="radiogroup" aria-label="${t("Skins")}">
   ${skins.map(skin=>`<label class="skin-card">
    <input type="radio" name="skin" value="${skin.key}" ${skin===active?"checked":""}>
    <span class="skin-preview" data-skin-preview="${skin.key}" data-layout-preview="${skin.id}" style="${previewStyle(skin,prefs)}" aria-hidden="true">
     <span class="skin-preview-titlebar"><i></i><i></i><i></i></span>
     <span class="skin-preview-sidebar"><i></i><i></i><i></i><i></i></span>
     <span class="skin-preview-main"><span class="skin-preview-art"></span><i></i><i></i><i></i></span>
     <span class="skin-preview-player"><i></i><i></i><i></i></span>
    </span>
    <span class="skin-caption"><strong>${h(skin.name)}</strong>${icon("circle-check")}</span>
   </label>`).join("")}
  </div>
  <h2 id="scheme-heading">${t("Color scheme")}</h2>
  <div class="scheme-grid" role="radiogroup" aria-labelledby="scheme-heading">
   ${active.schemes.map(scheme=>`<label class="scheme-option">
    <input type="radio" name="scheme" value="${scheme.id}" ${scheme===current?"checked":""}>
    <span class="swatch" aria-hidden="true" data-skin-preview="${active.key}" data-swatch="${scheme.id}" style="${previewStyle(active,prefs,scheme)}"></span>
    <span>${h(t(scheme.name))}</span>${icon("check")}
   </label>`).join("")}
  </div>
 </section>`;
}

export function settingsPage(section:SettingsSection,state:State,platform:string,cloudSupported:boolean,icon:Icon,h:(value:string)=>string,source:string) {
 const station=selectedSkin(state.settings.skin).id==="station";
 const current=section==="cloud"&&(!cloudSupported||platform!=="darwin")?"general":section;
 const label=sections.find(([key])=>key===current)![1];
 return `<section class="settings-body" aria-label="${h(t(label))}">${content(current)}</section>`;

 function content(key:SettingsSection) {
  const setting=(label:string,control:string)=>{
   const tag=control.startsWith("<button")?"div":"label";
   return `<${tag} class="setting-row"><span>${t(label)}</span>${control}</${tag}>`;
  };
  switch(key){
   case "remote": return remotePanel();
   case "plugins": return pluginSettings(icon,h);
   case "online": return onlineSettings(state.settings,icon);
   case "radio": return setting("User-defined radio",`<button class="button" data-action="add-station">${icon("plus")}${t("Add station")}</button>`)
    +setting("M3U / PLS",`<button class="button" data-action="subscribe-radio">${icon("link")}URL</button>`)
    +setting("Playlist",`<button class="button" data-action="import-radio">${icon("folder-open")}${t("Import playlist")}</button>`);
   case "general": return `${setting("Language",`<select id="language">${languages.map(([code,name])=>`<option value="${code}" ${getLanguage()===code?"selected":""}>${h(name)}</option>`).join("")}</select>`)}${selectedSkin(state.settings.skin).id==="station"&&state.profiles.some(p=>p.providerType==="synologyAudioStation")?setting("Save ratings to Audio Station",`<input data-setting="stationRatings" type="checkbox" ${state.settings.stationRatings!=="false"?"checked":""}>`):""}
    ${setting("Close to tray",`<input data-setting="closeToTray" type="checkbox" ${state.settings.closeToTray!=="false"?"checked":""}>`)}<p class="setting-note">${t("Keep music playing when you close the window. Reopen it from the system tray or menu bar.")}</p>
    ${setting("Check for updates at startup",`<input data-setting="checkUpdates" type="checkbox" ${state.settings.checkUpdates!=="false"?"checked":""}>`)}
    ${setting("Software updates",`<button class="button" data-action="check-updates">${t("Check for updates")}</button>`)}
    <div class="update-controls"><span role="status" data-update-status></span><button class="button primary" data-action="install-update" hidden></button></div>
    <p class="version-label">DS Audio · ${platform==="windows"?"Windows":platform==="linux"?"Linux":"macOS"} · ${version}</p>`;
   case "playback": return `${setting("Crossfade",`<select data-setting="crossfade"><option value="0">${t("Off")}</option>${[2,4,6,8].map(n=>`<option value="${n}" ${Number(state.settings.crossfade)===n?"selected":""}>${n} s</option>`).join("")}</select>`)}
    ${setting("Audio settings",`<button class="button" data-action="audio-settings">${icon("sliders-horizontal")}${t("Customize audio")}</button>`)}
    ${setting("Equalizer",`<select data-setting="equalizer">${["Flat","Bass","Acoustic","Vocal","Electronic","Custom"].map(v=>`<option value="${v}" ${(state.settings.equalizer||"Flat")===v?"selected":""}>${t(v)}</option>`).join("")}</select>`)}
    ${setting("Sleep timer",`<button class="button" data-action="sleep-timer">${icon("timer")}<span data-timer-status></span></button>`)}`;
   case "lyrics": return `${setting("Follow lyrics",`<input data-setting="lyricAutoScroll" type="checkbox" ${state.settings.lyricAutoScroll!=="false"?"checked":""}>`)}
    ${setting("Text size",`<input data-setting="lyricSize" type="number" min="14" max="42" value="${lyricSize(state.settings.lyricSize)}" required>`)}
    ${setting("Lyric offset",`<input data-setting="lyricOffset" type="number" min="-60" max="60" step="0.1" value="${Number(state.settings.lyricOffset)||0}" required>`)}
    <p class="audio-note muted">${t("Positive offset shows lyrics earlier.")}</p>
    ${setting("Find online lyrics",`<input data-setting="onlineLyrics" type="checkbox" ${state.settings.onlineLyrics!=="false"?"checked":""}>`)}
    <p class="audio-note muted">${t("When lyrics are missing, send song title, artist, album and duration to LRCLIB. Server credentials are never shared.")}</p>`;
   case "cloud": return `${setting("iCloud sync",`<input data-setting="icloud" type="checkbox" ${state.settings.icloud==="true"?"checked":""}>`)}
    <div class="actions"><button class="button" data-action="sync-cloud" ${state.settings.icloud==="true"?"":"disabled"}>${icon("cloud")}${t("Sync now")}</button></div>${state.settings.lastCloudSync?`<p class="version-label">${h(new Date(state.settings.lastCloudSync).toLocaleString())}</p>`:""}`;
   case "servers": {
    const switchTo=(id:string)=>id===source
     ?`<span class="active-connection" role="img" aria-label="${h(t("Current source"))}">${icon("check")}</span>`
     :`<button class="button subtle" data-switch-source="${h(id)}">${t(state.signedOut?.includes(id)?"Connect":"Switch")}</button>`;
    const rows=state.profiles.map(p=>{
     const status=station&&p.id===source?` · <span data-connection-status>${t("Checking connection…")}</span>`:"";
     const details=station?[p.username,p.host!==p.name||!p.username?p.host:""].filter(Boolean).map(h).join(" · "):h(p.providerType)+" · "+h(p.host);
     return `<div class="setting-row"><span><strong>${h(p.name)}</strong><small>${details}${status}</small></span>
      ${station?switchTo(p.id):""}
      <button class="button subtle" data-edit-server="${h(p.id)}" aria-label="${h(t("Edit server"))}">${icon("pencil")}</button>
      <button class="button subtle" data-remove-server="${h(p.id)}" aria-label="${h(t("Remove server"))}">${icon("trash-2")}</button></div>`;
    }).join("");
    return `${rows}
     ${station?`<div class="setting-row"><span>${t("Local music")}</span><span class="active-connection" role="img" aria-label="${h(t("Local music"))}">${icon("check")}</span></div>`:""}
     <div class="actions"><button class="button" data-action="server">${icon("plus")}${t(station?"Add connection":"Add server")}</button>
      <button class="button" data-action="export">${icon("upload")}${t("Export servers")}</button>
      <button class="button" data-action="import-profiles">${icon("download")}${t("Import servers")}</button></div>
     ${station&&source!=="local"?`<button class="button subtle disconnect" data-action="sign-out">${icon("log-out")}${t("Sign out")}…</button>`:""}`;
   }
   case "appearance": return appearance(state.settings,icon,h);
  }
 }
}
