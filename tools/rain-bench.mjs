import * as THREE from 'three';
import {performance} from 'node:perf_hooks';
import {World} from '../src/sim/world.js';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Wonders as After} from '../src/render/wonders.js';
if(!process.argv[2])throw new Error('Usage: node tools/rain-bench.mjs <baseline-src-directory>');
const {Wonders:Before}=await import(pathToFileURL(resolve(process.argv[2],'render/wonders.js')));
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
function trial(C){
 const w=new World({seed:4243,weatherLife:true,bare:true,families:[],wild:false});
 w.weather={kind:'clear',k:0,left:999};w.si=3;w.night=0;w.marks=[];
 for(const [x,z] of [[0,0],[-9,0],[9,0],[0,-9],[0,9],[-9,-9]])w.use('rain',x,z);
 const v=new C(new THREE.Scene(),new THREE.Scene());v.reset(w);v.small=[];
 const cam=new THREE.PerspectiveCamera(32,1.6,.25,900),focus=new THREE.Vector3(0,1,0);cam.position.set(0,12,20);cam.lookAt(focus);
 let rng=31;const random=Math.random;Math.random=()=>((rng=rng*16807%2147483647)/2147483647);
 try{
  const N=360,ms=[],counts=[];let t=performance.now(),bytes=0;
  for(let i=0;i<N;i++){for(const c of w.clouds)c.left=8.75-i/60;const q=performance.now();v.tick(1/60,1,cam,focus,20,i/60,false,false);ms.push(performance.now()-q);counts.push(v.parts.length);}
  return {ms:performance.now()-t,p50:median(ms),particles:counts.reduce((a,b)=>a+b,0)/N,peak:Math.max(...counts),visiblePoints:v.localRain?.counts?.points??0,rebuilds:v.localRain?.revision??0};
 }finally{Math.random=random;}
}
for(let i=0;i<2;i++){trial(Before);trial(After);}
const a=[],b=[];
for(let i=0;i<7;i++){const q=trial(i%2?After:Before),r=trial(i%2?Before:After),[x,y]=i%2?[r,q]:[q,r];a.push(x.ms);b.push(y.ms);console.log({before:x,after:y});}
console.log({beforeMedian:median(a),afterMedian:median(b)});
