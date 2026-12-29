// Frontier's perennial freshwater seeps are seeded scenery and genuine
// hydration sources, never hidden additions to the terrain or placed-item cap.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),round=n=>Math.round(n*100)/100;
const dry=(L,x,z)=>L.height(x,z)>.18;
export function locateSprings(w){
  if(!w.land.frontier)return [];
  const L=w.land,out=[],warm=w.marks.find(m=>m.k==='spring');
  if(warm&&dry(L,warm.x,warm.z))out.push({id:'warm-spring',name:'Warm spring',x:warm.x,z:warm.z,landmark:true});
  const anchors=[
    {id:'meadow-west',name:'Willowbank seep',x:-13,z:-3,r:18},
    {id:'meadow-east',name:'Sunlit meadow seep',x:13,z:13,r:18},
    {id:'highland',name:'Highland seep',x:L.dirs[0][0]*50,z:L.dirs[0][1]*50,r:20},
    ...L.regions.map(q=>({id:q.k,name:({glacier:'Glasspeak meltwater',redmesa:'Sunscar oasis',delta:'Reedwater seep',flowerhill:'Blossom spring',cedar:'Cedarreach seep'})[q.k]??q.name,x:q.x,z:q.z,r:Math.max(13,q.r*.72)}))
  ];
  for(const [i,a] of anchors.entries()){
    let best=null,bs=Infinity;
    for(let j=0;j<150;j++){
      const t=j*2.399963+(w.seed%97)*.055+i*.73,d=j===0?0:Math.sqrt(j/149)*a.r,x=round(a.x+Math.cos(t)*d),z=round(a.z+Math.sin(t)*d),h=L.height(x,z);
      if(Math.max(Math.abs(x),Math.abs(z))>L.bound-3||h<.55||h>6.1||out.some(q=>dist(q,{x,z})<12)||w.marks.some(q=>dist(q,{x,z})<q.r+1.8)||w.trees.some(q=>dist(q,{x,z})<1.8)||w.plants.some(q=>dist(q,{x,z})<1.5)||w.props.some(q=>dist(q,{x,z})<2.3))continue;
      let slope=0;for(let k=0;k<8;k++){const a=k*Math.PI/4;const y=L.height(x+Math.cos(a)*1.35,z+Math.sin(a)*1.35);slope=Math.max(slope,Math.abs(y-h));}
      if(slope>.54)continue;
      const wet=L.wet[L.cell(x,z)],score=d*.022+slope*2.1+h*.015-wet*.46;
      if(score<bs){bs=score;best={id:a.id,name:a.name,x,z};}
    }
    if(best)out.push(best);
  }
  return out;
}
export function readSprings(raw,L){
  if(!Array.isArray(raw))return undefined;
  const out=[],ids=new Set();
  for(const q of raw.slice(0,16)){
    if(!q||typeof q.id!=='string'||!q.id||ids.has(q.id)||typeof q.name!=='string'||!q.name||![q.x,q.z].every(Number.isFinite)||Math.max(Math.abs(q.x),Math.abs(q.z))>L.bound)continue;
    ids.add(q.id);out.push({id:q.id.slice(0,32),name:q.name.slice(0,48),x:q.x,z:q.z,...(q.landmark?{landmark:true}:{})});
  }
  return out;
}
export const springActive=(w,s)=>!!s&&w.frontier?.springs?.includes(s)&&dry(w.land,s.x,s.z);
export const springRadius=s=>s.landmark?1.55:1.23;
export function springFlow(w,s){
  const wet=w.land.wet[w.land.cell(s.x,s.z)];
  const heat=w.weather.kind==='heat'?w.weather.k:0;
  return Math.max(.065,.13+wet*.025-heat*.038);
}
export function ecologyRows(w){
  if(!w.frontier)return [];
  const L=w.land,regions=[{k:'inner',name:'Inner meadows',x:0,z:0,r:44},...L.regions];
  return regions.map(r=>{
    const close=q=>dist(r,q)<=r.r;
    const live=w.creatures.filter(c=>c.dying==null&&close(c)),plants=w.plants.filter(p=>p.kind!=='fall'&&p.age>=1&&close(p)),springs=(w.frontier.springs??[]).filter(s=>close(s)&&springActive(w,s));
    return {id:r.k,name:r.name,x:r.x,z:r.z,r:r.r,n:live.length,hunters:live.filter(c=>c.p.hunter).length,thirsty:live.filter(c=>(c.thirst??0)>.6).length,hungry:live.filter(c=>c.energy<.4).length,ripe:plants.filter(p=>p.food>1).length,plants:plants.length,springs:springs.length};
  });
}
