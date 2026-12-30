// Distribute an incomplete row across the whole block. For example, ten
// items with room for four per row become 4 + 3 + 3 instead of 4 + 4 + 2.
function fit(grid:HTMLElement,width:number){
 if(grid.matches(".home-row")){
  // Measure the four localized metrics independently of the current stacked state.
  const summary=grid.querySelector<HTMLElement>(".stats-summary")!;
  const columns=Number(summary.closest<HTMLElement>(".home-block")!.dataset.columns);
  const gap=parseFloat(getComputedStyle(grid).columnGap);
  const space=(width+gap)*columns/12-gap;
  const required=Array.from(summary.children).reduce((sum,item)=>sum+item.getBoundingClientRect().width,0)
   +(summary.childElementCount-1)*parseFloat(getComputedStyle(summary).columnGap);
  grid.classList.toggle("home-stacked",space<required);
  return;
 }
 const block=grid.closest<HTMLElement>(".home-block")!;
 const style=getComputedStyle(grid);
 const gap=parseFloat(style.columnGap);
 const target=parseFloat(style.getPropertyValue("--item-width"));
 const total=grid.childElementCount;
 if(!width||!total||!target)return;
 const capacity=Math.max(1,Math.floor((width+gap)/(target+gap)));
 const columns=Math.min(total,capacity);
 if(block.dataset.mode==="Carousel"){
  grid.style.setProperty("--columns",String(columns));
  return;
 }
 const count=Math.min(total,columns*Number(block.dataset.rows));
 const rows=Math.ceil(count/columns);
 const short=Math.floor(count/rows);
 const split=(count%rows)*(short+1);
 for(let i=0;i<total;i++){
  const item=grid.children[i] as HTMLElement;
  const hidden=i>=count;
  if(item.hidden!==hidden)item.hidden=hidden;
  if(!hidden)item.style.setProperty("--columns",String(i<split?short+1:short));
 }
}

export function fitPreview(root:HTMLElement){
 for(const grid of root.querySelectorAll<HTMLElement>(".album-grid,.home-items,.pin-rail,.station-genres"))fit(grid,grid.clientWidth);
}

let observer:ResizeObserver|undefined;
export function bindHomeGrids(app:HTMLElement){
 observer?.disconnect();
 observer=undefined;
 const grids=app.querySelectorAll<HTMLElement>(".home-row:has(.stats-summary),.home-block :is(.album-grid,.home-items,.pin-rail,.station-genres)");
 if(!grids.length)return;
 // Size before scroll restoration and menu positioning. Ignore height changes
 // caused by wrapping, including when artwork finishes loading.
 const widths=new Map(Array.from(grids,grid=>[grid,grid.getBoundingClientRect().width]));
 observer=new ResizeObserver(entries=>{
  for(const {target,contentRect:{width}} of entries){
   const grid=target as HTMLElement;
   if(widths.get(grid)===width)continue;
   widths.set(grid,width);
   fit(grid,width);
  }
 });
 for(const [grid,width] of widths){
  fit(grid,width);
  observer.observe(grid);
 }
}
