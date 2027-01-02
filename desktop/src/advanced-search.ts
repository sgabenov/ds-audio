import {stationGlyph} from "./station-icons";
import {t} from "./i18n";
import {combinedSource} from "./library-sources";
import type {PlaylistRule, SmartPlaylist} from "./mygo";
import type {StationContext} from "./main";

const fields:Record<string,string>={
 any:"All categories",title:"Title",artist:"Artist",album:"Album",albumArtist:"Album Artist",
 genre:"Genre",composer:"Composer",year:"Year",trackNumber:"Track number",discNumber:"Disc number",
 bpm:"BPM",comment:"Comment",codec:"Codec",duration:"Duration (seconds)",rating:"Rating",
 playCount:"Play count",lastPlayed:"Last played",favorite:"Favorites",downloaded:"Downloaded"
};
const numeric=["year","trackNumber","discNumber","bpm","duration","rating","playCount"];
const flags=["favorite","downloaded"];
const operators:Record<string,string>={
 contains:"Contains",notContains:"Does not contain",equals:"Is",notEquals:"Is not",
 startsWith:"Starts with",endsWith:"Ends with",between:"Is between",atLeast:"At least",atMost:"At most",
 greater:"Greater than",less:"Less than",withinDays:"Within days",olderDays:"Older than days"
};
export function smartRuleSummary({rules}:SmartPlaylist){
 const [rule]=rules;
 if(!rule)return t("All Music");
 const {field,operator,value,upper}=rule;
 const label=flags.includes(field)?t(value==="true"?"Yes":"No"):operator==="between"?[value,upper].join("–"):value;
 const first=[t(fields[field]||field),t(operators[operator]||operator),label].join(" · ");
 return rules.length>1?first+"  +"+(rules.length-1):first;
}

function allowed(field:string){
 if(field==="lastPlayed")return ["withinDays","olderDays"];
 if(flags.includes(field))return ["equals","notEquals"];
 if(numeric.includes(field))return ["equals","between","atLeast","atMost","notEquals","greater","less"];
 return ["contains","notContains","equals","notEquals","startsWith","endsWith"];
}
export function newRule(field:string,value=""):PlaylistRule {
 return {field,operator:allowed(field)[0],value:flags.includes(field)?"true":field==="lastPlayed"?"30":value};
}
export function newSearch(scope="any",query=""):SmartPlaylist {
 const field=query&&Object.hasOwn(fields,scope)?scope:"any";
 return {sourceID:combinedSource,match:"all",rules:[newRule(field,query)],sort:"default",descending:false,limit:0};
}
export function activeSearch(search:SmartPlaylist):SmartPlaylist {
 return {...search,rules:search.rules.filter(r=>r.value.trim()||r.operator==="between"&&r.upper).map(r=>({...r}))};
}
function options(labels:Record<string,string>,selected:string,keys=Object.keys(labels)){
 return keys.map(k=>`<option value="${k}" ${k===selected?"selected":""}>${t(labels[k])}</option>`).join("");
}
export function sortOptions(sort:string){
 const labels={default:"Default order",...fields,profileID:"Source"};
 return options(labels,sort,Object.keys(labels).filter(k=>k!=="any"&&!flags.includes(k)));
}

type Helpers=Pick<StationContext,"h"|"icon">;
export function ruleRows(rules:PlaylistRule[],{h,icon}:Helpers){
 return rules.map(({field,operator,value,upper},i)=>{
  const number=numeric.includes(field)||field==="lastPlayed";
  const input=(key:string,text:string)=>`<input name="${key}" aria-label="${h(t(key==="upper"?"Upper bound":"Rule value"))}" value="${h(text)}" ${number?'type="number" min="0" step="any"':'maxlength="500"'}>`;
  const control=flags.includes(field)?`<select name="value" aria-label="${h(t("Rule value"))}">${options({true:"Yes",false:"No"},value)}</select>`:
   operator==="between"?`<div class="range-values">${input("value",value)}<span>–</span>${input("upper",upper||"")}</div>`:input("value",value);
  return `<div class="smart-rule" data-rule="${i}">
   <select name="field" aria-label="${h(t("Rule field"))}">${options(fields,field)}</select>
   <select name="operator" aria-label="${h(t("Rule operator"))}">${options(operators,operator,allowed(field))}</select>
   ${control}
   <button type="button" class="icon-button" data-remove-rule aria-label="${h(t("Remove"))}">${icon("circle-minus")}</button>
  </div>`;
 }).join("");
}

// Both editors mutate their own draft. Only structural changes replace the controls.
export function bindRules(root:HTMLElement,rules:PlaylistRule[],changed:(structural:boolean)=>void){
 const rows=root.querySelector<HTMLElement>(".smart-rules")!;
 const add=root.querySelector<HTMLButtonElement>("[data-add-rule]")!;
 add.disabled=rules.length>=20;
 add.onclick=()=>{
  if(rules.length>=20)return;
  const field=["genre","year","artist","album"].find(key=>!rules.some(r=>r.field===key))||"title";
  rules.push(newRule(field));
  changed(true);
  root.ownerDocument.querySelector<HTMLElement>("#"+root.id+" .smart-rule:last-child [name=value]")?.focus();
 };
 rows.onclick=e=>{
  const button=(e.target as Element).closest("[data-remove-rule]");
  if(!button)return;
  rules.splice(Number(button.closest<HTMLElement>("[data-rule]")!.dataset.rule),1);
  changed(true);
 };
 rows.oninput=e=>{
  const input=e.target as HTMLInputElement;
  const i=Number(input.closest<HTMLElement>("[data-rule]")!.dataset.rule);
  const rule=rules[i];
  if(input.name==="field")rules[i]=newRule(input.value);
  else if(input.name==="operator"){
   rule.operator=input.value;
   if(rule.operator!=="between")delete rule.upper;
  }else if(input.name==="value"||input.name==="upper"){
   rule[input.name]=input.value;
   if(!(e instanceof InputEvent&&e.isComposing))changed(input instanceof HTMLSelectElement);
   return;
  }
  changed(true);
 };
 rows.addEventListener("compositionend",()=>changed(false));
}

export function searchPanel(context:StationContext,resultsOnly=false){
 const {h,icon,advanced,source,sourceName,shownSongs,collectionDuration}=context;
 const {sourceID,match,rules,sort,descending}=advanced;
 const sources=source==="local"?[combinedSource,"local"]:[combinedSource,source,"local"];
 const panel=resultsOnly?"":`<div id="advanced-search">
  <div class="search-match">
   <label>${t("Match rules")} <select name="match">${options({all:"All rules",any:"Any rule"},match)}</select></label>
   <label>${t("Source")} <select name="sourceID">${sources.map(id=>`<option value="${h(id)}" ${id===sourceID?"selected":""}>${h(id===combinedSource?t("Entire library"):sourceName(id))}</option>`).join("")}</select></label>
  </div>
  <div class="smart-rules">${ruleRows(rules,context)}</div>
  <div class="search-links"><button data-add-rule>${icon("plus")}${t("Add rule")}</button><button data-reset-rules>${t("Clear all")}</button></div>
 </div>`;
 return `${panel}<div class="local-controls search-order">
  <strong aria-live="polite">${t("Tracks")} <small>${shownSongs.length} · ${collectionDuration(shownSongs)}</small></strong>
  <div class="local-sort">
   <label>${t("Sort by")}<span><select name="search-sort">${sortOptions(sort)}</select></span></label>
   <button data-action="reverse-search" aria-pressed="${descending}" aria-label="${h(t("Reverse sort"))}" title="${h(t(descending?"Descending":"Ascending"))}">${stationGlyph(descending?"sortDescending":"sortAscending")}</button>
  </div>
  <button class="button primary" data-action="save-search" ${shownSongs.length?"":"disabled"}>${icon("list-plus")}${t("Create playlist")}</button>
 </div>`;
}
