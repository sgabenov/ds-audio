// One history per playback deck, including the incoming track during a crossfade.
// Retain only the level of each displayed interval, never a copy of the track.
export class PlaybackWave {
 readonly levels=new Float32Array(160);
 private last=0;
 private samples=new Float32Array(16384);

 constructor(element:HTMLAudioElement,analyser:AnalyserNode){
  analyser.fftSize=this.samples.length;
  const reset=()=>{this.levels.fill(0);this.last=0;};
  element.addEventListener("emptied",reset);
  element.addEventListener("loadstart",reset);
  element.addEventListener("seeked",()=>{this.last=element.currentTime;});
  // Capture before the player's timeupdate handler paints the progress bar.
  element.addEventListener("timeupdate",()=>{
   const {currentTime,duration,playbackRate}=element;
   const elapsed=currentTime-this.last;
   this.last=currentTime;
   if(element.seeking||element.paused||!(duration>0)||!Number.isFinite(duration)||
      !(elapsed>0)||!(playbackRate>0)||analyser.context.state!=="running")return;

   // Ignore old samples after a seek and never interpolate a gap in playback.
   analyser.getFloatTimeDomainData(this.samples);
   const rate=analyser.context.sampleRate/playbackRate;
   const length=this.samples.length;
   const count=Math.min(length,Math.round(elapsed*rate));
   const width=duration/this.levels.length;
   const first=Math.max(0,Math.floor((currentTime-count/rate)/width));
   const last=Math.min(this.levels.length,Math.ceil(currentTime/width));
   let offset=length-count;
   for(let index=first;index<last;index++){
    const remaining=Math.max(0,currentTime-(index+1)*width);
    const limit=length-Math.round(remaining*rate);
    if(limit<=offset)continue;
    let power=0;
    for(let i=offset;i<limit;i++)power+=this.samples[i]**2;
    const rms=Math.sqrt(power/(limit-offset));
    this.levels[index]=Math.max(this.levels[index],rms);
    offset=limit;
   }
  },true);
 }
}
