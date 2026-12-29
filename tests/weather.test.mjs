import test from 'node:test';
import assert from 'node:assert/strict';
import { World, PLANTS } from '../src/sim/world.js';
import { Land } from '../src/sim/land.js';
import { pack, unpack } from '../src/sim/save.js';
import { atlasMarks } from '../src/sim/explore.js';

test('archipelago is explicit, expands usable land and three actual landmark islands across seeds', () => {
  for (const seed of [1, 63, 4243, 9999]) {
    const classic = new World({ seed, land: { wide: true }, families: [] });
    const island = new World({ seed, land: { wide: true, archipelago: true }, families: [] });
    const count = w => w.land.h.filter(y => y > 0.18).length;
    assert.ok(count(island) > count(classic) * 1.03, `${seed}: archipelago ${count(island)} vs classic ${count(classic)}`);
    assert.equal(atlasMarks(island).length, atlasMarks(classic).length + 3);
    for (const m of island.land.extraIsles) {
      assert.ok(island.land.height(m.x, m.z) > 0.18);
      assert.ok(Math.hypot(m.x, m.z) <= 70);
      const mark = island.marks.find(p => p.k === m.k);
      assert.ok(mark && island.land.height(mark.x, mark.z) > 0.18);
      const food=m.k==='cairn'?'snowberry':m.k==='basalt'?'pear':'waterleaf';
      assert.ok(island.plants.some(p=>p.kind===food && Math.hypot(p.x-m.x,p.z-m.z)<15),seed+': '+food);
    }
    const restored = unpack(pack(island)); assert.deepEqual(restored.land.h, island.land.h); assert.deepEqual(restored.marks, island.marks);
    assert.deepEqual(classic.land.h, new World({ seed, land: { wide: true }, families: [] }).land.h);
  }
});

const weatherWorld = () => {
  const w = new World({seed:4243,bare:true,weatherLife:true,families:[],wild:false,fertile:0,start:0.25});
  w.land.h.fill(1); w.land.wet.fill(0.16); w.land.nativeWet.fill(0.16); w.land.grass.fill(0);
  w.land.snowpack.fill(0); w.land.zoneTemp.fill(0.05);
  return w;
};
const step = (w,n) => { for(let i=0;i<n;i++)w.step(); };
const wx = (w,kind) => w.weather={kind,k:1,left:1000};

test('rain wets the actual soil and restores fruit; heat dries soil with a drought-resistant crop',()=>{
  const wet=weatherWorld(), hot=weatherWorld();
  for(const w of [wet,hot]) for(const [k,x] of [['bush',0],['pear',4]]) { const p=w.plant(k,x,0);p.food=2; }
  wx(wet,'rain'); wx(hot,'heat'); step(wet,240); step(hot,240);
  const k=wet.land.cell(0,0);
  assert.ok(wet.land.wet[k]>0.5 && hot.land.wet[k]<0.12);
  assert.ok(wet.plants[0].food>hot.plants[0].food);
  assert.ok(hot.plants[1].food>hot.plants[0].food);
});
test('real snow accumulates on cold ground, melts in warmth and persists exactly through v3 saves',()=>{
  const w=weatherWorld(), L=w.land,k=L.cell(0,0); L.zoneTemp.fill(-0.8);
  wx(w,'snow'); step(w,280);
  const snow=L.snowpack[k]; assert.ok(snow>0.5,snow);
  const c=w.arrive('frost',1,[0,0])[0];c.wetK=0.627;
  const restored=unpack(pack(w));
  assert.deepEqual(restored.land.snowpack,L.snowpack); assert.deepEqual(restored.land.wet,L.wet);
  assert.equal(restored.creatures[0].wetK,c.wetK);
  L.zoneTemp.fill(0.5);wx(w,'clear');step(w,300);
  assert.ok(L.snowpack[k]<snow*0.2);
  assert.ok(L.wet[k]>0.16);
  const old=new World({seed:6,bare:true,families:[]});
  assert.equal('climate' in pack(old),false); assert.equal(unpack(pack(old)).weatherLife,undefined);
});
test('rain barrel fills under a real rain tool and spends stored water in dry weather; saved water stays exact',()=>{
  const w=weatherWorld(),L=w.land,k=L.cell(0,0);
  const r=w.use('item',0,0,{action:'barrel'});assert.ok(r.ok);
  const barrel=w.props[0];assert.equal(barrel.water,0);
  wx(w,'clear');w.use('rain',0,0);step(w,55);assert.ok(barrel.water>0.15);
  w.clouds=[];L.wet.fill(0.15);
  const stored=barrel.water;
  assert.equal(unpack(pack(w)).props[0].water,stored);
  wx(w,'heat');step(w,50);
  assert.ok(barrel.water<stored && barrel.water>=0);
  assert.ok(L.wet[k]>L.wet[L.cell(10,10)],`barrel ${L.wet[k]} vs dry soil ${L.wet[L.cell(10,10)]}`);
  assert.ok(w.use('item',0,0,{action:'move'}).move===barrel.id);
  assert.ok(w.use('item',10,0,{action:'move',move:barrel.id}).ok);
  assert.ok(barrel.x===10);
});
test('Reed swimmers forage in channels while Dune grazers choose reachable food and shelter in cold rain',()=>{
  const w=weatherWorld(),L=w.land;const [dune]=w.arrive('dune',1,[0,0]),[reed]=w.arrive('reed',1,[0,0]);
  for(const c of [dune,reed]){Object.assign(c,{x:0,z:0,energy:.54,wetK:.82,sleepy:0,cold:0,hot:0});}
  assert.ok(reed.p.swim>0.62 && dune.p.swim<0.4);
  assert.ok(w.use('item',0,3,{action:'cottage'}).ok);
  wx(w,'rain');w.index();w.decide(dune,true);
  assert.equal(dune.goal?.dryShelter,w.props[0]);
  w.decide(reed,true);assert.notEqual(reed.goal?.dryShelter,w.props[0]);
  w.props=[];w.yard.cottage=[];w.land.grass.fill(0);
  for(let x=2;x<=5;x++)for(let z=-3;z<=3;z++)L.h[(z+64)*129+x+64]=-0.85;
  assert.ok(w.use('waterleaf',4,0).ok);
  assert.ok(w.use('pear',-4,0).ok);
  assert.ok(!w.use('snowberry',4,0).ok);
  for(const p of w.plants){p.age=1;p.food=5;}
  dune.wetK=0;reed.wetK=0;w.seekFood(dune);w.seekFood(reed);
  assert.equal(dune.goal?.plant?.kind,'pear');
  assert.equal(reed.goal?.plant?.kind,'waterleaf');
});
test('all added foods are planted, grow and are eaten for real energy by appropriate family members',()=>{
  for(const [kind,kit] of [['pear','dune'],['snowberry','frost'],['waterleaf','reed']]){
    const w=weatherWorld();const [c]=w.arrive(kit,1,[0,0]);c.x=0;c.z=0;c.energy=.48;
    if(kind==='waterleaf')w.land.h.fill(-.6);
    assert.ok(w.use(kind,0,0).ok);
    const p=w.plants[0];step(w,170);assert.ok(p.age>0.6);
    p.age=1;c.x=0;c.z=0;c.energy=.48;c.at=0;c.wetK=0;
    w.seekFood(c);assert.equal(c.goal?.plant,p);
    const initial=c.energy,food=p.food;c.at=1;
    for(let i=0;i<10;i++)w.act(c,true,1);
    assert.ok(p.food<food && c.energy>initial && c.fed[kind]>0);
  }
});

test('local player rain wets exposed creatures but shelters keep them dry',()=>{
  const w=weatherWorld(), [exposed,covered]=w.arrive('dune',2,[0,0]);
  Object.assign(exposed,{x:0,z:0,held:true,wetK:0}); Object.assign(covered,{x:4,z:0,held:true,wetK:0});
  assert.ok(w.use('item',4,0,{action:'cottage'}).ok); wx(w,'clear'); w.use('rain',0,0);
  step(w,45);
  assert.ok(exposed.wetK>.55,exposed.wetK); assert.equal(covered.wetK,0);
  assert.equal(covered.weatherCover,true);
});
test('cached food broadphase preserves eligible order and invalidates on plant insertion and removal',()=>{
  const w=new World({seed:123,land:{wide:true,archipelago:true},families:[]});
  const testAt=(x,z,R)=>{const c={x,z}; const only=p=>(p.x-x)**2+(p.z-z)**2<=R*R;
    assert.deepEqual(w.foodCandidates(c,R).filter(only).map(p=>p.id),w.plants.filter(only).map(p=>p.id));};
  for(let i=0;i<30;i++) testAt((i*19)%100-50,(i*13)%100-50,11+(i%5));
  w.plant('pear',0,0); testAt(0,0,12);
  w.plants.pop(); testAt(0,0,12);
});
