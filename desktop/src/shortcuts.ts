export const searchKey="Primary+KeyF";
export const selectAllKey="Primary+KeyA";
export const undoKey="Primary+KeyZ";
export const settingsKey="Primary+Comma";

export function defaultShortcuts(platform:string):Record<string,string>{
 const mac=platform==="darwin";
 return {
  toggle:"Space",stop:"Primary+Period",
  next:mac?"ArrowRight":"Primary+ArrowRight",previous:mac?"ArrowLeft":"Primary+ArrowLeft",
  "seek-forward":mac?"Primary+Alt+ArrowRight":"ArrowRight",
  "seek-backward":mac?"Primary+Alt+ArrowLeft":"ArrowLeft",
  "volume-up":"Primary+ArrowUp","volume-down":"Primary+ArrowDown",mute:"Primary+Shift+ArrowDown",
  "now-playing":"Primary+KeyL",queue:mac?"Primary+Alt+KeyU":"Primary+Shift+KeyU",
  lyrics:"Primary+Shift+KeyL","mini-player":"Primary+Shift+KeyM"
 };
}

// Keep editor, navigation and native menu commands out of the playback bindings.
const reserved=new Set([
 searchKey,settingsKey,"Primary+KeyB",selectAllKey,"Primary+KeyC","Primary+KeyV","Primary+KeyX",
 undoKey,"Primary+Shift+KeyZ","Primary+KeyQ","Primary+Shift+KeyQ","Primary+KeyW",
 "Primary+KeyO","Primary+Shift+KeyO","Primary+KeyN","Primary+KeyR","Primary+Shift+KeyR",
 "Primary+KeyM","Primary+KeyH","Primary+Alt+KeyH","Primary+Shift+KeyT","Primary+Alt+KeyI",
 "Primary+Digit0","Primary+Equal","Primary+Minus","Alt+ArrowLeft","Alt+ArrowRight",
 "Primary+BracketLeft","Primary+BracketRight"
]);
export function reservedShortcut(chord:string){return reserved.has(chord);}

// KeyboardEvent.code stays the same when the input language changes.
export function shortcutChord(event:KeyboardEvent,platform:string):string {
 if(["Meta","Control","Alt","Shift"].includes(event.key)||!event.code)return "";
 const mac=platform==="darwin";
 if(mac?event.ctrlKey:event.metaKey)return "";
 return [event.metaKey||event.ctrlKey?"Primary":"",event.altKey?"Alt":"",event.shiftKey?"Shift":"",event.code].filter(Boolean).join("+");
}

// The previous shortcut editor saved every row, including untouched defaults.
// Only carry over overrides when loading one of those older configurations.
const previousDefaults:Record<string,string>={
 toggle:"Primary+KeyP",next:"Primary+ArrowRight",previous:"Primary+ArrowLeft",mute:"Primary+Shift+KeyV",
 "volume-up":"Alt+ArrowUp","volume-down":"Alt+ArrowDown","seek-forward":"ArrowRight","seek-backward":"ArrowLeft",
 "now-playing":"Primary+Shift+KeyF",queue:"Primary+Shift+KeyU"
};

export function shortcuts(settings:Record<string,string>,platform:string):Record<string,string> {
 const defaults=defaultShortcuts(platform);
 if(!settings.shortcuts)return defaults;
 let saved:Record<string,string>;
 try{saved=JSON.parse(settings.shortcuts);}catch{return defaults;}
 if(!saved||typeof saved!=="object")return defaults;
 const legacy=!Object.hasOwn(saved,"stop");
 const result:Record<string,string>={};
 const used=new Set<string>();
 for(const action of Object.keys(defaults)){
  const chord=saved[action];
  if(legacy&&chord===previousDefaults[action])continue;
  if(typeof chord!=="string"||!chord||reserved.has(chord)||used.has(chord))continue;
  result[action]=chord;
  used.add(chord);
 }
 // If a user override occupies a new default, keep the old key when available.
 for(const fallback of [defaults,previousDefaults]){
  for(const [action,chord] of Object.entries(fallback)){
   if(!result[action]&&!used.has(chord)&&chord!=="Primary+KeyP"){
    result[action]=chord;
    used.add(chord);
   }
  }
 }
 return result;
}

export function shortcutLabel(chord:string,platform:string):string {
 const mac=platform==="darwin";
 const names:Record<string,string>={
  Primary:mac?"⌘":"Ctrl",Alt:mac?"⌥":"Alt",Shift:mac?"⇧":"Shift",
  ArrowRight:"→",ArrowLeft:"←",ArrowUp:"↑",ArrowDown:"↓",Comma:",",Period:".",
  BracketLeft:"[",BracketRight:"]",Minus:"-",Equal:"="
 };
 const keys=chord.split("+");
 if(mac&&keys[0]==="Primary"&&keys.length>2){keys.shift();keys.splice(-1,0,"Primary");}
 return keys.map(k=>names[k]??k.replace(/^(Key|Digit)/,"")).join(mac?" ":"+");
}
