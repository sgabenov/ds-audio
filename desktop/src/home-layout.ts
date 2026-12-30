import {t} from "./i18n";
import {visibilityKey} from "./station-navigation";
import type {HomeModule} from "./mygo";

type Settings=Record<string,string>;
export const sizes=["Small","Standard","Large"];
export const limits=[0,1,2,3,4,5,6,8,10,12,16,24,48];
export const modules:Record<string,HomeModule>=Object.create(null);
export type Block={id:string;view:string;size:string;compact:boolean;detail:boolean;limit:number;tableRows:number;rows:number;hidden:string[]};
export type Cell={id:string;width:number;previous?:string};
export type Layout={blocks:Record<string,Block>;rows:Cell[][];disabled:string[]};
const layoutKey="station.home.layout";
const presetKey="station.home.preset";
const defaultPreset="albums-history";
const albumsHistory={
 version:2,
 rows:[
  [{id:"playing",width:4},{id:"stations",width:4},{id:"statistics",width:4}],
  [{id:"albums",width:8},{id:"recent",width:4}],
  [{id:"genres",width:12}],
  [{id:"playlists",width:8},{id:"added",width:4}]
 ],
 blocks:{
  stations:{view:"Compact",hidden:["stationIcons"]},
  albums:{view:"Artwork",compact:true,rows:1},
  recent:{view:"List",rows:6}
 }
};
const presetIds=new Set(albumsHistory.rows.flat().map(cell=>cell.id));
function usesPreset(settings:Settings){
 return !settings[layoutKey]&&settings[presetKey]===defaultPreset;
}
export function defaultHome(disabled?:string[]){
 return readHome({[presetKey]:defaultPreset},disabled);
}

// The web demo uses the same bundled manifests, without access to the user's folder.
const bundled=Object.entries(import.meta.glob<HomeModule>("../internal/homemodules/builtin/*.json",{eager:true,import:"default"}))
 .sort(([a],[b])=>a.localeCompare(b)).map(([,m])=>m);
export function registerModules(list:HomeModule[]){
 for(const key of Object.keys(modules))delete modules[key];
 for(const m of list)modules[m.id]=m;
}
const examples=Object.values(import.meta.glob<HomeModule>("../internal/homemodules/example/*.json",{eager:true,import:"default"}));
registerModules([...bundled,...examples.map(m=>({...m,optional:true}))]);

// Activation is a profile preference. The manifest supplies the initial value only.
export function moduleEnabled(settings:Settings,id:string){
 const value=settings["station.module."+id];
 return value===undefined?modules[id]?.enabled===true:value==="true";
}
export function setModuleEnabled(settings:Settings,id:string,enabled:boolean){
 settings["station.module."+id]=String(enabled);
}
export function moduleLabel(id:string){
 const def=modules[id];
 return def.query?def.label.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;"):t(def.label);
}

export function homeVisible(settings:Settings,id:string){
 return moduleEnabled(settings,id)&&onHome(settings,id);
}
function onHome(settings:Settings,id:string){
 const value=settings[visibilityKey("home",id)];
 if(value!==undefined)return value!=="false";
 if(usesPreset(settings))return presetIds.has(id);
 // Older layouts only recorded a flag for statistics when it was explicitly shown.
 if(id==="statistics"&&settings[layoutKey])return false;
 return !modules[id].optional;
}
export const minCellWidth=2;
export function minWidth(id:string){return modules[id]?.minWidth??minCellWidth;}
export function maxWidth(id:string){return modules[id]?.maxWidth??12;}
export function fits(id:string,w:number){return Number.isInteger(w)&&w>=minWidth(id)&&w<=maxWidth(id);}
export function maxRows(b:Block){
 return b.view==="Carousel"?1:b.view==="Table"?modules[b.id].tableMaxRows!:modules[b.id].maxRows;
}
export function rowCount(b:Block){
 return b.view==="Table"?b.tableRows:Math.min(maxRows(b),b.rows);
}
export function itemCount(b:Block){
 if(b.view==="Table")return rowCount(b);
 if(b.limit)return b.limit;
 if(modules[b.id].query)return modules[b.id].limit!;
 if(!modules[b.id].limit)return Infinity;
 return Math.max(48,rowCount(b)*16);
}
export function available(layout:Layout){
 const used=new Set(layout.rows.flat().map(c=>c.id));
 return Object.keys(layout.blocks).filter(id=>!used.has(id)&&!layout.disabled.includes(id));
}
export function hide(cell:Cell){
 if(cell.id)cell.previous=cell.id;
 cell.id="";
}
export function assign(cell:Cell,id:string){
 cell.id=id;
 delete cell.previous;
}
export function addModule(layout:Layout,id:string){
 const slots=layout.rows.flat().filter(c=>!c.id&&fits(id,c.width));
 const slot=slots.find(c=>c.previous===id)??slots[0];
 if(slot){assign(slot,id);return slot;}
 const width=modules[id].width;
 const cell={id,width};
 layout.rows.push(width===12?[cell]:[cell,{id:"",width:12-width}]);
 return cell;
}
export function setHomeVisible(settings:Settings,id:string,visible:boolean){
 if(!moduleEnabled(settings,id)||visible===onHome(settings,id))return;
 const layout=readHome(settings);
 const cell=layout.rows.flat().find(c=>c.id===id);
 if(visible)addModule(layout,id);
 else if(cell)hide(cell);
 writeHome(settings,layout);
}

// Old profiles used six columns with implicit wrapping. Migrate in memory only.
function legacyRows(entries:(Partial<Block>&{width?:number})[],settings:Settings){
 const rows:Cell[][]=[];
 let remaining=0;
 function finish(){
  if(remaining>=minCellWidth)rows.at(-1)!.push({id:"",width:remaining});
  else if(remaining)rows.at(-1)!.at(-1)!.width+=remaining;
 }
 for(const {id,width} of entries){
  if(!id||!onHome(settings,id))continue;
  const w=width&&[2,3,4,6].includes(width)?width*2:modules[id].width;
  if(remaining<w){finish();rows.push([]);remaining=12;}
  rows.at(-1)!.push({id,width:w});
  remaining-=w;
 }
 finish();
 return rows;
}
export function readHome(settings:Settings,disabled=Object.keys(modules).filter(id=>!moduleEnabled(settings,id))):Layout{
 let data;
 if(usesPreset(settings))data=albumsHistory;
 else try{data=JSON.parse(settings[layoutKey]||"null");}catch{ /* Defaults below. */ }
 const legacy=Array.isArray(data)?data:[];
 const blocks:Record<string,Block>=Object.create(null);
 const entries:{id:string;width?:number}[]=[];
 for(const entry of [...legacy,...Object.keys(modules).map(id=>({id}))]){
  const id=entry?.id;
  if(typeof id!=="string"||!modules[id]||blocks[id])continue;
  const def=modules[id];
  const saved:Partial<Block>=data?.version===2?data.blocks?.[id]??{}:entry;
  const {view="",size="",limit=0,rows=0}=saved;
  const tableRows=saved.tableRows??limit;
  const fallback=id==="albums"&&settings["layout.library"]==="list"?"Table":def.views[0];
  blocks[id]={id,view:def.views.includes(view)?view:fallback,size:sizes.includes(size)?size:"Standard",
   compact:saved.compact===true,detail:saved.detail!==false,
   limit:Number.isInteger(limit)&&limit>=0&&limit<=48?limit:0,
   tableRows:def.tableMaxRows?(Number.isInteger(tableRows)&&tableRows>=1?Math.min(tableRows,def.tableMaxRows):def.limit!):1,
   rows:Number.isInteger(rows)&&rows>=1?Math.min(rows,def.maxRows):Math.min(2,def.maxRows),
   hidden:(def.fields??[]).filter(key=>Array.isArray(saved.hidden)&&saved.hidden.includes(key))};
  entries.push(entry);
 }
 const rows:Cell[][]=[];
 const seen=new Set<string>();
 const source=data?.version===2&&Array.isArray(data.rows)?data.rows:legacyRows(entries,settings);
 for(const row of source){
  if(!Array.isArray(row)||!row.length||row.length>12/minCellWidth||!row.every(c=>fits("",c?.width))||
    row.reduce((sum,c)=>sum+c.width,0)!==12)continue;
  // Preserve the position of old quarter-width stats when a neighbor can spare a column.
  const stats=row.find((c:Cell)=>c.id==="statistics"&&c.width<minWidth(c.id));
  if(stats&&homeVisible(settings,stats.id)){
   const extra=minWidth(stats.id)-stats.width;
   const donor=row.find((c:Cell)=>fits(c.id,c.width-extra));
   if(donor){donor.width-=extra;stats.width+=extra;}
  }
  rows.push(row.map(({id,width,previous}:Cell)=>{
   if(typeof id==="string"&&blocks[id]&&!seen.has(id)&&fits(id,width)&&!disabled.includes(id)&&onHome(settings,id)){
    seen.add(id);
    return {id,width};
   }
   const last=id||previous;
   return {id:"",width,...(typeof last==="string"&&blocks[last]?{previous:last}:{})};
  }));
 }
 const layout={blocks,rows,disabled};
 for(const id of available(layout))if(onHome(settings,id))addModule(layout,id);
 if(!rows.length)rows.push([{id:"",width:12}]);
 return layout;
}

export function writeHome(settings:Settings,layout:Layout){
 const visible=new Set(layout.rows.flat().map(c=>c.id));
 for(const id of Object.keys(layout.blocks)){
  // Keep the Home visibility choice even if its slot is reused while disabled.
  const shown=layout.disabled.includes(id)?onHome(settings,id):visible.has(id);
  settings[visibilityKey("home",id)]=String(shown);
 }
 delete settings[presetKey];
 settings[layoutKey]=JSON.stringify({version:2,blocks:layout.blocks,rows:layout.rows});
 settings["layout.library"]=["Table","List"].includes(layout.blocks.albums.view)?"list":"artwork";
}

// A move on Home keeps the grid intact. Adjust widths only when required by a module.
export function moveBlock(layout:Layout,from:string,to:string){
 const cells=layout.rows.flat().filter(c=>c.id);
 const ids=cells.map(c=>c.id);
 const a=ids.indexOf(from),b=ids.indexOf(to);
 if(a<0||b<0||a===b)return false;
 ids.splice(b,0,...ids.splice(a,1));
 const candidate=structuredClone(layout.rows);
 for(const c of candidate.flat())if(c.id)c.id=ids.shift()!;
 for(const row of candidate){
  for(const c of row)c.width=Math.max(minWidth(c.id),Math.min(maxWidth(c.id),c.width));
  let delta=12-row.reduce((n,c)=>n+c.width,0);
  while(delta){
   const step=Math.sign(delta);
   const c=row.find(c=>fits(c.id,c.width+step));
   if(!c)return false;
   c.width+=step;delta-=step;
  }
 }
 layout.rows=candidate;
 return true;
}
