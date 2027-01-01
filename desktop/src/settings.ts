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

const sections = [
 ["general","General","settings-2"],
 ["servers","Connections","server"],
 ["library","Library","library"],
 ["appearance","Appearance","palette"],
 ["interface","Interface","layout-panel-left"],
 ["playback","Playback","sliders-horizontal"],
 ["notifications","Notifications","bell"],
 ["lyrics","Lyrics","captions"],
 ["radio","Internet radio","radio"],
 ["online","Online Services","globe"],
 ["remote","Remote control","smartphone"],
 ["plugins","Plugins","puzzle"],
 ["cloud","iCloud","cloud"],
 ["advanced","Advanced","wrench"],
] as const;
export type SettingsSection = typeof sections[number][0];
type Icon = (name:string)=>string;

export function settingsNavigation(section:SettingsSection,cloud:boolean,icon:Icon,station:boolean) {
 return `<div class="catalog-search preferences-search"><label class="search-field">${icon("search")}<input type="search" id="settings-search" aria-label="${t("Search settings")}" placeholder="${t("Search settings")}" autocomplete="off" aria-controls="settings-results"></label></div>
  <nav id="settings-results" class="settings-navigation" aria-label="${t("Search results")}" hidden></nav>
  <nav class="settings-navigation" aria-label="${t("Settings")}">
   ${sections.filter(([id])=>(id!=="cloud"||cloud)&&(id!=="interface"||station)).map(([id,label,glyph])=>
    `<button type="button" class="nav-item ${section===id?"selected":""}" data-section="${id}" data-section-label="${label}" ${section===id?'aria-current="page"':""}>
      ${icon(glyph)}<span>${t(label)}</span></button>`).join("")}
  </nav>`;
}

export function settingsPage(section:SettingsSection,state:State,platform:string,cloudSupported:boolean,icon:Icon,h:(value:string)=>string,source:string) {
 const station=selectedSkin(state.settings.skin).id==="station";
 const current=section==="cloud"&&(!cloudSupported||platform!=="darwin")?"general":section;
 const label=sections.find(([key])=>key===current)![1];
 return `<section class="settings-body" aria-label="${h(t(label))}">${content(current)}</section>`;

 function content(key:SettingsSection) {
  const setting=(label:string,control:string)=>{
   const tag=control.startsWith("<button")?"div":"label";
   return `<${tag} class="setting-row" data-preference="${label}"><span>${t(label)}</span>${control}</${tag}>`;
  };
  switch(key){
   case "interface": return interfacePreferences(state,source,icon,h);
   case "remote": return remotePanel();
   case "plugins": return pluginSettings(icon,h);
   case "online": return onlineSettings(state,icon,h);
   case "radio": return setting("User-defined radio",`<button class="button" data-action="add-station">${icon("plus")}${t("Add station")}</button>`)
    +setting("M3U / PLS",`<button class="button" data-action="subscribe-radio">${icon("link")}URL</button>`)
    +setting("Playlist",`<button class="button" data-action="import-radio">${icon("folder-open")}${t("Import playlist")}</button>`);
   case "general": return `${setting("Language",`<select id="language">${languages.map(([code,name])=>`<option value="${code}" ${(state.settings.language||getLanguage())===code?"selected":""}>${h(name)}</option>`).join("")}</select>`)}${selectedSkin(state.settings.skin).id==="station"&&state.profiles.some(p=>p.providerType==="synologyAudioStation")?setting("Save ratings to Audio Station",`<input data-setting="stationRatings" type="checkbox" ${state.settings.stationRatings!=="false"?"checked":""}>`):""}
    ${setting("Close to tray",`<input data-setting="closeToTray" type="checkbox" ${state.settings.closeToTray!=="false"?"checked":""}>`)}<p class="setting-note">${t("Keep music playing when you close the window. Reopen it from the system tray or menu bar.")}</p>
    ${setting("Check for updates at startup",`<input data-setting="checkUpdates" type="checkbox" ${state.settings.checkUpdates!=="false"?"checked":""}>`)}
    ${setting("Software updates",`<button class="button" data-action="changelog">${t("Changelog")}</button><button class="button" data-action="check-updates">${t("Check for updates")}</button>`)}
    <div class="update-controls"><span role="status" data-update-status></span><button class="button primary" data-action="install-update" hidden></button></div>
    <p class="version-label">DS Audio · ${platform==="windows"?"Windows":platform==="linux"?"Linux":"macOS"} · ${version}</p>`;
   case "advanced": return `<h2>${t("Diagnostics")}</h2>
    <p class="setting-note">${t("Preview a local report without names, paths, addresses or credentials. Nothing is sent automatically.")}</p>
    <form id="diagnostics">
     ${setting("App and system",`<input type="checkbox" name="system" data-setting="diagnostics.system" ${state.settings["diagnostics.system"]!=="false"?"checked":""}>`)}
     ${setting("Playback and library",`<input type="checkbox" name="library" data-setting="diagnostics.library" ${state.settings["diagnostics.library"]!=="false"?"checked":""}>`)}
     ${setting("Recent error codes",`<input type="checkbox" name="errors" data-setting="diagnostics.errors" ${state.settings["diagnostics.errors"]==="true"?"checked":""}>`)}
     <div class="actions"><button type="submit" class="button primary" data-preference="Diagnostics">${t("Preview report")}</button></div>
    </form>`;
   case "playback": return `${outputControls(platform)}
    ${trackDisplay(state.settings,icon,h)}
    ${setting("Gapless playback",`<input type="checkbox" data-setting="gapless" ${state.settings.gapless==="true"?"checked":""}>`)}
    <p class="setting-note">${t("Preload the next track to minimize pauses. Timing depends on the source and device.")}</p>
    ${setting("Crossfade",`<select data-setting="crossfade" ${state.settings.gapless==="true"?"disabled":""}><option value="0">${t("Off")}</option>${[2,4,6,8].map(n=>`<option value="${n}" ${state.settings.gapless!=="true"&&Number(state.settings.crossfade)===n?"selected":""}>${n} s</option>`).join("")}</select>`)}
    ${setting("Audio settings",`<button class="button" data-action="audio-settings">${icon("sliders-horizontal")}${t("Customize audio")}</button>`)}
    ${setting("Equalizer",`<select data-setting="equalizer">${["Flat","Bass","Acoustic","Vocal","Electronic","Custom"].map(v=>`<option value="${v}" ${(state.settings.equalizer||"Flat")===v?"selected":""}>${t(v)}</option>`).join("")}</select>`)}
    ${setting("Sleep timer",`<button class="button" data-action="sleep-timer">${icon("timer")}<span data-timer-status></span></button>`)}`;
   case "notifications": return `
    ${setting("On track change",`<select data-setting="trackNotifications">
     <option value="off">${t("Off")}</option>
     <option value="always" ${state.settings.trackNotifications==="always"?"selected":""}>${t("Always")}</option>
     <option value="background" ${state.settings.trackNotifications==="background"?"selected":""}>${t("Only in background")}</option>
    </select>`)}
    <p class="setting-note">${t("Show the track title and artist in a system notification when a new track starts.")}</p>
    ${setting("Include album",`<input type="checkbox" data-setting="notificationAlbum" ${state.settings.notificationAlbum!=="false"?"checked":""}>`)}
    ${setting("Notification sound",`<input type="checkbox" data-setting="notificationSound" ${state.settings.notificationSound==="true"?"checked":""}>`)}
    ${setting("Preview",`<button class="button" data-action="test-notification">${icon("bell")}${t("Send test notification")}</button>`)}
    <p class="setting-note">${t("Allow notifications for DS Audio in your system settings.")}</p>`;
   case "lyrics": return `${setting("Follow lyrics",`<input data-setting="lyricAutoScroll" type="checkbox" ${state.settings.lyricAutoScroll!=="false"?"checked":""}>`)}
    ${setting("Text size",`<input data-setting="lyricSize" type="number" min="14" max="42" value="${h(state.settings.lyricSize??String(lyricSize(undefined)))}" required>`)}
    ${setting("Lyric offset",`<input data-setting="lyricOffset" type="number" min="-60" max="60" step="0.1" value="${h(state.settings.lyricOffset??"0")}" required>`)}
    <p class="audio-note muted">${t("Positive offset shows lyrics earlier.")}</p>
    ${setting("Find online lyrics",`<input data-setting="onlineLyrics" type="checkbox" ${state.settings.onlineLyrics!=="false"?"checked":""}>`)}
    <p class="audio-note muted">${t("When lyrics are missing, send song title, artist, album and duration to LRCLIB. Server credentials are never shared.")}</p>`;
   case "cloud": return `${setting("iCloud sync",`<input data-setting="icloud" type="checkbox" ${state.settings.icloud==="true"?"checked":""}>`)}
    <div class="actions"><button class="button" data-preference="Sync now" data-action="sync-cloud" ${state.settings.icloud==="true"?"":"disabled"}>${icon("cloud")}${t("Sync now")}</button></div>${state.settings.lastCloudSync?`<p class="version-label">${h(new Date(state.settings.lastCloudSync).toLocaleString())}</p>`:""}`;
   case "library": return libraryPreferences(state,source,icon,h);
   case "servers": return connectionsPage(state,source,platform,icon,h,station);
   case "appearance": return appearance(state.settings,icon,h);
  }
 }
}
