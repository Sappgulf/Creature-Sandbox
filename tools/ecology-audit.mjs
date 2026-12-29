// Long deterministic unattended Frontier ecology audit; [seeds] [seconds]
// [optional baseline world module path] [optional calendar pace]. No debug interventions.
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const seeds=(process.argv[2]??'1,63,4243,9999').split(',').map(Number),seconds=+(process.argv[3]??1080),path=process.argv[4],pace=process.argv[5];
const {World}=await import(path?pathToFileURL(resolve(path)).href:'../src/sim/world.js');
const families=[['meadow',8],['stilt',7],['frost',7],['reed',7],['mossback',6],['cliffhorn',6],['hunter',3]];
for(const seed of seeds){
 const w=new World({seed,land:{wide:true,archipelago:true,frontier:true},weatherLife:true,families,wild:true});w.socialPlay=true;if(pace)w.setCalendarPace(pace);
 const start=performance.now(),cause={},litters={},seasons=[],history=[],related={parent:0,sibling:0,grandparent:0,mixedDiet:0};let pairs=0,first=null,peak=0,peakReserved=0,maxYoung=0,capSeconds=0,low=Infinity,highThirst=0,thirstSamples=0,hungerSum=0,foodSum=0,samples=0,oldSeason=w.si,oldYear=w.year,priorBorn=0,priorDead=0,lastSample=0,springDrinks=0,bankDrinks=0,panDrinks=0,nearSpring=0;
 const stat=()=>{const a=w.creatures.filter(c=>c.dying==null),n=a.length,h=a.filter(c=>c.p.hunter).length,y=a.filter(c=>c.age<66).length,preg=a.reduce((n,c)=>n+(c.preg?.kids.length??0),0),thirst=a.filter(c=>c.thirst>.7).length,hungry=a.filter(c=>c.energy<.4).length,food=w.plants.filter(p=>p.food>1&&p.kind!=='fall').length;return {n,h,y,preg,thirst,hungry,food,gen:w.count.gen};};
 while(w.t<seconds){
  w.step();
  for(const e of w.events){
   if(e.type==='death')cause[e.cause]=(cause[e.cause]??0)+1;
   if(e.type==='birth'){const n=e.kids.length;litters[n]=(litters[n]??0)+1;first??=+w.t.toFixed(1);}
   if(e.type==='pair'){pairs++;const a=w.byId.get(e.id),b=w.byId.get(e.dad);if(a&&b){if(a.mom===b.id||a.dad===b.id||b.mom===a.id||b.dad===a.id)related.parent++;if(a.mom&&a.mom===b.mom||a.dad&&a.dad===b.dad)related.sibling++;const grandparents=c=>[c.mom,c.dad].flatMap(id=>{const r=w.tree.get(id);return r?[r.mom,r.dad].filter(Boolean):[];});if(grandparents(a).includes(b.id)||grandparents(b).includes(a.id))related.grandparent++;if(a.p.hunter!==b.p.hunter)related.mixedDiet++;}}
  }w.events.length=0;
  if(w.tick%10===0){const a=stat();peak=Math.max(peak,a.n);peakReserved=Math.max(peakReserved,w.creatures.length+a.preg);maxYoung=Math.max(maxYoung,a.y);low=Math.min(low,a.n);if(a.n+a.preg>=175)capSeconds++;if(a.n){const live=w.creatures.filter(c=>c.dying==null);springDrinks+=live.filter(c=>c.act==='drink'&&c.goal?.spring).length;bankDrinks+=live.filter(c=>c.act==='drink'&&c.goal?.shoreDrink).length;panDrinks+=live.filter(c=>c.act==='drink'&&c.goal?.pan).length;nearSpring+=live.filter(c=>(w.frontier?.springs??[]).some(s=>(s.x-c.x)**2+(s.z-c.z)**2<19**2)).length/a.n;highThirst+=a.thirst/a.n;hungerSum+=a.hungry/a.n;thirstSamples++;}foodSum+=a.food;samples++;}
  if(w.si!==oldSeason||w.year!==oldYear){seasons.push({year:oldYear+1,season:oldSeason,born:w.count.born-priorBorn,died:w.count.died-priorDead,t:+w.t.toFixed(1),...stat()});oldSeason=w.si;oldYear=w.year;priorBorn=w.count.born;priorDead=w.count.died;}
  if(w.t-lastSample>=90){lastSample=w.t;history.push([Math.round(w.t),stat().n,w.count.born,w.count.gen]);}
 }
 console.log(JSON.stringify({seed,seconds,first,peak,low,peakReserved,capSeconds,maxYoung,born:w.count.born,died:w.count.died,pairs,litters,related,cause,gen:w.count.gen,final:stat(),springDrinks,bankDrinks,panDrinks,meanNearSpring:+(nearSpring/Math.max(1,thirstSamples)).toFixed(3),meanThirst:+(highThirst/Math.max(1,thirstSamples)).toFixed(3),meanHungry:+(hungerSum/Math.max(1,thirstSamples)).toFixed(3),meanAvailableFood:Math.round(foodSum/Math.max(1,samples)),seasons,history,msPerTick:+((performance.now()-start)/w.tick).toFixed(3)}));
}
