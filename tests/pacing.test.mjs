import test from 'node:test';
import assert from 'node:assert/strict';
import { World,GROWN,YEAR,DAY } from '../src/sim/world.js';
import { pack,unpack } from '../src/sim/save.js';
import { drinkChoice } from '../src/sim/frontier-life.js';
const make=()=>{const w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},weatherLife:true,families:[],wild:false,bare:true});w.land.h.fill(1);w.land.grass.fill(.65);w.land.wet.fill(.4);w.socialPlay=true;return w;};

test('Frontier calendar has independent day and season pacing, and a switch preserves present and historic dates',()=>{
 const w=make();assert.equal(typeof w.calendarAt,'function');
 const initial=w.calendarAt();assert.equal(initial.pace,'balanced');assert.equal(initial.seasonLength,120);assert.equal(initial.dayLength,48);
 w.t=70;w.season();const before=w.calendarAt(),history=w.calendarAt(15);assert.ok(w.setCalendarPace('long'));
 assert.equal(w.calendarAt().years,before.years);assert.equal(w.calendarAt().days,before.days);assert.deepEqual(w.calendarAt(15),history);
 assert.equal(w.calendarAt().seasonLength,180);w.t+=30;w.season();assert.ok(Math.abs(w.calendarAt().years-before.years-30/(180*4))<1e-9);
 const q=unpack(pack(w));assert.deepEqual(q.calendarAt(),w.calendarAt());assert.deepEqual(q.calendarAt(15),history);
 assert.equal(w.setCalendarPace('bad'),false);
});
test('prior Frontier save retains exact old calendar phase and history on migration; 128m rules remain legacy',()=>{
 const w=make();w.t=427.3;w.season();const s=pack(w);delete s.frontier.clock;
 const v=unpack(s),old=s.t/YEAR+s.start,d=s.t/DAY+.12;
 assert.ok(Math.abs(v.calendarAt().years-old)<1e-9&&Math.abs(v.calendarAt().days-d)<1e-9);
 assert.ok(Math.abs(v.calendarAt(160).years-(160/YEAR+s.start))<1e-9);assert.equal(v.calendarAt().seasonLength,120);
 const oldWorld=new World({seed:63,families:[],bare:true});oldWorld.t=427.3;oldWorld.season();assert.equal(oldWorld.si,Math.floor((old%1)*4));assert.equal(oldWorld.dp,d%1);assert.equal(oldWorld.setCalendarPace('long'),false);
});
test('fixed-step clock retains bounded owed time under frame budget, reports actual rate, and pause cannot cause a burst',async()=>{
 const mod=await import('../src/game/island-clock.js');assert.equal(typeof mod.IslandClock,'function');const c=new mod.IslandClock();let n=0,now=0;
 const step=()=>{n++;now+=4;};for(let i=0;i<10;i++){c.advance(.1,8,step,()=>now);assert.ok(c.debt<2.01);}
 assert.ok(c.debt>.2);assert.ok(c.actual<8);assert.ok(c.limited);
 const before=n;c.advance(.5,0,step,()=>now);assert.equal(n,before);assert.equal(c.debt,0);
 for(let i=0;i<10;i++)c.advance(.1,1,()=>{n++;},()=>now);
 assert.equal(n-before,10);
 const prior=n;c.reset();c.advance(.016,8,()=>{n++;},()=>now);assert.ok(n-prior<=2);
});
test('Frontier mating excludes parent/child, siblings and hunter/grazer pairs, even with few remaining animals',()=>{
 const w=make(),[f,m]=w.arrive('meadow',2,[0,0]),[hunter]=w.arrive('hunter',1,[0,4]);
 const son=w.make(m.g,1,0,{age:GROWN+20,sex:1,mom:f.id,dad:m.id}),daughter=w.make(f.g,2,0,{age:GROWN+20,sex:0,mom:f.id,dad:m.id});
 w.pair(f,son);assert.equal(f.preg,null);w.pair(daughter,son);assert.equal(daughter.preg,null);
 hunter.sex=1;w.pair(f,hunter);assert.equal(f.preg,null);w.pair(f,m);assert.ok(f.preg?.kids.length);
});
test('Frontier gestation and postpartum recovery give a mother real time between litters and preserve pregnancy on reload',()=>{
 const w=make(),[f,m]=w.arrive('meadow',2,[0,0]);f.energy=m.energy=.95;w.pair(f,m);
 assert.ok(f.preg.t>=16);assert.ok(f.cool>=75&&m.cool>=35);const q=unpack(pack(w)),mother=q.byId.get(f.id),n=mother.preg.kids.length;assert.equal(n,f.preg.kids.length);
 mother.cool=0;q.birth(mother);assert.ok(mother.cool>=58);assert.equal(q.count.born,n);
});
test('a nearby natural spring supplies actual hydration, becomes inaccessible across water and cannot be collected through a rail',()=>{
 const w=make(),[c]=w.arrive('mossback',1,[0,0]),s={id:'meadow',x:2,z:0,name:'Meadow seep'};w.frontier.springs=[s];
 Object.assign(c,{x:1.1,z:0,thirst:.95,energy:.9,next:0,act:'idle'});w.index();
 assert.ok(drinkChoice(w,c));assert.equal(c.act,'drink');assert.equal(c.goal.spring,s);const before=c.thirst;c.at=1;w.act(c,true,1);assert.ok(c.thirst<before);
 // Flood only the source. A formerly valid goal must stop instantly.
 const L=w.land;for(let x=1;x<=3;x++)for(let z=-1;z<=1;z++)L.h[(z+128)*257+x+128]=-.8;
 const now=c.thirst;c.at=1;w.act(c,true,1);assert.equal(c.thirst,now);assert.equal(c.act,'idle');
});
test('new Frontier worlds have distinct valid freshwater springs and real Atlas ecology; prior layouts do not',()=>{
 const w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},weatherLife:true,families:[],wild:false});
 assert.ok(w.frontier.springs?.length>=7);const names=new Set(w.frontier.springs.map(s=>s.name));assert.equal(names.size,w.frontier.springs.length);
 for(const s of w.frontier.springs)assert.ok(w.land.height(s.x,s.z)>.16);
 assert.deepEqual(unpack(pack(w)).frontier.springs,w.frontier.springs);
 assert.equal(typeof w.ecologyRows,'function');assert.ok(w.ecologyRows().some(r=>r.springs>0&&r.ripe>0));
 assert.equal(new World({seed:4243,land:{wide:true,archipelago:true},families:[]}).frontier,undefined);
});
test('sparse Frontier herds look farther for an unrelated compatible mate on reachable ground',()=>{
 const w=make(),[a]=w.arrive('meadow',1,[0,0]),[b]=w.arrive('stilt',1,[18,0]);
 for(const [c,x,sex] of [[a,0,0],[b,18,1]])Object.assign(c,{x,z:0,sex,cool:0,energy:.94,hp:1,sleepy:0,fear:0});
 w.index();assert.equal(w.mate(a),b);
 for(let z=1;z<256;z++)for(let x=135;x<=137;x++)w.land.h[z*257+x]=-2;
 assert.equal(w.mate(a),null);
});
test('Frontier courtship stops when a partner disengages rather than producing an invisible pregnancy',()=>{
 const w=make(),[a,b]=w.arrive('meadow',2,[0,0]);for(const c of [a,b])Object.assign(c,{x:0,z:0,cool:0,energy:.95,hp:1,fear:0,sleepy:0});
 w.go(a,'court',{id:b.id});a.at=4.3;w.go(b,'flee',{});w.act(a,true,1);assert.equal(a.preg,null);assert.equal(a.act,'idle');
});
test('Frontier big-eyed hunters can remain alert at night while grazers with the same rest need settle down',()=>{
 const [a,b]=(()=>{const w=make();return [w.arrive('meadow',1,[0,0])[0],w.arrive('hunter',1,[20,0])[0]];})();
 // Compare the actual nighttime drive used by the live simulation, not time acceleration.
 return import('../src/sim/breeding.js').then(({nightSleepRate,nightSleepAt,nightVision})=>{
   assert.ok(nightSleepRate(b,.95)<nightSleepRate(a,.95));assert.ok(nightSleepAt(b)>nightSleepAt(a));assert.ok(nightVision(b,.95)<1&&nightVision(b,.95)>.7);
 });
});
test('a thirsty Frontier animal can plan a real path around a creek toward a freshwater seep',async()=>{
 const w=make(),[c]=w.arrive('mossback',1,[-8,0]),s={id:'across',name:'Across the creek',x:8,z:0};
 w.frontier.springs=[s];Object.assign(c,{x:-8,z:0,energy:.94,thirst:.97,act:'idle',next:0});
 for(let z=-5;z<=5;z++)for(let x=-2;x<=2;x++)w.land.h[(z+128)*257+x+128]=-1.8;
 const {safeTrail}=await import('../src/sim/frontier-life.js');w.index();assert.equal(safeTrail(w,c,c,s),false);
 assert.ok(drinkChoice(w,c));assert.equal(c.goal.springRoute,s.id);assert.ok(safeTrail(w,c,c,c.goal));
});
test('walking toward a seep is not mistaken for a removed player water pan',()=>{
 const w=make(),[c]=w.arrive('mossback',1,[-8,0]),s={id:'near',name:'Nearby seep',x:0,z:0};
 w.frontier.springs=[s];Object.assign(c,{x:-8,z:0,energy:.94,thirst:.97,act:'idle',next:0});w.index();
 assert.ok(drinkChoice(w,c));assert.equal(c.act,'walk');w.act(c,true,1);assert.equal(c.act,'walk');assert.ok(c.goal);
});
test('freshwater seeps have real close and distant water meshes, not a map-only marker',async()=>{
 const {flora}=await import('../src/art/flora.js'),a=flora(0).seep,b=flora(1).seep;
 assert.ok(a?.index.length&&b?.index.length);assert.ok(a.index.length>b.index.length);
 assert.ok(Array.from(a.ext).some((n,i)=>i%4===2&&n===13));assert.ok(Array.from(b.ext).some((n,i)=>i%4===2&&n===13));
});
test('different creature mouths have distinct drinking rhythm and remain finite in the real rig',async()=>{
 const {Rig}=await import('../src/render/rig.js'),{build}=await import('../src/art/body.js'),w=make();
 const [a]=w.arrive('meadow',1,[0,0]),[b]=w.arrive('hunter',1,[10,0]);
 const rigs=[a,b].map((c,i)=>new Rig(c.p,build(c.p,.1),i,.24)),seq=[[],[]];
 for(let i=0;i<60;i++)for(let j=0;j<2;j++){const r=rigs[j];r.update(1/60,{x:0,y:0,z:0,h:0,speed:0,act:'drink',elapsed:i/60,grow:1,bowlHeight:.13,naturalWater:true});seq[j].push(r.g.mouth);assert.ok(Number.isFinite(r.head[1]));}
 assert.notDeepEqual(seq[0],seq[1]);assert.ok(seq[1].some(v=>v>.2));
});
test('gene-compatible threshold short-circuit gives exactly the same classification at boundary and across a large herd',async()=>{
 const {apart,apartBelow,KIN}=await import('../src/sim/genes.js');assert.equal(typeof apartBelow,'function');
 const w=make();for(const k of ['meadow','stilt','frost','dune','reed','mossback','cliffhorn','hunter'])w.arrive(k,20,[0,0]);
 const a=w.creatures;for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const x=a[i].g,y=a[j].g,d=apart(x,y);
  for(const threshold of [KIN*.82,KIN,.02,.2,d,d+1e-13,d-1e-13])assert.equal(apartBelow(x,y,threshold),d<threshold);
 }
});
test('effective game speed is not advertised as measured during its initial sampling window',async()=>{
 const {IslandClock}=await import('../src/game/island-clock.js'),c=new IslandClock();let n=0;
 c.advance(.1,3,()=>n++,()=>0);assert.equal(c.sampled,false);
 for(let i=0;i<7;i++)c.advance(.1,3,()=>n++,()=>0);
 assert.equal(c.sampled,true);assert.ok(Math.abs(c.actual-3)<.01);
 c.advance(.1,8,()=>n++,()=>0);assert.equal(c.sampled,false);
});
test('watching or following a drinking animal does not turn its muzzle away from the water',async()=>{
 const {Rig}=await import('../src/render/rig.js'),{build}=await import('../src/art/body.js'),w=make(),[c]=w.arrive('mossback',1,[0,0]),mesh=build(c.p,.1),a=new Rig(c.p,mesh,0,.24),b=new Rig(c.p,mesh,1,.24);
 const pose={x:0,y:0,z:0,h:0,speed:0,act:'drink',elapsed:.8,grow:1,bowlHeight:.13,naturalWater:true};
 for(let i=0;i<30;i++){a.update(1/60,pose);b.update(1/60,{...pose,look:[2,3,3]});}
 assert.equal(a.g.headP,b.g.headP);assert.equal(a.g.neckY,b.g.neckY);assert.deepEqual(a.head,b.head);
});
