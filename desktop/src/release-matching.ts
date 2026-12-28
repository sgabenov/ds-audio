import type {CatalogRelease,Discography,Song} from "./mygo";

export type Row={release:CatalogRelease,local?:Song};
const editionNote=/\s*[[(][^\])]*\b(?:edition|re-?master(?:ed)?|deluxe|bonus (?:tracks?|trks)|anniversary|expanded|reissue|re-release|exclusive)\b[^\])]*[\])]\s*$/i;
const editionLabel=/(?:\s+|\s*[-–—:]\s*)(?:(?:\d{4} )?(?:re-?master(?:ed)?|reissue|deluxe|expanded)(?: edition| version)?(?: \d{4})?|(?:limited|special|collector['’]?s|(?:\d+(?:st|nd|rd|th) )?anniversary) edition)\s*$/i;
const discNumber=/\s*(?:[-–—:]\s*)?[[(]?(?:cd|disc|disk)\s*\d+(?:\s*(?:of|\/)\s*\d+)?[\])]?\s*$/i;
const epLabel=/(?:\s+|\s*[-–—:]\s*)e\.?p\.?\s*$/i;
function key(s:string){
 return s.normalize("NFKC").toLowerCase().replace(/&/g,"and").replace(/[^\p{L}\p{N}]+/gu,"");
}

// Only for artists whose catalog omits types, dates or uses unrelated names for reissues.
// Cross-checked with MusicBrainz release groups and Nuclear Blast's Live Bait / Eleven Burial Masses.
type Correction={title:string,kind:string,year:number};
const cradle=new Map<string,Correction>();
function group(kind:string,year:number,title:string,...aliases:string[]){
 for(const name of [title,...aliases])cradle.set(key(name),{title,kind,year});
}
group("live",2002,"Live Bait for the Dead","Eleven Burial Masses","11 Burial Masses");
group("live",2023,"Trouble and Their Double Lives");
group("live",2001,"Heavy Left-Handed and Candid");
group("live",2005,"Peace Through Superior Firepower");
group("compilation",2002,"Lovecraft & Witch Hearts");
group("compilation",2012,"Midnight in the Labyrinth");
group("compilation",2013,"Peaceville Presents… Cradle of Filth");
group("compilation",2014,"Total Fucking Darkness");
group("compilation",2016,"Classic Filth");
group("archive",2016,"Dusk… and Her Embrace: The Original Sin");
group("album",1994,"The Principle of Evil Made Flesh");
group("album",1996,"Dusk and Her Embrace");
group("album",1998,"Cruelty and the Beast","Cruelty and the Beast - Re-Mistressed");
group("album",2000,"Midian");
group("album",2003,"Damnation and a Day");
group("album",2004,"Nymphetamine");
group("album",2006,"Thornography","Harder, Darker, Faster - Thornography");
group("album",2012,"The Manticore and Other Horrors","The Manticore and Other Horrors - Extended Claws");
group("album",2015,"Hammer of the Witches");
group("ep",1996,"V Empire or Dark Faerytales in Phallustein","Vempire");
group("ep",1999,"From the Cradle to Enslave");
group("ep",2001,"Bitter Suites to Succubi");

function corrections(catalog:Discography){
 if(catalog.source==="Deezer"&&catalog.artistId==="121"||
    catalog.source==="MusicBrainz"&&catalog.artistId==="7e26cbe1-b8f5-4215-af82-e43d5f8ff308")return cradle;
}

function identity(title:string, known?:Map<string,Correction>){
 let base=title.trim();
 while(true){
  const next=base.replace(editionNote,"").replace(editionLabel,"").replace(discNumber,"").replace(epLabel,"").trim();
  if(!next||next===base)break;
  base=next;
 }
 const correction=known?.get(key(base));
 const canonical=key(correction?.title||base)||base;
 return {canonical,correction,edition:base!==title.trim()||key(base)!==canonical};
}

// Match within one resolved artist. Singles and albums can legitimately share titles.
export function compareReleases(catalog:Discography,library:Song[]):Row[] {
 const known=corrections(catalog);
 const unique=new Map<string,{row:Row,edition:boolean}>();
 const byTitle=new Map<string,Row[]>();
 for(const release of catalog.releases){
  const {canonical,correction,edition}=identity(release.title,known);
  const apply=correction&&(release.kind==="album"||release.kind===correction.kind||
   release.kind==="ep"&&edition&&/bonus (tracks|trks)/i.test(release.title));
  const result=apply?{...release,...correction}:release;
  const id=result.kind+":"+canonical,old=unique.get(id);
  if(old){
   const earlier=result.year>0&&(!old.row.release.year||result.year<old.row.release.year);
   const prefer=old.edition!==edition ? !edition : earlier;
   if(!prefer)continue;
   old.row.release=result;
   old.edition=edition;
  }else{
   const row={release:result};
   unique.set(id,{row,edition});
   if(!byTitle.has(canonical))byTitle.set(canonical,[]);
   byTitle.get(canonical)!.push(row);
  }
 }
 const rows=Array.from(unique.values(),v=>v.row);
 for(const song of library){
  const title=song.album||song.title;
  const {canonical,edition}=identity(title,known);
  const candidates=byTitle.get(canonical)||[];
  const sameYear=candidates.filter(r=>song.year&&r.release.year===song.year);
  const choices=sameYear.length?sameYear:candidates;
  const match=choices.find(r=>r.release.kind==="album")||choices[0];
  if(match){
   if(!match.local||!edition&&identity(match.local.album||match.local.title,known).edition){
    match.local=song;
    if(match.release.kind==="local")match.release={...match.release,title,year:song.year||0};
   }
  }else{
   const row={local:song,release:{title,year:song.year||0,kind:"local",art:"",link:""}};
   rows.push(row);
   byTitle.set(canonical,[row]);
  }
 }
 return rows;
}
