import {homeSections,visibilityKey} from "./station-navigation";

type Settings=Record<string,string>;
export const widths=[2,3,4,6];
export const sizes=["Small","Standard","Large"];
export const limits=[0,1,2,3,4,5,6,8,10,12,16,24];
type Definition={width:number;views:string[];detail?:string;optional?:boolean;limit?:number};
export const modules:Record<string,Definition>={
 playing:{width:2,views:["Track","Artwork","Text only"],detail:"Codec"},
 recent:{width:4,views:["List","Artwork","Carousel"],detail:"Duration",limit:8},
 pins:{width:6,views:["Carousel","List","Artwork"],detail:"Type"},
 genres:{width:6,views:["Carousel","List","Artwork"],detail:"Name"},
 albums:{width:6,views:["Artwork","List","Carousel","Table"],detail:"Artist",limit:12},
 favorites:{width:6,views:["Table","List","Artwork","Carousel"],detail:"Artist",limit:5},
 playlists:{width:2,views:["List","Artwork","Carousel"],detail:"Tracks",limit:6,optional:true},
 added:{width:4,views:["List","Artwork","Carousel"],detail:"Duration",limit:6,optional:true},
 statistics:{width:2,views:["Summary","List"],optional:true}
};
export type Block={id:string;visible:boolean;width:number;view:string;size:string;compact:boolean;detail:boolean;limit:number};
const layoutKey="station.home.layout";
export function homeVisible(settings:Settings,id:string){
 const value=settings[visibilityKey("home",id)];
 return value===undefined?!modules[id].optional:value!=="false";
}
export function setHomeVisible(settings:Settings,id:string,visible:boolean){
 const key=visibilityKey("home",id);
 if(visible===!modules[id].optional)delete settings[key];
 else settings[key]=String(visible);
}

// Ignore obsolete modules and append new ones without disturbing the user's order.
export function readHome(settings:Settings):Block[]{
 let entries:Partial<Block>[]=[];
 try{
  const value=JSON.parse(settings[layoutKey]||"[]");
  if(Array.isArray(value))entries=value;
 }catch{ /* Fall back to the standard layout. */ }
 const remaining=new Set(homeSections.items.map(item=>item.id));
 const result:Block[]=[];
 function add(entry:Partial<Block>){
  const id=entry?.id;
  if(!id||!remaining.delete(id))return;
  const def=modules[id];
  const {width=0,view="",size="",limit=0}=entry;
  const fallback=id==="albums"&&settings["layout.library"]==="list"?"Table":def.views[0];
  result.push({id,visible:homeVisible(settings,id),
   width:widths.includes(width)?width:def.width,
   view:def.views.includes(view)?view:fallback,
   size:sizes.includes(size)?size:"Standard",
   compact:entry.compact===true,detail:entry.detail!==false,
   limit:limits.includes(limit)?limit:0});
 }
 entries.forEach(add);
 remaining.forEach(id=>add({id}));
 return result;
}
export function writeHome(settings:Settings,blocks:Block[]){
 for(const block of blocks)setHomeVisible(settings,block.id,block.visible);
 settings[layoutKey]=JSON.stringify(blocks.map(({visible,...block})=>block));
 const albums=blocks.find(b=>b.id==="albums")!;
 settings["layout.library"]=["Table","List"].includes(albums.view)?"list":"artwork";
}
export function itemCount(b:Block){
 if(b.limit)return b.limit;
 const limit=modules[b.id].limit;
 if(!limit||b.view==="Table")return limit||Infinity;
 // Bound the lazy preview pool independently of library size.
 return 48;
}
export function homeRows(blocks:Block[]){
 const rows:Block[][]=[];
 let space=0;
 for(const block of blocks){
  if(!block.visible)continue;
  if(space<block.width){rows.push([]);space=6;}
  rows.at(-1)!.push(block);
  space-=block.width;
 }
 return rows;
}
export function moveBlock(blocks:Block[],from:string,to:string){
 const start=blocks.findIndex(b=>b.id===from),end=blocks.findIndex(b=>b.id===to);
 if(start>=0&&end>=0&&start!==end)blocks.splice(end,0,...blocks.splice(start,1));
}
