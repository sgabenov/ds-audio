import type {DownloadFolder,State} from "./mygo";

type Settings=State["settings"];
type Indexing={interval:number;recursive:boolean};

// A tab owns its edits, never the live preferences used by playback and background saves.
export class PreferencesDraft {
 readonly values:Settings;
 private readonly original:Settings;
 private initial=new Map<string,string>();
 readonly plugins=new Map<string,boolean>();
 indexing?:Indexing;
 folder?:DownloadFolder;
 online?:Settings;
 route?:{dirty():boolean;save():void;close():void};
 invalid=false;

 constructor(settings:Settings){
  this.original={...settings};
  this.values={...settings};
 }
 // A missing key often means a checked box or a default option.
 set(key:string,value:string,initial:string){
  if(!this.initial.has(key))this.initial.set(key,initial);
  if(this.initial.get(key)!==value)this.values[key]=value;
  else if(key in this.original)this.values[key]=this.original[key];
  else delete this.values[key];
 }
 keys(){
  const keys=new Set([...Object.keys(this.original),...Object.keys(this.values)]);
  return [...keys].filter(key=>this.original[key]!==this.values[key]);
 }
 dirty(){
  return !!(this.invalid||this.plugins.size||this.indexing||this.folder||this.online||this.route?.dirty()||this.keys().length);
 }
 // Only update keys owned by this tab. Volume, source, etc. may have changed meanwhile.
 apply(target:Settings){
  for(const key of this.keys()){
   if(key in this.values)target[key]=this.values[key];
   else delete target[key];
  }
  Object.assign(target,this.online);
  return target;
 }
}
