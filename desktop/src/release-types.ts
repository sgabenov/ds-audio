import {t} from "./i18n";

export const releaseTypes = [
 ["album","Studio albums","disc"], ["live","Live albums","mic-vocal"],
 ["compilation","Compilations","library"], ["ep","EPs","disc-3"],
 ["single","Singles","music-2"], ["remix","Remixes","sliders-horizontal"],
 ["archive","Archive & other releases","archive"]
] as const;
export const sources=["auto","MusicBrainz","Deezer"];
export function enabledTypes(settings:Record<string,string>) {
 const keys=settings.discographyTypes?.split(",");
 const selected=releaseTypes.filter(([id])=>keys?.includes(id));
 return selected.length?selected:releaseTypes;
}
export function onlineSettings(settings:Record<string,string>,icon:(name:string)=>string) {
 const selected=new Set<string>(enabledTypes(settings).map(([id])=>id));
 return `<form id="discography-preferences">
  <h2>${t("Online discography")}</h2>
  <p class="setting-note">${t("Only applies when Online discography is on for an artist.")}</p>
  <label class="setting-row" data-preference="Source"><span>${t("Source")}</span><select name="provider">
   ${sources.map(v=>`<option value="${v}" ${settings.discographySource===v?"selected":""}>${v==="auto"?t("Automatic")+" · MusicBrainz → Deezer":v}</option>`).join("")}
  </select></label>
  <label class="setting-row" data-preference="Artist photos"><span>${t("Artist photos")} · Deezer</span><select name="photos">
   ${[["artist","With online discography"],["visible","Visible artists"],["local","Local photos only"]].map(([key,label])=>`<option value="${key}" ${settings.artistPhotos===key?"selected":""}>${t(label)}</option>`).join("")}
  </select></label>
  <div class="setting-row" data-preference="Default release types"><span>${t("Default release types")}</span>
   <button type="button" class="types-choice" aria-expanded="true" aria-controls="release-types"><span></span>${icon("chevron-up")}</button>
  </div>
  <div id="release-types" role="group" aria-label="${t("Default release types")}">
   <label><input type="checkbox" name="all">${t("All release types")}<small aria-live="polite"></small></label>
   <div>${releaseTypes.map(([id,label,glyph])=>`<label><input type="checkbox" name="kind" value="${id}" ${selected.has(id)?"checked":""}>${icon(glyph)}${t(label)}</label>`).join("")}</div>
  </div>
  <div class="actions"><span role="alert"></span><button type="reset" class="button">${t("Cancel")}</button><button type="submit" class="button primary">${t("Save")}</button></div>
 </form>`;
}

export function bindOnlineSettings(form:HTMLFormElement,save:(prefs:Record<string,string>)=>Promise<void>) {
 const all=form.querySelector<HTMLInputElement>('[name=all]')!;
 const types=[...form.querySelectorAll<HTMLInputElement>('[name=kind]')];
 const choice=form.querySelector<HTMLButtonElement>('.types-choice')!;
 const panel=form.querySelector<HTMLElement>('#release-types')!;
 const submit=form.querySelector<HTMLButtonElement>('[type=submit]')!;
 const selected=()=>types.filter(el=>el.checked).map(el=>el.value);
 const sync=()=>{
  const keys=selected(),n=keys.length;
  all.checked=n===types.length;
  all.indeterminate=n>0&&!all.checked;
  form.querySelector("small")!.textContent=n+" / "+types.length;
  choice.querySelector("span")!.textContent=all.checked?t("All types"):n===1?t(releaseTypes.find(([id])=>id===keys[0])![1]):n+" / "+types.length;
  submit.disabled=!n;
  form.querySelector("[role=alert]")!.textContent=n?"":t("Select at least one type.");
 };
 choice.onclick=()=>{panel.hidden=!panel.hidden;choice.setAttribute("aria-expanded",String(!panel.hidden))};
 form.onchange=e=>{if(e.target===all)types.forEach(el=>el.checked=all.checked);sync()};
 form.onreset=()=>queueMicrotask(sync);
 form.onsubmit=e=>{
  e.preventDefault();
  const keys=selected();
  if(!keys.length||submit.disabled)return;
  submit.disabled=true;
  void save({
   discographySource:form.querySelector<HTMLSelectElement>("[name=provider]")!.value,
   artistPhotos:form.querySelector<HTMLSelectElement>("[name=photos]")!.value,
   discographyTypes:all.checked?"all":keys.join(",")
  }).finally(sync);
 };
 sync();
}
