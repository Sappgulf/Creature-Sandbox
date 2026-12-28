// Things worth finding: landmarks, small animals, and moments that pass.
import { Wonders } from '../render/wonders.js';
import { hyp } from '../core/math.js';
export const SIGHTS = [
  { id: 'ring', kind: 'mark', where: 'Meadow', name: 'The quiet stones', text: 'Seven stones by the lake. Their marks glow after dark.' }, { id: 'oldoak', kind: 'mark', where: 'Forest', name: 'The old oak', text: 'Older than any herd here. Somebody lives inside.' }, { id: 'spring', kind: 'mark', where: 'Snowy hills', name: 'The warm spring', text: 'The ground stays warm around it, even in deep winter.' }, { id: 'arch', kind: 'mark', where: 'Dunes', name: 'The red arch', text: 'Wind cut it out of sandstone, one grain at a time.' }, { id: 'spiral', kind: 'mark', where: 'Marsh', name: 'The sleeping shell', text: 'Whoever lived in it was very large and very slow.' }, { id: 'nest', kind: 'mark', where: 'Islet', name: 'The great nest', text: 'Three eggs, each as big as a young one. Nobody has seen the parent.' },
  { id: 'duck', kind: 'little', where: 'Lake', name: 'Lake duck', text: 'Never seems to be going anywhere in particular.' }, { id: 'hedgehog', kind: 'little', where: 'Forest', name: 'Hedgehog', text: 'Busy under the ferns all day.' }, { id: 'hare', kind: 'little', where: 'Snowy hills', name: 'Snow hare', text: 'White as the hill it sits on. Hard to spot, and that is the point.' }, { id: 'lizard', kind: 'little', where: 'Dunes', name: 'Sand lizard', text: 'Runs, stops, and pretends it was never running.' }, { id: 'frog', kind: 'little', where: 'Marsh', name: 'Marsh frog', text: 'Quiet by day. Not at all quiet by night.' },
  { id: 'squirrel', kind: 'little', where: 'Meadow', name: 'Red squirrel', text: 'Look for a copper tail bounding above the flowers.' },
  { id: 'turtle', kind: 'little', where: 'Marsh', name: 'Painted turtle', text: 'That little green island by the reeds just moved.' },
  { id: 'rainbow', kind: 'moment', where: 'After rain', name: 'Rainbow', text: 'Look away from the sun when the rain stops.' }, { id: 'whale', kind: 'moment', where: 'Out at sea', name: 'Whale', text: 'It came up, looked at the island, and left.' }, { id: 'geese', kind: 'moment', where: 'Autumn sky', name: 'Geese going south', text: 'They pass over every autumn.' }, { id: 'aurora', kind: 'moment', where: 'Winter nights', name: 'Winter lights', text: 'Green and violet curtains over the hills.' }, { id: 'shooting', kind: 'moment', where: 'Clear nights', name: 'Shooting star', text: 'Gone before you could point at it.' }, { id: 'devil', kind: 'moment', where: 'Dunes', name: 'Dust devil', text: 'Hot air in a hurry.' },
];
const BY = Object.fromEntries(SIGHTS.map((s) => [s.id, s]));
export class Sights {
  constructor(g) { this.g = g; this.wo = new Wonders(g.stage.scene, g.stage.shadow.scene); this.hold = {}; }
  reset(w) { this.wo.reset(w, this.g.stage.q.bits < 1); this.pins = w.marks.map((m) => ({ ...m, y: w.land.height(m.x, m.z) })); this.hold = {}; }
  tick(dt, rate) {
    const g = this.g, S = g.stage; this.wo.tick(dt, rate, S.cam, S.focus, S.dist, S.t, g.set.calm, S.q.bits < 1); if (g.mode === 'title' || g.mode === 'goal') return; const now = this.wo.now;
    for (const id of ['rainbow', 'whale', 'geese', 'aurora', 'shooting', 'devil']) if (now[id]) { this.hold[id] = (this.hold[id] ?? 0) + dt; if (this.hold[id] > (id === 'shooting' ? 0.2 : 1.2)) this.find(id); } else this.hold[id] = 0;
    for (const p of this.pins) if (hyp(p.x - S.focus.x, p.z - S.focus.z) < 5 && S.dist < 26) { this.hold[p.k] = (this.hold[p.k] ?? 0) + dt; if (this.hold[p.k] > 0.8) this.find(p.k); }
  }
  tap(x, y) {
    const g = this.g, S = g.stage;
    if (g.mode === 'goal') return false;
    let closest = 34, animal = null;
    for (const q of this.wo.small) if (q.visible) {
      const s = S.screen(q.x, q.y + 0.2, q.z);
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (s[2] >= -1 && s[2] <= 1 && d < closest) { closest = d; animal = q; }
    }
    if (animal) {
      animal.t = 0;
      S.notice(animal);
      g.sound.play('heart');
      this.puff('spark', animal.x, animal.z, 0.5);
      this.find(animal.k, true);
      return true;
    }
    for (const p of this.pins) {
      const s = S.screen(p.x, p.y + 1, p.z), r = Math.max(26, (S.h * 0.9) / Math.max(4, S.dist));
      if (s[2] >= -1 && s[2] < 1 && Math.hypot(s[0] - x, s[1] - y) < r && S.dist < 60) {
        this.find(p.k, true);
        return true;
      }
    }
    return false;
  }
  find(id, again) { const g = this.g, s = BY[id]; if (!s) return; const k = g.w.seen ??= {}, here = !k[id]; k[id] = 1; if (here && g.j) g.j.s.sights = (g.j.s.sights ?? 0) + 1; if (g.book.sights[id] && !here) { if (again) g.ui.say({ icon: 'eye', text: s.name, sub: s.text }); return; } const first = !g.book.sights[id]; g.book.sights[id] = 1; if (first || again || here) { g.sound.play('sight'); if (first) g.earn(5); g.ui.sight(s, first); if (first) { g.moment(s.name, 0); g.keep(); } } }
  /** What your hands do shows on the ground at once. */
  puff(tool, x, z, r) {
    const W = this.wo, y = Math.max(0, this.g.w.land.height(x, z)); if (tool === 'rain') return; if (tool === 'warm' || tool === 'cool') { const c = tool === 'warm' ? [1, 0.62, 0.3] : [0.7, 0.88, 1]; W.burst(10, (i, a, q) => { const R = Math.sqrt(q) * r * 0.8; return { x: x + Math.cos(a) * R, y: y + 0.2, z: z + Math.sin(a) * R, vy: tool === 'warm' ? 1.1 : 0.4, life: 1.3, s0: 0.12, s1: 0.3, c, kind: 1, a: 0.9 }; }); return; }
    if (tool === 'call') { W.burst(26, (i) => { const a = (i / 26) * 6.283; return { x: x + Math.cos(a) * 0.5, y: y + 0.3, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * 9, vz: Math.sin(a) * 9, life: 0.9, s0: 0.24, s1: 0.1, c: [1, 0.86, 0.5], kind: 1, a: 1 }; }); return; }
    const dust = { raise: [0.72, 0.6, 0.44], dig: [0.72, 0.6, 0.44], den: [0.8, 0.7, 0.52] }[tool]; if (dust) W.burst(16, (i, a, q) => ({ x: x + Math.cos(a) * q * r * 0.7, y, z: z + Math.sin(a) * q * r * 0.7, vx: Math.cos(a) * 1.4, vz: Math.sin(a) * 1.4, vy: 0.9, life: 0.9, s0: 0.3, s1: 0.9, a: 0.5, c: dust })); if (tool === 'dig' && y < 0.1) W.splash(x, z, 1.2);
    if (!dust || tool === 'den') W.burst(tool === 'spark' ? 18 : 12, (i, a, q) => ({ x: x + Math.cos(a) * 0.3, y: y + 0.4, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * (0.6 + q), vz: Math.sin(a) * (0.6 + q), vy: 1.4 + q * 1.4, g: -2.6, life: 1, s0: 0.2, s1: 0.08, c: tool === 'arrive' ? [1, 0.75, 0.6] : [1, 0.9, 0.55], kind: 1, a: 1 }));
  }
}
