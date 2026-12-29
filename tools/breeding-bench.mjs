// Same 180 genomes, comparison order and threshold; no quality changes.
import assert from 'node:assert/strict';
import {World} from '../src/sim/world.js';
import {apart,apartBelow,KIN} from '../src/sim/genes.js';
const w=new World({seed:4243,land:{wide:true,archipelago:true,frontier:true},weatherLife:true,families:[],wild:false,bare:true});
for(const k of ['meadow','stilt','frost','dune','reed','mossback','cliffhorn','hunter'])w.arrive(k,k==='hunter'?19:23,[0,0]);
const a=w.creatures.map(c=>c.g),limit=KIN*.82;
function run(fn,count){let same=0,hash=0;const t=performance.now();for(let pass=0;pass<count;pass++)for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(fn(a[i],a[j],limit)){same++;hash=(hash*33+i*191+j)>>>0;}
 return {ms:performance.now()-t,same,hash};}
const ref=(a,b,l)=>apart(a,b)<l;run(ref,5);run(apartBelow,5);
const prev=[],next=[];for(let i=0;i<9;i++){const x=run(i%2?apartBelow:ref,40),y=run(i%2?ref:apartBelow,40);const old=i%2?y:x,cur=i%2?x:y;assert.equal(old.hash,cur.hash);assert.equal(old.same,cur.same);prev.push(old);next.push(cur);}
const med=rows=>rows.map(r=>r.ms).sort((a,b)=>a-b)[4];
console.log(JSON.stringify({genomes:a.length,pairChecks:40*a.length*(a.length-1)/2,compatible:prev[0].same,checksum:prev[0].hash,beforeMs:med(prev),afterMs:med(next)}));
