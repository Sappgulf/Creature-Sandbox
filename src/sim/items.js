// Keep the v3 props array as the single source of truth. Only active items
// participate in AI queries, so a garden of 96 flowers costs no extra scans.
export const GARDEN = ['blossom', 'lantern', 'lupine', 'shroom', 'willow', 'rock', 'lily', 'pine'];
export const HOME = ['cottage', 'bed', 'rug', 'bowl', 'ball', 'fence', 'fenceZ', 'gate'];
export function indexItems(items, land) {
  const yard = { fence: [], gate: [], cottage: [], bed: [], ball: [], bowl: [] };
  for (const p of items) {
    if (Object.hasOwn(yard, p.k) && land.height(p.x, p.z) >= 0) yard[p.k].push(p);
  }
  return yard;
}

const rail = p => p.k === 'fence' || p.k === 'gate';
const square = (p, x, z) => (p.x - x) ** 2 + (p.z - z) ** 2;
export function editItem(w, x, z, { action, move }) {
  const no = why => ({ ok: false, why });
  if (!Number.isFinite(x + z) || Math.max(Math.abs(x), Math.abs(z)) > 62) return no('Stay near the island.');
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
  if (!GARDEN.includes(k) && !HOME.includes(k)) return no('Choose an item.');
  const id = (items.at(-1)?.id ?? 0) + 1;
  const a = target?.a ?? (action === 'fenceZ' ? Math.PI / 2 : GARDEN.includes(k) ? id * 2.4 : 0);
  const ground = (x, z) => Math.max(Math.abs(x), Math.abs(z)) <= 62 && w.land.height(x, z) > 0.18;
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
    if (!target && k === 'bowl' && p.k === k && d < 0.64) { p.food = 1; return { ok: true, filled: true }; }
    if (p.k === k && k === 'cottage' && d < 20) return no('Leave room for the roof.');
    if (d < 0.64 && (k === p.k || ![k, p.k].some(kind => kind === 'rug' || kind === 'cottage'))) return no('Leave a little more room.');
  }
  if (target) Object.assign(target, { x, z });
  else {
    if (items.length >= 96) return no('Remove an item to make room.');
    const item = { id, k, x, z, a };
    if (k === 'bowl') item.food = 1;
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

export function nearest(w, kind, c, radius) {
  let best, limit = radius ** 2;
  for (const p of w.yard[kind]) {
    const d = square(p, c.x, c.z);
    if (d >= limit || p.food === 0 || w.land.height(p.x, p.z) <= 0 || blocked(w.yard, c, p)) continue;
    best = p;
    limit = d;
  }
  return best;
}

// Try a single visible gateway when no food or sleeping place is directly
// reachable. Re-evaluate at each decision so closing a gate cancels the route.
export function viaGate(w, c, kind, radius) {
  let best, limit = radius;
  for (const gate of w.yard.gate) {
    const distance = Math.sqrt(square(gate, c.x, c.z));
    if (distance >= limit || blocked(w.yard, c, gate) || w.land.height(gate.x, gate.z) <= 0) continue;
    const item = nearest(w, kind, gate, limit - distance);
    if (!item) continue;
    const axis = gate.a ? 'x' : 'z';
    if ((item[axis] - gate[axis]) * (c[axis] - gate[axis]) >= 0) continue;
    limit = distance + Math.sqrt(square(gate, item.x, item.z));
    best = { x: gate.x, z: gate.z, near: 0.22 };
    best[axis] += Math.sign(item[axis] - gate[axis]) * 0.6;
  }
  return best;
}

export function slide(yard, c, x, z) {
  for (const p of yard.fence) {
    const n = p.a ? 'x' : 'z', t = p.a ? 'z' : 'x';
    const start = (p.a ? x : z) - p[n], end = c[n] - p[n];
    if (Math.abs(c[t] - p[t]) > 1.67 || Math.abs(end) >= 0.2 && start * end >= 0) continue;
    c[n] = p[n] + Math.sign(start || end || 1) * 0.2;
  }
}
