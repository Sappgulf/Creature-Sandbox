// Watches what helps and what hurts, so the game can say plainly why things
// change. It counts; it never decides anything in the world.
import { Q, D, DK, NAMES, LABEL } from './genes.js';
const T = ['size', 'legs', 'neck', 'girth', 'snout', 'ears', 'coat', 'eyes', 'webs', 'hue', 'shade', 'horns', 'diet'];
const mean = (a, k) => a.reduce((s, c) => s + c.p[k], 0) / (a.length || 1);
const spread = (a, k, m) => Math.sqrt(a.reduce((s, c) => s + (c.p[k] - m) ** 2, 0) / (a.length || 1)) || 0.04;

export class Story {
  constructor(w) { this.w = w; this.acc = { tree: [], root: [], reed: [], bush: [], meat: [], hunger: [], cold: [], heat: [], hunted: [], age: [], fled: [], parents: [] }; this.hist = []; this.base = null; this.last = {}; this.seen = {}; this.found = []; for (const k of DK) this.seen[k] = {}; this.next = 20; this.best = {}; }
  put(k, c) { const a = this.acc[k]; a.push({ t: this.w.t, p: c.p, id: c.id }); if (a.length > 60) a.shift(); }
  ate(c, kind) { if (this.acc[kind]) this.put(kind, c); }
  fled(o) { this.put('fled', o); } caught(o) { void o; }
  died(c, cause) { this.put(cause, c); }
  born(c, news, mom, dad) {
    this.put('parents', { p: mom.p, id: mom.id }); const f = this.w.byId.get(dad?.id); if (f) this.put('parents', f);
    for (const k of DK) { const v = c.p[k]; if (v === 'none' && k !== 'horn') continue; if (!this.seen[k][v]) { this.seen[k][v] = c.id; const first = this.w.t > 1; if (first) { const both = mom.p[k] !== v && f && f.p[k] !== v; const fresh = news.includes(k); this.w.events.push({ t: this.w.t, type: 'first', id: c.id, gene: k, value: v, hidden: both && !fresh, fresh }); this.w.note(c, 'First here with ' + (NAMES[k][v] ?? v).toLowerCase()); } } }
  }
  step() {
    const w = this.w; if (w.t < this.next) return; this.next = w.t + 6; const live = w.creatures.filter((c) => c.dying == null && !c.p.hunter); if (live.length < 3) return;
    const row = { t: Math.round(w.t), n: live.length, h: w.creatures.length - live.length }; for (const k of Q) row[k] = Math.round(mean(live, k) * 1000) / 1000; this.hist.push(row); if (this.hist.length > 400) this.hist.splice(1, 1);
    if (!this.base) { this.base = row; for (const c of w.creatures) for (const k of DK) if (c.gen === 0) this.seen[k][c.p[k]] ??= c.id; }
    // a steady change over the last few minutes, and the most likely reason
    const old = this.hist.find((h) => h.t > w.t - 210) ?? this.base; if (w.t - old.t < 90) return; let top = null, ts = 0;
    for (const k of T) { const d = row[k] - old[k], s = Math.abs(d) / (k === 'hue' || k === 'shade' ? 0.075 : 0.055); if (s > 1 && s > ts && (this.last[k] ?? -999) < w.t - 260) { ts = s; top = [k, d]; } }
    if (top) { const [k, d] = top; this.last[k] = w.t; w.events.push({ t: w.t, type: 'trend', gene: k, up: d > 0, by: Math.round(Math.abs(d) * 100), why: this.why(k, d, live) }); }
  }
  /** Compare who ate, who died and who had young with the herd as a whole. */
  why(k, d, live) {
    const w = this.w, m = mean(live, k), s = Math.max(0.05, spread(live, k, m)), since = w.t - 260; let best = null, bs = 0.28; const good = d > 0 ? 1 : -1;
    for (const [e, sign] of [['tree', 1], ['root', 1], ['reed', 1], ['fled', 1], ['hunger', -1], ['cold', -1], ['heat', -1], ['hunted', -1]]) { const a = this.acc[e].filter((q) => q.t > since); if (a.length < 3) continue; const z = ((mean(a, k) - m) / s) * sign * good * Math.min(1, a.length / 8); if (z > bs) { bs = z; best = [e, a.length]; } }
    const ids = best ? new Set(this.acc[best[0]].filter((q) => q.t > since).map((q) => q.id)).size : 0; return best ? { kind: best[0], n: ids } : { kind: 'chance', n: 0 };
  }
  reason(e) { return e; }
}
export const WORDS = {
  size: ['bigger', 'smaller'], legs: ['longer-legged', 'shorter-legged'], neck: ['longer-necked', 'shorter-necked'], girth: ['sturdier', 'slimmer'], snout: ['longer-snouted', 'shorter-snouted'], ears: ['bigger-eared', 'smaller-eared'], coat: ['woollier', 'thinner-coated'], eyes: ['bigger-eyed', 'smaller-eyed'], webs: ['more web-footed', 'less web-footed'], horns: ['bigger-horned', 'smaller-horned'], shade: ['darker', 'paler'], hue: ['a new color', 'a new color'], diet: ['keener on meat', 'less keen on meat'],
};
export { NAMES, LABEL, D };
