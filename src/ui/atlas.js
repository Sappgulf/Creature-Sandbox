// The chart is drawn from the current world, not a stock image. The player's
// camera can visit any marked region, bookmark or selected point.
import { h, icon, fill } from './dom.js';
import { atlasMarks, saveView, removeView } from '../sim/explore.js';
import { springActive } from '../sim/springs.js';
import { HALF, GN, GS } from '../sim/land.js';
import { clamp } from '../core/math.js';

const terrainCache = new WeakMap();
const N = 384, COLORS = [
  [132, 169, 88], [213, 220, 215], [75, 126, 86], [209, 167, 98], [100, 155, 130]
];
const REGION = ['Meadow', 'Highland', 'Forest', 'Dunes', 'Marsh'];

const fit = (x, z, limit) => {
  const l = Math.hypot(x, z), f = l > limit ? limit / l : 1;
  return { x: x * f, z: z * f };
};
function terrain(w) {
  const cached = terrainCache.get(w.land); if (cached?.version === w.land.version) return cached.canvas;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx=c.getContext('2d'),pixels=ctx.createImageData(N,N),L=w.land,HALF=L.half,GN=L.gn,SCALE=N/L.size;
  for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i += 4) {
    const x = k / SCALE - HALF, z = j / SCALE - HALF, y = L.height(x, z);
    let color;
    if (y < 0) {
      const t = clamp((y + 4) / 4); color = [44 + t * 52, 107 + t * 65, 143 + t * 41];
      if (y > -0.25) color = [144, 201, 190];
    } else {
      const a = clamp((x + HALF - 1) / GS, 0, GN - 1), b = clamp((z + HALF - 1) / GS, 0, GN - 1),
        i = Math.min(GN - 2, Math.floor(a)), j = Math.min(GN - 2, Math.floor(b)),
        u = a - i, v = b - j, pos = (j * GN + i) * 5, shares = L.zone, base = [0, 0, 0];
      for (let q = 0; q < 5; q++) {
        const m = (shares[pos + q] * (1 - u) + shares[pos + q + 5] * u) * (1 - v) +
          (shares[pos + q + GN * 5] * (1 - u) + shares[pos + q + (GN + 1) * 5] * u) * v;
        for (let axis = 0; axis < 3; axis++) base[axis] += COLORS[q][axis] * m;
      }
      const t = clamp(y / 8), slope = clamp((L.height(x + 0.6, z + 0.6) - y) * 7, -12, 12),
        contour = Math.abs(y - Math.round(y)) < 0.025 && y > 1 ? -8 : 0;
      color = base.map(v => v + t * 22 - slope + contour);
      if (y < 0.24) color = [216, 200, 147];
    }
    pixels.data.set([color[0], color[1], color[2], 255], i);
  }
  ctx.putImageData(pixels, 0, 0); terrainCache.set(w.land, { version: w.land.version, canvas: c }); return c;
}
const dot = (ctx, toMap, x, z, r, color, border = null) => {
  ctx.beginPath(); ctx.arc(toMap(x), toMap(z), r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.8; ctx.stroke(); }
};

export function showAtlas(ui) {
  const g = ui.g, w = g.w, S = g.stage, base = terrain(w), marks = atlasMarks(w), map = h('canvas.atlas-map', {
    width: N, height: N, tabIndex: 0, role: 'img',
    'aria-label': 'Island map. Select a location, or use arrow keys to move the destination and Enter to visit.'
  });
  const ctx = map.getContext('2d'), chosen = h('p.atlas-choice', { 'aria-live': 'polite' }), rows = h('div.atlas-list'), views = h('div.atlas-list'), routes=h('div.atlas-list'), eco=h('div.atlas-list.ecology-list'), button = (name, fn, props = {}) => h('button.soft', { type: 'button', ...props, on: { click: fn } }, name);
  const HALF=w.land.half,SCALE=N/w.land.size,toMap=n=>(n+HALF)*SCALE;const limit=w.land.frontier?w.land.bound:w.o.land?.archipelago?70:54;
  const selectFit=(x,z)=>w.land.frontier?{x:clamp(x,-limit,limit),z:clamp(z,-limit,limit)}:fit(x,z,limit);
  let selection=selectFit(S.focus.x,S.focus.z),chosenMark=null,page='marks',selectedRoute=null;const regions=w.frontier?w.ecologyRows():[];
  const routeList=()=>Object.values(w.frontier?.routes??{}).filter(r=>r.trail.length||r.phase==='travel').sort((a,b)=>(b.phase==='travel')-(a.phase==='travel')||a.line-b.line);
  const visit = (p, view = false) => {
    ui.close(); g.pick('hand'); g.select(0); g.visit(p.x, p.z, view ? p.dist : 12);
    if (view) { S.want.yaw = p.yaw; S.want.tilt = p.tilt; }
  };
  const choose = (x, z, mark = null) => { selection = selectFit(x,z); chosenMark = mark; draw(); };
  const draw = () => {
    ctx.drawImage(base, 0, 0);
    // Gentle coordinate grid; actual landmarks, animals and stations sit on top.
    ctx.strokeStyle = '#fff4db40'; ctx.lineWidth = 1;
    for(let q=w.land.frontier?-96:-48;q<=(w.land.frontier?96:48);q+=w.land.frontier?32:16) {
      const k = toMap(q); ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, N); ctx.moveTo(0, k); ctx.lineTo(N, k); ctx.stroke();
    }
    ctx.font = '700 13px ui-rounded, system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#244b45';
    ctx.fillText('N ↑', N - 24, 20);
    if(page==='eco'){
      for(const r of regions){const a=r.n?0.1+0.23*r.thirsty/r.n:.07,color=r.n&&r.thirsty/r.n>.55?'#bf563b':'#1c7c64';ctx.beginPath();ctx.arc(toMap(r.x),toMap(r.z),r.r*SCALE*.72,0,Math.PI*2);ctx.fillStyle=color+Math.round(a*255).toString(16).padStart(2,'0');ctx.fill();ctx.strokeStyle=color+'b0';ctx.lineWidth=1.1;ctx.setLineDash([3,4]);ctx.stroke();ctx.setLineDash([]);}
    }
    if(page==='routes'&&selectedRoute){
      const r=w.frontier?.routes[selectedRoute],line=(points,color,dashed)=>{
        if(!points?.length)return;ctx.strokeStyle=color;ctx.lineWidth=2.4;ctx.setLineDash(dashed?[4,5]:[]);ctx.beginPath();
        points.forEach((p,i)=>i?ctx.lineTo(toMap(p.x),toMap(p.z)):ctx.moveTo(toMap(p.x),toMap(p.z)));ctx.stroke();ctx.setLineDash([]);
      };
      if(r){line(r.trail,'#11695e',false);line([w.byId.get(r.leader)??r.home,...r.path],'#dc7038',true);if(r.target)dot(ctx,toMap,r.target.x,r.target.z,5,'#dc7038','#fff8e3');}
    }
    for (const c of w.creatures) if (c.dying == null) dot(ctx,toMap,c.x, c.z, c.p.hunter ? 2.5 : 1.7, c.p.hunter ? '#b44f3f' : '#fff6dc');
    for (const p of w.props) if (['bowl','trough', 'bed', 'sunstone', 'shade', 'cottage','barrel','waterpan','camp'].includes(p.k)) dot(ctx,toMap,p.x, p.z, 3, '#347a83', '#f8efca');
    for(const p of w.props)if(p.k==='camp'){dot(ctx,toMap,p.x,p.z,5,'#426b56','#fff2c3');ctx.fillStyle='#fff2c3';ctx.fillText('•',toMap(p.x),toMap(p.z)+3);}
    for (const p of w.views ?? []) dot(ctx,toMap,p.x, p.z, 5, '#8c61a4', '#fdf7e4');
    if(page==='eco')for(const p of w.frontier?.springs??[]){const x=toMap(p.x),z=toMap(p.z),active=springActive(w,p);ctx.beginPath();ctx.moveTo(x,z-6);ctx.lineTo(x+5,z);ctx.lineTo(x,z+6);ctx.lineTo(x-5,z);ctx.closePath();ctx.fillStyle=active?'#158dac':'#9b9387';ctx.fill();ctx.strokeStyle='#fef6de';ctx.lineWidth=1.7;ctx.stroke();}

    for (const m of marks) {
      dot(ctx,toMap,m.x, m.z, w.land.frontier?7:8, m.found ? '#277950' : '#e9bb69', '#fff5dc');
      ctx.fillStyle = m.found ? '#fff8df' : '#65482c'; ctx.font = '800 12px system-ui'; ctx.fillText(m.found ? '✓' : '?', toMap(m.x), toMap(m.z) + 4);
    }
    dot(ctx,toMap,S.focus.x, S.focus.z, 5, '#fff', '#315662');
    ctx.strokeStyle = '#173f51'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(toMap(selection.x), toMap(selection.z), 12, 0, Math.PI * 2); ctx.stroke();
    const region = w.land.height(selection.x, selection.z) < 0 ? 'Water' : (w.land.regionAt(selection.x,selection.z)?.name??REGION[w.land.zoneOf(selection.x,selection.z)]);
    chosen.textContent = (chosenMark ? (chosenMark.name ?? 'Unexplored · ' + chosenMark.where) : region) + ' · ' + Math.round(selection.x) + ', ' + Math.round(selection.z);
  };
  const clickMap = e => {
    const rect = map.getBoundingClientRect(), x = ((e.clientX - rect.left) / rect.width * 2 - 1) * HALF, z = ((e.clientY - rect.top) / rect.height * 2 - 1) * HALF;
    const candidates=[...marks,...(w.frontier?w.props.filter(p=>p.k==='camp').map(p=>({...p,name:p.name??'Camp '+p.id})):[]),...(page==='eco'?(w.frontier?.springs??[]).map(p=>({...p,k:'seep'})):[])];const near = candidates.filter(p => Math.hypot(p.x-x,p.z-z)<(p.k==='camp'||p.k==='seep'?2.4:w.land.frontier?7.0:4.2)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
    choose(near?.x ?? x, near?.z ?? z, near ?? null);
  };
  map.addEventListener('click', clickMap);
  map.addEventListener('keydown', e => {
    const dx = e.key === 'ArrowRight' ? 4 : e.key === 'ArrowLeft' ? -4 : 0, dz = e.key === 'ArrowDown' ? 4 : e.key === 'ArrowUp' ? -4 : 0;
    if (dx || dz) { e.preventDefault(); e.stopPropagation(); choose(selection.x + dx, selection.z + dz); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); visit(selection); }
  });
  const markList = () => fill(rows, marks.map(m => h('div.atlas-row', null,
    h('span.atlas-marker', { class: m.found ? 'found' : '' }, m.found ? '✓' : '?'),
    h('span.atlas-label', null, h('b', null, m.name ?? 'Unexplored · ' + m.where), h('small', null, m.found ? m.where : 'Visit to discover')),
    button('Visit', () => visit(m), { 'aria-label': 'Visit ' + (m.name ?? 'unexplored ' + m.where) }))));
  const redrawViews = () => {
    fill(views, (w.views ?? []).map(p => h('div.atlas-row', null, h('span.atlas-marker.bookmark', null, icon('flag', 18)), h('span.atlas-label', null, h('b', null, 'Saved view ' + p.id), h('small', null, Math.round(p.x) + ', ' + Math.round(p.z))), button('Visit', () => visit(p, true), { 'aria-label': 'Visit saved view ' + p.id }), button('Remove', () => { removeView(w, p.id); g.save(); redrawViews(); draw(); }, { 'aria-label': 'Remove saved view ' + p.id }))),
      (w.views ?? []).length < 4 && button('Save current view', () => {
        if (saveView(w, { x: S.focus.x, z: S.focus.z, dist: S.dist, yaw: S.yaw, tilt: S.tilt })) { g.save(); redrawViews(); draw(); }
      }), !(w.views ?? []).length && h('p.small', null, 'Save up to four of your own places to return later.'));
  };
  const redrawRoutes=()=>{
    const all=routeList();if(!all.some(r=>r.line===selectedRoute))selectedRoute=all[0]?.line??null;
    fill(routes,all.length?h('p.small',null,'Solid teal: actual trail. Dashed orange: planned route.'):h('p.small',null,'Family trails appear as animals explore and remember safe ground.'));
    for(const r of all){
      const c=w.byId.get(r.leader),record=w.tree.get(r.leader),name=record?.name??'Family '+r.line,here=c??r.home;
      routes.append(h('div.atlas-row.route-row',null,h('span.atlas-marker',{class:r.line===selectedRoute?'found':''},icon('paw',16)),
        h('span.atlas-label',null,h('b',null,name+'’s family'),h('small',null,r.phase==='travel'?'Traveling to '+r.label:r.phase==='arrived'?'Settled at '+r.label:'Remembered grazing grounds')),
        button('Trail',()=>{selectedRoute=r.line;redrawRoutes();draw();},{'aria-label':'Show trail for '+name,'aria-pressed':String(r.line===selectedRoute)}),
        button('Visit',()=>visit(here),{'aria-label':'Visit '+name+' family'})));
    }
  };
  const redrawEcology=()=>{
    fill(eco,h('p.small',null,'Regional snapshots use living creatures, ripe plants and open freshwater sources. Rust-colored areas have more thirsty animals.'),...regions.map(r=>h('div.atlas-row.eco-region',null,h('span.atlas-marker',{class:r.thirsty&&r.thirsty/r.n>.55?'stress':'found'},icon('paw',16)),h('span.atlas-label',null,h('b',null,r.name),h('small',null,r.n+' animals · '+r.thirsty+' thirsty · '+r.ripe+'/'+r.plants+' ripe plants'),h('small',null,r.springs+' freshwater source'+(r.springs===1?'':'s'))),button('Visit',()=>visit(r),{'aria-label':'Visit '+r.name+' ecology'}))),
      h('h4',null,'Fresh water'),h('p.small',null,'Blue diamonds mark natural seeps. They replenish naturally; fenced or flooded sources may be inaccessible.'),
      ...(w.frontier?.springs??[]).map(s=>h('div.atlas-row',null,h('span.atlas-marker.seep-marker',null,icon('wave',17)),h('span.atlas-label',null,h('b',null,s.name),h('small',null,springActive(w,s)?'Freshwater source':'Flooded · unavailable')),button('Visit',()=>visit(s),{'aria-label':'Visit '+s.name}))));
  };
  const tabs = h('div.tabs', { role: 'group', 'aria-label': 'Atlas pages' });
  const switchPage = key => {
    page = key; rows.hidden = key !== 'marks'; views.hidden = key !== 'views'; routes.hidden=key!=='routes';eco.hidden=key!=='eco';if(key==='routes')redrawRoutes();if(key==='eco')redrawEcology();
    Array.from(tabs.children).forEach((b, i) => { const on = i === ['marks','views','routes','eco'].indexOf(page); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    draw();
  };
  tabs.append(h('button', { on: { click: () => switchPage('marks') }, type: 'button' }, 'Landmarks'), h('button', { on: { click: () => switchPage('views') }, type: 'button' }, 'Saved views'));
  if(w.frontier)tabs.append(h('button',{type:'button',on:{click:()=>switchPage('routes')}},'Routes'),h('button',{type:'button',on:{click:()=>switchPage('eco')}},'Ecology'));
  markList(); redrawViews(); switchPage('marks'); draw();
  ui.open_('Island Atlas', marks.filter(p=>p.found).length+' / '+marks.length+' landmarks discovered on this island'+(w.land.frontier?' · '+w.land.size+' × '+w.land.size+' m':''), [
    h('div.atlas-layout', null, h('div.atlas-left', null, map, chosen,
      h('div.atlas-legend', null, h('span', null, h('i', { style: { background: '#fff6dc' } }), 'Herd'), h('span', null, h('i', { style: { background: '#b44f3f' } }), 'Hunters'), h('span', null, h('i', { style: { background: '#347a83' } }), 'Care'), h('span', null, '? Landmark')),
      h('button.big', { type: 'button', on: { click: () => visit(selection) } }, icon('flag', 20), h('span', null, 'Visit selected place'))),
      h('div.atlas-right', null, tabs, rows, views, routes,eco))
  ], 'wide atlas-sheet');
}
