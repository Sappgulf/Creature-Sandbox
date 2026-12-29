// Things worth finding: landmarks, small animals, and moments that pass.
import { Wonders } from '../render/wonders.js';
import { hyp } from '../core/math.js';
import {recordFrontierObservation,FIELD_NOTES} from '../sim/frontier-life.js';
import { SIGHTS, recordSight, sightProgress } from '../sim/explore.js';
export { SIGHTS };
const BY = Object.fromEntries(SIGHTS.map((s) => [s.id, s]));
export class Sights {
  constructor(g) { this.g = g; this.wo = new Wonders(g.stage.scene, g.stage.shadow.scene); this.hold = {}; }
  reset(w) { this.wo.reset(w, this.g.stage.q.bits < 1); this.pins = w.marks.map((m) => ({ ...m, y: w.land.height(m.x, m.z) })); this.hold = {};this.noteDue=0; }
  tick(dt, rate) {
    const g = this.g, S = g.stage; this.wo.tick(dt, rate, S.cam, S.focus, S.dist, S.t, g.set.calm, S.q.bits < 1); if (g.mode === 'title' || g.mode === 'goal' || g.ui.modal) { this.hold = {}; return; } const now = this.wo.now;this.noteDue=(this.noteDue??0)-dt;const fieldTick=this.noteDue<=0;if(fieldTick)this.noteDue=.4;
    for (const id of ['rainbow', 'whale', 'geese', 'aurora', 'shooting', 'devil']) if (now[id]) { this.hold[id] = (this.hold[id] ?? 0) + dt; if (this.hold[id] > (id === 'shooting' ? 0.2 : 1.2)) this.find(id); } else this.hold[id] = 0;
    for (const p of this.pins) {
      if(g.w.frontier&&!g.w.frontier.journal[p.k]){
        const key='field:'+p.k,at=hyp(p.x-S.focus.x,p.z-S.focus.z)<5&&S.dist<26&&S.screen(p.x,g.w.land.height(p.x,p.z)+.8,p.z);
        const visible=at&&at[0]>=0&&at[0]<=S.w&&at[1]>=0&&at[1]<=S.h&&at[2]>=-1&&at[2]<=1;
        this.hold[key]=visible?(this.hold[key]??0)+dt:0;
        if(fieldTick&&this.hold[key]>.8&&recordFrontierObservation(g.w,p.k,S.focus.x,S.focus.z)){
          const f=FIELD_NOTES.find(n=>n.id===p.k);g.ui.sight({name:f.title,text:'Field journal · '+f.text},false);g.save();
        }
      }
      if (g.w.seen?.[p.k]) continue;
      const spot = hyp(p.x - S.focus.x, p.z - S.focus.z) < 5 && S.dist < 26 &&
        S.screen(p.x, g.w.land.height(p.x, p.z) + 0.8, p.z);
      if (spot && spot[0] >= 0 && spot[0] <= S.w && spot[1] >= 0 && spot[1] <= S.h && spot[2] >= -1 && spot[2] <= 1) {
        this.hold[p.k] = (this.hold[p.k] ?? 0) + dt;
        if (this.hold[p.k] > 0.8) this.find(p.k);
      } else this.hold[p.k] = 0;
    }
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
      const s = S.screen(p.x, g.w.land.height(p.x, p.z) + 1, p.z), r = Math.max(26, (S.h * 0.9) / Math.max(4, S.dist));
      if (s[2] >= -1 && s[2] < 1 && Math.hypot(s[0] - x, s[1] - y) < r && S.dist < 60) {
        this.find(p.k, true);
        return true;
      }
    }
    return false;
  }
  find(id, again) { const g = this.g, s = BY[id]; if (!s) return; const here = recordSight(g.w, id); if (here && g.j) sightProgress(g.w, g.j.s); if (g.book.sights[id] && !here) { if (again) g.ui.say({ icon: 'eye', text: s.name, sub: s.text }); return; } const first = !g.book.sights[id]; g.book.sights[id] = 1; if (first || again || here) { g.sound.play('sight'); if (first) g.earn(5); g.ui.sight(s, first); if (first) { g.moment(s.name, 0); g.keep(); } if (here) g.save(); } }
  /** What your hands do shows on the ground at once. */
  puff(tool, x, z, r) {
    const W = this.wo, y = Math.max(0, this.g.w.land.height(x, z)); if (tool === 'rain') return; if (tool === 'warm' || tool === 'cool') { const c = tool === 'warm' ? [1, 0.62, 0.3] : [0.7, 0.88, 1]; W.burst(10, (i, a, q) => { const R = Math.sqrt(q) * r * 0.8; return { x: x + Math.cos(a) * R, y: y + 0.2, z: z + Math.sin(a) * R, vy: tool === 'warm' ? 1.1 : 0.4, life: 1.3, s0: 0.12, s1: 0.3, c, kind: 1, a: 0.9 }; }); return; }
    if (tool === 'call') { W.burst(26, (i) => { const a = (i / 26) * 6.283; return { x: x + Math.cos(a) * 0.5, y: y + 0.3, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * 9, vz: Math.sin(a) * 9, life: 0.9, s0: 0.24, s1: 0.1, c: [1, 0.86, 0.5], kind: 1, a: 1 }; }); return; }
    const dust = { causeway:[.72,.60,.44], raise: [0.72, 0.6, 0.44], dig: [0.72, 0.6, 0.44], den: [0.8, 0.7, 0.52] }[tool]; if (dust) W.burst(16, (i, a, q) => ({ x: x + Math.cos(a) * q * r * 0.7, y, z: z + Math.sin(a) * q * r * 0.7, vx: Math.cos(a) * 1.4, vz: Math.sin(a) * 1.4, vy: 0.9, life: 0.9, s0: 0.3, s1: 0.9, a: 0.5, c: dust })); if (tool === 'dig' && y < 0.1) W.splash(x, z, 1.2);
    if (!dust || tool === 'den') W.burst(tool === 'spark' ? 18 : 12, (i, a, q) => ({ x: x + Math.cos(a) * 0.3, y: y + 0.4, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * (0.6 + q), vz: Math.sin(a) * (0.6 + q), vy: 1.4 + q * 1.4, g: -2.6, life: 1, s0: 0.2, s1: 0.08, c: tool === 'arrive' ? [1, 0.75, 0.6] : [1, 0.9, 0.55], kind: 1, a: 1 }));
  }
}
