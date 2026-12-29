import {t} from "./i18n";

const styles={spectrum:"Spectrum",pulse:"Pulse",mosaic:"Mosaic",voltage:"Voltage",ribbons:"Light ribbons",orbits:"Orbits"};
type Settings=Record<string,string>;
type Spectrum={bins:Uint8Array;hz:number};
type Bands={low:number;mid:number;high:number};
type Style=keyof typeof styles;
const order=Object.keys(styles) as Style[];

function selectedStyle(settings:Settings):Style{
 const style=settings.nowPlayingStyle;
 return order.find(key=>key===style)??"spectrum";
}

export function visualizationEnabled(settings:Settings){
 return settings.nowPlayingVisualization===undefined
  ?!matchMedia("(prefers-reduced-motion: reduce)").matches
  :settings.nowPlayingVisualization==="true";
}

export function visualizationControls(settings:Settings,icon:(key:string)=>string){
 const on=visualizationEnabled(settings);
 const name=t(styles[selectedStyle(settings)]);
 const arrow=(direction:string,label:string)=>`<button type="button" aria-label="${t(label)}" ${on?"":"disabled"}>${icon("chevron-"+direction)}</button>`;
 return `<div class="np-controls">
  <label title="${t("Audio visualizer")}">${icon("audio-lines")}<span>${t("Visualizer")}</span>
   <input type="checkbox" role="switch" ${on?"checked":""}>
  </label>
  <div class="np-style" role="group" aria-label="${t("Visualization style")}">
   ${arrow("left","Previous visualization")}
   <b aria-live="polite" title="${name}">${name}</b>
   ${arrow("right","Next visualization")}
  </div>
 </div>`;
}

export function bindVisualizationControls(host:HTMLElement,settings:Settings,changed:(toggled:boolean)=>void){
 const toggle=host.querySelector("input")!;
 const name=host.querySelector("b")!;
 const [prev,next]=host.querySelectorAll("button");
 toggle.onchange=()=>{
  settings.nowPlayingVisualization=String(toggle.checked);
  prev.disabled=next.disabled=!toggle.checked;
  changed(true);
 };
 function step(delta:number){
  const index=order.indexOf(selectedStyle(settings));
  const style=order[(index+delta+order.length)%order.length];
  settings.nowPlayingStyle=style;
  name.textContent=name.title=t(styles[style]);
  changed(false);
 }
 prev.onclick=()=>step(-1);
 next.onclick=()=>step(1);
}

// Aggregate the FFT in frequency space so the same controls work at any sample rate.
function energy({bins,hz}:Spectrum,from:number,to:number){
 const start=Math.max(1,Math.floor(from/hz)),end=Math.min(bins.length,Math.ceil(to/hz));
 let sum=0;
 for(let i=start;i<end;i++)sum+=bins[i]*bins[i];
 return end>start?Math.sqrt(sum/(end-start))/255:0;
}

function reactive(kind:Style){
 return kind==="pulse"||kind==="mosaic"||kind==="voltage";
}

// Track positive spectral changes independently of the smoothed ribbon animation.
// A sustained loud passage should not keep retriggering the kick.
class Transients {
 private previous=new Float32Array(48);
 private average=.02;
 private cooldown=0;
 private ready=false;
 levels=new Float32Array(48);
 kick=0;
 snap=0;
 shimmer=0;
 color=0;
 age=0;
 update(data:Spectrum,dt:number){
  let bass=0,middle=0,top=0;
  const n=this.levels.length;
  for(let i=0;i<n;i++){
   const value=energy(data,40*400**(i/n),40*400**((i+1)/n));
   const rise=this.ready?Math.max(0,value-this.previous[i]):0;
   this.previous[i]=value;
   if(i<14)bass+=rise/14;
   else if(i<33)middle+=rise/19;
   else top+=rise/15;
   this.levels[i]=Math.min(1,.68*value+rise*3);
  }
  this.ready=true;
  const flux=.45*bass+.35*middle+.2*top;
  const scale=Math.max(.04,this.average*2.6);
  this.average+=(flux-this.average)*(1-Math.exp(-dt*2));
  const envelope=(old:number,rise:number,decay:number)=>Math.max(old*Math.exp(-decay*dt),Math.min(1,rise/scale));
  this.kick=envelope(this.kick,bass,8);
  this.snap=envelope(this.snap,middle,11);
  this.shimmer=envelope(this.shimmer,top,14);
  this.age+=dt;
  this.cooldown-=dt;
  if(this.cooldown<=0&&(flux>scale||bass>scale*1.5)){
   this.color=(this.color+1)%4;
   this.age=0;
   this.cooldown=.32;
  }
 }
}

function paintReactive(ctx:CanvasRenderingContext2D,kind:Style,ink:string[],t:number,signal?:Transients){
 const {sin,cos,PI:pi}=Math;
 const w=ctx.canvas.clientWidth,h=ctx.canvas.clientHeight,cx=w*.67,cy=h*.405;
 // Keep a decorative preview for the initial still and receivers with no local audio.
 const beat=t*2;
 const kick=signal?.kick??Math.exp(-4.5*(beat%1));
 const snap=signal?.snap??Math.exp(-8*(beat%1));
 const shimmer=signal?.shimmer??Math.exp(-4*(beat*4%1));
 const age=signal?.age??beat%1;
 const offset=signal?.color??Math.floor(t);
 const color=(i:number)=>ink[(offset+i)%ink.length];
 const noise=(i:number)=>{const v=sin(47.12*i+103)*25713;return v-Math.floor(v);};
 function level(i:number,n:number){
  const x=i/n;
  if(!signal)return .23+.14*sin(18*x+t)+(.36+.3*noise(i))*kick+.1*noise(i+Math.floor(beat));
  const v=signal.levels[Math.floor(x*signal.levels.length)];
  return Math.min(1,v*(1+.9*kick*cos(5*x)**2+.65*snap*sin(8*x)**2+.6*shimmer*x));
 }
 ctx.save();
 if(kind==="pulse"){
  const radius=h*(.13+.11*kick),rotation=offset*pi/16;
  for(let i=0;i<3;i++){
   const f=Math.min(1,(age*2+i)/3);
   ctx.beginPath();
   ctx.ellipse(cx,cy,radius+f*w*.26,radius+f*h*.31,0,0,2*pi);
   ctx.strokeStyle=color(i);ctx.lineWidth=1.5;ctx.globalAlpha=(1-f)*.6;ctx.stroke();
  }
  for(let i=0;i<96;i++){
   const angle=i*pi/48+rotation,v=level(i,96);
   const r=radius+2+h*.19*v*(i%4 ? .69 : 1.5);
   const x=cos(angle),y=sin(angle);
   ctx.beginPath();ctx.moveTo(cx+radius*x,cy+radius*y);ctx.lineTo(cx+r*x,cy+r*y);
   ctx.strokeStyle=color(i%4===0?2:i%3===0?1:0);
   ctx.lineWidth=1.7;ctx.globalAlpha=.88;ctx.stroke();
   if(i%2===0){
    const spread=r+h*.44*(.3+kick)*noise(i+offset*31);
    ctx.fillStyle=color(i%3);ctx.fillRect(cx+spread*2.6*x,cy+spread*y,2,2);
   }
  }
  ctx.strokeStyle=color(0);ctx.beginPath();ctx.arc(cx,cy,radius*.89,0,2*pi);ctx.stroke();
 }else if(kind==="mosaic"){
  const n=Math.ceil(w/10),dy=h*.057;
  for(let i=0;i<n;i++){
   const count=1+Math.floor(11*level(i,n)),x=i*w/n;
   for(let j=0;j<count;j++){
    ctx.globalAlpha=.45+.47*j/count;ctx.fillStyle=color(j>=9?2:j>=5?1:0);
    ctx.fillRect(x,h*.75-(j+1)*dy,w/n-2,dy-1.6);
   }
   ctx.globalAlpha=.86;ctx.fillStyle=color(3);ctx.fillRect(x,h*.75-(count+1)*dy,w/n-2,1.6);
  }
 }else{
  const seed=Math.floor(t*12)*79,n=Math.ceil(w/7);
  for(let z=2;z>=0;z--){
   ctx.beginPath();
   for(let i=0;i<n;i++){
    const amp=.23*level(i,n)+.28*kick+.19*snap+.09*shimmer;
    ctx.lineTo(w*i/n,cy+h*amp*(noise(i+seed+z*3)-.5)*1.7);
   }
   ctx.strokeStyle=color(z);ctx.globalAlpha=z ? .52 : .97;ctx.lineWidth=z?1.1:2;
   ctx.lineJoin="round";ctx.shadowBlur=z?0:7;ctx.shadowColor=color(z);ctx.stroke();
  }
  ctx.shadowBlur=0;
  for(let i=0;i<45;i++){
   const x=w*(.36+.64*noise(i+seed)),y=cy+h*(noise(i+seed+47)-.5)*(.3+.55*kick);
   ctx.fillStyle=color(i%3);ctx.globalAlpha=.35*shimmer+.5*snap;ctx.fillRect(x,y,1+4*shimmer,1.4);
  }
 }
 ctx.restore();
}

function paint(ctx:CanvasRenderingContext2D,kind:Style,ink:string[],t:number,{low,mid,high}:Bands,data?:Spectrum,signal?:Transients){
 const canvas=ctx.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const d=Math.min(2,window.devicePixelRatio||1);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
 }
 ctx.setTransform(d,0,0,d,0,0);
 ctx.clearRect(0,0,w,h);
 ctx.globalCompositeOperation="screen";
 if(reactive(kind))return paintReactive(ctx,kind,ink,t,signal);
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

export function mountVisualization(canvas:HTMLCanvasElement,settings:Settings,playing:()=>boolean,spectrum:(fast:boolean)=>Spectrum|undefined){
 const ctx=canvas.getContext("2d");
 const defaults=["#38bbc4","#3391ee","#2bdbbf","#affff1"];
 let ink=defaults,reactiveInk=defaults;
 let phase=1.6,last=0,frame=0,visible=false;
 const bands={low:.55,mid:.6,high:.55};
 let data:Spectrum|undefined;
 let signal:Transients|undefined;
 function draw(){
  if(!ctx||canvas.hidden)return;
  const kind=selectedStyle(settings);
  paint(ctx,kind,reactive(kind)?reactiveInk:ink,phase,bands,data,signal);
 }
 function tick(now:number){
  frame=0;
  if(!canvas.isConnected||canvas.hidden||!playing()||document.hidden||!visible){last=0;return;}
  frame=requestAnimationFrame(tick);
  if(last&&now-last<32)return;
  const dt=last?Math.min(.1,(now-last)/1000):0;
  last=now;
  const fast=reactive(selectedStyle(settings));
  data=spectrum(fast);
  if(fast){
   if(data)(signal??=new Transients()).update(data,dt);
   else signal=undefined;
   phase+=dt;
   draw();
   return;
  }
  signal=undefined;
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
  palette(colors=defaults,accents=defaults){ink=colors;reactiveInk=accents;draw();},
  dispose(){
   cancelAnimationFrame(frame);resize.disconnect();view.disconnect();
   document.removeEventListener("visibilitychange",sync);
  }
 };
}
