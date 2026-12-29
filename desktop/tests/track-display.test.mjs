import test from "node:test";
import assert from "node:assert/strict";
import {part,preset,trackLayout,trackLines} from "../src/track-caption.ts";

const song={title:"First Light",artist:"Studio",album:"Quiet",year:2025};
const lines=(layout,track=song)=>trackLines(track,layout,s=>s,name=>`<${name}>`);

test("Standard starts without icons and respects the old year preference until a layout is chosen",()=>{
 assert.equal(lines(trackLayout({})).second.html,"Studio — Quiet (2025)");
 const settings={showAlbumYear:"false"};
 assert.equal(lines(trackLayout(settings)).second.text,"Studio — Quiet");
 settings.trackDisplay=JSON.stringify(preset("icons"));
 assert.equal(lines(trackLayout(settings)).second.html,"<mic>Studio — <disc>Quiet (2025)");
 settings.trackDisplay='[[{"field":"title","icon":"bad"}],[]]';
 assert.deepEqual(trackLayout(settings),preset("standard"));
});

test("saved fields keep their order, omitting missing values, icons and separators",()=>{
 const layout=[[part("artist"),part("title","music")],[part("composer","user"),part("album","disc"),part("year","calendar")]];
 layout[0][1].before=" · ";
 layout[1][1].frame="[]";
 const saved=trackLayout({trackDisplay:JSON.stringify(layout)});
 const {first,second}=lines(saved,{...song,year:0});
 assert.equal(first.html,"Studio · <music>First Light");
 assert.equal(second.html,"<disc>[Quiet]");
 assert.equal(lines(saved,{title:"Solo"}).first.html,"<music>Solo");
 assert.equal(lines(saved,{title:"Solo"}).second.html,"");
});
