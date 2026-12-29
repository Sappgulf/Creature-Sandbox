// Optional Open Island projects. Count actual outcomes, once per animal, not
// props placed or a plan to eat. Keep the save footprint bounded.
const PROJECTS = [
  ['bowl', 'A shared table', 'Feed five different grazers from bowls or trail troughs.', 5],
  ['bed', 'A cozy home', 'Let three different animals fall asleep in pet beds.', 3],
  ['ball', 'Play day', 'Watch three different animals actually nudge a ball.', 3],
  ['climate', 'Any weather', 'Give four different animals real relief from cold or heat at a refuge.', 4]
];
const limits = Object.fromEntries(PROJECTS.map(([key, , , goal]) => [key, goal]));
const clampSupply=n=>Math.max(0,Math.min(1,n??0));
const LABELS = { bowl: 'Fruit bowl', trough: 'Trail trough', waterpan:'Water pan', bed: 'Pet bed', ball: 'Ball', cottage: 'Cottage', sunstone: 'Warming stone', shade: 'Shade canopy', barrel: 'Rain barrel', gate: 'Open gate', fence: 'Closed fence' };

export function recordCare(w, key, id) {
  if (!w.socialPlay || !limits[key]) return;
  const c = w.care ??= {}, ids = c[key] ??= [];
  if (ids.length < limits[key] && !ids.includes(id)) ids.push(id);
}
export function readCare(data) {
  if (!data || typeof data !== 'object') return undefined;
  const c = {};
  for (const key of Object.keys(limits)) if (Array.isArray(data[key]))
    c[key] = [...new Set(data[key].filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, limits[key]);
  return c;
}
export function careProjects(w) {
  return PROJECTS.map(([key, title, text, goal]) => ({ key, title, text, goal, count: w.care?.[key]?.length ?? 0 }));
}
export function stationRows(w) {
  return w.props.filter(p => Object.hasOwn(LABELS, p.k)).map(p => {
    const flooded = w.land.height(p.x, p.z) < 0;
    const food = Math.max(0, Math.min(100, Math.round((p.food ?? 0) * 100 / (p.k==='trough'?3:1))));
    const water=Math.round(clampSupply(p.water)*100);
    const status = flooded ? 'Flooded' : p.k==='waterpan'?water===100?'Full':water===0?'Empty':water+'% full': (p.k === 'bowl' || p.k === 'trough') ? food === 0 ? 'Empty' : food === 100 ? 'Full' : food + '% full'
      : p.k === 'barrel' ? Math.round(Math.max(0,Math.min(1,p.water ?? 0))*100)+'% stored' : p.k === 'gate' ? 'Open' : p.k === 'fence' ? 'Closed' : 'Ready';
    return { id: p.id, key: p.k, title: LABELS[p.k], status, x: p.x, z: p.z };
  });
}
