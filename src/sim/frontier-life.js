// The large island's living-world layer. Pure simulation; no UI or random calls.
import {clamp} from '../core/math.js';
import {D,DK,Q} from './genes.js';
import {blocked,nearest,viaGate} from './items.js';
import {readSprings,springActive,springRadius,springFlow} from './springs.js';
import {novelPreference,safeForagePath,NOVEL_FOOD} from './weather.js';

export const ADULT=66, ROUTE_LIMIT=32;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const cleanName=s=>typeof s==='string'?s.trim().replace(/\s+/g,' ').slice(0,28):'';
const cleanLabel=s=>typeof s==='string'?s.trim().replace(/\s+/g,' ').slice(0,48):'';
const coord=(p,L)=>p&&[p.x,p.z].every(Number.isFinite)&&Math.max(Math.abs(p.x),Math.abs(p.z))<=L.bound;
const rounded=p=>({x:Math.round(p.x*100)/100,z:Math.round(p.z*100)/100});
const routeBase=(c,w)=>({line:c.line,leader:c.id,home:rounded(c),target:null,label:'Foraging grounds',phase:'local',path:[],trail:[],memory:[],next:w.t+6,arrived:0});
export const newFrontier=()=>({v:1,routes:{},journal:{},nextPlan:0});

export const FIELD_NOTES=[
 {id:'glacier',title:'Winter at the glacier',hint:'Visit the glacier gate during snow or deep settled snow.',text:'Snow gathers against the blue pillars. Thick coats thrive on the ridge.'},
 {id:'redmesa',title:'Heat on Sunscar',hint:'Visit Sunstone pillars during a real heatwave.',text:'The red stone stores the sun’s heat; lean, light-coated grazers fare better here.'},
 {id:'delta',title:'Life after rain',hint:'Visit the reed shrine while rain falls and the soil is wet.',text:'Rain wets the banks and riverside food recovers.'},
 {id:'flowerhill',title:'Spring abundance',hint:'Visit the blossom circle in spring when nearby food is ripe.',text:'The meadow wakes first. New shoots feed growing families.'},
 {id:'cedar',title:'Damp woodland harvest',hint:'Visit the hollow cedar when the woodland soil is moist and morels are growing.',text:'Gold-brown morels thrive in the cool, damp forest. Long snouts find them first.'},
 {id:'migration',title:'A new home',hint:'Let a family complete a seasonal migration.',text:'A family remembered better ground and reached it safely.'},
 {id:'water',title:'A welcome drink',hint:'Place a water pan and let an animal drink from it.',text:'A real water station refreshed a thirsty animal.'},
];
const NOTES=new Set(FIELD_NOTES.map(n=>n.id));
export function readFrontier(data,L){
 const result=newFrontier();if(!data||data.v!==1)return result;
 const springs=readSprings(data.springs,L);if(springs)result.springs=springs;
 for(const [id,q] of Object.entries(data.routes??{}).slice(0,ROUTE_LIMIT)){
  const line=Number(id);if(!Number.isSafeInteger(line)||line<=0||!q||!coord(q.home,L))continue;
  const points=a=>Array.isArray(a)?a.filter(p=>coord(p,L)).slice(0,96).map(rounded):[];
  const target=coord(q.target,L)?rounded(q.target):null,path=points(q.path),phase=q.phase==='travel'&&target&&path.length?'travel':q.phase==='arrived'?'arrived':'local';
  result.routes[line]={line,leader:Number.isSafeInteger(q.leader)?q.leader:0,home:rounded(q.home),target,label:cleanLabel(q.label)||'Foraging grounds',phase,path:phase==='travel'?path:[],trail:points(q.trail).slice(-24),memory:points(q.memory).slice(-5),next:Number.isFinite(q.next)?Math.max(0,q.next):0,arrived:Number.isFinite(q.arrived)?Math.max(0,q.arrived):0};
 }
 for(const [id,n] of Object.entries(data.journal??{}))if(NOTES.has(id)&&n&&Number.isFinite(n.t)&&n.t>=0&&coord(n,L)){
  result.journal[id]={t:n.t,...rounded(n)};
 }
 return result;
}

function note(w,id,p){
 if(!w.frontier||w.frontier.journal[id]||!NOTES.has(id)||!coord(p,w.land))return false;
 w.frontier.journal[id]={t:Math.round(w.t*10)/10,...rounded(p)};return true;
}
export function recordFrontierObservation(w,id,x,z){
 if(!w.frontier||w.frontier.journal[id])return false;
 const m=w.marks.find(q=>q.k===id&&sq(q,{x,z})<25);if(!m)return false;
 const L=w.land,k=L.cell(m.x,m.z),weather=w.weather,food=p=>p.age>=1&&p.food>=1&&sq(p,m)<22**2;
 const rain=weather.kind==='rain'&&weather.k>.25||w.clouds.some(c=>sq(c,m)<c.r*c.r);
 const eligible=id==='glacier'?(w.si===3||weather.kind==='snow')&&L.snowpack[k]>.40:
  id==='redmesa'?weather.kind==='heat'&&weather.k>.3&&w.ambient(m.x,m.z)>.12:
  id==='delta'?rain&&L.wet[k]>.56:
  id==='flowerhill'?w.si===0&&w.plants.some(food):
  id==='cedar'?L.wet[k]>.48&&w.plants.some(p=>p.kind==='morel'&&food(p)):false;
 return !!eligible&&note(w,id,m);
}

export function campRows(w){
 if(!w.frontier)return [];
 const L=w.land,rows=[];
 for(const p of w.props.filter(p=>p.k==='camp')){
  const local=w.props.filter(q=>sq(p,q)<=12**2&&L.height(q.x,q.z)>.16),alive=w.creatures.filter(c=>c.dying==null&&sq(p,c)<=12**2);
  const foods=local.filter(q=>q.k==='bowl'||q.k==='trough'),water=local.filter(q=>q.k==='waterpan'),shelter=local.filter(q=>q.k==='cottage'||q.k==='shade'||q.k==='bed');
  // A station beyond a closed rail is not counted as reachable unless
  // an actual nearby open gate connects its side to the camp anchor.
  const dry=(a,b)=>safeTrail(w,null,a,b);
  const reachable=q=>{if(dry(p,q))return true;const key=q.k==='trough'?'bowl':q.k;return !!viaGate({...w,yard:{...w.yard,[key]:[q]}},p,key,14,dry);};
  rows.push({id:p.id,name:p.name??'Camp '+p.id,x:p.x,z:p.z,flooded:L.height(p.x,p.z)<.16,animals:alive.length,thirsty:alive.filter(c=>(c.thirst??0)>.6).length,
    food:foods.reduce((n,q)=>n+(q.food??0),0),foodMax:foods.reduce((n,q)=>n+(q.k==='trough'?3:1),0),
    water:water.reduce((n,q)=>n+(q.water??0),0),waterMax:water.length,
    shelter:shelter.length,rails:local.filter(q=>q.k==='fence').length,gates:local.filter(q=>q.k==='gate').length,
    reachable:foods.filter(reachable).length+water.filter(reachable).length,stations:foods.length+water.length});
 }
 return rows;
}
export function renameCamp(w,id,name){
 const p=w.props.find(p=>p.id===id&&p.k==='camp'),q=cleanName(name);
 if(!p||!q||!w.frontier)return false;p.name=q;return true;
}
export function stepCampWater(w,dt){
 if(!w.frontier||!w.yard.waterpan?.length)return;
 for(const p of w.yard.waterpan){
  let water=clamp(p.water??0),rain=w.weather.kind==='rain'?w.weather.k:0;
  if(w.clouds.some(c=>sq(c,p)<c.r*c.r))rain=Math.max(rain,.8);
  water=clamp(water+rain*.055*dt);
  if(water<.98){
   const q=w.yard.barrel.find(q=>q.water>0&&sq(q,p)<36&&w.land.height(q.x,q.z)>.16&&!blocked(w.yard,p,q));
   if(q){const n=Math.min(q.water,(1-water),.065*dt);q.water-=n;water+=n;}
  }
  p.water=water;
 }
}
export function hydration(w,c,dt,weather){
 if(!w.frontier)return;
 const wet=w.land.wet[w.land.cell(c.x,c.z)],rain=weather?weather.kind==='rain':w.weather.kind==='rain'||w.clouds.some(q=>sq(c,q)<q.r*q.r);
 // Hydration is a soft care need, not a new lethal timer. Damp forage and
 // rain keep remote grazing herds viable without player-built stations.
 const foraging=['graze','eat','reach','dig','nurse'].includes(c.act);
 const change=.0036*(1+Math.max(0,c.hot??0)*1.5)-.005*(rain?1:0)-(foraging?wet*.014:0);
 c.thirst=clamp((c.thirst??.18)+change*dt);
}
function freshBank(w,p){
 const L=w.land,h=L.height(p.x,p.z),region=L.regionAt(p.x,p.z);
 if(h<.16||h>.65)return false;
 if(!(dist(p,{x:L.lake[0],z:L.lake[1]})<L.lake[2]+3||region?.k==='glacier'||region?.k==='delta'))return false;
 for(let j=0;j<8;j++){const h=L.height(p.x+Math.cos(j*Math.PI/4)*.8,p.z+Math.sin(j*Math.PI/4)*.8);if(h<0&&h>-.95)return true;}
 return false;
}
function shoreWater(w,c){
 const here={x:c.x,z:c.z};let best=null,d=Infinity;
 for(let i=0;i<36;i++){
  const a=i*2.399963,r=1.4+(i%7)*1.25,at={x:c.x+Math.cos(a)*r,z:c.z+Math.sin(a)*r};
  if(r<d&&freshBank(w,at)&&safeTrail(w,c,here,at)){best=at;d=r;}
 }
 return best;
}
function waterApproach(w,c,p,radius=.9){
 if((c.goal?.waterTarget===p||c.goal?.springTarget===p&&!c.goal.springRoute)&&c.goal.panX===p.x&&c.goal.panZ===p.z&&safeTrail(w,c,c,c.goal))return {x:c.goal.x,z:c.goal.z};
 let best={x:p.x,z:p.z},score=Infinity;
 const others=[];w.around(p.x,p.z,3,q=>{if(q!==c&&!q.held&&q.dying==null)others.push(q);});
 for(let j=0;j<8;j++){
  const a=j*Math.PI/4+(c.id%3)*.07,q={x:p.x+Math.sin(a)*radius,z:p.z+Math.cos(a)*radius};
  if(!safeTrail(w,c,c,q))continue;
  let n=dist(c,q);
  for(const o of others){const oGoal=o.goal?.waterTarget===p||o.goal?.springTarget===p?o.goal:o;const d=sq(q,oGoal);if(d<1.2)n+=(1.2-d)*4;}
  if(n<score){score=n;best=q;}
 }
 return best;
}
function seepRoute(w,c){
 const old=c.waterPlan,valid=old&&springActive(w,old.source)&&old.version===w.land.version&&old.yard===w.yard;
 if(!valid)c.waterPlan=null;
 let plan=c.waterPlan;
 if(!plan&&c.thirst>.73&&c.energy>.67&&(c.springRetry??0)<=w.t&&(w.nextWaterPlan??0)<=w.t){
  c.springRetry=w.t+7;w.nextWaterPlan=w.t+.45;
  const options=(w.frontier.springs??[]).filter(q=>springActive(w,q)&&sq(c,q)<32**2).sort((a,b)=>sq(c,a)-sq(c,b)).slice(0,2);
  for(const source of options){const path=planTrail(w,c,source);if(path?.length){plan=c.waterPlan={source,path,version:w.land.version,yard:w.yard};break;}}
 }
 if(!plan)return false;
 while(plan.path.length>1&&sq(c,plan.path[0])<.85**2)plan.path.shift();
 let best=-1;for(let i=0;i<plan.path.length;i++)if(sq(c,plan.path[i])<15**2&&safeTrail(w,c,c,plan.path[i]))best=i;
 if(best<0){c.waterPlan=null;return false;}
 if(best)plan.path.splice(0,best);
 const at=plan.path[0],s=plan.source;
 w.go(c,'walk',{...at,near:.48,springRoute:s.id,springTarget:s,_yard:w.yard,_landVersion:w.land.version},'following a dry route to '+s.name);return true;
}
export function drinkChoice(w,c){
 if(!w.frontier||(c.thirst??0)<(c.act==='drink'?.19:.58)||c.energy<(c.act==='drink'?.28:.54)||c.swim)return false;
 const dry=(a,b)=>safeTrail(w,c,a,b),p=nearest(w,'waterpan',c,11,dry);
 if(p&&p.water>.016){
  const close=sq(c,p)<1.1,point=close?null:waterApproach(w,c,p);
  w.go(c,close?'drink':'walk',close?{pan:p}:{...point,near:.22,waterTarget:p,panX:p.x,panZ:p.z},close?'drinking at the water pan':'seeking the water pan');return true;
 }
 const gate=viaGate(w,c,'waterpan',14,dry);
 if(gate&&safeTrail(w,c,c,gate)){w.go(c,'walk',gate,'going through the gate for water');return true;}
 let spring=null,sd=19**2;
 for(const q of w.frontier.springs??[]){const d=sq(q,c);if(d<sd&&springActive(w,q)&&dry(c,q)){sd=d;spring=q;}}
 if(spring){c.waterPlan=null;const radius=springRadius(spring),close=sd<(radius+.24)**2,point=close?null:waterApproach(w,c,spring,radius);
   w.go(c,close?'drink':'walk',close?{spring}:{...point,near:.25,springTarget:spring,panX:spring.x,panZ:spring.z,_yard:w.yard,_landVersion:w.land.version},close?'drinking at '+spring.name:'heading to '+spring.name);return true;}
 if(seepRoute(w,c))return true;
 if(c.thirst>.68&&(c.waterRetry??0)<=w.t){
  const p=shoreWater(w,c);
  if(p){w.go(c,sq(c,p)<.6?'drink':'walk',sq(c,p)<.6?{shoreDrink:p}:{...p,near:.45},sq(c,p)<.6?'drinking at the bank':'heading to fresh water');return true;}c.waterRetry=w.t+4;
 }
 return false;
}
export function drinkAt(w,c,dt){
 const g=c.goal,p=g?.pan,spring=g?.spring;
 if(p&&(!w.yard.waterpan.includes(p)||p.water<=0||sq(p,c)>1.7||blocked(w.yard,c,p))||!p&&!spring&&!g?.shoreDrink||spring&&(!springActive(w,spring)||!safeTrail(w,c,c,spring)||sq(c,spring)>(springRadius(spring)+.60)**2)||
    g?.shoreDrink&&(!freshBank(w,g.shoreDrink)||!safeTrail(w,c,c,g.shoreDrink)||sq(c,g.shoreDrink)>1.2)){
  w.go(c,'idle',null);c.next=0;return false;
 }
 const at=p??spring??g.shoreDrink;w.face(c,at.x,at.z,5);
 if(c.at>.35){
  const amount=Math.min(c.thirst??0,(spring?springFlow(w,spring):.14)*dt,p?p.water*2:Infinity);
  if(p)p.water=Math.max(0,p.water-amount*.5);
  c.thirst=Math.max(0,(c.thirst??0)-amount);
  if(p&&amount>0)note(w,'water',p);
 }
 if(c.thirst<.18)c.next=0;
 return true;
}

export function trailSpeed(w,x,z){
 const grid=w.yard.trailGrid;if(!grid?.size||w.land.height(x,z)<.16)return 1;
 const ix=Math.floor(x/4),iz=Math.floor(z/4);
 for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++)for(const p of grid.get(i*128+j)??[]){
  if((p.x-x)**2+(p.z-z)**2<1.5**2&&w.land.height(p.x,p.z)>.16)return 1.12;
 }
 return 1;
}

// Each edge is dry at metre scale and respects existing rail geometry.
// The coarse route is only a plan; every movement waypoint is revalidated.
export function safeTrail(w,c,a,b){
 if(!coord(a,w.land)||!coord(b,w.land)||blocked(w.yard,a,b))return false;
 const L=w.land,n=Math.max(1,Math.ceil(dist(a,b)/.9));let last=L.height(a.x,a.z);if(last<.12)return false;
 for(let i=1;i<=n;i++){
  const t=i/n,h=L.height(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);
  if(h<.12||Math.abs(h-last)>1.35)return false;last=h;
 }
 return true;
}
class Heap{
 constructor(){this.a=[];}
 push(i,f){const a=this.a,e={i,f};let n=a.length;a.push(e);while(n){const p=(n-1)>>1;if(a[p].f<=f)break;a[n]=a[p];n=p;}a[n]=e;}
 pop(){const a=this.a,q=a[0],e=a.pop();if(a.length){let n=0;while(n*2+1<a.length){let p=n*2+1;if(p+1<a.length&&a[p+1].f<a[p].f)p++;if(a[p].f>=e.f)break;a[n]=a[p];n=p;}a[n]=e;}return q;}
}
export function planTrail(w,c,to){
 const L=w.land;if(!coord(to,L)||L.height(to.x,to.z)<.15)return null;
 if(safeTrail(w,c,c,to)&&dist(c,to)<=9)return [rounded(to)];
 const STEP=4,N=L.size/STEP+1,H=L.half,key=(i,j)=>j*N+i,point=k=>({x:(k%N)*STEP-H,z:Math.floor(k/N)*STEP-H});
 const nearestNode=p=>{let best=-1,bd=Infinity;const x=Math.round((p.x+H)/STEP),z=Math.round((p.z+H)/STEP);for(let j=z-2;j<=z+2;j++)for(let i=x-2;i<=x+2;i++){
  if(i<1||j<1||i>=N-1||j>=N-1)continue;const k=key(i,j),q=point(k),d=sq(p,q);if(d<bd&&safeTrail(w,c,p,q)){bd=d;best=k;}
 }return best;};
 const start=nearestNode(c),end=nearestNode(to);if(start<0||end<0)return null;
 const g=new Float32Array(N*N).fill(Infinity),from=new Int32Array(N*N).fill(-1),done=new Uint8Array(N*N),heap=new Heap();
 const target=point(end);g[start]=0;heap.push(start,dist(point(start),target));
 let count=0;while(heap.a.length&&count<1200){
  const {i:k}=heap.pop();if(done[k])continue;done[k]=1;count++;if(k===end)break;
  const p=point(k),x=k%N,z=Math.floor(k/N);
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){if(!i&&!j||x+i<1||z+j<1||x+i>=N-1||z+j>=N-1)continue;const next=key(x+i,z+j);if(done[next])continue;
   const q=point(next);if(!safeTrail(w,c,p,q))continue;
   const cost=g[k]+Math.hypot(i,j)*STEP/trailSpeed(w,q.x,q.z);
   if(cost<g[next]){g[next]=cost;from[next]=k;heap.push(next,cost+dist(q,target)/1.12);}
  }
 }
 if(!done[end])return null;
 const raw=[rounded(to)];for(let k=end;k>=0;k=from[k]){raw.push(point(k));if(k===start)break;}raw.reverse();
 const out=[];let at=c;
 for(let i=0;i<raw.length;){let j=i;while(j+1<raw.length&&dist(at,raw[j+1])<=9&&safeTrail(w,c,at,raw[j+1]))j++;
  if(dist(at,raw[j])>.25){out.push(raw[j]);at=raw[j];}i=j+1;
 }
 return out.length?out:null;
}
function route(w,c){
 let r=w.frontier.routes[c.line];
 if(!r&&Object.keys(w.frontier.routes).length<ROUTE_LIMIT)r=w.frontier.routes[c.line]=routeBase(c,w);
 return r;
}
export function recordMigrationTrail(w,c){
 if(!w.frontier||c.p.hunter||c.held||c.dying!=null)return;
 const r=route(w,c);if(!r||r.leader!==c.id)return;
 if(!r.trail.length||dist(r.trail.at(-1),c)>4){r.trail.push(rounded(c));if(r.trail.length>24)r.trail.shift();}
 if(c.energy>.62&&(c.hot??0)<.12&&(c.cold??0)<.12&&(!r.memory.length||dist(r.memory.at(-1),c)>14)){
  r.memory.push(rounded(c));if(r.memory.length>5)r.memory.shift();r.home=rounded(c);
 }
}
export function startMigration(w,c,to,label='new grazing ground'){
 if(!w.frontier||c.p.hunter||c.age<ADULT||dist(c,to)<8)return false;
 const r=route(w,c);if(!r)return false;
 const path=planTrail(w,c,to);if(!path?.length)return false;
 Object.assign(r,{leader:c.id,target:rounded(to),label:cleanLabel(label),phase:'travel',path,next:w.t+40,arrived:0});
 recordMigrationTrail(w,c);return true;
}
export function habitatScore(w,c,p){
 const L=w.land;if(L.height(p.x,p.z)<.18||L.height(p.x,p.z)>7.2)return -Infinity;
 const z=L.zoneOf(p.x,p.z),k=L.cell(p.x,p.z),ideal=.28-.67*c.p.warmth,t=w.temp(p.x,p.z);
 const family=c.p.swim>.62?(z===4?.73:0):c.p.dig>.59?(z===2?.46:0):c.p.warmth>.50?(z===1?.48:0):c.p.reach>1.2?(z===2||z===1?.28:0):0;
 return 1.6-Math.abs(t-ideal)*2.5+family+L.grass[k]*.72+L.wet[k]*.12;
}
function considerMigration(w,c,r){
 if(w.t<r.next||w.t<w.frontier.nextPlan)return;
 r.next=w.t+18+(c.id%7);w.frontier.nextPlan=w.t+1.5;
 const now=habitatScore(w,c,c),options=[];
 for(const q of w.land.regions){const mark=w.marks.find(m=>m.k===q.k);options.push({...mark??q,label:q.name});}
 for(const p of r.memory)options.push({...p,label:'remembered grazing grounds'});
 for(const p of w.props)if(p.k==='camp')options.push({...p,label:p.name??'a camp'});
 // Smaller seasonal moves are just as meaningful as crossing the whole
 // island. Sample nearby real slopes rather than forcing huge journeys.
 for(let i=0;i<18;i++){
   const a=i*2.399963+c.line*.125,d=[12,20,30][i%3],x=c.x+Math.cos(a)*d,z=c.z+Math.sin(a)*d,q={x,z};
   if(!coord(q,w.land)||w.land.height(x,z)<.25)continue;
   const region=w.land.regionAt(x,z);options.push({...q,label:region?region.name+' grazing ground':'seasonal grazing ground'});
 }
 options.sort((a,b)=>(habitatScore(w,c,b)-dist(c,b)*.006)-(habitatScore(w,c,a)-dist(c,a)*.006));
 for(const q of options.slice(0,4))if(dist(c,q)>8&&habitatScore(w,c,q)-dist(c,q)*.006>now+.27&&startMigration(w,c,q,q.label))break;
}
export function migrationChoice(w,c){
 if(!w.frontier||c.p.hunter||c.age<ADULT||c.energy<.60||c.sleepy>.68||c.fear>.2||c.held||c.swim)return false;
 const r=route(w,c);if(!r)return false;
 let leader=w.byId.get(r.leader);
 if(!leader||leader.dying!=null){r.leader=c.id;leader=c;}
 if(r.phase!=='travel'){if(c.id===r.leader)considerMigration(w,c,r);if(r.phase!=='travel')return false;}
 if(dist(c,r.target)<3.3){
  if(c.id===r.leader){r.arrived ||= Math.max(.1,w.t);r.home=rounded(c);recordMigrationTrail(w,c);}
  const kin=w.creatures.filter(q=>q.line===c.line&&q.dying==null&&!q.held&&q.age>=ADULT),present=kin.filter(q=>dist(q,r.target)<5).length;
  if(r.arrived&&(present>=Math.max(1,Math.ceil(kin.length*.6))||w.t-r.arrived>60)){
    r.phase='arrived';r.next=w.t+45;r.path=[];
    if(present>=2)note(w,'migration',c);
  }
  return false;
 }
 // Every family member finds its closest reachable waypoint. A follower
 // won't blindly chase through water or cross a closed rail.
 const path=r.path;let best=-1,bd=Infinity;
 for(let i=0;i<path.length;i++){const d=sq(path[i],c);if(d<bd&&d<27**2&&safeTrail(w,c,c,path[i])){best=i;bd=d;}}
 if(best<0||bd>27**2){
  if(c.id===r.leader&&w.t>=r.next){r.phase='local';r.path=[];r.next=w.t+2;}
  return false;
 }
 let i=best;while(i+1<path.length&&sq(path[i+1],c)<9**2&&safeTrail(w,c,c,path[i+1]))i++;
 const p=path[i];
 if(dist(c,p)<.75)return false;
 w.go(c,'walk',{...p,near:.62,migration:c.line,_yard:w.yard,_landVersion:w.land.version},'following the family route to '+r.label);return true;
}
export function stepFrontier(w){
 if(!w.frontier)return;
 if(w.tick%20===0){
  for(const c of w.creatures){if(c.p.hunter||c.dying!=null||c.age<ADULT||c.held)continue;const r=route(w,c);if(r&&!w.byId.has(r.leader))r.leader=c.id;}
  for(const r of Object.values(w.frontier.routes)){const c=w.byId.get(r.leader);if(c)recordMigrationTrail(w,c);}
  // Discard extinct family traces only when the bounded registry is full.
  if(Object.keys(w.frontier.routes).length>=ROUTE_LIMIT){const living=new Set(w.creatures.map(c=>c.line));for(const id of Object.keys(w.frontier.routes))if(!living.has(+id))delete w.frontier.routes[id];}
 }
 stepCampWater(w,.1);
}

// A juvenile can copy a nearby parent's real food choice, but only where
// its own inherited anatomy can access it. No teleports or free feeding.
export function familyFood(w,c){
 if(!w.frontier||c.p.hunter||c.age<ADULT*.55||c.age>=ADULT||c.energy<.4||c.energy>.88||c.fear>.2)return false;
 for(const id of [c.mom,c.dad]){
  const parent=w.byId.get(id),f=parent?.goal?.plant;
  if(!parent||parent.dying!=null||!['eat','reach','dig'].includes(parent.act)||!f||f.food<1.15||f.age<1||!w.plants.includes(f)||sq(c,parent)>100||sq(c,f)>144||blocked(w.yard,c,f)||!safeForagePath(w.land,c,f.x,f.z))continue;
  const p=c.p,scale=.34+.66*clamp(c.age/ADULT);
  if(f.kind==='tree'&&p.reach*scale<f.h||f.kind==='root'&&p.dig<.3||f.kind==='reed'&&p.swim<.42&&p.legLen*p.scale<.55||NOVEL_FOOD.has(f.kind)&&!novelPreference(p,f.kind))continue;
  const close=sq(c,f)<1.56,goal=close?{plant:f,lesson:id}:{x:f.x,z:f.z,near:.82,plant:f,lesson:id};
  w.go(c,close?(f.kind==='tree'?'reach':f.kind==='root'?'dig':'eat'):'walk',goal,'learning to forage with '+parent.name);return true;
 }
 return false;
}
const LIFE_KEYS=['lesson','play','groomed','courtship'];
export function cleanLifeFlags(v){
 const out={};for(const k of LIFE_KEYS)if(v&&typeof v[k]==='string'&&v[k].trim())out[k]=v[k].slice(0,64);return Object.keys(out).length?out:undefined;
}
export function lifeEvent(w,c,key,text){
 const r=w.tree.get(c.id);
 if(!w.frontier||!r||!LIFE_KEYS.includes(key)||r.milestones?.[key])return;
 (r.milestones??={})[key]=text.slice(0,64);w.note(c,text);
}
export function predictCross(a,b){
 const shapes={},numbers={};
 for(let i=0;i<DK.length;i++){
  const counts=new Map();
  for(let j=0;j<2;j++)for(let k=0;k<2;k++){const v=D[DK[i]][Math.min(a.d[i*2+j],b.d[i*2+k])];counts.set(v,(counts.get(v)??0)+.25);}
  shapes[DK[i]]=[...counts].map(([value,prob])=>({value,prob})).sort((a,b)=>b.prob-a.prob||a.value.localeCompare(b.value));
 }
 for(let i=0;i<Q.length;i++){
  const v=[];for(let j=0;j<2;j++)for(let k=0;k<2;k++)v.push((a.q[i*2+j]+b.q[i*2+k])/2);
  numbers[Q[i]]={min:Math.min(...v),max:Math.max(...v),mean:v.reduce((a,b)=>a+b,0)/4};
 }
 return {shapes,numbers};
}
export function lifeMilestones(w,id){
 const r=w.tree.get(id),c=w.byId.get(id);if(!r)return [];
 const lived=c?.age??((r.died??w.t)-r.born),out=[{key:r.gen?'born':'founder',text:r.gen?'Born on the island':'Came ashore'}];
 for(const [key,text] of Object.entries(r.milestones??{}))out.push({key,text});
 if(lived>=ADULT*.5)out.push({key:'juvenile',text:'Growing independent'});
 if(lived>=ADULT)out.push({key:'grown',text:'Reached adulthood'});
 if(r.kids.length)out.push({key:'parent',text:'Parent to '+r.kids.length+' young'});
 if(r.died!=null)out.push({key:'legacy',text:'Left a family history'});
 return out;
}
