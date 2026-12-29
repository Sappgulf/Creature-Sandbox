// Per-island exploration state. Global Field Guide records remain separate.
export const SIGHTS = [
  { id: 'ring', kind: 'mark', where: 'Meadow', name: 'The quiet stones', text: 'Seven stones by the lake. Their marks glow after dark.' }, { id: 'oldoak', kind: 'mark', where: 'Forest', name: 'The old oak', text: 'Older than any herd here. Somebody lives inside.' }, { id: 'spring', kind: 'mark', where: 'Snowy hills', name: 'The warm spring', text: 'The ground stays warm around it, even in deep winter.' }, { id: 'arch', kind: 'mark', where: 'Dunes', name: 'The red arch', text: 'Wind cut it out of sandstone, one grain at a time.' }, { id: 'spiral', kind: 'mark', where: 'Marsh', name: 'The sleeping shell', text: 'Whoever lived in it was very large and very slow.' }, { id: 'nest', kind: 'mark', where: 'Islet', name: 'The great nest', text: 'Three eggs, each as big as a young one. Nobody has seen the parent.' },
  { id: 'cairn', kind: 'mark', where: 'Windward isle', name: 'Windward cairn', text: 'Small stones point toward the channels. Someone wanted travelers to find their way.' },
  { id: 'basalt', kind: 'mark', where: 'Basalt isle', name: 'Blackstone towers', text: 'Dark pillars rise out of the old lava cliff.' },
  { id: 'reef', kind: 'mark', where: 'Reef isle', name: 'The tide pools', text: 'Shells and polished stones collect where the sea once washed through.' },
  {id:'glacier',kind:'mark',where:'Glasspeak Ridge',name:'The glacier gate',text:'Blue ice and dark rock mark the old path up the cold ridge.'},
  {id:'redmesa',kind:'mark',where:'Sunscar Basin',name:'Sunstone pillars',text:'Layered sandstone catches the late sun above the warm basin.'},
  {id:'delta',kind:'mark',where:'Mosswater Delta',name:'The reed shrine',text:'Water flows between the old stones. Reeds and waterleaf thrive nearby.'},
  {id:'flowerhill',kind:'mark',where:'Bloomreach Vale',name:'The blossom circle',text:'A ring of flowering trees overlooks a broad green meadow.'},
  {id:'cedar',kind:'mark',where:'Cedarreach Woods',name:'The hollow cedar',text:'A vast old trunk stands among smaller trees in the deep woods.'},
  { id: 'duck', kind: 'little', where: 'Lake', name: 'Lake duck', text: 'Never seems to be going anywhere in particular.' }, { id: 'hedgehog', kind: 'little', where: 'Forest', name: 'Hedgehog', text: 'Busy under the ferns all day.' }, { id: 'hare', kind: 'little', where: 'Snowy hills', name: 'Snow hare', text: 'White as the hill it sits on. Hard to spot, and that is the point.' }, { id: 'lizard', kind: 'little', where: 'Dunes', name: 'Sand lizard', text: 'Runs, stops, and pretends it was never running.' }, { id: 'frog', kind: 'little', where: 'Marsh', name: 'Marsh frog', text: 'Quiet by day. Not at all quiet by night.' },
  { id: 'squirrel', kind: 'little', where: 'Meadow', name: 'Red squirrel', text: 'Look for a copper tail bounding above the flowers.' },
  { id: 'turtle', kind: 'little', where: 'Marsh', name: 'Painted turtle', text: 'That little green island by the reeds just moved.' },
  {id:'pika',kind:'little',where:'Glasspeak Ridge',name:'Alpine pika',text:'A small, round-eared alpine forager that hops among the glacial rocks.'},
  {id:'otter',kind:'little',where:'Mosswater Delta',name:'River otter',text:'A sleek swimmer at home in the delta’s shallow channels.'},
  { id: 'rainbow', kind: 'moment', where: 'After rain', name: 'Rainbow', text: 'Look away from the sun when the rain stops.' }, { id: 'whale', kind: 'moment', where: 'Out at sea', name: 'Whale', text: 'It came up, looked at the island, and left.' }, { id: 'geese', kind: 'moment', where: 'Autumn sky', name: 'Geese going south', text: 'They pass over every autumn.' }, { id: 'aurora', kind: 'moment', where: 'Winter nights', name: 'Winter lights', text: 'Green and violet curtains over the hills.' }, { id: 'shooting', kind: 'moment', where: 'Clear nights', name: 'Shooting star', text: 'Gone before you could point at it.' }, { id: 'devil', kind: 'moment', where: 'Dunes', name: 'Dust devil', text: 'Hot air in a hurry.' },
];

const BY = Object.fromEntries(SIGHTS.map(s => [s.id, s]));
export function readExplore(data,limit=62) {
  const seen = {};
  if (Array.isArray(data?.seen)) for (const key of data.seen) if (Object.hasOwn(BY, key)) seen[key] = 1;
  const views = [];
  if (Array.isArray(data?.views)) for (const v of data.views) {
    if (views.length >= 4) break;
    if (Number.isSafeInteger(v?.id) && v.id >= 1 && v.id <= 99999 && !views.some(p => p.id === v.id) &&
        [v.x, v.z, v.dist, v.yaw, v.tilt].every(Number.isFinite) && Math.abs(v.x) <= limit && Math.abs(v.z) <= limit &&
        v.dist >= 3.5 && v.dist <= (limit>62?700:520) && v.tilt >= 0 && v.tilt <= 1.6)
      views.push({ id: v.id, x: v.x, z: v.z, dist: v.dist, yaw: v.yaw, tilt: v.tilt });
  }
  return { seen, views };
}
export function recordSight(w, id) {
  if (!Object.hasOwn(BY, id)) return false;
  const seen = w.seen ??= {};
  if (seen[id]) return false;
  seen[id] = 1; return true;
}
export function sightProgress(w, s) {
  // A v3 legacy save had only the count. Keep it as a floor, and advance
  // from the actual distinct local discoveries rather than duplicate taps.
  return s.sights = Math.max(s.sights ?? 0, Object.keys(w.seen ?? {}).length);
}
export function atlasMarks(w) {
  return w.marks.filter(m => Object.hasOwn(BY, m.k)).map(m => {
    const s = BY[m.k], found = !!w.seen?.[m.k];
    return { id: m.k, x: m.x, z: m.z, where: s.where, name: found ? s.name : null, found, text: found ? s.text : 'An unexplored landmark.' };
  });
}
export function saveView(w, { x, z, dist, yaw, tilt }) {
  const views = w.views ??= [];
  if (views.length >= 4) return false;
  const id = [1, 2, 3, 4].find(n => !views.some(p => p.id === n));
  const valid = readExplore({ views: [{ id, x, z, dist, yaw, tilt }] },w.land.bound).views[0];
  if (!valid) return false;
  views.push(valid); views.sort((a, b) => a.id - b.id);
  return true;
}
export function removeView(w, id) {
  if (!w.views) return false;
  const before = w.views.length; w.views = w.views.filter(p => p.id !== id);
  return w.views.length !== before;
}
