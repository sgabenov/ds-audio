import {station} from "./skins/station/theme.ts";

type Tone = "light" | "dark";
type Palette = readonly [bg:string, surface:string, sidebar:string, line:string, text:string, muted:string, accent:string, soft:string, onAccent:string];
type Scheme = { id:string; name:string; light:Palette; dark:Palette; bar?:[string,string] };
export type Skin = { key:string; id:"station"|"classic"; name:string; version?:string; designer?:string; description?:string; radius:number; schemes:Scheme[]; headings?:Partial<Record<Tone,string>> };
type Preferences = Record<string,string>;

export const skins:Skin[]=[station];

export function setPluginSkins(enabled:Skin[]){
 skins.splice(0,skins.length,station,...enabled);
}

const systemTone=matchMedia("(prefers-color-scheme: dark)");
const cacheKey="dsaudio.skin";

export function selectedSkin(id?:string):Skin {
 return skins.find(s=>s.key===id) ?? station;
}

export function schemeKey(skin:Skin):string {
 return skin.key+"Scheme";
}

export function selectedScheme(skin:Skin,prefs:Preferences):Scheme {
 const id=prefs[schemeKey(skin)];
 return skin.schemes.find(s=>s.id===id) ?? skin.schemes[0];
}

function toneFor(appearance?:string):Tone {
 return appearance==="dark"||(appearance!=="light"&&systemTone.matches)?"dark":"light";
}

function variables(skin:Skin,scheme:Scheme,tone:Tone):Record<string,string> {
 const [bg,surface,sidebar,line,text,muted,accent,soft,onAccent]=scheme[tone];
 return {bg,surface,sidebar,line,text,muted,accent,soft,"on-accent":onAccent,
  "heading-color":skin.headings?.[tone]??text,
  glass:surface+"d9","stage-scrim":bg+"df","hero-scrim":soft+"dc",
  edge:tone==="dark"?line+"cc":"#ffffffb8",shadow:`0 18px 55px ${tone==="dark"?"#10171050":"#303b2814"}`,
  "skin-radius":`${skin.radius}px`, "station-bar":scheme.bar?.[tone==="dark"?1:0]??accent};
}

export function previewStyle(skin:Skin,prefs:Preferences,scheme=selectedScheme(skin,prefs)):string {
 return Object.entries(variables(skin,scheme,toneFor(prefs.appearance))).map(([k,v])=>`--${k}:${v}`).join(";");
}

let keepPluginChoice=false;
export function preservePluginSkin(){keepPluginChoice=true}

export function applySkin(settings:Preferences):void {
 const root=document.documentElement,skin=selectedSkin(settings.skin);
 if(!keepPluginChoice||!settings.skin?.includes(":"))settings.skin=skin.key;
 const scheme=selectedScheme(skin,settings),tone=toneFor(settings.appearance);
 root.dataset.skin=skin.id;
 root.dataset.scheme=scheme.id;
 root.dataset.tone=tone;
 root.dataset.appearance=["light","dark"].includes(settings.appearance)?settings.appearance:"system";
 root.style.colorScheme=tone;
 for(const [key,value] of Object.entries(variables(skin,scheme,tone)))root.style.setProperty(`--${key}`,value);
 document.querySelectorAll<HTMLElement>("[data-skin-preview]").forEach(node=>{
  const preview=selectedSkin(node.dataset.skinPreview);
  node.style.cssText=previewStyle(preview,settings,preview.schemes.find(s=>s.id===node.dataset.swatch));
 });
 const key=schemeKey(skin);
 try{localStorage.setItem(cacheKey,JSON.stringify({skin:settings.skin,[key]:scheme.id,appearance:root.dataset.appearance}));}catch{ /* Native settings remain available. */ }
}

export function restoreSkin(settings:Preferences):void {
 try{
  const cached=JSON.parse(localStorage.getItem(cacheKey)||"{}");
  for(const key of ["skin",schemeKey(selectedSkin(cached.skin)),"appearance"])if(typeof cached[key]==="string")settings[key]=cached[key];
 }catch{ /* Ignore damaged preferences. */ }
 applySkin(settings);
}

export function observeSystemAppearance(settings:()=>Preferences,onChange:()=>void):void {
 systemTone.addEventListener("change",()=>{applySkin(settings());onChange();});
}
