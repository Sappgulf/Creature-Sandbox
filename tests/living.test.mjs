import test from 'node:test';
import assert from 'node:assert/strict';
import { World,GROWN } from '../src/sim/world.js';
import { pack,unpack } from '../src/sim/save.js';
import { D,DK,founder } from '../src/sim/genes.js';
import { Rng } from '../src/core/rng.js';
const make=()=>{
 const w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},families:[],bare:true,wild:false,weatherLife:true});
 w.land.h.fill(1);w.land.grass.fill(.65);w.land.wet.fill(.45);w.land.zoneTemp.fill(.02);w.socialPlay=true;return w;
};
test('Frontier camp has actual supply, drinks and refill, and saved camp names',()=>{
 const w=make(),[c]=w.arrive('mossback',1,[-85,12]);Object.assign(c,{x:-85,z:12,px:-85,pz:12,energy:.83,thirst:.9,cool:100,sleepy:0});
 assert.ok(w.use('item',-85,12,{action:'waterpan'}).ok);
 const pan=w.props[0];assert.equal(pan.water,1);
 assert.ok(w.use('item',-81,12,{action:'camp'}).ok);
 const {campRows,renameCamp}=w;assert.equal(typeof campRows,'function');assert.ok(w.renameCamp(w.props[1].id,'Cedar Trail'));
 w.index();w.decide(c,true);assert.equal(c.act,'drink');const before=c.thirst;c.at=1;w.act(c,true,1);assert.ok(c.thirst<before&&pan.water<1);
 const rows=w.campRows();assert.equal(rows[0].name,'Cedar Trail');assert.ok(rows[0].water<1&&rows[0].animals===1);
 assert.ok(w.use('item',-85,12,{action:'waterpan'}).ok);assert.equal(pan.water,1);
 const copy=unpack(pack(w));assert.equal(copy.campRows()[0].name,'Cedar Trail');assert.equal(copy.props[0].water,1);assert.ok(Math.abs(copy.creatures[0].thirst-c.thirst)<.001);
});
test('actual route navigates around a deep channel and rejects closed gates',async()=>{
 const w=make(),L=w.land;for(let z=-20;z<=20;z++)for(let x=-2;x<=2;x++)L.h[(z+128)*257+x+128]=-2;
 const [c]=w.arrive('meadow',1,[-12,0]);Object.assign(c,{x:-12,z:0,px:-12,pz:0});
 const {planTrail,safeTrail}=await import('../src/sim/frontier-life.js');
 const q=planTrail(w,c,{x:12,z:0});assert.ok(q?.length>4);let at=c;
 for(const p of q){assert.ok(safeTrail(w,c,at,p));at=p;}
 assert.ok(Math.hypot(at.x-12,at.z)<1);
 assert.ok(q.some(p=>Math.abs(p.z)>20));
});
test('family memory, migrations and actual seasonal field observations persist',async()=>{
 const w=make(),[c,p]=w.arrive('cliffhorn',2,[-85,12]);Object.assign(c,{x:-85,z:12,energy:.9,sleepy:0,cool:100});Object.assign(p,{x:-84,z:12,energy:.9,sleepy:0,cool:100});
 const {startMigration,migrationChoice,recordFrontierObservation,recordMigrationTrail}=await import('../src/sim/frontier-life.js');
 assert.ok(startMigration(w,c,{x:-65,z:12},'Cedar reach'));
 assert.ok(migrationChoice(w,c));assert.equal(c.goal?.migration,c.line);assert.ok(migrationChoice(w,p));
 const trail=w.frontier.routes[c.line];recordMigrationTrail(w,c);c.x=-78;recordMigrationTrail(w,c);assert.ok(trail.trail.length>=2);
 const mark={k:'glacier',x:-85,z:12};w.marks.push(mark);w.si=3;w.weather={kind:'snow',k:1,left:60};w.land.snowpack.fill(.8);
 assert.ok(recordFrontierObservation(w,'glacier',mark.x,mark.z));assert.equal(recordFrontierObservation(w,'glacier',mark.x,mark.z),false);
 const copy=unpack(pack(w));assert.deepEqual(copy.frontier.journal,w.frontier.journal);assert.deepEqual(copy.frontier.routes[c.line].trail,trail.trail);
});
test('inheritance odds enumerate actual parental alleles without mutation, and milestones are real',async()=>{
 const {predictCross,lifeMilestones}=await import('../src/sim/frontier-life.js');
 const r=new Rng(2),a=founder(r,{magic:'none'},{magic:'star'},0),b=founder(r,{magic:'none'},{magic:'star'},0);
 const preview=predictCross(a,b);assert.deepEqual(preview.shapes.magic,[{value:'none',prob:.75},{value:'star',prob:.25}]);
 for(const q of Object.values(preview.shapes))assert.equal(q.reduce((n,v)=>n+v.prob,0),1);
 const w=make(),[f,d]=w.arrive('meadow',2,[-65,4]);w.pair(f,d);const old=w.creatures.length;w.birth(f);const c=w.creatures[old];
 assert.ok(lifeMilestones(w,c.id).some(q=>q.key==='born'));assert.ok(!lifeMilestones(w,c.id).some(q=>q.key==='grown'));
 c.age=GROWN+1;assert.ok(lifeMilestones(w,c.id).some(q=>q.key==='grown'));
});
test('trail stones improve actual ground route speed and do not bridge water',async()=>{
 const w=make();assert.ok(w.use('item',-85,0,{action:'trail'}).ok);
 const {trailSpeed}=await import('../src/sim/frontier-life.js');
 assert.ok(trailSpeed(w,-85,0)>1);assert.equal(trailSpeed(w,-90,0),1);
 w.land.h.fill(-1);assert.equal(trailSpeed(w,-85,0),1);assert.equal(w.use('item',-82,0,{action:'trail'}).ok,false);
});
test('frontier founder carries a new recessive Moonveil allele without changing legacy founders',async()=>{
 const w=make(),a=w.arrive('cliffhorn',6,[-85,4]);
 const moon=D.magic.indexOf('moon');assert.ok(moon>=0);assert.ok(a.some(c=>c.p.carries.magic==='moon'));
 const {predictCross}=await import('../src/sim/frontier-life.js'),carriers=a.filter(c=>c.p.carries.magic==='moon');
 assert.ok(predictCross(carriers[0].g,carriers[1].g).shapes.magic.some(p=>p.value==='moon'&&p.prob===.25));
 const old=new World({seed:4243,land:{wide:true},families:[['cliffhorn',6]],wild:false});assert.ok(old.creatures.every(c=>c.p.carries.magic!=='moon'));
});
test('new regional food and wildlife assets have real ecological niches',async()=>{
 const {flora}=await import('../src/art/flora.js'),{PLANTS}=await import('../src/sim/world.js'),{plantWeather,novelPreference}=await import('../src/sim/weather.js');
 const w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},families:[],weatherLife:true});
 const a=flora(0),b=flora(1);for(const k of ['lotus','sunpetal','camp','waterpan','trail'])assert.ok(a[k]?.index.length>100&&b[k]?.index.length>30);
 assert.ok(PLANTS.lotus&&PLANTS.sunpetal);
 assert.ok(w.plants.some(p=>p.kind==='lotus'&&w.land.height(p.x,p.z)<-.1));assert.ok(w.plants.some(p=>p.kind==='sunpetal'));
 assert.ok(novelPreference({swim:.85},'lotus')>novelPreference({swim:.25},'lotus'));
 assert.ok(plantWeather('sunpetal',.67,.12,0,{kind:'clear',k:0}).growth>plantWeather('sunpetal',.2,.5,.6,{kind:'heat',k:1}).growth);
});
test('migration AI selects a genuinely better remembered habitat and follows it without manual goals',async()=>{
 const {migrationChoice,habitatScore}=await import('../src/sim/frontier-life.js');
 const w=make(),L=w.land;const [c,f]=w.arrive('frost',2,[-45,0]);for(const q of [c,f])Object.assign(q,{x:-45,z:0,px:-45,pz:0,energy:.93,cool:1000,sleepy:0});
 L.zoneTemp.fill(.55);w.weather={kind:'clear',k:0,left:1000};w.sT=.10;
 const dest={x:-9,z:-35};w.land.regions=[{...dest,k:'glacier',name:'Cool pass',r:20,zone:1}];
 for(let z=-50;z<=-20;z++)for(let x=-24;x<=8;x++)L.zoneTemp[L.cell(x,z)]=-.33;
 assert.ok(habitatScore(w,c,dest)>habitatScore(w,c,c)+.7);
 migrationChoice(w,c);w.t+=8;assert.ok(migrationChoice(w,c));assert.ok(w.frontier.routes[c.line].target);
 const x=c.x,z=c.z;for(let i=0;i<200;i++){w.step();if(c.dying!=null)break;}
 assert.ok(Math.hypot(c.x-x,c.z-z)>4);
});
test('large-world broadphase skips invisible flora while preserving every view/shadow batch',async()=>{
 const THREE=await import('three'),{Scenery}=await import('../src/render/scenery.js');
 const w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},families:[],weatherLife:true});
 const s=new Scenery(new THREE.Scene(),new THREE.Scene(),{sheet:128});s.scatter(w);
 assert.equal(typeof s.mightShow,'function');
 const old=s.mightShow.bind(s);
 const metrics=()=>s.batches.map(q=>[q.n,q.m,Array.from(q.a.array.slice(0,q.n*4)),Array.from(q.a2.array.slice(0,q.m*4)),Array.from(q.b.array.slice(0,q.n*4)),Array.from(q.b2.array.slice(0,q.m*4))]);
 for(const [x,z,d] of [[-82,-12,14],[0,0,22],[82,26,32],[0,0,250]]){
  const eye=new THREE.Vector3(x+Math.sin(.6)*d,d*.58,z+Math.cos(.6)*d),aim=new THREE.Vector3(x,1,z),cam=new THREE.PerspectiveCamera(32,1.6,.25,900);
  cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld();const fr=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  s.mightShow=()=>true;s.sync(w,0,aim,d,eye,10,true,fr);const a=metrics();
  s.mightShow=old;s.sync(w,0,aim,d,eye,10,true,fr);assert.deepEqual(metrics(),a);
 }
});
test('closing a camp rail blocks routes and supplies until that exact gate is opened',async()=>{
 const w=make(),{safeTrail}=await import('../src/sim/frontier-life.js');
 assert.ok(w.use('item',-83.5,-2.3,{action:'camp'}).ok);
 assert.ok(w.use('item',-83.5,2.3,{action:'waterpan'}).ok);
 assert.ok(w.use('item',-83.5,0,{action:'fence'}).ok);
 const a=w.props[0],b=w.props[1],rail=w.props[2];assert.equal(safeTrail(w,null,a,b),false);
 assert.equal(w.campRows()[0].reachable,0);
 assert.ok(w.use('item',rail.x,rail.z,{action:'gate'}).ok);
 assert.equal(safeTrail(w,null,a,b),true);assert.equal(w.campRows()[0].reachable,1);
});
test('rain and barrel supply conserve water; dry banks cannot give a drink',async()=>{
 const w=make(),{stepCampWater,drinkAt}=await import('../src/sim/frontier-life.js');
 w.use('item',-85,12,{action:'waterpan'});w.use('item',-81,12,{action:'barrel'});
 const [p,q]=w.props;p.water=0;q.water=.5;stepCampWater(w,1);assert.ok(p.water>0&&q.water<.5);assert.ok(Math.abs(p.water+q.water-.5)<1e-9);
 const prev=p.water;w.weather={kind:'rain',k:1,left:50};stepCampWater(w,1);assert.ok(p.water>prev);
 const [c]=w.arrive('reed',1,[-85,14]);Object.assign(c,{x:-85,z:14,thirst:.8,at:1,goal:{shoreDrink:{x:-85,z:14}}});
 assert.equal(drinkAt(w,c,.1),false);assert.equal(c.thirst,.8);
});
test('regional Pike and Otter wildlife use their actual habitats and stay out of legacy maps',async()=>{
 const THREE=await import('three'),{Wonders}=await import('../src/render/wonders.js');
 const w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},families:[],weatherLife:true});
 const v=new Wonders(new THREE.Scene(),new THREE.Scene());v.reset(w,true);
 for(const [id,region] of [['pika','glacier'],['otter','delta']]){
  const a=v.small.filter(x=>x.k===id),r=w.land.regions.find(q=>q.k===region);assert.equal(a.length,6);
  assert.ok(a.every(x=>Math.hypot(x.x-r.x,x.z-r.z)<r.r*.75));assert.ok(a.every(x=>id==='otter'?w.land.height(x.x,x.z)<-.35:w.land.height(x.x,x.z)>.18));
 }
 v.reset(new World({seed:4243,families:[]}),true);assert.ok(!v.small.some(x=>x.k==='pika'||x.k==='otter'));
});
test('two Moonveil carriers can have real offspring expressing the rare coat',async()=>{
 const {child,express}=await import('../src/sim/genes.js'),{paint}=await import('../src/art/paint.js');
 const r=new Rng(77),a=founder(r,{magic:'none'},{magic:'moon'},0),offspring=Array.from({length:64},()=>express(child(r,a,a,0,true).genome));
 const rare=offspring.find(p=>p.magic==='moon');assert.ok(rare);assert.equal(paint(rare).magic,D.magic.indexOf('moon'));
});
test('new families have real Atlas homes immediately, before their first decisions',()=>{
 const w=make(),[c]=w.arrive('reed',4,[-82,8]);
 const q=w.frontier.routes[c.line];assert.ok(q&&q.trail.length===1);
 assert.ok(Math.hypot(q.trail[0].x-c.x,q.trail[0].z-c.z)<.02);
});
test('Frontier rain spatial query changes the identical plants and soil as a full scan',()=>{
 const o={seed:4243,land:{wide:true,archipelago:true,frontier:true},families:[],weatherLife:true,wild:false};
 const a=new World(o),b=new World(o);a.foodCandidates=()=>a.plants;
 const clouds=[[-90,-12],[-81,-26],[55,82],[82,-23],[5,5]];
 for(const w of [a,b])for(const [x,z] of clouds)w.use('rain',x,z);
 let seen=0;const old=b.foodCandidates.bind(b);b.foodCandidates=(...args)=>{seen++;return old(...args);};
 for(let i=0;i<40;i++){a.step();b.step();}
 assert.ok(seen>0);assert.deepEqual(pack(a),pack(b));
});
test('youngsters learn an edible plant from an actual parent and retain the earned milestone',()=>{
 const w=make(),[mom,dad]=w.arrive('meadow',2,[-80,2]);
 const c=w.make(mom.g,-79.8,2,{mom:mom.id,dad:dad.id,gen:1,line:mom.line,age:40,energy:.72,sex:0});
 Object.assign(mom,{x:-80,z:2,energy:.85,cool:100,sleepy:0,act:'eat'});Object.assign(c,{sleepy:0,cool:100});
 const f=w.plant('bush',-79,2);f.food=5;mom.goal={plant:f};w.index();w.decide(c,false);
 assert.equal(c.goal?.lesson,mom.id);assert.equal(c.goal.plant,f);assert.ok(!w.tree.get(c.id).milestones?.lesson);
 c.at=1;const e=c.energy;w.act(c,false,.61);assert.ok(c.energy>e);assert.ok(w.tree.get(c.id).milestones.lesson);
 const saved=unpack(pack(w));assert.deepEqual(saved.tree.get(c.id).milestones,w.tree.get(c.id).milestones);
});
test('field observation requires continuous camera-visible weather, not a flyby',async()=>{
 const {Sights}=await import('../src/game/sights.js');
 const w=make(),pin={k:'glacier',x:-82,z:0};w.marks=[pin];w.si=3;w.weather={kind:'snow',k:1,left:90};w.land.snowpack.fill(.8);
 let projected=[100,100,0],notes=0;
 const g={mode:'open',w,set:{},save(){},ui:{modal:null,sight(){notes++;}},stage:{cam:{},focus:{x:pin.x,z:pin.z},dist:12,w:320,h:568,t:0,q:{bits:1},screen:()=>projected}};
 const s=Object.create(Sights.prototype);Object.assign(s,{g,wo:{tick(){},now:{}},pins:[pin],hold:{},find(){}});
 s.tick(.4,1);projected=[-20,100,0];s.tick(.5,1);assert.equal(notes,0);assert.ok(!w.frontier.journal.glacier);
 projected=[100,100,0];s.tick(.45,1);g.ui.modal='Atlas';s.tick(.6,0);assert.equal(notes,0);
 g.ui.modal=null;s.tick(.45,1);s.tick(.45,1);assert.ok(w.frontier.journal.glacier);assert.equal(notes,1);
});
test('every regional challenge checks its real condition and cannot be duplicated',async()=>{
 const {recordFrontierObservation}=await import('../src/sim/frontier-life.js'),w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},families:[],weatherLife:true});
 for(const id of ['redmesa','delta','flowerhill','cedar']){
  const p=w.marks.find(m=>m.k===id),k=w.land.cell(p.x,p.z);w.weather={kind:'clear',k:0,left:1e4};w.si=3;w.land.wet[k]=.2;
  assert.equal(recordFrontierObservation(w,id,p.x,p.z),false);
  if(id==='redmesa')w.weather={kind:'heat',k:.8,left:20};
  if(id==='delta'){w.land.wet[k]=.7;w.use('rain',p.x,p.z);}
  if(id==='flowerhill')w.si=0;
  if(id==='cedar')w.land.wet[k]=.74;
  assert.ok(recordFrontierObservation(w,id,p.x,p.z),id+' can be observed in the required conditions');assert.equal(recordFrontierObservation(w,id,p.x,p.z),false);
 }
});
test('a shallow causeway is truly raised land connecting two banks and rejects deep sea',async()=>{
 const w=make(),L=w.land,{safeTrail}=await import('../src/sim/frontier-life.js');
 for(let x=-3;x<=3;x++)for(let z=-10;z<=10;z++)L.h[(z+128)*257+x+128]=-.8;
 const a={x:-5,z:0},b={x:5,z:0};assert.equal(safeTrail(w,null,a,b),false);
 for(const x of [-2,0,2])assert.ok(w.use('causeway',x,0).ok);
 assert.ok(safeTrail(w,null,a,b));
 const copy=unpack(pack(w));assert.ok(safeTrail(copy,null,a,b));assert.ok(copy.land.height(0,0)>.25);
 L.h.fill(-2.5);const before=L.height(0,0);assert.equal(w.use('causeway',0,0).ok,false);assert.equal(L.height(0,0),before);
});
test('camp and hydration choose actual dry connected water stations instead of nearer water across a creek',async()=>{
 const w=make(),L=w.land,{safeTrail,drinkChoice}=await import('../src/sim/frontier-life.js');
 assert.ok(w.use('item',-4,0,{action:'camp'}).ok);
 assert.ok(w.use('item',4,0,{action:'waterpan'}).ok);
 assert.ok(w.use('item',-4,9,{action:'waterpan'}).ok);
 const [camp,remote,local]=w.props;
 for(let j=1;j<256;j++)for(let i=126;i<=130;i++)L.h[j*257+i]=-.8;
 assert.equal(safeTrail(w,null,camp,remote),false);
 assert.equal(w.campRows()[0].reachable,1);
 const [c]=w.arrive('mossback',1,[-4,0]);Object.assign(c,{x:-4,z:0,energy:.94,thirst:.95,next:0});w.index();
 assert.ok(drinkChoice(w,c));assert.equal(c.goal.waterTarget,local);
 for(const x of [-2,0,2])assert.ok(w.use('causeway',x,0).ok);
 assert.ok(safeTrail(w,null,camp,remote));assert.equal(w.campRows()[0].reachable,2);
});
