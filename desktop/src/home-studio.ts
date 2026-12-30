import {t} from "./i18n";
import {itemIcon} from "./station-navigation";
import {fitPreview} from "./home-fit";
import {addModule,assign,fits,hide,limits,maxRows,maxWidth,minCellWidth,minWidth,moduleLabel,modules,defaultHome,rowCount,sizes,type Block,type Cell,type Layout} from "./home-layout";
import {bindStudioDrag} from "./home-studio-drag";

export type EditorHost={
 icon:(name:string)=>string;modal:(html:string)=>void;close:()=>void;
 icons:(root:HTMLElement)=>void;preview:(root:HTMLElement,b:Block)=>void
};
const name=(id:string)=>id?moduleLabel(id):t("Empty cell");
const percent=(w:number)=>Math.round(w*100/12)+"%";
const address=(el:Element)=>el.closest<HTMLElement>("[data-cell]")?.dataset.cell;
const canSplit=(c:Cell)=>c.width>=minWidth(c.id)+minCellWidth;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));

function controls(b:Block){
 const def=modules[b.id];
 function select(key:string,title:string,values:(number|string)[],selected:unknown){
  return `<label class="home-setting"><span>${t(title)}</span><select data-option="${key}">${values.map(v=>`<option value="${v}" ${selected===v?"selected":""}>${typeof v==="number"?v||t("Automatic"):t(v)}</option>`).join("")}</select></label>`;
 }
 function check(key:string,title:string,on:boolean){
  return `<label class="home-setting"><span>${t(title)}</span><input type="checkbox" data-option="${key}" ${on?"checked":""}></label>`;
 }
 const fields:Record<string,string>={metadata:"Artist and album",duration:"Duration",play:"Play button",nowPlaying:"Now playing"};
 const size=b.view!=="Table"&&b.view!=="Text only"&&!(b.id==="genres"&&b.view==="List");
 const detail=def.detail&&b.view!=="Table"&&!(b.id==="genres"&&b.view==="List");
 return `${def.views.length>1?select("view","View",def.views,b.view):""}
  ${size?`<div class="hs-size">${t(b.id==="statistics"?"Text size":"Artwork size")}<div class="home-options">
   ${sizes.map(v=>`<label><input type="radio" name="size" data-option="size" value="${v}" ${b.size===v?"checked":""}><span>${t(v)}</span></label>`).join("")}
  </div></div>`:""}
  ${(def.query||def.maxRows>1)&&b.view!=="Table"?select("limit","Items",limits,b.limit):""}
  ${b.view!=="Table"&&b.id!=="stations"?check("compact","Compact",b.compact):""}
  ${detail?check("detail",def.detail!,b.detail):""}
  ${(def.fields??[]).map(k=>k==="stationIcons"
   ?b.view==="Compact"?"":select(k,"Stations",["Icons","List"],b.hidden.includes(k)?"List":"Icons")
   :check(k,fields[k],!b.hidden.includes(k))).join("")}`;
}

function sketch(b:Block){
 if(b.id==="statistics")return '<span class="hs-sketch hs-stats" aria-hidden="true"><span><i></i><i></i><i></i><i></i></span></span>';
 const list=["Track","List","Text only","Table"].includes(b.view);
 const n=b.view==="Table"?1:rowCount(b);
 return `<span class="hs-sketch ${list?"hs-list":""}" aria-hidden="true" style="--unit:${[12,17,22][sizes.indexOf(b.size)]-(b.compact?3:0)}px">
  ${(`<span>${"<i></i>".repeat(b.id==="playing"?1:22)}</span>`).repeat(n)}
 </span>`;
}

// All entry points edit an isolated draft. Only Save publishes it to Home.
export function openStudio(layout:Layout,mode:string,host:EditorHost,save:(layout:Layout)=>void,id=""){
 const {icon}=host;
 const initial=JSON.stringify(layout);
 let selected="0-0",detail=mode==="module",armed="",shelf=0;
 const past:string[]=[],future:string[]=[];
 // A hidden module has no grid coordinates. Preview it without claiming a slot.
 const placed=id?layout.rows.flat().find(c=>c.id===id):undefined;
 const previous=id&&!placed?layout.rows.flat().find(c=>c.previous===id&&fits(id,c.width)):undefined;
 const detached:Cell|undefined=id&&!placed?{id,width:previous?.width??modules[id].width}:undefined;
 const active=()=>detached??cell(selected)!;
 const cell=(key:string)=>{
  const [r,c]=key.split("-").map(Number);
  return layout.rows[r]?.[c];
 };
 function find(target?:Cell){
  if(!target)return;
  const i=layout.rows.findIndex(row=>row.includes(target));
  if(i>=0)selected=i+"-"+layout.rows[i].indexOf(target);
 }
 find(placed);
 if(mode==="reset")layout=defaultHome(layout.disabled);
 if(mode==="add"){
  const empty=layout.rows.flat().find(c=>!c.id);
  if(empty)find(empty);
 }
 let catalog=mode==="add"||!active().id,query="";
 host.modal('<div id="home-editor" tabindex="-1"></div>');
 const root=document.querySelector<HTMLElement>("#home-editor")!;
 const symbol=(id:string)=>id?itemIcon(modules[id],icon):icon("layout-grid");
 const tool=(key:string,glyph:string,text:string,disabled=false,extra="")=>
  `<button class="hs-icon ${extra}" data-op="${key}" title="${text}" aria-label="${text}" ${disabled?"disabled":""}>${icon(glyph)}</button>`;
 const button=(key:string,text:string,glyph="",disabled=false)=>
  `<button class="button" data-op="${key}" ${disabled?"disabled":""}>${glyph?icon(glyph):""}${t(text)}</button>`;
 function grid(){
  const c=active(),[r,j]=selected.split("-").map(Number);
  const start=layout.rows[r].slice(0,j).reduce((n,s)=>n+s.width,0);
  return `<div class="hs-ruler" aria-hidden="true">${Array.from({length:12},(_,i)=>`<span class="${i>=start&&i<start+c.width?"lit":""}">${i+1}</span>`).join("")}</div>`+
   layout.rows.map((row,i)=>`<div class="hs-band" data-row="${i}">
    <button data-op="row" class="hs-row" title="${t("Reorder")} · ↑ ↓" aria-label="${t("Reorder")} · ${i+1}">${icon("grip-vertical")}${i+1}</button>
    <div class="hs-slots">${row.map(({id,width},index)=>{
     const key=i+"-"+index,on=key===selected,b=layout.blocks[id];
     const next=row[index+1];
     const canResize=next&&[1,-1].some(d=>fits(id,width+d)&&fits(next.id,next.width-d));
     return `<div class="hs-slot" data-cell="${key}" data-columns="${width}" style="grid-column:span ${width}">
      <button class="hs-face ${id?"":"hs-empty"}" data-op="pick" aria-pressed="${on}" title="${name(id)}" aria-label="${name(id)} · ${percent(width)}">
       <span class="hs-name">${id?symbol(id):icon("plus")}<strong>${name(id)}</strong></span>
       <span class="hs-measure">${width}/12 · ${percent(width)} ${id?" · "+t("Rows")+" "+rowCount(b):""}</span>
       ${id?sketch(b):""}
      </button>
      ${id||row.length>1?tool("remove","x",t("Remove")+" · "+name(id),!canRemove(row,index),"hs-remove"):""}
      ${canResize?tool("width","grip-vertical",t("Width")+" · ← →",false,"hs-divider"):""}
      ${on&&b&&maxRows(b)>1?tool("height","grip-horizontal",t("Content rows")+" · ↑ ↓",false,"hs-height"):""}
     </div>`;
    }).join("")}</div>
    <div class="hs-rail">${tool("split","columns-2",t("Split cell"),!row.some(canSplit))}${tool("delete","circle-minus",t("Delete row")+" "+(i+1))}</div>
   </div>`).join("");
 }
 function pool(){
  const list=Object.keys(layout.blocks).filter(id=>!layout.disabled.includes(id));
  const positions=new Map<string,string>();
  layout.rows.forEach((row,i)=>row.forEach((c,j)=>{if(c.id)positions.set(c.id,i+"-"+j);}));
  return `<div class="hs-pool">
   <div class="hs-search">${icon("search")}<input type="search" aria-label="${t("Search modules")}" placeholder="${t("Search modules")}"></div>
   <div class="hs-catalog-head"><strong>${t("Available modules")}</strong> <small aria-live="polite"></small></div>
   <div class="hs-catalog">${list.map(id=>{
    const origin=positions.get(id);
    const label=origin?t("Go to")+" · "+name(id)+" ("+t("Added")+")":name(id);
    return `<button data-op="choose" data-key="${id}" title="${label}" aria-label="${label}"
     ${origin?`data-origin="${origin}"`:`aria-pressed="${armed===id}"`}>
     ${icon("grip-vertical")}${symbol(id)}<span>${name(id)}</span>${origin?icon("check"):""}</button>`;
   }).join("")}<small hidden>${t("No results")}</small></div>
  </div>`;
 }
 function bindCatalog(list:HTMLElement){
  const search=root.querySelector<HTMLInputElement>(".hs-search input")!;
  const buttons=list.querySelectorAll<HTMLButtonElement>("[data-key]");
  function filter(){
   const term=query.trim().toLocaleLowerCase();
   let count=0;
   for(const btn of buttons){
    btn.hidden=!btn.textContent.toLocaleLowerCase().includes(term);
    if(!btn.hidden)count++;
   }
   root.querySelector(".hs-catalog-head small")!.textContent=String(count);
   list.querySelector("small")!.hidden=count>0;
  }
  search.value=query;
  search.oninput=()=>{
   query=search.value;
   armed="";
   list.querySelector('[aria-pressed=true]')?.setAttribute("aria-pressed","false");
   filter();
   list.scrollTop=0;
  };
  filter();
  list.scrollTop=shelf;
 }
 function sidebar(){
  if(detail)return inspector();
  const tab=(key:string,label:string,on:boolean)=>
   `<button role="tab" id="hs-${key}" data-op="${key}" aria-controls="hs-panel" aria-selected="${on}" tabindex="${on?0:-1}">${t(label)}</button>`;
  return `<div class="hs-side">
   <div class="hs-tabs" role="tablist" aria-label="${t("Edit layout")}">
    ${tab("settings","Settings",!catalog)}${tab("modules","Modules",catalog)}
   </div>
   <div id="hs-panel" role="tabpanel" aria-labelledby="hs-${catalog?"modules":"settings"}">${catalog?pool():inspector()}</div>
  </div>`;
 }
 function inspector(){
  const [i,j]=selected.split("-").map(Number);
  const c=active(),b=layout.blocks[c.id],row=layout.rows[i];
  function step(label:string,value:string,less:string,more:string,lo:boolean,hi:boolean){
   return `<div class="hs-step">${t(label)}<div>${tool(less,"minus",t(label)+" −",lo)}<span>${value}</span>${tool(more,"plus",t(label)+" +",hi)}</div></div>`;
  }
  return `<div class="hs-info">
   <strong>${symbol(c.id)}${name(c.id)}</strong>
   <small>${t("Width")} · ${minWidth(c.id)}–${maxWidth(c.id)} / 12${b?" · "+t("Rows")+" "+(maxRows(b)>1?"1–":"")+maxRows(b):""}</small>
   ${detached?"":step("Width",c.width+" / 12","less","more",!neighbor(row,j,-1)&&!canSplit(c),!neighbor(row,j,1)&&!absorb(row,c))}
   ${b?step("Content rows",String(rowCount(b)),"fewer","extra",rowCount(b)<=1,rowCount(b)>=maxRows(b)):""}
   <div class="hs-config">
    ${b?detail?controls(b):`<div class="hs-mode">${t("View")}<b>${t(b.view)}</b></div>${button("edit","Module settings","sliders-horizontal")}`:
     button("split","Split cell","columns-2",!canSplit(c))+button("modules","Add block","plus")}
   </div>
   ${detached?"":`<button class="hs-bin" data-op="remove" ${canRemove(row,j)?"":"disabled"}>${icon("trash-2")}${t(b?"Hide block":"Remove")}</button>`}
  </div>`;
 }
 function draw(focus="",reveal=false){
  if(!cell(selected)){
   selected="0-0";
   catalog=!active().id;
  }
  const c=active(),b=layout.blocks[c.id];
  if(!b)detail=false;
  const switching=detail!==!!root.querySelector(".hs-preview");
  const top=switching?0:root.querySelector(".hs-scroll")?.scrollTop||0;
  const side=switching?0:root.querySelector(".hs-info")?.scrollTop||0;
  shelf=root.querySelector(".hs-catalog")?.scrollTop??shelf;
  root.innerHTML=`<div class="hs-head">
   ${detached?symbol(id):detail?tool("back","arrow-left",t("Back")):icon("layout-dashboard")}<h2 id="modal-heading">${detail?t("Module settings")+" · "+name(c.id):t("Edit layout")}</h2>
   ${tool("undo","undo-2",t("Undo"),!past.length)}${tool("redo","redo-2",t("Redo"),!future.length)}${tool("cancel","x",t("Close"))}
  </div>
  <div class="hs-body"><div class="hs-left">
   <div class="hs-bar"><strong>${t(detail?"Home preview":"Home grid")}</strong>
    <small>${detail?percent(c.width):t("Rows")+" "+layout.rows.length+" · "+t("Columns")+" 12"}</small>
    ${detached?"":detail?button("back","Edit layout","layout-grid"):button("add","Add row","plus")}</div>
   <div class="hs-scroll">${detail?'<div class="hs-preview" inert></div>':grid()}</div>
  </div>${sidebar()}</div>
  <div class="hs-foot">${button("reset","Restore defaults","rotate-ccw")}${button("cancel","Cancel")}
   <button class="button primary" data-op="save" ${JSON.stringify(layout)===initial?"disabled":""}>${t("Save")}</button></div>`;
  const preview=root.querySelector<HTMLElement>(".hs-preview");
  if(preview){
   const board=document.querySelector(".workspace .library-home");
   const dashboard=board?.clientWidth||(document.querySelector(".workspace .content")?.clientWidth||948)-48;
   const width=dashboard<=740?dashboard:(dashboard+36)*c.width/12-36;
   preview.style.width=width+"px";
   preview.style.zoom=String(Math.min(1,(preview.parentElement!.clientWidth-30)/width));
   // A background playlist or Recently Added request may finish after the dialog opens.
   const renderPreview=()=>{
    host.preview(preview,b);
    preview.querySelectorAll("[id]").forEach(node=>node.removeAttribute("id"));
    const summary=preview.querySelector<HTMLElement>(".stats-summary");
    if(summary){
     const fitted=Math.max(width,summary.scrollWidth);
     preview.style.width=fitted+"px";
     preview.style.zoom=String(Math.min(1,(preview.parentElement!.clientWidth-30)/fitted));
    }
    fitPreview(preview);
   };
   renderPreview();
   preview.addEventListener("home-content",()=>{renderPreview();host.icons(preview);});
  }
  host.icons(root);
  root.querySelector(".hs-scroll")!.scrollTop=top;
  const info=root.querySelector(".hs-info");
  if(info)info.scrollTop=side;
  const list=root.querySelector<HTMLElement>(".hs-catalog");
  if(list)bindCatalog(list);
  const selectedSlot=root.querySelector<HTMLElement>(`[data-cell="${selected}"]`);
  if(reveal)selectedSlot?.scrollIntoView({block:"nearest"});
  const target=focus&&root.querySelector<HTMLElement>(focus);
  if(target&&target.closest(".hs-catalog"))target.scrollIntoView({block:"nearest"});
  (target||selectedSlot?.querySelector<HTMLElement>("button")||root).focus({preventScroll:true});
 }
 function finish(before:string,focus=""){
  if(JSON.stringify(layout)!==before){
   past.push(before);
   if(past.length>40)past.shift();
   future.length=0;
  }
  armed="";
  draw(focus,true);
 }
 function neighbor(row:Cell[],j:number,d:number){
  const c=row[j];
  if(!fits(c.id,c.width+d))return;
  return [...row.slice(j+1),...row.slice(0,j).reverse()].find(o=>fits(o.id,o.width-d));
 }
 function absorb(row:Cell[],c:Cell){
  return row.find(other=>!other.id&&other!==c&&fits(c.id,c.width+other.width));
 }
 function canRemove(row:Cell[],j:number){
  return !!row[j].id||row.some(o=>o!==row[j]&&fits(o.id,o.width+row[j].width));
 }
 function remove(key:string){
  const [i,j]=key.split("-").map(Number),row=layout.rows[i],c=row[j];
  selected=key;
  if(c.id){hide(c);catalog=true;query="";return;}
  const other=row.find(o=>o!==c&&fits(o.id,o.width+c.width));
  if(other){other.width+=c.width;row.splice(j,1);find(other);}
 }
 function adjustRows(b:Block,n:number){
  const value=clamp(n,1,maxRows(b));
  if(b.view==="Table")b.tableRows=value;else b.rows=value;
 }
 function moveRow(i:number,to:number){
  if(to===i||!layout.rows[to])return;
  layout.rows.splice(to,0,...layout.rows.splice(i,1));
  selected=to+"-0";
 }
 function place(id:string,key:string,src?:string){
  const dest=cell(key);
  if(!dest||!fits(id,dest.width))return;
  if(src){
   const origin=cell(src)!;
   if(!fits(dest.id,origin.width))return;
   assign(origin,dest.id);
  }
  assign(dest,id);
  selected=key;
  catalog=false;
 }
 function switchPanel(showCatalog:boolean){
  catalog=showCatalog;
  armed="";
  draw(catalog?"#hs-modules":"#hs-settings");
 }
 root.onclick=e=>{
  const btn=(e.target as Element).closest<HTMLButtonElement>("[data-op]");
  if(!btn||btn.disabled)return;
  const op=btn.dataset.op!;
  if(op==="settings"||op==="modules")return switchPanel(op==="modules");
  if(op==="cancel")return host.close();
  if(op==="save"){host.close();save(layout);return;}
  if(op==="undo"||op==="redo"){
   const [from,to]=op==="undo"?[past,future]:[future,past];
   if(from.length){
    to.push(JSON.stringify(layout));
    layout=JSON.parse(from.pop()!);
    armed="";
    catalog=!cell(selected)?.id;
    draw("",true);
   }
   return;
  }
  const before=JSON.stringify(layout);
  selected=address(btn)??selected;
  const [i,j]=selected.split("-").map(Number),c=active(),b=layout.blocks[c.id];
  const index=Number(btn.closest<HTMLElement>("[data-row]")?.dataset.row??i);
  const row=layout.rows[index];
  switch(op){
   case "edit":detail=true;break;
   case "back":detail=false;break;
   case "pick":
    if(armed)place(armed,selected);
    else catalog=!c.id;
    break;
   case "row":selected=index+"-0";break;
   case "choose":{
    if(btn.dataset.origin){selected=btn.dataset.origin;catalog=false;break;}
    const id=btn.dataset.key!;
    if(!c.id&&fits(id,c.width))place(id,selected);
    else if(mode==="add"){find(addModule(layout,id));catalog=false;}
    else{armed=armed===id?"":id;draw(`[data-key="${id}"]`);return;}
    break;
   }
   case "reset":
    if(detail)layout.blocks[c.id]=defaultHome(layout.disabled).blocks[c.id];
    else{layout=defaultHome(layout.disabled);selected="0-0";}
    break;
   case "remove":remove(selected);break;
   case "delete":
    layout.rows.splice(index,1);
    if(!layout.rows.length)layout.rows.push([{id:"",width:12}]);
    selected=Math.min(index,layout.rows.length-1)+"-0";
    break;
   case "add":layout.rows.push([{id:"",width:12}]);selected=(layout.rows.length-1)+"-0";break;
   case "split":{
    const at=index===i&&canSplit(c)?j:row.findIndex(canSplit);
    const target=row[at],width=Math.min(Math.floor(target.width/2),target.width-minWidth(target.id));
    target.width-=width;
    row.splice(at+1,0,{id:"",width});
    selected=index+"-"+(at+1);
    break;
   }
   case "less":case "more":{
    const d=op==="less"?-1:1,other=neighbor(row,j,d);
    if(other){other.width-=d;c.width+=d;}
    else if(d===-1&&canSplit(c)){c.width-=minCellWidth;row.splice(j+1,0,{id:"",width:minCellWidth});}
    else if(d===1){
     const empty=absorb(row,c);
     if(empty){c.width+=empty.width;row.splice(row.indexOf(empty),1);find(c);}
    }
    break;
   }
   case "fewer":case "extra":adjustRows(b,rowCount(b)+(op==="extra"?1:-1));break;
  }
  if(["add","split","remove","delete","row","reset"].includes(op)){
   catalog=!active().id;
   query="";
  }
  finish(before);
 };
 root.onchange=e=>{
  const field=e.target as HTMLInputElement,option=field.dataset.option;
  if(!option)return;
  const b=layout.blocks[active().id],before=JSON.stringify(layout);
  switch(option){
   case "limit":b.limit=Number(field.value);break;
   case "view":b.view=field.value;break;
   case "compact":b.compact=field.checked;break;
   case "size":b.size=field.value;break;
   case "detail":b.detail=field.checked;break;
   case "stationIcons":b.hidden=field.value==="Icons"?b.hidden.filter(k=>k!==option):[...b.hidden,option];break;
   default:b.hidden=field.checked?b.hidden.filter(k=>k!==option):[...b.hidden,option];
  }
  finish(before,`[data-option="${option}"]${option==="size"?":checked":""}`);
 };
 function resize(key:string,axis:string,delta:number){
  selected=key;
  const [i,j]=key.split("-").map(Number),c=active(),next=layout.rows[i][j+1];
  if(axis==="height"){
   const b=layout.blocks[c.id];
   adjustRows(b,rowCount(b)+delta);
  }else{
   const d=clamp(delta,Math.max(minWidth(c.id)-c.width,next.width-maxWidth(next.id)),Math.min(maxWidth(c.id)-c.width,next.width-minWidth(next.id)));
   c.width+=d;next.width-=d;
  }
 }
 root.onkeydown=e=>{
  const btn=e.target as HTMLElement,op=btn.dataset.op;
  if(btn.matches('[role="tab"]')&&["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){
   e.preventDefault();
   switchPanel(e.key==="End"||(e.key!=="Home"&&!catalog));
   return;
  }
  if(!["row","width","height"].includes(op||""))return;
  const d=op==="width"?["ArrowLeft","ArrowRight"]:["ArrowUp","ArrowDown"];
  if(!d.includes(e.key))return;
  e.preventDefault();
  const before=JSON.stringify(layout),delta=d[0]===e.key?-1:1;
  if(op==="row"){
   const i=Number(btn.closest<HTMLElement>("[data-row]")!.dataset.row);
   moveRow(i,i+delta);
   finish(before,`[data-row="${selected.split("-")[0]}"] [data-op=row]`);
  }else{
   resize(address(btn)!,op!,delta);
   finish(before,`[data-cell="${selected}"] [data-op="${op}"]`);
  }
 };
 bindStudioDrag(root,{
  start:()=>JSON.stringify(layout),finish,moveRow,remove,cell,place,
  restore:before=>{layout=JSON.parse(before);draw();},
  resize:(key,axis,d,before)=>{layout=JSON.parse(before);resize(key,axis,d);draw();}
 });
 draw(mode==="add"?".hs-search input":"",true);
}
