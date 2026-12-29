import {readCalendar} from './rhythm.js';
import {locateSprings} from './springs.js';
import {readFrontier,cleanLifeFlags} from './frontier-life.js';
import { indexItems } from './items.js';
import { readCare } from './care.js';
import { readExplore } from './explore.js';
// Saving a world, loading it back, and bringing over animals from the old game.
import { World, GROWN } from './world.js';
import { express, Q, D, DK, HUES } from './genes.js';
import { Rng } from '../core/rng.js';
import { clamp } from '../core/math.js';

const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const un = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const small = (a, k) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.round(clamp(a[i]) * k); return o; };
const floatField = (s, n) => { try { const a = un(s, Float32Array); return a.length === n && a.every(v => Number.isFinite(v) && v >= 0 && v <= 1) ? a : null; } catch { return null; } };
const KEEP = ['id', 'name', 'sex', 'x', 'z', 'h', 'age', 'life', 'energy', 'hp', 'mom', 'dad', 'gen', 'line', 'kids', 'cool', 'playAgain', 'sleepy', 'spark', 'fav', 'fed'];
const r2 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);

export function pack(w) {
  const L = w.land; return { v: 3, seed: w.seed, o: w.o, t: r2(w.t), tick: w.tick, start: w.start, rng: w.rng.s, nextId: w.nextId, count: w.count, weather: w.weather,
    land: { h: b64(L.h), grass: b64(small(L.grass, 255)), wet: b64(small(L.wet, 255)), warp: b64(L.warp), bare: b64(small(L.bare, 255)) },
    ...(w.weatherLife ? { climate: { snow: b64(L.snowpack), wet: b64(L.wet), ...(w.clouds.length?{clouds:w.clouds.map(({x,z,r,left})=>({x,z,r,left}))}:{}) } } : {}),
    plants: w.plants.map((p) => [p.id, p.kind, r2(p.x), r2(p.z), r2(p.food), r2(p.h), r2(p.a), r2(p.s), r2(p.age)]), trees: w.trees.map((t) => [t.k, r2(t.x), r2(t.z), r2(t.s), r2(t.a), t.r]), dens: w.dens, props: w.props.map(({ id, k, x, z, a, food, water, name }) => ({ id, k, x, z, a, ...(name==null?{}:{name}), ...(food == null ? {} : { food }), ...(water == null ? {} : { water }) })),
    creatures: w.creatures.filter((c) => c.dying == null).map((c) => ({ ...Object.fromEntries(KEEP.map((k) => [k, r2(c[k])])), ...(w.weatherLife ? { wetK: c.wetK } : {}),...(w.frontier?{thirst:r2(c.thirst??.18)}:{}), g: [c.g.q, c.g.d], preg: c.preg ? { t: r2(c.preg.t), dad: c.preg.dad, kids: c.preg.kids.map((k) => [k.genome.q, k.genome.d, k.news]) } : null })),
    tree: [...w.tree.values()].map((r) => [r.id, r.name, r.g.q, r.g.d, r.sex, r.mom, r.dad, r.gen, Math.round(r.born), r.died == null ? null : Math.round(r.died), r.cause, r.kids, r.log, r.line, r.by ?? 0, r.star ? 1 : 0, r.kit,...(w.frontier&&r.milestones?[cleanLifeFlags(r.milestones)]:[])]),
    ...(w.frontier?{frontier:{...readFrontier(w.frontier,L),clock:w.frontier.clock}}:{}),story: { hist: w.story.hist, base: w.story.base, last: w.story.last, seen: w.story.seen, next: w.story.next }, goal: w.goalState ?? null, ...(w.care ? { care: readCare(w.care) } : {}), ...((w.seen || w.views) ? { explore: { seen: Object.keys(w.seen ?? {}), views: w.views ?? [] } } : {}) };
}
export function unpack(s) {
  if (!s || s.v !== 3) return null; const w = new World({ ...s.o, seed: s.seed, families: [] }); w.o = s.o; Object.assign(w, { t: s.t, tick: s.tick, start: s.start, nextId: s.nextId, count: s.count, weather: s.weather, dens: s.dens, props: s.props ?? [] }); w.rng.s = s.rng; const L = w.land, D8 = (k, k2) => un(s.land[k], Uint8Array).forEach((v, i) => (L[k][i] = v / k2));
  L.h.set(un(s.land.h, Float32Array)); L.warp.set(un(s.land.warp, Float32Array)); D8('grass', 255); D8('wet', 255); D8('bare', 255); L.version++;
  if(L.frontier){w.frontier=readFrontier(s.frontier,L);w.frontier.clock=readCalendar(s.frontier?.clock,w.t,w.start);}
  w.yard = indexItems(w.props, L); w.care = readCare(s.care); if (s.explore) Object.assign(w, readExplore(s.explore,L.bound));
  w.plants = s.plants.map(([id, kind, x, z, food, h, a, sc, age]) => ({ id, kind, x, z, food, h, a, s: sc, age })); w.trees = s.trees.map(([k, x, z, sc, a, r]) => ({ k, x, z, s: sc, a, r })); w.tree.clear(); w.used.clear();
  for (const [id, name, q, d, sex, mom, dad, gen, born, died, cause, kids, log, line, by, star, kit,milestones] of s.tree) w.tree.set(id, { id, name, g: { q, d }, sex, mom, dad, gen, born, died, cause, kids, log, line, by, kit, star: !!star,...(w.frontier&&cleanLifeFlags(milestones)?{milestones:cleanLifeFlags(milestones)}:{}) });
  w.creatures = []; w.byId.clear(); for (const c of s.creatures) { const g = { q: c.g[0], d: c.g[1] }, o = { ...c, g, p: express(g), px: c.x, pz: c.z, ph: c.h, v: 0, act: 'idle', at: 0, next: 0.3, goal: null, fear: 0, held: false, swim: false, wetK: Number.isFinite(c.wetK) ? clamp(c.wetK) : 0, ...(w.frontier?{thirst:Number.isFinite(c.thirst)?clamp(c.thirst):.18}:{}), tired: 0, bad: {}, chill: 0, hurt: '', preg: c.preg ? { t: c.preg.t, dad: c.preg.dad, kids: c.preg.kids.map(([q, d, news]) => ({ genome: { q, d }, news })) } : null }; w.creatures.push(o); w.byId.set(o.id, o); w.used.add(o.name); }
  if(w.frontier&&!w.frontier.springs)w.frontier.springs=w.o.bare?[]:locateSprings(w);
  Object.assign(w.story, s.story); w.goalState = s.goal; w.tg = null; w.season(); if (s.climate || s.o.weatherLife) { w.enableWeather(); const snow = floatField(s.climate?.snow, L.wet.length), wet = floatField(s.climate?.wet, L.wet.length); if (snow) L.snowpack.set(snow); if (wet) L.wet.set(wet); if(Array.isArray(s.climate?.clouds)) w.clouds=s.climate.clouds.filter(c=>Number.isFinite(c?.x+c?.z+c?.left)&&Math.max(Math.abs(c.x),Math.abs(c.z))<=L.bound&&c.left>0&&c.left<=9&&c.r===9).slice(0,24).map(({x,z,r,left})=>({x,z,r,left})); } w.index(); w.sortKinds(); w.events.length = 0; return w;
}

// ---------------------------------------------------------------- the old game
const KEYS = ['creature-sim-autosave', 'creature-sim-slot-1', 'creature-sim-slot-2', 'creature-sim-slot-3', 'creature-sim-autosave-1', 'creature-sim-autosave-2', 'creature-sim-autosave-3', 'creature-sim-autosave-0'];
export function hasOld(store) { try { return KEYS.some((k) => store.getItem(k)); } catch { return false; } }
/** Read the newest save the old game left. It is only read, never changed. */
export async function readOld(store) {
  let best = null; for (const k of KEYS) { try { let s = store.getItem(k); if (!s) continue; if (s.startsWith('C2:')) { const b = atob(s.slice(3)), u = Uint8Array.from(b, (c) => c.charCodeAt(0)); s = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } const d = JSON.parse(s), a = d.world?.creatures ?? d.creatures; if (Array.isArray(a) && a.length && (!best || (d.timestamp ?? 0) > (best.timestamp ?? 0))) best = { timestamp: d.timestamp ?? 0, creatures: a, names: new Map((d.lineageNames ?? []).filter((n) => Array.isArray(n))) }; } catch { /* a damaged save is skipped */ } } return best;
}
const RAMPDEG = [40, 41, 32, 16, 347, 281, 220, 173, 104];
function hueOf(deg) { let b = 0, bd = 999; RAMPDEG.forEach((r, i) => { const d = Math.abs(((deg - r + 540) % 360) - 180) + (i < 2 ? 6 : 0); if (d < bd) { bd = d; b = i; } }); return b / (HUES.length - 1); }
/** The closest body in the new world for an animal from the old one. */
export function oldGenes(c, seed = 1) {
  const g = c.genes ?? {}, r = new Rng((c.id ?? 1) * 7919 + seed), v = (x, d) => (typeof x === 'object' && x ? x.expressed ?? x.allele1 ?? d : typeof x === 'number' && isFinite(x) ? x : typeof x === 'boolean' ? +x : d), hunter = v(g.predator, 0) > 0.5 || v(g.diet, 0) > 0.7, sp = clamp((v(g.speed, 1) - 0.2) / 1.8), se = clamp((v(g.sense, 90) - 20) / 180), fl = clamp(v(g.flying, 0.1)), bu = clamp(v(g.burrowing, 0.1));
  const base = { size: clamp(0.42 + (v(g.metabolism, 1) - 1) * 0.2 + (hunter ? 0.14 : 0) + r.range(-0.08, 0.08)), legs: clamp(0.12 + sp * 0.75), neck: r.range(0.1, 0.4), girth: clamp(0.75 - sp * 0.5), snout: clamp(0.25 + bu * 0.6 + (hunter ? 0.25 : 0)), ears: clamp(0.2 + se * 0.6 + fl * 0.2), tail: r.range(0.35, 0.75), coat: r.range(0.2, 0.55), eyes: clamp(0.25 + v(g.nocturnal, 0.5) * 0.6), webs: clamp(v(g.aquatic, 0.1) * 1.1), hue: hueOf(v(g.hue, 200)), shade: r.range(0.12, 0.4), marks: 0.8, grain: r.range(0.3, 0.8), horns: clamp(v(g.spines, 0.2)), nerve: clamp(v(g.aggression, 1) / 2.2), social: clamp(v(g.herdInstinct, 0.5) * 0.7 + v(g.packInstinct, 0) * 0.4 + 0.2), diet: hunter ? 0.92 : clamp(v(g.diet, 0) * 0.5) };
  base.ear = fl > 0.5 ? 'fan' : se > 0.6 ? 'tall' : r.pick(['round', 'point', 'lop']); base.tailShape = base.webs > 0.5 ? 'fan' : r.pick(['nub', 'brush', 'whip', 'curl']); base.horn = base.horns > 0.35 ? r.pick(['nubs', 'sweep', 'spiral']) : 'none'; base.coatMark = r.pick(D.coatMark.slice(1)); base.magic = (g.mutations?.length || (g.disorders ?? []).some((d) => /albin/i.test(d?.name ?? d))) ? 'pearl' : 'none'; const q = [], d = []; for (const k of Q) q.push(r2(base[k]), r2(base[k])); for (const k of DK) { const i = Math.max(0, D[k].indexOf(base[k])); d.push(i, i); } return { q, d };
}
export function bringOld(old, seed) {
  const w = new World({ seed, families: [], wild: true }); const alive = old.creatures.filter((c) => c && c.alive !== false && c.genes).slice(0, 60); let [x, z] = w.find(0, w.rng, 16); for (const c of alive) { const g = oldGenes(c, seed), p = express(g); let px = x + w.rng.range(-7, 7), pz = z + w.rng.range(-7, 7); if (p.hunter) { px += 18; } if (w.land.height(px, pz) < 0.3) { px = x; pz = z; } const nm = old.names.get(c.id) ?? c.name; w.make(g, px, pz, { age: GROWN + w.rng.range(0, 120), sex: (c.genes.sex?.expressed ?? c.genes.sex) === 'male' ? 1 : (c.genes.sex ? 0 : w.rng.int(2)), energy: 0.8, name: typeof nm === 'string' && nm && nm.length < 22 && !w.used.has(nm) ? nm : undefined }); } w.events.length = 0; return alive.length ? w : null;
}
