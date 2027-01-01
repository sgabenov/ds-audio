import {Service,type PluginPackage,type Song} from "../mygo";
import {setPluginSkins,preservePluginSkin} from "../skins";
import {failureGuard} from "./failures";
import {metadata,parsePackage,pickTracks,type Album,type Extension,type Target} from "./package";

export let installed:Extension[]=[];
export let broken:string[]=[];
const grants="dsaudio.plugins.enabled.v1";
function syncSkins(){
 setPluginSkins(installed.flatMap(p=>p.enabled&&p.skin?[p.skin]:[]));
}
function persist(list:Extension[]){
 localStorage.setItem(grants,JSON.stringify(list.filter(p=>p.enabled).map(p=>p.digest)));
 installed=list;
 syncSkins();
}
export async function refreshPlugins(){
 if(await Service.pluginsDisabled()){
  preservePluginSkin();
  installed=[];broken=[];syncSkins();
  return;
 }
 const list=await Service.listPlugins();
 let enabled:unknown;
 try{enabled=JSON.parse(localStorage.getItem(grants)||"[]")}catch{enabled=[]}
 broken=[];
 const next:Extension[]=[];
 for(const file of list){
  try{
   const p=parsePackage(file);
   p.enabled=Array.isArray(enabled)&&enabled.includes(p.digest);
   next.push(p);
  }catch{broken.push(file.id)}
 }
 installed=next;
 syncSkins();
 if(localStorage.getItem(grants))persist(next);
}
const failures=failureGuard();
export function savePluginToggles(changes:Map<string,boolean>){
 persist(installed.map(p=>changes.has(p.digest)?{...p,enabled:changes.get(p.digest)!}:p));
 for(const digest of changes.keys())failures.reset(digest);
}
export function enablePlugin(id:string,enabled:boolean){
 const item=installed.find(p=>p.id===id);
 if(item)failures.reset(item.digest);
 persist(installed.map(p=>p.id===id?{...p,enabled}:p));
}
export async function inspect(file:File){
 if(file.size>256*1024)throw Error("Invalid plugin package");
 const bytes=new Uint8Array(await file.arrayBuffer());
 let binary="";
 for(let n=0;n<bytes.length;n+=8192)binary+=String.fromCharCode(...bytes.subarray(n,n+8192));
 const encoded=btoa(binary);
 const pkg:PluginPackage=await Service.inspectPlugin(encoded);
 let plugin:Extension;
 try{plugin=parsePackage(pkg)}catch{throw Error("Invalid plugin package")}
 const old=installed.find(p=>p.id===plugin.id);
 if(old?.digest===plugin.digest)throw Error("Plugin already installed");
 return {plugin,old,install:async()=>{
  await Service.installPlugin(encoded,old?.digest||"");
  await refreshPlugins();
 }};
}
export function commandsFor(target:Target){
 return installed.filter(p=>p.enabled).flatMap(plugin=>plugin.commands.filter(c=>c.target===target).map(command=>({plugin,command})));
}

export async function invoke(p:Extension,command:string,tracks:Song[],album?:Album){
 if(!p.enabled||!installed.includes(p))throw Error("Plugin failed");
 if(tracks.length>1000)throw Error("Select up to 1000 tracks.");
 const input=JSON.stringify(album?{command,album}:{command,tracks:metadata(tracks)});
 if(input.length>1024*1024)throw Error("Plugin failed");
 const {runScript}=await import("./runner");
 try{
  const result=JSON.parse(await runScript(p.script,input));
  if(!p.enabled||!installed.includes(p)||!result||typeof result!=="object"||Array.isArray(result))throw Error("Plugin failed");
  if(command==="filterQueue"){
   pickTracks(tracks,result.indices);
  }else if(result.type==="queue"&&p.permissions.includes("queue.write")&&["play","append","next"].includes(result.mode)){
   pickTracks(tracks,result.indices);
  }else if(result.type==="link"&&p.permissions.includes("links.open")&&typeof result.url==="string"&&result.url.startsWith("https://")){
   const url=new URL(result.url);
   if(url.protocol!=="https:"||url.username||url.password)throw Error("Plugin failed");
  }else if(result.type!=="message"||typeof result.text!=="string")throw Error("Plugin failed");
  failures.reset(p.digest);
  return result;
 }catch(error){
  if(installed.includes(p)&&failures.failed(p.digest)){
   // Keep the extension disabled for this session even if storage is full.
   p.enabled=false;
   syncSkins();
   try{persist(installed)}catch{ /* Keep the original error. */ }
  }
  throw error;
 }
}

// Automatic hooks may only filter or reorder the proposed queue. Fail open.
export async function filterQueue(list:Song[],report:(name:string)=>void){
 if(!list.length||list.length>1000)return list;
 for(const p of installed){
  if(!p.enabled||!p.permissions.includes("queue.filter"))continue;
  try{
   const result=await invoke(p,"filterQueue",list);
   list=pickTracks(list,result.indices);
  }catch{report(p.name)}
 }
 return list;
}
