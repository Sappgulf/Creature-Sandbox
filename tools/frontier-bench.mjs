// Measure the exact same visible scatter set with and without indexing.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { Scenery } from '../src/render/scenery.js';

const w = new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},families:[],weatherLife:true});
const s = new Scenery(new THREE.Scene(), new THREE.Scene(), {sheet:128});
s.scatter(w);
const queries = Array.from({length:256}, (_,i) => [Math.sin(i*2.4)*100, Math.cos(i*3.7)*100, 22+(i%6)*3]);
function brute(x,z,R) {
  const out=[];
  for(let i=0;i<s.bits.length;i++){const b=s.bits[i];if(Math.abs(b[1]-x)<=R&&Math.abs(b[2]-z)<=R)out.push(i);}
  return out;
}
const indexed = (...q) => s.bitCandidates(...q);
for(const q of queries) assert.deepEqual(indexed(...q),brute(...q));
for(const fn of [brute,indexed]) for(let i=0;i<2000;i++)fn(...queries[i%256]);
function run(fn){
  let n=0;const t=performance.now();
  for(let i=0;i<10000;i++)n+=fn(...queries[i%256]).length;
  return {ms:performance.now()-t,n};
}
const raw=[],fast=[];
for(let i=0;i<7;i++){raw.push(run(brute));fast.push(run(indexed));assert.equal(raw[i].n,fast[i].n);}
const med=a=>a.map(x=>x.ms).sort((a,b)=>a-b)[3];
console.log({decorations:s.bits.length,queries:10000,selected:fast[0].n,fullScanMs:med(raw),indexedMs:med(fast),speedup:med(raw)/med(fast)});
