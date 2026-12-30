import {t} from "./i18n";
import {homeSections,itemIcon} from "./station-navigation";
import {homeRows,limits,modules,moveBlock,readHome,sizes,widths,writeHome,type Block} from "./home-layout";
import {bindHomeDrag} from "./home-drag";

type Icon=(name:string)=>string;
type Settings=Record<string,string>;
const label=(id:string)=>t(homeSections.items.find(item=>item.id===id)!.label);
const fractions=["⅓","½","⅔"];
const undo:Block[][]=[];
export function rememberHome(settings:Settings){
 undo.push(readHome(settings));
 if(undo.length>20)undo.shift();
}
export function homeCommands(){
 return `<button data-home-command="edit">${t("Edit layout")}…</button>
  <button data-home-command="add">${t("Add block")}…</button>
  <button data-home-command="undo" ${undo.length?"":"disabled"}>${t("Undo")}</button>
  <button data-home-command="reset">${t("Restore defaults")}…</button><hr>`;
}

function controls(b:Block){
 const def=modules[b.id];
 function segments(key:string,title:string,values:(number|string|boolean)[],selected:unknown,names:string[]){
  return `<div class="home-setting"><span>${t(title)}</span><div class="home-options" role="group" aria-label="${t(title)}">
   ${values.map((v,i)=>`<label><input type="radio" data-option="${key}" name="${b.id}-${key}" value="${v}" ${v===selected?"checked":""}><span>${names[i]}</span></label>`).join("")}
  </div></div>`;
 }
 function select(key:string,title:string,values:(number|string)[],selected:unknown){
  return `<label class="home-setting"><span>${t(title)}</span><select data-option="${key}">${values.map(v=>`<option value="${v}" ${selected===v?"selected":""}>${typeof v==="number"?v||t("Automatic"):t(v)}</option>`).join("")}</select></label>`;
 }
 const size=b.view!=="Table"&&b.view!=="Text only"&&!(b.id==="genres"&&b.view==="List");
 const detail=def.detail&&b.view!=="Table"&&!(b.id==="genres"&&b.view==="List");
 return `${segments("width","Width",widths,b.width,[...fractions,t("Full width")])}
  ${select("view","View",def.views,b.view)}
  ${size?segments("size",b.id==="statistics"?"Text size":"Artwork size",sizes,b.size,sizes.map(x=>t(x))):""}
  ${b.view!=="Table"?segments("compact","Density",[false,true],b.compact,[t("Standard"),t("Compact")]):""}
  ${["playing","statistics"].includes(b.id)?"":select("limit","Items",limits,b.limit)}
  ${detail?`<label class="home-setting"><span>${t(def.detail!)}</span><input data-option="detail" type="checkbox" ${b.detail?"checked":""}></label>`:""}`;
}
function option(b:Block,field:HTMLInputElement|HTMLSelectElement){
 switch(field.dataset.option){
  case "width": b.width=Number(field.value);break;
  case "limit": b.limit=Number(field.value);break;
  case "view": b.view=field.value;break;
  case "compact": b.compact=field.value==="true";break;
  case "size": b.size=field.value;break;
  case "detail": b.detail=(field as HTMLInputElement).checked;break;
 }
}
function grip(b:Block,icon:Icon){
 const text=t("Reorder")+" · "+label(b.id);
 return `<button class="home-grip" aria-label="${text}" title="${text}" aria-keyshortcuts="ArrowUp ArrowDown">${icon("grip-vertical")}</button>`;
}
function arrows(index:number,total:number,icon:Icon){
 return [["up","Move up",index<=0],["down","Move down",index>=total-1]].map(([dir,title,disabled])=>
  `<button data-shift="${dir}" aria-label="${t(String(title))}" title="${t(String(title))}" ${disabled?"disabled":""}>${icon("arrow-"+dir)}</button>`).join("");
}
export function homeTitle(b:Block,title:string,visible:Block[],icon:Icon,preview:boolean,action=""){
 const name=t("Settings")+" · "+label(b.id);
 return `<div class="home-heading">
  ${preview?"":grip(b,icon)}<h2 data-home-title>${title}</h2>
  ${preview?"":`<details class="track-menu home-settings">
   <summary aria-label="${name}" title="${name}">${icon("ellipsis")}</summary>
   <div role="group" aria-label="${name}"><strong>${label(b.id)}</strong>${controls(b)}
    <footer>${arrows(visible.indexOf(b),visible.length,icon)}<button data-conceal>${icon("eye-off")}${t("Hide block")}</button></footer>
   </div></details>`}
  ${action}</div>`;
}

type EditorHost={icon:Icon;modal:(html:string)=>void;close:()=>void;icons:(root:HTMLElement)=>void};
function restoreField(root:HTMLElement,key:string){
 root.querySelector<HTMLElement>(`[data-option="${key}"]:is(select,:checked,[type=checkbox])`)?.focus({preventScroll:true});
}

// The larger editor works on its own draft. Escape and Cancel simply discard it.
function openEditor(blocks:Block[],mode:string,host:EditorHost,save:(blocks:Block[])=>void){
 const {modal,close,icon}=host;
 const initial=JSON.stringify(blocks);
 if(mode==="reset")blocks=readHome({});
 let selected=(mode==="add"?blocks.find(b=>!b.visible):undefined)??blocks.find(b=>b.visible)??blocks[0];
 modal(`<h2>${t(mode==="add"?"Add block":mode==="reset"?"Restore defaults":"Customize Home")}</h2>
  <form id="home-editor"></form>
  <div class="actions"><button class="button" data-defaults>${t("Restore defaults")}</button>
  <button class="button" data-action="close-modal">${t("Cancel")}</button>
  <button class="button primary" data-apply>${t("Save")}</button></div>`);
 const root=document.querySelector<HTMLFormElement>("#home-editor")!;
 root.onsubmit=e=>e.preventDefault();
 const dialog=root.closest<HTMLElement>(".modal")!;
 const apply=dialog.querySelector<HTMLButtonElement>("[data-apply]")!;
 apply.onclick=()=>{close();save(blocks);};
 dialog.querySelector<HTMLButtonElement>("[data-defaults]")!.onclick=()=>{blocks=readHome({});selected=blocks[0];draw();};
 function reorder(from:string,to:string){
  selected=blocks.find(b=>b.id===from)!;
  moveBlock(blocks,from,to);
  draw(".home-grip");
 }
 function draw(focus="",key=""){
  apply.disabled=initial===JSON.stringify(blocks);
  const top=root.querySelector(".home-index")?.scrollTop||0;
  root.innerHTML=`<div class="home-map">${homeRows(blocks).map(row=>`<div>${row.map(b=>`<button data-pick="${b.id}" style="grid-column:span ${b.width}" aria-pressed="${b===selected}" title="${label(b.id)}">${label(b.id)}</button>`).join("")}</div>`).join("")||t("No visible sections")}</div>
   <div class="home-index">${blocks.map(b=>`<div data-home-id="${b.id}" class="${b===selected?"chosen":""}">
    ${grip(b,icon)}<input type="checkbox" aria-label="${label(b.id)}" ${b.visible?"checked":""}>
    <button data-pick="${b.id}" aria-pressed="${b===selected}">${itemIcon(homeSections.items.find(i=>i.id===b.id)!,icon)}<span data-home-title>${label(b.id)}</span></button>
   </div>`).join("")}</div>
   <div class="home-config"><header><strong>${label(selected.id)}</strong>${arrows(blocks.indexOf(selected),blocks.length,icon)}</header>
   ${controls(selected)}
   <button class="home-visibility">${icon(selected.visible?"eye-off":"plus")}${t(selected.visible?"Hide block":"Add block")}</button></div>`;
  host.icons(root);
  const list=root.querySelector<HTMLElement>(".home-index")!;
  const preview=root.querySelector<HTMLElement>(".home-map")!;
  const active=preview.querySelector<HTMLElement>('[aria-pressed=true]');
  if(active)preview.scrollTop=active.getBoundingClientRect().top-preview.getBoundingClientRect().top-preview.clientHeight/2;
  list.scrollTop=top;
  bindHomeDrag(list,list,reorder);
  if(focus)list.querySelector<HTMLElement>(".chosen "+focus)?.focus();
  if(key)restoreField(root,key);
 }
 root.onclick=e=>{
  const button=(e.target as Element).closest("button");
  if(!button)return;
  const pick=button.dataset.pick,shift=button.dataset.shift;
  if(pick){selected=blocks.find(b=>b.id===pick)!;draw("[data-pick]");}
  if(shift)reorder(selected.id,blocks[blocks.indexOf(selected)+(shift==="up"?-1:1)].id);
  if(button.matches(".home-visibility")){selected.visible=!selected.visible;draw("input");}
 };
 root.onchange=e=>{
  const field=e.target as HTMLInputElement|HTMLSelectElement;
  if(field.dataset.option){option(selected,field);draw("",field.dataset.option);}
  else if(field instanceof HTMLInputElement){
   selected=blocks.find(b=>b.id===field.closest<HTMLElement>("[data-home-id]")!.dataset.homeId)!;
   selected.visible=field.checked;
   draw("input");
  }
 };
 draw("[data-pick]");
}

export function bindHomeEditor(app:HTMLElement,settings:Settings,refresh:()=>void,host:EditorHost){
 const menu=app.querySelector(".customize-home");
 if(!menu)return;
 function save(blocks:Block[]){
  rememberHome(settings);
  writeHome(settings,blocks);
  refresh();
 }
 for(const btn of menu.querySelectorAll<HTMLButtonElement>("[data-home-command]")){
  const mode=btn.dataset.homeCommand!;
  if(mode==="add")btn.disabled=readHome(settings).every(b=>b.visible);
  if(mode==="reset")btn.disabled=JSON.stringify(readHome(settings))===JSON.stringify(readHome({}));
  btn.onclick=()=>{
   if(mode==="undo"){
    const previous=undo.pop();
    if(previous){writeHome(settings,previous);refresh();}
   }else openEditor(readHome(settings),mode,host,save);
  };
 }
 const root=app.querySelector<HTMLElement>(".library-home");
 if(!root)return;
 const blocks=readHome(settings);
 const find=(id:string)=>app.querySelector<HTMLElement>(`.library-home [data-home-id="${id}"]`);
 function reorder(from:string,to:string){
  moveBlock(blocks,from,to);
  save(blocks);
  find(from)?.querySelector<HTMLElement>(".home-grip")?.focus();
 }
 bindHomeDrag(root,root.closest<HTMLElement>(".content")!,reorder);
 const items=Array.from(root.querySelectorAll<HTMLElement>("[data-home-id]"));
 items.forEach((item,i)=>{
  const id=item.dataset.homeId!,block=blocks.find(b=>b.id===id)!;
  const popup=item.querySelector<HTMLDetailsElement>(".home-settings")!;
  popup.onchange=e=>{
   const field=e.target as HTMLInputElement|HTMLSelectElement;
   if(!field.dataset.option)return;
   option(block,field);
   save(blocks);
   const next=find(id)?.querySelector<HTMLDetailsElement>(".home-settings");
   if(!next)return;
   next.scrollIntoView({block:"nearest"});
   next.open=true;
   next.addEventListener("toggle",()=>restoreField(next,field.dataset.option!),{once:true});
  };
  popup.querySelector<HTMLButtonElement>("[data-conceal]")!.onclick=()=>{
   block.visible=false;save(blocks);
   app.querySelector<HTMLElement>(".customize-home summary")?.focus({preventScroll:true});
  };
  for(const btn of popup.querySelectorAll<HTMLButtonElement>("[data-shift]")){
   btn.onclick=()=>reorder(id,items[i+(btn.dataset.shift==="up"?-1:1)].dataset.homeId!);
  }
 });
}
