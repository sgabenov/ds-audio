import test from "node:test";
import assert from "node:assert/strict";
import {shuffled,insertTracks,nextPosition} from "../src/queue-order.ts";
import {playbackStore} from "../src/playback.ts";

test("the visible queue preserves the prefix, duplicate slots and Play next",()=>{
 const original=["A","B","C","B","D"];
 const ordered=shuffled(original,2,()=>0);
 assert.deepEqual(ordered,["A","B","B","D","C"]);
 const q=insertTracks(ordered,1,["X","Y"],true);
 assert.equal(q[nextPosition(1,q.length,false)],"X");
 assert.deepEqual(q,["A","B","X","Y","B","D","C"]);
 assert.equal(nextPosition(6,q.length,false),-1);
 assert.equal(nextPosition(6,q.length,true),0);
 assert.deepEqual(original,["A","B","C","B","D"]);
});

test("restoring shuffle keeps the selected occurrence and the visible next track",async()=>{
 const saved=new Map();
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)}});
 let disk;
 const service={savePlaybackQueue:async q=>{disk=q},loadPlaybackQueue:async()=>disk};
 const store=playbackStore(service,assert.fail);
 const queue=["A","B","A","C"].map(id=>({id,title:id,profileID:"demo"}));
 const origin={view:"mix:random",source:"demo"};
 store.save({queue,origin,current:2,queueTitle:"Demo",position:9,shuffle:true,repeat:"all"});
 await store.drain();
 const result=await playbackStore(service,assert.fail).load(new Map());
 assert.deepEqual(result.origin,origin);
 assert.equal(result.current,2);
 assert.equal(result.position,9);
 assert.equal(result.shuffle,true);
 assert.equal(result.queue[result.current+1].id,"C");
 disk.id="other";
 assert.equal((await store.load(new Map())).origin,undefined);
});
