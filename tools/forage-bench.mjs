import { World } from '../src/sim/world.js';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
function trial(indexed) {
  const w=new World({seed:4243,land:{wide:true,archipelago:true},families:[],wild:false,weatherLife:true});
  const kits=['meadow','stilt','frost','dune','reed','aster','briar'];
  for(let i=0;i<100;i++){const x=(i%10)*10-45,z=Math.floor(i/10)*10-45; const [c]=w.arrive(kits[i%kits.length],1,[x,z]);c.energy=.54;}
  const actual=w.foodCandidates.bind(w);let scans=0;
  w.foodCandidates=(c,R)=>{const p=indexed?actual(c,R):w.plants;scans+=p.length;return p;}
  const rounds=150;let checksum=0;
  const t=performance.now();
  for(let l=0;l<rounds;l++)for(const c of w.creatures) {w.seekFood(c);checksum=(checksum*31+(c.goal?.plant?.id??0))>>>0;}
  return {ms:performance.now()-t,scans,checksum,rng:w.rng.s};
}
for(let i=0;i<2;i++){trial(false);trial(true);}
const a=[],b=[];
for(let i=0;i<5;i++){const x=trial(i%2===0),y=trial(i%2!==0);const [scan,grid]=i%2===0?[y,x]:[x,y];assert.equal(scan.checksum,grid.checksum);assert.equal(scan.rng,grid.rng);a.push(scan.ms);b.push(grid.ms);console.log({full:scan,index:grid});}
const median=a=>a.sort((x,y)=>x-y)[2];console.log({fullMedian:median(a),indexMedian:median(b)});
