import type {Podcast,PodcastPage,Song} from "./mygo";

// Some publishers link to another page, others to a single overlapping archive.
// Keep the archive for this visit and reveal it in small batches.
export class PodcastPages {
 episodes:Song[];
 private pending:Song[]=[];
 private seen=new Set<string>();
 private next?:string;
 loading=false;
 error="";

 constructor(page:PodcastPage){
  this.episodes=page.episodes;
  this.advance(page.show.feedURL,page.next);
 }

 private advance(url:string,next?:string){
  this.seen.add(url);
  this.next=next&&!this.seen.has(next)?next:undefined;
 }

 get more(){return !!this.next||this.pending.length>0}

 async load(show:Podcast,read:(show:Podcast)=>Promise<PodcastPage>){
  if(!this.more||this.loading)return;
  this.loading=true;
  this.error="";
  try{
   if(!this.pending.length&&this.next){
    const url=this.next;
    const page=await read({...show,feedURL:url});
    this.advance(url,page.next);
    const known=new Set(this.episodes.map(song=>song.id));
    this.pending=page.episodes.filter(song=>!known.has(song.id));
   }
   this.episodes=this.episodes.concat(this.pending.splice(0,50));
  }finally{
   this.loading=false;
  }
 }
}
