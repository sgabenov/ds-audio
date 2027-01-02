import {infoNote} from "./info-note";
import {outputControls} from "./audio-output";
import {interfacePreferences} from "./interface-preferences";
import {trackDisplay} from "./track-display";
import {libraryPreferences} from "./library-preferences";
import {connectionsPage} from "./connections";
import { lyricSize } from "./lyrics";
import { t, getLanguage, languages } from "./i18n";
import { selectedSkin } from "./skins";
import { appearance } from "./appearance";
import type { State } from "./mygo";
import {remotePanel} from "./remote";
import {pluginSettings} from "./plugins/ui";
import {onlineSettings} from "./online-settings";
import { version } from "../package.json";

const groups = [
 ["Application",[
  ["general","General","settings-2"],
  ["appearance","Appearance","palette"],
  ["interface","Interface","layout-panel-left"],
  ["notifications","Notifications","bell"],
 ]],
 ["Music",[
  ["playback","Playback","sliders-horizontal"],
  ["lyrics","Lyrics","captions"],
  ["radio","Internet radio","radio"],
 ]],
 ["Sources & sync",[
  ["library","Library","library"],
  ["servers","Connections","server"],
  ["online","Online Services","globe"],
  ["cloud","iCloud","cloud"],
 ]],
 ["System settings",[
  ["remote","Remote control","smartphone"],
  ["plugins","Plugins","puzzle"],
  ["advanced","Advanced","wrench"],
 ]],
] as const;
const sections=groups.map(([,items])=>items).flat();
export type SettingsSection = typeof sections[number][0];

let playbackPanel="sound";

export function bindPlaybackTabs(body:HTMLElement){
 const tabs=body.querySelectorAll<HTMLButtonElement>(".section-tabs [data-tab]");
 const panels=body.querySelectorAll<HTMLElement>("[data-panel]");
 for(const button of tabs)button.onclick=()=>{
  playbackPanel=button.dataset.tab!;
  for(const tab of tabs)tab.setAttribute("aria-pressed",String(tab===button));
  for(const panel of panels)panel.hidden=panel.dataset.panel!==playbackPanel;
 };
}

type Icon = (name:string)=>string;

export function settingsNavigation(section:SettingsSection,cloud:boolean,icon:Icon,station:boolean) {
 return `<div class="catalog-search preferences-search"><label class="search-field">${icon("search")}<input type="search" id="settings-search" aria-label="${t("Search settings")}" placeholder="${t("Search settings")}" autocomplete="off" aria-controls="settings-results"></label></div>
  <nav id="settings-results" class="settings-navigation" aria-label="${t("Search results")}" hidden></nav>
  <nav class="settings-navigation" aria-label="${t("Settings")}">
   ${groups.map(([title,items])=>`<div class="nav-group">${t(title)}</div>
    ${items.filter(([id])=>(id!=="cloud"||cloud)&&(id!=="interface"||station)).map(([id,label,glyph])=>
    `<button type="button" class="nav-item ${section===id?"selected":""}" data-section="${id}" data-section-label="${label}" ${section===id?'aria-current="page"':""}>
      ${icon(glyph)}<span>${t(label)}</span></button>`).join("")}`).join("")}
  </nav>`;
}

export function settingsPage(section:SettingsSection,state:State,platform:string,cloudSupported:boolean,icon:Icon,h:(value:string)=>string,source:string) {
 const station=selectedSkin(state.settings.skin).id==="station";
 const current=section==="cloud"&&(!cloudSupported||platform!=="darwin")?"general":section;
 const label=sections.find(([key])=>key===current)![1];
 return `<section class="settings-body" aria-label="${h(t(label))}">${content(current)}</section>`;

 function content(key:SettingsSection) {
  const heading=(title:string)=>`<h2 class="preference-heading">${t(title)}</h2>`;
  const setting=(label:string,control:string,hint="",searchKey=label)=>{
   const tag=control.startsWith("<button")?"div":"label";
   return `<${tag} class="setting-row preference-row" data-preference="${searchKey}">
    <span>${t(label)}${hint?`<small>${t(hint)}</small>`:""}</span>${control}</${tag}>`;
  };
  switch(key){
   case "interface": return interfacePreferences(state,source,icon,h);
   case "remote": return remotePanel();
   case "plugins": return pluginSettings(icon,h);
   case "online": return onlineSettings(state,icon,h);
   case "radio": return heading("Stations")+setting("User-defined radio",`<button class="button" data-action="add-station">${icon("plus")}${t("Add station")}</button>`)
    +setting("M3U / PLS",`<button class="button" data-action="subscribe-radio">${icon("link")}URL</button>`)
    +setting("Playlist",`<button class="button" data-action="import-radio">${icon("folder-open")}${t("Import playlist")}</button>`);
   case "general": return `${heading("Application")}
    ${setting("Language",`<select id="language">${languages.map(([code,name])=>`<option value="${code}" ${(state.settings.language||getLanguage())===code?"selected":""}>${h(name)}</option>`).join("")}</select>`)}
    ${setting("Close to tray",`<input data-setting="closeToTray" type="checkbox" role="switch" ${state.settings.closeToTray!=="false"?"checked":""}>`,
     "Keep music playing when you close the window. Reopen it from the system tray or menu bar.")}
    ${station&&state.profiles.some(p=>p.providerType==="synologyAudioStation")?heading("Ratings")+
     setting("Save ratings to Audio Station",`<input data-setting="stationRatings" type="checkbox" role="switch" ${state.settings.stationRatings!=="false"?"checked":""}>`):""}
    ${heading("Software updates")}
    ${setting("Check for updates at startup",`<input data-setting="checkUpdates" type="checkbox" role="switch" ${state.settings.checkUpdates!=="false"?"checked":""}>`)}
    <div class="setting-row preference-row" data-preference="Software updates">
     <span>DS Audio · ${platform==="windows"?"Windows":platform==="linux"?"Linux":"macOS"} · ${version}</span>
     <div class="actions"><button class="button" data-action="changelog">${t("Changelog")}</button><button class="button" data-action="check-updates">${t("Check for updates")}</button></div>
    </div>
    <div class="update-controls"><span role="status" data-update-status></span><button class="button primary" data-action="install-update" hidden></button></div>`;
   case "advanced": return `${heading("Diagnostics")}
    ${infoNote("Preview a local report without names, paths, addresses or credentials. Nothing is sent automatically.")}
    <form id="diagnostics">
     ${setting("App and system",`<input type="checkbox" role="switch" name="system" data-setting="diagnostics.system" ${state.settings["diagnostics.system"]!=="false"?"checked":""}>`)}
     ${setting("Playback and library",`<input type="checkbox" role="switch" name="library" data-setting="diagnostics.library" ${state.settings["diagnostics.library"]!=="false"?"checked":""}>`)}
     ${setting("Recent error codes",`<input type="checkbox" role="switch" name="errors" data-setting="diagnostics.errors" ${state.settings["diagnostics.errors"]==="true"?"checked":""}>`)}
     <div class="actions"><button type="submit" class="button primary" data-preference="Diagnostics">${t("Preview report")}</button></div>
    </form>`;
   case "playback": return `<div class="section-tabs playback-tabs" role="group" aria-label="${t("Playback")}">
     <button type="button" data-tab="sound" data-preference="Sound" aria-pressed="${playbackPanel==="sound"}">${t("Sound")}</button>
     <button type="button" data-tab="display" aria-pressed="${playbackPanel==="display"}">${t("Track display")}</button>
    </div>
    <div data-panel="sound" ${playbackPanel==="sound"?"":"hidden"}>
     ${heading("Audio output")}
     ${outputControls(platform)}
     ${setting("Equalizer",`<select data-setting="equalizer">${["Flat","Bass","Acoustic","Vocal","Electronic","Custom"].map(v=>`<option value="${v}" ${(state.settings.equalizer||"Flat")===v?"selected":""}>${t(v)}</option>`).join("")}</select>`)}
     ${setting("Audio settings",`<button class="button" data-action="audio-settings">${icon("sliders-horizontal")}${t("Customize audio")}</button>`)}
     ${heading("Track transitions")}
     ${setting("Gapless playback",`<input type="checkbox" role="switch" data-setting="gapless" ${state.settings.gapless==="true"?"checked":""}>`,
      "Preload the next track to minimize pauses. Timing depends on the source and device.")}
     ${setting("Crossfade",`<select data-setting="crossfade" ${state.settings.gapless==="true"?"disabled":""}><option value="0">${t("Off")}</option>${[2,4,6,8].map(n=>`<option value="${n}" ${Number(state.settings.crossfade)===n?"selected":""}>${n} s</option>`).join("")}</select>`)}
     ${heading("Sleep timer")}
     ${setting("Stop playback",`<button class="button" data-action="sleep-timer">${icon("timer")}<span data-timer-status></span></button>`,"","Sleep timer")}
    </div>
    <div data-panel="display" ${playbackPanel==="display"?"":"hidden"}>${trackDisplay(state.settings,icon,h)}</div>`;
   case "notifications": return `${heading("Track changes")}
    ${setting("On track change",`<select data-setting="trackNotifications">
     <option value="off">${t("Off")}</option>
     <option value="always" ${state.settings.trackNotifications==="always"?"selected":""}>${t("Always")}</option>
     <option value="background" ${state.settings.trackNotifications==="background"?"selected":""}>${t("Only in background")}</option>
    </select>`,
     "Show the track title and artist in a system notification when a new track starts.")}
    ${setting("Include album",`<input type="checkbox" role="switch" data-setting="notificationAlbum" ${state.settings.notificationAlbum!=="false"?"checked":""}>`)}
    ${setting("Notification sound",`<input type="checkbox" role="switch" data-setting="notificationSound" ${state.settings.notificationSound==="true"?"checked":""}>`)}
    ${setting("Preview",`<button class="button" data-action="test-notification">${icon("bell")}${t("Send test notification")}</button>`)}
    ${infoNote("Allow notifications for DS Audio in your system settings.")}`;
   case "lyrics": return `${heading("Display")}
    ${setting("Follow lyrics",`<input data-setting="lyricAutoScroll" type="checkbox" role="switch" ${state.settings.lyricAutoScroll!=="false"?"checked":""}>`)}
    ${setting("Text size",`<input data-setting="lyricSize" type="number" min="14" max="42" value="${h(state.settings.lyricSize??String(lyricSize(undefined)))}" required>`)}
    ${setting("Lyric offset",`<input data-setting="lyricOffset" type="number" min="-60" max="60" step="0.1" value="${h(state.settings.lyricOffset??"0")}" required>`,"Positive offset shows lyrics earlier.")}
    ${heading("Online search")}
    ${setting("Find online lyrics",`<input data-setting="onlineLyrics" type="checkbox" role="switch" ${state.settings.onlineLyrics!=="false"?"checked":""}>`)}
    ${infoNote("When lyrics are missing, send song title, artist, album and duration to LRCLIB. Server credentials are never shared.")}`;
   case "cloud": return `${heading("Sources & sync")}${setting("iCloud sync",`<input data-setting="icloud" type="checkbox" role="switch" ${state.settings.icloud==="true"?"checked":""}>`)}
    <div class="actions"><button class="button" data-preference="Sync now" data-action="sync-cloud" ${state.settings.icloud==="true"?"":"disabled"}>${icon("cloud")}${t("Sync now")}</button></div>${state.settings.lastCloudSync?`<p class="version-label">${h(new Date(state.settings.lastCloudSync).toLocaleString())}</p>`:""}`;
   case "library": return libraryPreferences(state,source,icon,h);
   case "servers": return connectionsPage(state,source,platform,icon,h,station);
   case "appearance": return appearance(state.settings,icon,h);
  }
 }
}
