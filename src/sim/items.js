// Keep the v3 props array as the single source of truth. Only active items
// participate in AI queries, so a garden of 96 flowers costs no extra scans.
export const GARDEN = ['blossom', 'lantern', 'lupine', 'shroom', 'willow', 'rock', 'lily', 'pine'];
export const HOME = ['cottage', 'bed', 'rug', 'bowl', 'trough', 'waterpan','camp','trail','ball', 'sunstone', 'shade', 'barrel', 'fence', 'fenceZ', 'gate'];
export function indexItems(items, land) {
  const yard = { ...(land.frontier?{waterpan:[],camp:[],trail:[],trailGrid:new Map()}:{}), fence: [], gate: [], cottage: [], bed: [], ball: [], bowl: [], sunstone: [], shade: [], barrel: [] };
  for (const p of items) {
    const k=p.k==='trough'?'bowl':p.k;
    if (Object.hasOwn(yard, k) && land.height(p.x, p.z) >= 0) {yard[k].push(p);if(k==='trail'){const cell=Math.floor(p.x/4)*128+Math.floor(p.z/4),a=yard.trailGrid.get(cell);if(a)a.push(p);else yard.trailGrid.set(cell,[p]);}}
  }
  return yard;
}

const rail = p => p.k === 'fence' || p.k === 'gate';
const square = (p, x, z) => (p.x - x) ** 2 + (p.z - z) ** 2;
export function editItem(w, x, z, { action, move }) {
  const no = why => ({ ok: false, why });
  if (!Number.isFinite(x + z) || Math.max(Math.abs(x), Math.abs(z)) > w.land.bound) return no('Stay near the island.');
  const items = w.props, target = action === 'move' && items.find(p => p.id === move);
  if (action === 'remove' || action === 'gate' || (action === 'move' && !target)) {
    let closest, best = 2.25;
    for (const p of items) {
      if (action === 'gate' && !rail(p)) continue;
      const d = square(p, x, z);
      if (d < best || (closest && d === best)) { best = d; closest = p; }
    }
    if (!closest) return no(action === 'gate' ? 'Tap the middle of a fence.' : 'Tap the base of an item.');
    if (action === 'move') return { ok: true, move: closest.id };
    if (action === 'gate') closest.k = closest.k === 'gate' ? 'fence' : 'gate';
    else items.splice(items.indexOf(closest), 1);
    w.yard = indexItems(items, w.land);
    return action === 'gate' ? { ok: true, gate: closest.k } : { ok: true };
  }
  const k = target?.k ?? (action === 'fenceZ' ? 'fence' : action);
  if (['waterpan','camp','trail'].includes(k)&&!w.frontier)return no('These items are for the Frontier.');
  if (!GARDEN.includes(k) && !HOME.includes(k)) return no('Choose an item.');
  const id = (items.at(-1)?.id ?? 0) + 1;
  const a = target?.a ?? (action === 'fenceZ' ? Math.PI / 2 : GARDEN.includes(k) ? id * 2.4 : 0);
  const ground = (x, z) => Math.max(Math.abs(x), Math.abs(z)) <= w.land.bound && w.land.height(x, z) > 0.18;
  if (k === 'fence' || k === 'gate') {
    // Both orientations share posts on the same three-metre lattice.
    const dx = a ? 0 : 1.5, dz = a ? 1.5 : 0;
    x = Math.round((x - dx) / 3) * 3 + dx;
    z = Math.round((z - dz) / 3) * 3 + dz;
    if (!ground(x - dx, z - dz) || !ground(x + dx, z + dz)) return no('Both posts need dry ground.');
  }
  const h = w.land.height(x, z);
  if (k === 'lily' ? h >= -0.05 || h < -2 : !ground(x, z)) return no(k === 'lily' ? 'Choose shallow water.' : 'Choose dry ground.');
  if (k === 'cottage') for (const dx of [-1.7, 1.7]) for (const dz of [-1.7, 1.7]) {
    if (!ground(x + dx, z + dz) || Math.abs(w.land.height(x + dx, z + dz) - h) > 0.65) return no('Find a flatter patch for the house.');
  }
  for (const p of items) {
    if (p === target) continue;
    const d = square(p, x, z);
    if (!target && k==='waterpan'&&p.k===k&&d<.64){p.water=1;return {ok:true,filled:true};}
    if (!target && ['bowl','trough'].includes(k) && p.k === k && d < 0.64) { p.food = k==='trough'?3:1; return { ok: true, filled: true }; }
    if (p.k === k && k === 'cottage' && d < 20) return no('Leave room for the roof.');
    if (d < 0.64 && (k === p.k || ![k, p.k].some(kind => kind === 'rug' || kind === 'cottage'))) return no('Leave a little more room.');
  }
  if (target) Object.assign(target, { x, z });
  else {
    if (items.length >= (w.land.frontier?240:96)) return no('Remove an item to make room.');
    const item = { id, k, x, z, a };
    if (k === 'bowl' || k === 'trough') item.food = k==='trough'?3:1;
    if (k === 'barrel') item.water = 0;
    if(k==='waterpan')item.water=1;
    if(k==='camp')item.name='Camp '+id;
    items.push(item);
  }
  w.yard = indexItems(items, w.land);
  return { ok: true };
}

// Test the swept segment, including the ends where perpendicular rails meet.
export function blocked(yard, from, to) {
  for (const p of yard.fence) {
    const n = p.a ? 'x' : 'z', t = p.a ? 'z' : 'x';
    const d = from[n] - p[n], end = to[n] - p[n];
    if (d * end > 0 || d === end) continue;
    if (Math.abs(from[t] + (to[t] - from[t]) * d / (d - end) - p[t]) <= 1.55) return true;
  }
  return false;
}

export function nearest(w, kind, c, radius, clearance) {
  let best, limit = radius ** 2;
  for (const p of w.yard[kind]) {
    const d = square(p, c.x, c.z);
    if (d >= limit || p.food === 0 || kind==='waterpan'&&p.water<=.016 || w.land.height(p.x, p.z) <= 0 || (clearance?!clearance(c,p):blocked(w.yard, c, p))) continue;
    best = p;
    limit = d;
  }
  return best;
}

// Search a small visibility graph of both sides of the nearby open gates.
// Each edge approaches a gate before crossing its centre; the first safe
// waypoint can be re-evaluated on the next decision as pens change.
export function viaGate(w, c, kind, radius, clearance) {
  if (!w.yard[kind].length) return;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const dry = p => w.land.height(p.x, p.z) > 0;
  const clear = clearance??((a,b)=>!blocked(w.yard,a,b));
  const portals = [];
  for (const gate of w.yard.gate) {
    if (dist(c, gate) >= radius || !dry(gate)) continue;
    const axis = gate.a ? 'x' : 'z';
    for (const sign of [-1, 1]) {
      const entry = { x: gate.x, z: gate.z }, exit = { ...entry };
      entry[axis] -= sign * 0.6; exit[axis] += sign * 0.6;
      if (dry(entry) && dry(exit) && clear(entry, exit))
        portals.push({ entry, exit, gate, axis, sign, cost: Infinity, first: null, done: false });
    }
  }
  const step = (from, p) => {
    if ((from[p.axis] - p.gate[p.axis]) * p.sign >= 0 || !clear(from, p.entry)) return Infinity;
    return dist(from, p.entry) + 1.2;
  };
  for (const p of portals) {
    p.cost = step(c, p);
    // Prefer a straight crossing when it is clear; otherwise enter, then cross.
    p.first = clear(c, p.exit) ? p.exit : p.entry;
  }
  let best, limit = radius;
  for (;;) {
    let next;
    for (const p of portals) if (!p.done && p.cost < (next?.cost ?? limit)) next = p;
    if (!next) break;
    next.done = true;
    const item = nearest(w, kind, next.exit, limit - next.cost, clearance);
    if (item) {
      limit = next.cost + dist(next.exit, item);
      best = next.first;
    }
    for (const p of portals) {
      if (p.done || p.gate === next.gate) continue;
      const cost = next.cost + step(next.exit, p);
      if (cost < p.cost && cost < limit) { p.cost = cost; p.first = next.first; }
    }
  }
  return best && { ...best, near: 0.22 };
}

export function slide(yard, c, x, z) {
  for (const p of yard.fence) {
    const n = p.a ? 'x' : 'z', t = p.a ? 'z' : 'x';
    const start = (p.a ? x : z) - p[n], end = c[n] - p[n];
    if (Math.abs(c[t] - p[t]) > 1.67 || Math.abs(end) >= 0.2 && start * end >= 0) continue;
    c[n] = p[n] + Math.sign(start || end || 1) * 0.2;
  }
}

// Cooling/warming effects are graded by distance, never infinitely stacked.
// The terrain index is rebuilt when a station is moved, removed or flooded.
export function refugeInfluence(p, x, z) {
  const d = (p.x - x) ** 2 + (p.z - z) ** 2;
  return d < 9 ? 0.48 * (1 - d / 9) : 0;
}
export function refugeClimate(yard, x, z) {
  let warm = 0, cool = 0;
  for (const p of yard.sunstone) warm = Math.max(warm, refugeInfluence(p, x, z));
  for (const p of yard.shade) cool = Math.max(cool, refugeInfluence(p, x, z));
  return warm - cool;
}
