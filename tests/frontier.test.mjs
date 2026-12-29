import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/sim/world.js';
import {Land} from '../src/sim/land.js';
import {pack,unpack} from '../src/sim/save.js';
import {atlasMarks,saveView} from '../src/sim/explore.js';
import {Island} from '../src/render/island.js';
const opts=seed=>({seed,land:{wide:true,archipelago:true,frontier:true},families:[],wild:false,weatherLife:true});
test('Frontier is a real 256m grid with added outer land and distinct regional landmarks on multiple seeds',()=>{
 for(const seed of [1,63,4243,9999]){
  const w=new World(opts(seed)),old=new World({...opts(seed),land:{wide:true,archipelago:true}});
  assert.equal(w.land.size,256);assert.equal(w.land.h.length,257**2);assert.equal(w.land.wet.length,128**2);
  assert.equal(old.land.h.length,129**2);
  assert.ok(w.land.h.filter(h=>h>.18).length>old.land.h.filter(h=>h>.18).length*2.5);
  assert.ok(w.land.regions.length>=5);
  const outer=atlasMarks(w).filter(p=>Math.max(Math.abs(p.x),Math.abs(p.z))>64);
  assert.ok(outer.length>=5);
  for(const p of outer)assert.ok(w.land.height(p.x,p.z)>0.18);
  assert.ok(w.plants.filter(p=>Math.max(Math.abs(p.x),Math.abs(p.z))>64).length>100);
  assert.ok(w.trees.filter(p=>Math.max(Math.abs(p.x),Math.abs(p.z))>64).length>150);
  assert.deepEqual(new Land(seed,{wide:true,archipelago:true,frontier:true}).h,w.land.h);
 }
});
test('terrain, weather, items, food, creatures and Atlas bookmarks work beyond the old grid and survive save',()=>{
 const w=new World(opts(4243)),L=w.land;
 const p=w.land.regions.find(r=>Math.abs(r.x)>64&&L.height(r.x,r.z)>.18);assert.ok(p);
 const x=p.x,z=p.z;
 const k=L.cell(x,z),at=L.height(x,z),hOld=L.height(0,0);
 w.use('raise',x,z);assert.ok(L.height(x,z)>at);
 assert.equal(L.height(0,0),hOld);
 w.use('warm',x,z);assert.ok(L.warp[k]>0);
 w.use('rain',x,z);assert.ok(w.clouds.some(p=>p.x===x));
 assert.ok(w.use('item',x,z,{action:'bowl'}).ok);
 const planted=w.use('fall',x,z);assert.ok(planted.ok);
 const [a,b]=w.arrive('meadow',2,[x,z]);w.hold(a.id,x,z);w.drop(a.id);assert.ok(Math.max(Math.abs(a.x),Math.abs(a.z))>64);
 w.index();const found=[];w.around(x,z,12,c=>found.push(c.id));assert.ok(found.includes(a.id)&&found.includes(b.id));
 assert.ok(saveView(w,{x,z,dist:10,yaw:.7,tilt:.5}));
 const copy=unpack(pack(w));assert.equal(copy.land.size,256);assert.deepEqual(copy.land.h,L.h);assert.deepEqual(copy.land.snowpack,L.snowpack);
 assert.deepEqual(copy.props,w.props);assert.deepEqual(copy.views,w.views);assert.deepEqual(copy.clouds,w.clouds);
 assert.ok(Math.abs(copy.creatures[0].x-a.x)<.001);
});
test('renderer resizes ground textures and tile bounds for Frontier and returns to legacy grid',()=>{
 const w=new World(opts(4243)),a=new World({seed:4243,families:[]}),I=new Island(new THREE.Scene());
 I.sync(w.land,w.sT,true);
 assert.equal(I.fine.length,513**2);assert.equal(I.field.length,128**2*4);assert.equal(I.bounds.length,32**2);
 const q=w.land.regions.find(r=>r.x>64),cam=new THREE.PerspectiveCamera(38,1.5,.1,200);cam.position.set(q.x,22,q.z+16);cam.lookAt(q.x,1,q.z);cam.updateMatrixWorld();const fr=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 I.view(cam.position,fr,w.land);
 assert.ok(I.ground.geometry.instanceCount>0);
 I.sync(a.land,a.sT,true);assert.equal(I.fine.length,257**2);assert.equal(I.field.length,64**2*4);assert.equal(I.bounds.length,16**2);
});

import {KITS,PLANTS} from '../src/sim/world.js';
import {stationRows} from '../src/sim/care.js';
import {flora} from '../src/art/flora.js';
test('Frontier regions have renderable distinct landmarks, two inherited founder types, and forest morels',()=>{
 const w=new World(opts(4243));const near=flora(0),far=flora(1);
 for(const r of w.land.regions){assert.ok(near[r.k]?.index.length>100);assert.ok(far[r.k]?.index.length>30);}
 assert.ok(KITS.mossback&&KITS.cliffhorn&&PLANTS.morel);
 const [m]=w.arrive('mossback',1),[c]=w.arrive('cliffhorn',1);
 assert.ok(m.p.dig>.62);assert.ok(c.p.legLen>m.p.legLen && c.p.reach>m.p.reach);assert.ok(w.land.zoneOf(m.x,m.z)===2);
 assert.ok(w.plants.some(p=>p.kind==='morel'&&Math.max(Math.abs(p.x),Math.abs(p.z))>64));
 const p=w.plants.find(p=>p.kind==='morel');w.land.grass.fill(0);w.plants=[p];
 Object.assign(m,{x:p.x,z:p.z,energy:.45,wetK:0});p.age=1;p.food=5;
 assert.ok(w.seekFood(m));assert.equal(m.goal?.plant,p);m.at=1;const energy=m.energy;w.act(m,true,1);assert.ok(m.energy>energy&&m.fed.morel>0);
});
test('a trail trough feeds remote herds with three portions, refills, moves and survives load',()=>{
 const w=new World(opts(4243)),q=w.land.regions.find(q=>q.k==='redmesa'),x=q.x,z=q.z;
 assert.ok(w.use('item',x,z,{action:'trough'}).ok);const p=w.props[0];assert.equal(p.food,3);
 const [c]=w.arrive('mossback',1,[x,z]);Object.assign(c,{x,z,energy:.4,sleepy:0,cool:100});w.index();w.decide(c,true);assert.equal(c.goal?.bowl,p);
 const before=p.food,energy=c.energy;c.at=1;w.act(c,true,1);assert.ok(p.food<before&&c.energy>energy);
 assert.ok(w.use('item',x,z,{action:'trough'}).ok);assert.equal(p.food,3);
 assert.match(stationRows(w).find(p=>p.key==='trough').status,/Full/);
 assert.equal(unpack(pack(w)).props[0].food,3);
});
import {Scenery} from '../src/render/scenery.js';
test('Frontier scatter spatial query preserves the exact visible population and draw order',()=>{
 const w=new World(opts(4243)),s=new Scenery(new THREE.Scene(),new THREE.Scene(),{sheet:128});s.scatter(w);
 assert.ok(s.bits.length>4500);
 for(const [x,z,R] of [[0,0,24],[-82,33,28],[90,-90,38],[120,120,32],[13,-17,100]]){
   const expected=s.bits.flatMap((b,i)=>Math.abs(b[1]-x)<=R&&Math.abs(b[2]-z)<=R?[i]:[]);
   assert.deepEqual(s.bitCandidates(x,z,R),expected);
 }
 const old=s.bits;s.scatter(new World({seed:14,families:[]}));assert.notEqual(old,s.bits);
 assert.deepEqual(s.bitCandidates(0,0,22),s.bits.flatMap((b,i)=>Math.abs(b[1])<=22&&Math.abs(b[2])<=22?[i]:[]));
});
import {MAXC} from '../src/render/skin.js';
test('Frontier provides visible pose rows for its full herd and reserves unborn capacity',()=>{
 const w=new World({...opts(4243),bare:true}),m=w.arrive('meadow',178,[0,0]),[f,d]=m;
 assert.ok(MAXC>=180);assert.equal(w.creatures.length,178);
 w.pair(f,d);assert.ok(f.preg.kids.length<=2);
 assert.equal(w.arrive('meadow',10,[0,0]).length,2-f.preg.kids.length);
 assert.ok(w.creatures.length+f.preg.kids.length<=180);
 w.birth(f);assert.equal(w.creatures.length,180);assert.equal(w.arrive('reed',1,[0,0]).length,0);
 assert.equal(w.use('arrive',0,0,{kit:'reed'}).ok,false);
});
