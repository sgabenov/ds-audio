import assert from "node:assert/strict";
import test from "node:test";
import {scrobbler} from "../src/scrobble.ts";

test("Scrobbling is opt-in, counts actual play time and starts over for a repeat",()=>{
 const calls=[];
 const tracker=scrobbler(async(...args)=>{calls.push(args)},assert.fail);
 const track={id:"t1",title:"Title",artist:"Artist",profileID:"local",path:"private"};
 const enabled={scrobble:"true",lastNow:"true"};
 for(const cfg of [{},{...enabled,libraryOffline:"true"}]){
  tracker.start(track,cfg);tracker.tick(track,180,120);
 }
 for(const profileID of ["radio","podcast"]){
  tracker.start({...track,profileID},enabled);tracker.tick(track,180,120);
 }
 assert.equal(calls.length,0);
 tracker.start(track,enabled);
 tracker.tick(track,30,30);
 tracker.tick(track,180,89);
 assert.equal(calls.length,1);
 assert.equal(calls[0][0].path,undefined);
 tracker.tick(track,180,90);tracker.tick(track,180,135);
 tracker.start(track,{scrobble:"true"});
 tracker.tick(track,720,239);tracker.tick(track,720,240);
 tracker.stop();tracker.tick(track,180,160);
 assert.deepEqual(calls.map(([, ,time,now])=>[time,now]),[[0,true],[90,false],[240,false]]);
});
