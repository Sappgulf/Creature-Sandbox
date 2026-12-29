import {clamp} from '../core/math.js';
export const FRONTIER_LIFE=550;
export const BIRTH_RECOVERY=60;
const parents=c=>[c?.mom??0,c?.dad??0].filter(Boolean);
// Parent, offspring, siblings/half siblings and grandparent/descendant
// never pair. Cousins are less preferred, not an extinction switch.
export function relatedness(w,a,b){
  const ap=parents(a),bp=parents(b);
  if(ap.includes(b.id)||bp.includes(a.id)||ap.some(x=>bp.includes(x)))return 1;
  const ag=ap.flatMap(x=>parents(w.tree.get(x))),bg=bp.flatMap(x=>parents(w.tree.get(x)));
  if(ag.includes(b.id)||bg.includes(a.id))return 1;
  return ag.some(x=>bg.includes(x))||ag.some(x=>bp.includes(x))||bg.some(x=>ap.includes(x)) ? .5 : 0;
}
export function fertilePartner(w,a,b){
  return a!==b&&a.sex!==b.sex&&a.p.hunter===b.p.hunter&&a.dying==null&&b.dying==null&&!a.held&&!b.held&&relatedness(w,a,b)<1;
}
export function readyToCourt(w,c,ongoing=false){
  // Thirst is a soft need: the chronically thirsty can still survive and
  // reproduce in good conditions, but extreme heat/thirst and exhaustion matter.
  return c.age>=66&&c.age<c.life*.86&&!c.preg&&c.cool<=0&&c.dying==null&&!c.held&&
    c.energy>=(ongoing?(c.sex===0?.54:.46):(c.sex===0?.65:.55))&&c.hp>=(ongoing?.55:.65)&&c.sleepy<(ongoing?.88:.78)&&c.fear<.23&&
    Math.max(c.cold??0,c.hot??0)<(ongoing?.48:.36)&&!(c.thirst>.87&&(c.hot??0)>.16);
}
export function breedingPressure(w,c){
  const full=w.creatures.length+w.due;if(c.p.hunter)return 0;
  // A soft island-wide reserve and locally crowded grazing grounds delay
  // courtship rather than changing births, killing animals or forcing a target.
  let local=0;w.around(c.x,c.z,12,o=>{if(o.dying==null&&!o.p.hunter)local++;});
  return Math.max(clamp((full-88)/78),clamp((local-22)/34)*.60);
}
export function frontierLitter(w,f,m){
  const r=w.rng,hunter=f.p.hunter;
  const comfortable=f.hp>.85&&f.energy>.78&&Math.max(f.cold??0,f.hot??0)<.17;
  const twins=(hunter?.22:.43)+(comfortable?.06:0)+(w.si===0?.04:0);
  const third=!hunter&&comfortable&&w.si===0&&w.creatures.length<75?.035:0;
  const n=1+(r.chance(twins)?1:0)+(r.chance(third)?1:0);
  return {n,gestation:16+5*f.p.size,mother:Math.max(76,82-f.p.size*5)/Math.max(.65,w.fertile),father:38/Math.max(.65,w.fertile)};
}
// Big-eyed hunters can spend evenings hunting, while still needing real rest.
const eyes=c=>clamp(c.p.eyes??.5);
export const nightSleepRate=(c,night)=>.0065+.02*night*(c.p.hunter?.3+.18*(1-eyes(c)):1-.25*eyes(c));
export const nightSleepAt=c=>c.p.hunter?.62+.19*eyes(c):.28+.12*eyes(c);
export const nightVision=(c,night)=>1-night*(.32-.23*eyes(c));
