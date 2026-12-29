import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { pack, unpack } from '../src/sim/save.js';
import * as Render from '../src/render/wonders.js';

const fresh=()=>{const w=new World({seed:4243,weatherLife:true,bare:true,families:[],wild:false});w.land.h.fill(1);return w;};

test('an Open Island shower survives save/reload with its remaining duration and repeated taps refresh one shower',()=>{
 const w=fresh(); assert.ok(w.use('rain',0,0).ok); for(let i=0;i<17;i++)w.step();
 assert.ok(w.clouds[0].left<8);
 const revived=unpack(pack(w));assert.deepEqual(revived.clouds,w.clouds);
 assert.ok(w.use('rain',0.2,-0.1).ok);assert.equal(w.clouds.length,1);assert.equal(w.clouds[0].left,9);
 // Other rain patches remain independent.
 assert.ok(w.use('rain',7,0).ok);assert.equal(w.clouds.length,2);
});
test('local rain owns a bounded stable render field through pause, relocation, terrain edit and expiry',()=>{
 const scene=new THREE.Scene(),shadow=new THREE.Scene(),v=new Render.Wonders(scene,shadow);
 const w=fresh();v.reset(w);w.use('rain',0,0);
 assert.ok(v.localRain,'dedicated rain field is missing');
 const R=v.localRain, focus={x:0,y:1,z:0};R.update(w,focus,15,false,false);
 const first=R.counts;assert.equal(first.clouds,1);assert.ok(first.points>=80);
 const revision=R.revision;const pts=R.inspect().map(p=>({x:p.x,z:p.z,floor:p.floor,top:p.top}));
 assert.ok(pts.some(p=>Math.hypot(p.x,p.z)>8));
 for(const p of pts){assert.ok(Math.hypot(p.x,p.z)<9);assert.ok(p.top>p.floor);assert.equal(p.floor,w.land.height(p.x,p.z));}
 for(let i=0;i<20;i++)R.update(w,focus,15,false,false);
 assert.deepEqual(R.counts,first);assert.equal(R.revision,revision);
 w.clouds[0].left=5;R.update(w,focus,15,false,false);assert.equal(R.revision,revision);assert.equal(R.ageAt(0),4);
 // Water, hillside and roofs all terminate drops at their actual surface.
 w.land.h.fill(-.7);w.land.version++;R.update(w,focus,15,false,false);assert.ok(R.inspect().every(p=>p.floor===0));
 w.land.h.fill(2);w.land.version++;assert.ok(w.use('item',0,0,{action:'cottage'}).ok);R.update(w,focus,15,false,false);
 assert.ok(R.inspect().some(p=>p.roof && p.floor>4));assert.ok(R.inspect().every(p=>p.top>p.floor));
 R.update(w,{x:60,y:1,z:60},12,false,false);assert.equal(R.counts.clouds,0);
 R.update(w,focus,15,false,false);assert.equal(R.counts.clouds,1);
 for(let i=0;i<30;i++)w.use('rain',-30+(i%6)*10,-30+Math.floor(i/6)*10);
 R.update(w,focus,100,false,false);assert.ok(R.counts.clouds<=6 && R.counts.points<=6*128);
 w.clouds=[];R.update(w,focus,15,false,false);assert.deepEqual(R.counts,{clouds:0,points:0});
});

import { Island } from '../src/render/island.js';
import { U } from '../src/render/light.js';
import { Air } from '../src/render/air.js';
import { Rig } from '../src/render/rig.js';
import { build } from '../src/art/body.js';
import { poseData,ROW } from '../src/render/skin.js';

test('local storm shade is spatially correct, stationary during pause, and clears on the next world',()=>{
 const w=fresh(),island=new Island(new THREE.Scene());w.use('rain',0,0);w.clouds[0].left=6;
 island.syncRain(w.clouds);const first=U.uRainPatch.value.version;
 assert.ok(island.rainPatch[w.land.cell(0,0)]>220);assert.equal(island.rainPatch[w.land.cell(20,0)],0);
 island.syncRain(w.clouds);assert.equal(U.uRainPatch.value.version,first);
 island.syncRain([]);assert.equal(U.uLocalRain.value,0);assert.ok(island.rainPatch.every(v=>v===0));
 const air=new Air(new THREE.Scene());w.weather={kind:'rain',k:1,left:40};air.set(w,5,0);
 assert.ok(U.uRain.value>.99);w.weather={kind:'clear',k:0,left:50};air.reset(w);
 assert.equal(U.uRain.value,0);assert.equal(U.uWet.value,0);
});
test('soaked creatures groom under shelter and dry faster than dry-resting, without changing the classic rules',()=>{
 const w=fresh(),[c]=w.arrive('dune',1,[0,0]);Object.assign(c,{x:0,z:0,wetK:.9,energy:.88,sleepy:0,cold:0,hot:0});
 w.weather={kind:'rain',k:1,left:40};assert.ok(w.use('item',0,0,{action:'cottage'}).ok);
 w.index();w.decide(c,true);assert.equal(c.act,'groom');assert.match(c.why,/dry|rain/);
 const wet=c.wetK; w.live(c);assert.ok(wet-c.wetK>.025);
 const classic=new World({seed:4243,bare:true,families:[],wild:false});classic.land.h.fill(1);
 const [a]=classic.arrive('dune',1,[0,0]);Object.assign(a,{x:0,z:0,wetK:.9,energy:.88,sleepy:0,cold:0,hot:0});
 classic.weather={kind:'rain',k:1,left:40};classic.use('item',0,0,{action:'cottage'});classic.index();classic.decide(a,true);assert.notEqual(a.why,'shaking off the rain');
});
test('wet grooming and partial shoreline swimming have continuous real skeleton poses',()=>{
 const w=fresh(),[c]=w.arrive('reed',1),mesh=build(c.p,.10),make=row=>new Rig(c.p,mesh,row,.24),a=make(0),b=make(1),q=make(2);
 const state={x:0,y:0,z:0,h:0,speed:0,grow:1,act:'groom',elapsed:.43,wet:.95};
 for(let i=0;i<8;i++){a.update(.025,state);b.update(.025,{...state,wet:0});}
 assert.ok(Math.abs(a.v.twist-b.v.twist)>.02||Math.abs(a.v.roll-b.v.roll)>.02);
 const base={...state,act:'walk',speed:.8,wet:.6,swim:false};for(let i=0;i<12;i++){a.update(.025,{...base,swimBlend:0});b.update(.025,{...base,swimBlend:1});q.update(.025,{...base,swimBlend:.5});}
 const limb=poseData.slice(0,ROW*4),half=poseData.slice(2*ROW*4,3*ROW*4);
 assert.ok(half.some((x,i)=>Math.abs(x-limb[i])>.015));
 assert.ok(half.every(Number.isFinite));
});

test('transient environmental particles upload only their live prefix and duck wakes stay behind the animal',()=>{
 const w=fresh(),v=new Render.Wonders(new THREE.Scene(),new THREE.Scene());v.reset(w);
 w.weather={kind:'clear',k:0,left:9};w.si=3;w.night=0;w.marks=[];v.small=[];
 const cam=new THREE.PerspectiveCamera(),focus=new THREE.Vector3(0,1,0);cam.position.set(0,10,15);cam.lookAt(focus);
 v.add({x:0,y:1,z:0,life:.6});v.tick(.016,0,cam,focus,15,0,false,false);
 assert.equal(v.pg.instanceCount,1);
 assert.deepEqual(v.pa.updateRanges,[{start:0,count:4}]);
 const version=v.pa.version;v.tick(1,0,cam,focus,15,1,false,false);
 assert.equal(v.pg.instanceCount,0);assert.equal(v.pa.version,version);
 w.land.h.fill(-.6);v.small=[{T:{swim:1},visible:true,act:1,x:0,z:0,h:0}];v.wakeIn=0;v.waterLife(.1,focus,15,w.land);
 assert.ok(v.parts.some(p=>p.kind===3&&p.z<0));
});

import { Scenery } from '../src/render/scenery.js';
test('decorative meadow plants never pierce a cottage floor and return after it is moved or removed',()=>{
 const w=fresh(),s=new Scenery(new THREE.Scene(),new THREE.Scene(),{sheet:32});
 s.bits=[0,4,9].map(x=>['daisy',x,0,0,1,.5]);
 const eye=new THREE.Vector3(4,5,6),focus=new THREE.Vector3(4,1,0);
 const view=()=>{s.sync(w,0,focus,12,eye);const q=s.sets.daisy;return Array.from({length:q.n},(_,i)=>q.a.getX(i));};
 assert.deepEqual(view(),[0,4,9]);
 assert.ok(w.use('item',0,0,{action:'cottage'}).ok);
 assert.deepEqual(view(),[4,9]);
 const p=w.props[0];assert.ok(w.use('item',4,0,{action:'move',move:p.id}).ok);
 assert.deepEqual(view(),[0,9]);
 assert.ok(w.use('item',4,0,{action:'remove'}).ok);
 assert.deepEqual(view(),[0,4,9]);
});
