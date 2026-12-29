// Reproducible, equal-quality visibility and rain queries on the same world.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { Scenery } from '../src/render/scenery.js';
import { pack } from '../src/sim/save.js';

const opts={seed:4243,land:{wide:true,archipelago:true,frontier:true},weatherLife:true,families:[],wild:false};
const w=new World(opts),s=new Scenery(new THREE.Scene(),new THREE.Scene(),{sheet:128});
s.scatter(w);
const views=Array.from({length:12},(_,i)=>{
  const x=Math.cos(i*2.4)*82,z=Math.sin(i*2.4)*82,d=13+i%3*5,eye=new THREE.Vector3(x+Math.sin(.6)*d,d*.58,z+Math.cos(.6)*d),aim=new THREE.Vector3(x,1,z),cam=new THREE.PerspectiveCamera(32,1.6,.25,900);
  cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld();
  return [aim,d,eye,new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))];
});
const broad=s.mightShow.bind(s);
function viewRun(fn,reps){
  s.mightShow=fn;let n=0;const t=performance.now();
  for(let i=0;i<reps;i++){const [aim,d,eye,fr]=views[i%views.length];s.sync(w,0,aim,d,eye,10,true,fr);for(const b of s.batches)n+=b.n+b.m;}
  return {ms:performance.now()-t,n};
}
viewRun(()=>true,30);viewRun(broad,30);
const old=[],fast=[],med=rows=>rows.map(x=>x.ms).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
for(let i=0;i<7;i++){old.push(viewRun(()=>true,240));fast.push(viewRun(broad,240));assert.equal(old[i].n,fast[i].n);}
console.log({kind:'flora',views:240,instances:old[0].n,beforeMs:med(old),afterMs:med(fast)});

function rainRun(useIndex){
  const w=new World(opts);
  if(!useIndex)w.foodCandidates=()=>w.plants;
  for(let i=0;i<24;i++){
    const p=w.plants[Math.floor(i*w.plants.length/24)];
    w.use('rain',p.x,p.z);
  }
  const clouds=w.clouds.length;
  const t=performance.now();
  for(let i=0;i<240;i++){if(i%50===0)for(const q of w.clouds)q.left=9;w.step();}
  return {ms:performance.now()-t,state:JSON.stringify(pack(w)),clouds};
}
rainRun(false);rainRun(true);const scan=[],indexed=[];
for(let i=0;i<5;i++){
  const a=rainRun(false),b=rainRun(true);assert.equal(a.state,b.state);
  scan.push({ms:a.ms,clouds:a.clouds});indexed.push({ms:b.ms,clouds:b.clouds});
}
console.log({kind:'rain',ticks:240,clouds:scan[0].clouds,identicalSave:true,beforeMs:med(scan),afterMs:med(indexed)});
