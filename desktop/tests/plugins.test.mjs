import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parsePackage, pickTracks, metadata} from "../src/plugins/package.ts";
import {execute} from "../src/plugins/engine.ts";

const read=(example,file)=>readFileSync(new URL("../examples/plugins/"+example+"/"+file,import.meta.url),"utf8");
const manifest=read("track-tools","manifest.json"),script=read("track-tools","main.js");
test("packages start disabled and cannot grant arbitrary permissions or inject CSS",()=>{
 const pkg={id:"example.track-tools",script,manifest};
 assert.equal(parsePackage(pkg).enabled,false);
 assert.throws(()=>parsePackage({...pkg,manifest:manifest.replace("tracks.read","disk.write")}));
 const skin={id:"example.midnight",script:"",manifest:read("midnight","manifest.json")};
 assert.equal(parsePackage(skin).skin.id,"station");
 assert.throws(()=>parsePackage({...skin,manifest:skin.manifest.replace("#6941bb","url(https://example.org)")}));
});
test("commands receive metadata only and return references to existing tracks",async()=>{
 const songs=[{title:"A",id:"private",path:"private"},{title:"B"}];
 const input=JSON.stringify({command:"reverse",tracks:metadata(songs)});
 assert(!input.includes("private"));
 const {indices}=JSON.parse(await execute(script,input));
 assert.deepEqual(pickTracks(songs,indices),[songs[1],songs[0]]);
 for(const invalid of [[-1],[0,0],[2],["1"],[]])assert.throws(()=>pickTracks(songs,invalid));
 const link=JSON.parse(await execute(read("album-search","main.js"),JSON.stringify({album:{artist:"A & B",album:"C"}})));
 assert(link.url.endsWith("A%20%26%20B%20C"));
});
test("guest scripts have no web or desktop APIs and loops are interrupted",async()=>{
 assert.equal(await execute("function run(){return [typeof window,typeof fetch,typeof mygo,typeof require]}","{}"),JSON.stringify(Array(4).fill("undefined")));
 await assert.rejects(execute("function run(){while(true){}}","{}"));
});

test("plugin faults are isolated by package and reset on success",async()=>{
 const {failureGuard}=await import("../src/plugins/failures.ts");
 const guard=failureGuard();
 assert.equal(guard.failed("first"),false);
 assert.equal(guard.failed("first"),false);
 guard.reset("first");
 assert.equal(guard.failed("first"),false);
 assert.equal(guard.failed("first"),false);
 assert.equal(guard.failed("other"),false);
 assert.equal(guard.failed("first"),true);
});

test("Audio Station is the only built-in skin and survives plugin removal",async()=>{
 globalThis.matchMedia=()=>({matches:false});
 const {skins,setPluginSkins,selectedSkin,selectedScheme,schemeKey}=await import("../src/skins.ts");
 const manifest=readFileSync(new URL("../skins/syno-music/manifest.json",import.meta.url),"utf8");
 const pkg={id:"dsaudio.syno-music",script:"",manifest};
 const {skin,enabled}=parsePackage(pkg);
 assert.equal(enabled,false);
 assert.deepEqual(skins.map(s=>s.key),["station"]);
 assert.equal(selectedSkin("syno").key,"station");
 setPluginSkins([skin]);
 assert.equal(selectedSkin(skin.key),skin);
 assert.equal(skin.schemes.length,6);
 assert.equal(selectedScheme(skin,{[schemeKey(skin)]:"amber"}).id,"amber");
 setPluginSkins([]);
 assert.equal(selectedSkin(skin.key).key,"station");
 assert.throws(()=>parsePackage({...pkg,manifest:manifest.replace('"studio"','"graphite"')}));
 assert.throws(()=>parsePackage({...pkg,manifest:manifest.replace("#251f18","url(https://example.org)")}));
});
