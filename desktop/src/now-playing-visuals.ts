import {t} from "./i18n";

const styles={spectrum:"Spectrum",ribbons:"Light ribbons",orbits:"Orbits"};
type Settings=Record<string,string>;
type Spectrum={bins:Uint8Array;hz:number};
type Bands={low:number;mid:number;high:number};
type Style=keyof typeof styles;

function selectedStyle(settings:Settings):Style{
 const style=settings.nowPlayingStyle;
 return style==="ribbons"||style==="orbits"?style:"spectrum";
}

export function visualizationEnabled(settings:Settings){
 return settings.nowPlayingVisualization===undefined
  ?!matchMedia("(prefers-reduced-motion: reduce)").matches
  :settings.nowPlayingVisualization==="true";
}

export function visualizationControls(settings:Settings,icon:(key:string)=>string){
 const on=visualizationEnabled(settings);
 const style=selectedStyle(settings);
 const options=Object.entries(styles).map(([value,label])=>
  `<option value="${value}" ${style===value?"selected":""}>${t(label)}</option>`).join("");
 return `<div class="np-controls">
  <label class="queue-field">${icon("audio-lines")}${t("Audio visualizer")}
   <input type="checkbox" role="switch" ${on?"checked":""}>
  </label>
  <select aria-label="${t("Visualization style")}" ${on?"":"disabled"}>${options}</select>
 </div>`;
}

// Aggregate the FFT in frequency space so the same controls work at any sample rate.
function energy({bins,hz}:Spectrum,from:number,to:number){
 const start=Math.max(1,Math.floor(from/hz)),end=Math.min(bins.length,Math.ceil(to/hz));
 let sum=0;
 for(let i=start;i<end;i++)sum+=bins[i]*bins[i];
 return end>start?Math.sqrt(sum/(end-start))/255:0;
}

function paint(ctx:CanvasRenderingContext2D,kind:Style,ink:string[],t:number,{low,mid,high}:Bands,data?:Spectrum){
 const canvas=ctx.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const d=Math.min(2,window.devicePixelRatio||1);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
 }
 ctx.setTransform(d,0,0,d,0,0);
 ctx.clearRect(0,0,w,h);
 ctx.globalCompositeOperation="screen";
 const {sin,cos,PI:pi}=Math;
 function glow(x:number,y:number,r:number,color:string,alpha:number){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,"transparent");
  ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
 }
 const band=ctx.createLinearGradient(w*.25,0,w*.94,0);
 ink.forEach((color,i)=>band.addColorStop([0,.46,.79,1][i],color));
 glow(w*(.53+.06*sin(t*.7)),.2*h,1.25*h,ink[0],.1+.14*mid);
 glow(w*(.79+.06*cos(t*.87)),.4*h,h,ink[1],.16+.17*low);
 ctx.lineCap="round";ctx.strokeStyle=band;
 if(kind==="ribbons"){
  for(let layer=0;layer<2;layer++){
   const n=layer?24:35;
   for(let j=0;j<n;j++){
    const f=j/(n-1),v=f-.5;
    ctx.beginPath();
    for(let i=0;i<=112;i++){
     const u=i/112,x=.18+.87*u;
     const a=u*(layer?9:8)+t*(layer ? -.68 : .81)+layer*1.4;
     const y=.392+(.118+.134*low)*sin(a+v*1.55)+(.05+.066*mid)*sin(1.84*a+t*.94+v*.89)
      +v*(.19+.11*cos(t+u*15))+.024*sin(u*20+t*1.84+2*f)*high;
     ctx.lineTo(x*w,y*h);
    }
    ctx.globalAlpha=(layer ? .34 : .52)*(.28+.72*cos((f-.5)*pi)**2)*(.78+.4*high);
    ctx.lineWidth=j===0||j===n-1?1.2:.77;
    ctx.stroke();
   }
  }
 }else if(kind==="spectrum"){
  const n=Math.round(w*.63/5);
  for(let j=0;j<n;j++){
   const u=j/n,x=w*(.285+.66*u);
   // The receiver does not return PCM while casting. Use a decorative pattern
   // for that case and for the initial still frame.
   const level=data?energy(data,45*360**u,45*360**((j+1)/n)):
    .16+.3*low+.22*mid*sin(11*u+2*t)**2+.24*high*cos(31*u-2.8*t)**2+.11*sin(176*u+5*t)**2;
   const size=h*level*.65;
   ctx.globalAlpha=.38+.54*level;ctx.lineWidth=2.6;
   ctx.beginPath();ctx.moveTo(x,h*.69);ctx.lineTo(x,h*.69-size);ctx.stroke();
   ctx.globalAlpha=.23;ctx.beginPath();ctx.moveTo(x,h*.74);ctx.lineTo(x,h*.74+size*.22);ctx.stroke();
  }
 }else{
  const cx=.713*w,cy=h*.39,factor=Math.min(w*.24,h*1.6);
  ctx.save();ctx.translate(cx,cy);
  for(let j=0;j<40;j++){
   const f=j/39,theta=t*.39+f*3.2;
   ctx.beginPath();
   for(let k=0;k<=120;k++){
    const a=k*pi/60,r=1+.095*mid*cos(3*a+t+f*4)+.046*high*sin(5*a-t);
    const x=factor*(.58+.26*f+.09*low)*cos(a)*r;
    const y=h*(.15+.13*low+.085*sin(theta))*sin(a)*r;
    ctx.lineTo(x,y+x*(.24*sin(theta*1.45)+.084*cos(a+t)));
   }
   ctx.lineWidth=.8;ctx.globalAlpha=.24+.23*sin(f*7)**2;ctx.stroke();
  }
  ctx.restore();
  glow(cx,cy,h*(.12+low*.25),ink[2],.31);
 }
}

export function mountVisualization(canvas:HTMLCanvasElement,settings:Settings,playing:()=>boolean,spectrum:()=>Spectrum|undefined){
 const ctx=canvas.getContext("2d");
 const defaults=["#38bbc4","#3391ee","#2bdbbf","#affff1"];
 let ink=defaults;
 let phase=1.6,last=0,frame=0,visible=false;
 const bands={low:.55,mid:.6,high:.55};
 let data:Spectrum|undefined;
 function draw(){
  if(!ctx||canvas.hidden)return;
  paint(ctx,selectedStyle(settings),ink,phase,bands,data);
 }
 function tick(now:number){
  frame=0;
  if(!canvas.isConnected||canvas.hidden||!playing()||document.hidden||!visible){last=0;return;}
  frame=requestAnimationFrame(tick);
  if(last&&now-last<32)return;
  const dt=last?Math.min(.1,(now-last)/1000):0;
  last=now;
  data=spectrum();
  const smooth=(old:number,next:number)=>old+(next-old)*(1-Math.exp(-dt*(next>old?13:5)));
  bands.low=smooth(bands.low,data?energy(data,40,220):.5+.25*Math.sin(phase*2));
  bands.mid=smooth(bands.mid,data?energy(data,220,2500):.5+.25*Math.sin(phase*3.3));
  bands.high=smooth(bands.high,data?energy(data,2500,14000):.5+.24*Math.cos(phase*7));
  phase+=dt*(.58+.84*bands.mid);
  draw();
 }
 function sync(){
  const hidden=!visualizationEnabled(settings);
  if(canvas.hidden!==hidden)canvas.hidden=hidden;
  if(!ctx||!visible||canvas.hidden||document.hidden||!playing()){
   cancelAnimationFrame(frame);frame=last=0;
  }else if(!frame)frame=requestAnimationFrame(tick);
 }
 const resize=new ResizeObserver(draw);
 const view=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
 resize.observe(canvas);view.observe(canvas);
 document.addEventListener("visibilitychange",sync);
 sync();draw();
 return {
  sync,
  refresh(){sync();draw();},
  palette(colors=defaults){ink=colors;draw();},
  dispose(){
   cancelAnimationFrame(frame);resize.disconnect();view.disconnect();
   document.removeEventListener("visibilitychange",sync);
  }
 };
}
