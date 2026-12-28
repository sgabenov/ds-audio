import test from "node:test";
import assert from "node:assert/strict";
import {compareReleases} from "../src/release-matching.ts";
import {albumNumber,albumSearch,albumSetting,albumURL} from "../src/yandex-albums.ts";

const release=(title,kind="album",year=0)=>({title,kind,year,art:"",link:""});
const catalog=(...releases)=>({source:"Deezer",artistId:"121",releases});

test("Live albums, reissues and older recordings have separate identities",()=>{
 const data=catalog(...["Trouble and Their Double Lives","11 Burial Masses","Eleven Burial Masses",
  "Live Bait for the Dead","Cruelty and the Beast - Re-Mistressed","Cruelty & The Beast",
  "Dusk..... and Her Embrace (30th Anniversary Edition)","Dusk and Her Embrace",
  "Dusk And Her Embrace... The Original Sin","Lovecraft & Witch Hearts"].map(t=>release(t)));
 const rows=compareReleases(data,[{album:"Cruelty And The Beast"},{album:"Eleven Burial Masses"}]);
 assert.deepEqual(rows.map(r=>r.release.kind),["live","live","album","album","archive","compilation"]);
 assert.equal(rows[1].release.title,"Live Bait for the Dead");
 assert.equal(rows[2].release.year,1998);
 assert.equal(rows.filter(r=>r.local).length,2);
 assert.equal(compareReleases({...data,artistId:"100"},[])[0].release.kind,"album");
});

test("Merge bonus EPs only with the actual parent album, retain title singles",()=>{
 const data=catalog(release("Nymphetamine (Special Pkg. Bonus Trks Digital)","ep"),
  release("Nymphetamine Special Edition"),release("Nymphetamine"),release("Nymphetamine","single"),
  release("From the Cradle to Enslave E.P.","ep"));
 const rows=compareReleases(data,[{album:"Nymphetamine [Deluxe Edition] : CD 1"},
  {album:"From the Cradle to Enslave"},{album:"Local (Remastered)"},{album:"Local"}]);
 assert.deepEqual(rows.map(r=>[r.release.kind,!!r.local]),[["album",true],["single",false],["ep",true],["local",true]]);
 assert.equal(rows.at(-1).release.title,"Local");
});

test("Save only canonical Yandex album IDs, separate artists and kinds",()=>{
 assert.equal(albumURL(albumNumber("https://music.yandex.ru/album/7284153?utm_source=share#tracks")),"https://music.yandex.ru/album/7284153");
 for(const bad of ["https://music.yandex.ru.example.org/album/1","https://music.yandex.ru/album/1/track/1","javascript:alert(1)","https://music.yandex.ru/artist/1"])assert.equal(albumNumber(bad),"");
 assert.equal(albumURL("1?foo"),"");
 assert.equal(new URL(albumSearch("Test & Test","A #1")).searchParams.get("text"),"Test & Test A #1");
 assert.notEqual(albumSetting("A","X","album"),albumSetting("B","X","album"));
 assert.notEqual(albumSetting("A","X","album"),albumSetting("A","X","single"));
});
