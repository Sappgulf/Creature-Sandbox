// The living world. Fixed steps, no clocks, no outside chance: the same seed
// and the same nudges always give the same history.
import { Rng } from '../core/rng.js';
import { clamp, lerp, smooth, hyp, wrap, TAU } from '../core/math.js';
import { Land, SIZE, HALF, GN, GS } from './land.js';
import { founder, child, express, apart, apartBelow, furColor, KIN, D, DK, QI } from './genes.js';
import { name } from './names.js';
import { blocked, editItem, indexItems, nearest, slide, viaGate, refugeClimate } from './items.js';
import { recordCare } from './care.js';
import { Story } from './story.js';
import {newFrontier,campRows,renameCamp,hydration,drinkChoice,drinkAt,trailSpeed,migrationChoice,stepFrontier,safeTrail,recordMigrationTrail,familyFood,lifeEvent} from './frontier-life.js';
import {makeCalendar,calendarAt,setCalendarPace} from './rhythm.js';
import {FRONTIER_LIFE,BIRTH_RECOVERY,fertilePartner,readyToCourt,relatedness,breedingPressure,frontierLitter,nightSleepRate,nightSleepAt,nightVision} from './breeding.js';
import { locateSprings,ecologyRows,springActive } from './springs.js';
import { weatherSoil, plantWeather, WATER_FOOD, NOVEL_FOOD, nextWetness, weatherChill, shelterAt, needsDryShelter, safeForagePath, novelPreference, stepBarrels, creatureWeather } from './weather.js';

export const STEP = 0.1, DAY = 90, SEASON = 90, YEAR = SEASON * 4, GROWN = 66, LIFE = 430, CROWD = 100, FRONTIER_CROWD = 180;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const PLANTS = { pumpkin: { max: 8, r: 0.4 }, bush: { max: 6, r: 0.55 }, tree: { max: 9, r: 0.45 }, root: { max: 5, r: 0.3 }, reed: { max: 5, r: 0.4 }, pear: { max: 6, r: 0.6 }, snowberry: { max: 6, r: 0.55 }, waterleaf: { max: 5, r: 0.45 }, morel: { max: 6, r: 0.38 }, lotus:{max:6,r:.55}, sunpetal:{max:6,r:.42}, fall: { max: 1, r: 0.2 } };

/** Starter families. Each looks like itself, and most carry something hidden. */
export const KITS = {
  meadow: { name: 'Meadow family', base: { size: 0.42, legs: 0.34, neck: 0.26, girth: 0.6, snout: 0.32, ears: 0.5, tail: 0.5, coat: 0.42, eyes: 0.55, webs: 0.12, hue: 0.2, shade: 0.22, marks: 0.8, grain: 0.7, horns: 0.3, nerve: 0.45, social: 0.7, diet: 0.06, ear: 'lop', tailShape: 'brush', coatMark: 'patch', horn: 'none' }, hidden: { horn: 'spiral', magic: 'star' } },
  stilt: { name: 'Stilt family', base: { size: 0.44, legs: 0.6, neck: 0.5, girth: 0.32, snout: 0.35, ears: 0.55, tail: 0.6, coat: 0.2, eyes: 0.6, webs: 0.1, hue: 0.32, shade: 0.3, marks: 0.85, grain: 0.45, horns: 0.35, nerve: 0.4, social: 0.6, diet: 0.05, ear: 'point', tailShape: 'whip', coatMark: 'spot', horn: 'nubs' }, hidden: { ear: 'tall', horn: 'antler', magic: 'glow' } },
  frost: { name: 'Frost family', base: { size: 0.52, legs: 0.24, neck: 0.18, girth: 0.72, snout: 0.4, ears: 0.2, tail: 0.5, coat: 0.82, eyes: 0.5, webs: 0.14, hue: 0.03, shade: 0.12, marks: 0.75, grain: 0.55, horns: 0.5, nerve: 0.5, social: 0.75, diet: 0.05, ear: 'round', tailShape: 'nub', coatMark: 'saddle', horn: 'nubs' }, hidden: { horn: 'spiral', magic: 'pearl' } },
  dune: { name: 'Dune family', base: { size: 0.3, legs: 0.42, neck: 0.22, girth: 0.35, snout: 0.55, ears: 0.78, tail: 0.66, coat: 0.1, eyes: 0.7, webs: 0.05, hue: 0.24, shade: 0.16, marks: 0.7, grain: 0.5, horns: 0.2, nerve: 0.35, social: 0.55, diet: 0.1, ear: 'fan', tailShape: 'brush', coatMark: 'mask', horn: 'none' }, hidden: { tailShape: 'curl', horn: 'uni', magic: 'ember' } },
  reed: { name: 'Reed family', base: { size: 0.36, legs: 0.34, neck: 0.34, girth: 0.5, snout: 0.45, ears: 0.3, tail: 0.62, coat: 0.34, eyes: 0.5, webs: 0.74, hue: 0.84, shade: 0.3, marks: 0.8, grain: 0.5, horns: 0.3, nerve: 0.5, social: 0.6, diet: 0.08, ear: 'round', tailShape: 'fan', coatMark: 'stripe', horn: 'none' }, hidden: { ear: 'tuft', horn: 'crest', magic: 'moss' } },
  aster: { name: 'Aster family', base: { size: 0.32, legs: 0.39, neck: 0.3, girth: 0.5, snout: 0.21, ears: 0.88, tail: 0.67, coat: 0.48, eyes: 0.8, webs: 0.17, hue: 0.52, shade: 0.17, marks: 0.88, grain: 0.68, horns: 0.46, nerve: 0.32, social: 0.83, diet: 0.06, ear: 'tall', tailShape: 'curl', coatMark: 'speckle', horn: 'uni' }, hidden: { magic: 'star' } },
  briar: { name: 'Briar family', base: { size: 0.54, legs: 0.6, neck: 0.42, girth: 0.46, snout: 0.37, ears: 0.5, tail: 0.72, coat: 0.41, eyes: 0.6, webs: 0.29, hue: 0.91, shade: 0.27, marks: 0.88, grain: 0.45, horns: 0.78, nerve: 0.71, social: 0.6, diet: 0.07, ear: 'tuft', tailShape: 'fan', coatMark: 'ring', horn: 'antler' }, hidden: { magic: 'moss' } },
  mossback: { name: 'Mossback family', base: { size: 0.45, legs: 0.23, neck: 0.18, girth: 0.68, snout: 0.86, ears: 0.34, tail: 0.51, coat: 0.52, eyes: 0.48, webs: 0.24, hue: 0.96, shade: 0.35, marks: 0.8, grain: 0.65, horns: 0.25, nerve: 0.38, social: 0.72, diet: 0.05, ear: 'tuft', tailShape: 'brush', coatMark: 'saddle', horn: 'nubs' }, hidden: { magic: 'moss' } },
  cliffhorn: { name: 'Cliffhorn family', base: { size: 0.61, legs: 0.87, neck: 0.68, girth: 0.33, snout: 0.32, ears: 0.32, tail: 0.45, coat: 0.6, eyes: 0.74, webs: 0.08, hue: 0.10, shade: 0.23, marks: 0.80, grain: 0.48, horns: 0.86, nerve: 0.68, social: 0.56, diet: 0.06, ear: 'point', tailShape: 'nub', coatMark: 'stripe', horn: 'spiral' }, hidden: { horn: 'antler', magic: 'pearl' } },
  hunter: { name: 'Hunter pack', base: { size: 0.6, legs: 0.55, neck: 0.18, girth: 0.42, snout: 0.7, ears: 0.55, tail: 0.75, coat: 0.45, eyes: 0.6, webs: 0.2, hue: 0.62, shade: 0.55, marks: 0.7, grain: 0.6, horns: 0, nerve: 0.8, social: 0.6, diet: 0.93, ear: 'point', tailShape: 'brush', coatMark: 'stripe', horn: 'none' }, hidden: { ear: 'tuft', magic: 'ember' } },
};

export function lineage(record) {
  const names = (record?.kit ?? '').split('+').map(k => KITS[k]?.name.replace(' family', '')).filter(Boolean);
  return names.length > 1 ? names.join(' × ') : '';
}

const near2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

function playmate(o, c) {
  if (!o || o.dying != null || o.held || o.swim || o.age >= GROWN || o.energy <= 0.45 || o.fear >= 0.2) return false;
  if (o.act === 'play' || o.goal?.play) return o.goal?.id === c.id;
  return o.act === 'idle' || o.act === 'sit' || o.act === 'groom' || (o.act === 'walk' && !o.goal?.id && !o.goal?.plant);
}

function comfortable(c) {
  return c.age >= GROWN && !c.held && !c.swim && c.dying == null && c.fear < 0.2 &&
    c.energy > (c.p.hunter ? 0.74 : 0.66) && c.hp > 0.5 && c.sleepy < 0.75 &&
    !(c.hot > 0.12 || c.cold > 0.12);
}

function freeToGreet(c, now) {
  return comfortable(c) && (c.greetAfter ?? 0) <= now &&
    (c.act === 'idle' || c.act === 'sit' || (c.act === 'walk' && c.goal?.roam));
}

export class World {
  constructor(o = {}) {
    this.socialPlay = false;
    this.seed = (o.seed ?? 4243) >>> 0; this.o = o; this.rng = new Rng(this.seed ^ 0x9e3779b9); this.t = 0; this.tick = 0; this.start = o.start ?? 0.04; this.nextId = 1; this.creatures = []; this.plants = []; this.dens = []; this.props = []; this.meat = []; this.clouds = []; this.tree = new Map(); this.events = []; this.used = new Set(); this.byId = new Map(); this.trees = []; this.marks = []; this.calls = [];
    this.land = new Land(this.seed, o.land); if(this.land.frontier){this.frontier=newFrontier();this.frontier.clock=makeCalendar(this.start);} this.gridOrigin=this.land.half+16;this.yard = indexItems(this.props, this.land); this.weather = { kind: 'clear', left: 40, k: 0 }; this.count = { born: 0, died: 0, hunted: 0, gen: 0 }; this.story = new Story(this); this.grid = new Map(); this.night = 0; this.fertile = o.fertile ?? 1; this.due = 0; this.kinds = [];
    if (!o.bare) this.dress(o); if(this.frontier)this.frontier.springs=o.bare?[]:locateSprings(this); this.season(); if (o.weatherLife) this.enableWeather(); this.index();
    for (const [kit, n, at] of o.families ?? [['meadow', 8], ['stilt', 7], ['frost', 6], ['hunter', 3]]) this.arrive(kit, n, at);
    this.events.length = 0;
  }
  campRows(){return campRows(this);}
  ecologyRows(){return ecologyRows(this);}
  calendarAt(t=this.t){return calendarAt(this.frontier?.clock,t,this.start);}
  setCalendarPace(pace){if(!this.frontier||!setCalendarPace(this.frontier.clock,this.t,pace))return false;this.season();return true;}
  renameCamp(id,name){return renameCamp(this,id,name);}
  // ------------------------------------------------------------ setting up
  dress(o) {
    const r = new Rng(this.seed ^ 0x2545f491), L = this.land, w = new Float32Array(5), spots = []; const ok = (x, z, d) => { for (const s of spots) if ((s[0] - x) ** 2 + (s[1] - z) ** 2 < d * d) return false; spots.push([x, z]); return true; };
    // landmarks first: one for each climate, one on the islet, one by the lake
    this.marks = []; const flat = (x, z) => { const h = L.height(x, z); let e = 0; for (let i = 0; i < 6; i++) e = Math.max(e, Math.abs(L.height(x + Math.cos(i * 1.047) * 2.6, z + Math.sin(i * 1.047) * 2.6) - h)); return e; };
    const mark = (k, R, score, wet) => { let b = null, bs = -1e9; for (let i = 0; i < 700; i++) { const x = r.range(-50, 50), z = r.range(-50, 50), h = L.height(x, z); if (h < (wet ? -0.4 : 0.55) || h > 6.5) continue; L.zoneAt(x, z, w); const q = score(x, z, w, h) - flat(x, z) * 0.7 + r.next() * 0.25; if (q > bs) { bs = q; b = [x, z]; } } if (b && bs > -5) { this.marks.push({ k, x: b[0], z: b[1], a: r.next() * TAU, r: R }); for (let i = 0; i < 7; i++) spots.push(i ? [b[0] + Math.cos(i * 1.047) * R * 0.8, b[1] + Math.sin(i * 1.047) * R * 0.8] : b); } }, off = (x, z, [a, b], d) => -Math.abs(hyp(x - a, z - b) - d) * 0.2;
    if (!o.small) { mark('ring', 2.6, (x, z, w) => w[0] * 2 + off(x, z, L.lake, 14)); mark('oldoak', 1.3, (x, z, w) => w[2] * 2 + off(x, z, [L.dirs[1][0] * 38, L.dirs[1][1] * 38], 0) * 0.3); mark('spring', 2.2, (x, z, w) => w[1] * 2 + off(x, z, L.tarn, 14)); mark('arch', 1.9, (x, z, w) => w[3] * 2 + off(x, z, [L.dirs[2][0] * 38, L.dirs[2][1] * 38], 0) * 0.3); mark('spiral', 1.9, (x, z, w) => w[4] * 2 + off(x, z, [L.dirs[3][0] * 36, L.dirs[3][1] * 36], 0) * 0.3, true); const q = L.islet; this.marks.push({ k: 'nest', x: q[0], z: q[1], a: 0.4, r: 1.4 }); spots.push([q[0], q[1]]);
      for (const isle of L.extraIsles) {
        this.marks.push({ k: isle.k, x: isle.x, z: isle.z, a: 0.3, r: 2.4 });
        spots.push([isle.x, isle.z]);
        for (let k = 0; k < 6; k++) spots.push([isle.x + Math.cos(k * 1.047) * 2, isle.z + Math.sin(k * 1.047) * 2]);
      }
      for (const region of L.regions) {
        let best=null,score=-Infinity;
        for(let j=0;j<360;j++){
          const a=r.next()*TAU,d=Math.sqrt(r.next())*region.r*.7,x=region.x+Math.cos(a)*d,z=region.z+Math.sin(a)*d,h=L.height(x,z);
          if(h<.38||h>6.6||Math.max(Math.abs(x),Math.abs(z))<65||spots.some(s=>hyp(x-s[0],z-s[1])<5))continue;
          const q=2-d*.07-flat(x,z)*1.4;
          if(q>score){score=q;best=[x,z];}
        }
        if(best){this.marks.push({k:region.k,x:best[0],z:best[1],a:r.next()*TAU,r:2.1});spots.push(best);for(let j=0;j<6;j++)spots.push([best[0]+Math.cos(j*1.047)*2,best[1]+Math.sin(j*1.047)*2]);}
      }
      const sp = this.marks.find((m) => m.k === 'spring'); if (sp) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const d = hyp(i, j) / 2.6; if (d < 1) L.warp[L.cell(sp.x + i * GS, sp.z + j * GS)] += 0.42 * (1 - d * d); } }
    const plenty = o.plenty ?? 1,span=L.frontier?L.half-4:60,factor=L.frontier?4:1;
    for (let i = 0; i < 2600*factor && this.plants.length < (L.frontier?760:o.land?.wide ? 245 : 190); i++) { const x = r.range(-span, span), z = r.range(-span, span), h = L.height(x, z); L.zoneAt(x, z, w); const q = r.next();
      if (h > -0.75 && h < -0.12 && q < 0.6 * w[4] + 0.05) { if (ok(x, z, 2.4)) this.plant('reed', x, z, r); continue; }
      if (h < 0.4 || h > 6) continue;
      if (q < (0.055 * w[0] + 0.05 * w[2] + 0.045 * w[1] + 0.026 * w[3] + 0.05 * w[4]) * plenty) { if (ok(x, z, 3.2)) this.plant('bush', x, z, r); }
      else if (q > 1 - (0.012 * w[0] + 0.035 * w[1] + 0.12 * w[2] + 0.09 * w[3] + 0.03 * w[4]) * plenty) { if (ok(x, z, 4.4)) this.plant('tree', x, z, r); }
      else if (q > 0.5 && q < 0.5 + (0.085 * w[1] + 0.1 * w[3] + 0.006 * w[0]) * plenty) { if (ok(x, z, 3)) this.plant('root', x, z, r); } }
    for (const isle of L.extraIsles) {
      const kind = isle.k === 'cairn' ? 'snowberry' : isle.k === 'basalt' ? 'pear' : 'waterleaf';
      let n = 0;
      for (let j = 0; j < 180 && n < 4; j++) {
        const a = r.next() * TAU, d = r.range(3, 13), x = isle.x + Math.cos(a)*d, z = isle.z + Math.sin(a)*d, h = L.height(x,z);
        if (kind === 'waterleaf' ? h > -0.92 && h < -0.12 : h > 0.5 && h < 5) {
          if (ok(x,z,1.7)) { this.plant(kind,x,z,r); n++; }
        }
      }
    }
    for(const region of L.regions){
      const kind=region.k==='glacier'?'snowberry':region.k==='redmesa'?'pear':region.k==='delta'?'waterleaf':region.k==='cedar'?'morel':'bush';
      let n=0;
      for(let j=0;j<220&&n<7;j++){
        const a=r.next()*TAU,d=r.range(4,region.r*.68),x=region.x+Math.cos(a)*d,z=region.z+Math.sin(a)*d,h=L.height(x,z);
        if(kind==='waterleaf'?h<-.12&&h>-.95:h>.45&&h<6.3)if(ok(x,z,2.1)){this.plant(kind,x,z,r);n++;}
      }
    }
    // scenery with no food on it still gives cover and gets walked around
    for (let i = 0; i < 6400*factor && this.trees.length < (L.frontier?1450:o.land?.wide ? 440 : 360); i++) { const x = r.range(-span, span), z = r.range(-span, span), h = L.height(x, z); if (h < 0.35 || h > 7 || Math.abs(L.height(x + 0.8, z) - L.height(x - 0.8, z)) + Math.abs(L.height(x, z + 0.8) - L.height(x, z - 0.8)) > 1.5) continue; L.zoneAt(x, z, w); const q = r.next(); let k = null;
      let a = q; for (const [zi, list] of [[2, [['oak', 0.15], ['beech', 0.17], ['birch', 0.12], ['log', 0.02], ['stump', 0.02], ['rock', 0.01]]], [1, [['pine', 0.25], ['snag', 0.02], ['crag', 0.028], ['rock', 0.02]]], [3, [['cactus', 0.05], ['palm', 0.028], ['acacia', 0.026], ['mesa', 0.018], ['rock', 0.012]]], [4, [['willow', 0.045], ['mangrove', 0.05], ['log', 0.012]]], [0, [['oak', 0.012], ['birch', 0.005], ['rock', 0.014]]]]) { if (w[zi] < 0.42) continue; for (const [n, p] of list) { a -= p * w[zi]; if (a < 0) { k = n; break; } } if (k) break; }
      if (k && ok(x, z, { rock: 2.5, crag: 3.4, mesa: 3.6, log: 2.6, stump: 2 }[k] ?? 2.6)) this.trees.push({ k, x, z, s: r.range(0.75, 1.25), a: r.next() * TAU, r: { rock: 0.72, crag: 1.15, mesa: 1.2, log: 0.8, stump: 0.32, snag: 0.25 }[k] ?? 0.34 }); }
    if(L.frontier){
      // Separate seed stream, after the original landmarks and scenery.
      const specialty=new Rng(this.seed^0x686a70);
      for(const region of L.regions.filter(q=>q.k==='delta'||q.k==='flowerhill')){
        const kind=region.k==='delta'?'lotus':'sunpetal';let n=0;
        for(let i=0;i<300&&n<9;i++){const a=specialty.next()*TAU,d=specialty.range(4,region.r*.8),x=region.x+Math.cos(a)*d,z=region.z+Math.sin(a)*d,h=L.height(x,z);
          if((kind==='lotus'?h<-.12&&h>-.95:h>.48&&h<4.8)&&ok(x,z,2.2)){this.plant(kind,x,z,specialty);n++;}
        }
      }
    }
  }
  plant(kind, x, z, r = this.rng) { const d = PLANTS[kind], p = { id: this.nextId++, kind, x, z, food: d.max * (kind === 'fall' ? 1 : r.range(0.5, 1)), h: kind === 'tree' ? r.range(...(this.o.treeH ?? [1.6, 2.8])) : 0.4, a: r.next() * TAU, s: r.range(0.85, 1.15), age: 1, made: this.t }; this.plants.push(p); this.pg = null; return p; }
  find(zone, r = this.rng, rad = 40) { const L = this.land;
    if(L.frontier && zone!=null && zone!==0){const q=L.regions.find(p=>p.zone===zone);if(q){for(let i=0;i<300;i++){const a=r.next()*TAU,d=Math.sqrt(r.next())*q.r*.64,x=q.x+Math.cos(a)*d,z=q.z+Math.sin(a)*d,h=L.height(x,z);if(h>.45&&h<5.8&&L.zoneOf(x,z)===zone)return [x,z];}}rad=L.half-5;}
    for (let i = 0; i < 400; i++) { const x = r.range(-rad, rad), z = r.range(-rad, rad); if (L.height(x, z) > 0.45 && L.height(x, z) < 5 && (zone == null || L.zoneOf(x, z) === zone || i > 300)) return [x, z]; } return [0, 0]; }
  frontierRoom(){return Math.max(0,FRONTIER_CROWD-this.creatures.length-this.creatures.reduce((n,c)=>n+(c.preg?.kids.length??0),0));}
  arrive(kit, n, at) {
    if(this.land.frontier){n=Math.min(n,this.frontierRoom());if(n<=0)return [];}
    const K = KITS[kit], zone = { meadow: 0, stilt: 0, frost: 1, dune: 3, reed: 4, aster: 0, briar: 2, mossback: 2, cliffhorn: 1, hunter: 2 }[kit], [x, z] = at ?? this.find(zone, this.rng, kit === 'meadow' || kit === 'stilt' ? 18 : 40), out = [], line = this.nextId;
    for (let i = 0; i < n; i++) { const hidden=this.rng.chance(0.4)?K.hidden:{};const g = founder(this.rng, K.base, this.frontier&&kit==='cliffhorn'&&i%3===0?{...hidden,magic:'moon'}:hidden, 0.055), a = this.rng.next() * TAU, d = Math.sqrt(this.rng.next()) * 4.5; let px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (this.land.height(px, pz) < 0.2) { px = x; pz = z; } out.push(this.make(g, px, pz, { age: GROWN + this.rng.range(0, 110), sex: i % 2, line, kit, energy: 0.8 })); }
    if(this.frontier&&out[0])recordMigrationTrail(this,out[0]);
    this.events.push({ t: this.t, type: 'arrive', kit, x, z, n, id: out[0]?.id }); return out;
  }
  make(g, x, z, o = {}) {
    const p = express(g), id = this.nextId++, r = this.rng, c = { id, name: o.name ?? name(r, this.used), g, p, sex: o.sex ?? r.int(2), x, z, px: x, pz: z, h: o.h ?? r.range(-3, 3), ph: 0, v: 0, age: o.age ?? 0, life: (this.frontier?FRONTIER_LIFE:LIFE) * r.range(0.86, 1.16) * (1 + 0.1 * p.size), energy: o.energy ?? 0.7, hp: 1, chill: 0, act: 'idle', at: 0, next: r.range(0, 0.6), goal: null, mom: o.mom ?? 0, dad: o.dad ?? 0, gen: o.gen ?? 0, line: o.line ?? id, kids: 0, preg: null, cool: r.range(4, 24), sleepy: 0, fear: 0, spark: 0, held: false, fav: false, swim: false, wetK: 0, ...(this.frontier?{thirst:.18}:{}), target: 0, hurt: '', fed: { grass: 0, bush: 0, tree: 0, root: 0, reed: 0, meat: 0, milk: 0 }, tired: 0, bad: {} };
    c.ph = c.h; this.used.add(c.name); this.creatures.push(c); this.byId.set(id, c); this.tree.set(id, { id, name: c.name, g, sex: c.sex, mom: c.mom, dad: c.dad, gen: c.gen, born: this.t - c.age, died: null, cause: '', kids: [], log: [], line: c.line, kit: o.kit }); return c;
  }
  note(c, text) { const r = this.tree.get(c.id); if (r) { r.log.push([Math.round(this.t), text]); if (r.log.length > 24) r.log.splice(1, 1); } }

  edge(margin=2){return this.land.half-margin;}
  // ------------------------------------------------------------ time and climate
  season() {
    if(this.frontier){const c=this.calendarAt();this.calendar=c;this.year=c.year;this.yp=c.yp;this.si=c.si;this.sT=.37*Math.cos(TAU*(c.yp-.375))+(this.o.warmer??0);this.dp=c.dp;this.night=smooth(.62,.74,c.dp)*(1-smooth(.92,1,c.dp));return;}
    const y = ((this.t / YEAR + this.start) % 1 + 1) % 1; this.year = Math.floor(this.t / YEAR + this.start); this.yp = y; this.si = Math.floor(y * 4); this.sT = 0.37 * Math.cos(TAU * (y - 0.375)) + (this.o.warmer ?? 0); const d = (this.t / DAY + 0.12) % 1; this.dp = d; this.night = smooth(0.62, 0.74, d) * (1 - smooth(0.92, 1, d)); }
  enableWeather() {
    this.weatherLife = true;
    if (this.land.snowpack) return;
    const L = this.land;
    L.snowpack = new Float32Array(L.gn * L.gn);
    for (let k = 0; k < L.gn * L.gn; k++) if (L.cellHeight(k) > 0.16) L.snowpack[k] = smooth(-0.24, -0.5, L.baseT(k) + this.sT);
  }
  /** The air at a place, -1 (bitter) to 1 (scorching). */
  ambient(x, z) { return this.land.baseT(this.land.cell(x, z)) + this.sT - 0.07 * this.night - (this.weather.kind === 'rain' ? 0.07 * this.weather.k : 0) - (this.weather.kind === 'snow' ? 0.1 * this.weather.k : 0) + (this.weather.kind === 'heat' ? 0.16 * this.weather.k : 0); }
  temp(x, z) { const t = this.ambient(x, z); return (this.yard.sunstone.length || this.yard.shade.length) && this.land.height(x, z) > 0 ? t + refugeClimate(this.yard, x, z) : t; }
  snow(x, z) { const k = this.land.cell(x, z); return this.weatherLife ? this.land.snowpack[k] : smooth(-0.24, -0.5, this.land.baseT(k) + this.sT); }
  /** The colour of the ground a creature stands on, for hiding. */
  ground(x, z) { const L = this.land, k = L.cell(x, z), z5 = k * 5, W = L.zone, g = L.grass[k]; const G = [[0.33, 0.45, 0.17], [0.42, 0.44, 0.34], [0.24, 0.33, 0.14], [0.8, 0.66, 0.42], [0.25, 0.38, 0.27]], S = [0.46, 0.36, 0.22]; const c = [0, 0, 0]; for (let q = 0; q < 5; q++) for (let i = 0; i < 3; i++) c[i] += W[z5 + q] * (q === 3 ? G[q][i] : lerp(S[i], G[q][i], clamp(g * 1.6))); const s = this.snow(x, z); for (let i = 0; i < 3; i++) c[i] = lerp(c[i], [0.9, 0.92, 0.96][i], s); return c; }
  /** 0 = stands right out, 1 = very hard to see here. */
  hidden(c) { const g = this.ground(c.x, c.z), a = c.p.color, d = Math.sqrt((g[0] - a[0]) ** 2 * 0.9 + (g[1] - a[1]) ** 2 * 1.3 + (g[2] - a[2]) ** 2 * 0.7); return clamp(1 - d / 0.52); }
  comfort(c, T) { if (this.weatherLife) T -= weatherChill(c, this.weather); const w = c.p.warmth * (c.age < GROWN ? 0.8 : 1) + (c.act === 'sleep' ? 0.12 : 0) + (c.huddle ?? 0) * 0.14; const cold = clamp((-0.16 - (T + w * 0.72)) / 0.3), hot = clamp((T + w * 0.62 - 0.72) / 0.3); return [cold, hot]; }

  // ------------------------------------------------------------ one step
  step() {
    this.t += STEP; this.tick++; this.season(); const r = this.rng, L = this.land;
    const W = this.weather; W.left -= STEP; W.k = clamp(W.k + (W.left > 4 ? 0.05 : -0.04)); if (W.left <= 0) { const q = r.next(), s = this.si; W.kind = W.kind !== 'clear' ? 'clear' : this.o.dry ? (q < 0.7 ? 'heat' : 'clear') : s === 3 ? (q < 0.6 ? 'snow' : 'clear') : s === 1 ? (q < 0.3 ? 'rain' : q < 0.55 ? 'heat' : 'clear') : q < 0.55 ? 'rain' : q < 0.75 ? 'wind' : 'clear'; W.left = W.kind === 'clear' ? r.range(30, 60) : r.range(18, 34); W.k = 0; }
    // grass: a sixteenth of the island each step
    const grow = [1.45, 1, 0.65, 0.16][this.si] * (this.o.dry ? 0.3 : 1) * (W.kind === 'rain' ? 1 + 1.3 * W.k : W.kind === 'heat' ? 0.5 : 1); const growStride=L.frontier?32:16; for (let k = this.tick % growStride; k < L.gn * L.gn; k += growStride) { if (this.weatherLife) weatherSoil(L, k, W, this.sT, STEP * growStride); const c = L.cap(k), g = L.grass[k]; L.grass[k] = c <= 0 ? Math.max(0, g - 0.05) : clamp(g + (0.0046 * g * (1 - g / c) + 0.0002 * c) * grow * (this.weatherLife ? 1 - 0.7 * L.snowpack[k] : 1) * STEP * growStride, 0, c); L.trod[k] *= L.frontier?0.985**2:0.985; if (L.bare[k] > 0) L.bare[k] = Math.max(0, L.bare[k] - (L.frontier?.0008:.0004)); }
    for (const c of this.clouds) { c.left -= STEP; const R = c.r; for (let z = c.z - R; z <= c.z + R; z += GS) for (let x = c.x - R; x <= c.x + R; x += GS) if (hyp(x - c.x, z - c.z) < R) { const k = L.cell(x, z), cap = L.cap(k); L.wet[k] = Math.min(1, L.wet[k] + 0.0035); if (cap > 0) L.grass[k] = Math.min(cap, L.grass[k] + 0.0075); L.bare[k] = Math.max(0, L.bare[k] - 0.004); } for (const p of (this.frontier?this.foodCandidates(c,R):this.plants)) if (p.kind !== 'fall' && near2(p, c) < R * R) p.food = Math.min(PLANTS[p.kind].max, p.food + 0.02); } this.clouds = this.clouds.filter((c) => c.left > 0);
    if (this.weatherLife && this.yard.barrel.length) stepBarrels(this, STEP);
    if(this.frontier)stepFrontier(this);
    this.calls = this.calls.filter((c) => (c.left -= STEP) > 0);
    for (let i = this.plants.length - 1; i >= 0; i--) { const p = this.plants[i]; if (p.age < 1) {
      const growth = this.weatherLife && NOVEL_FOOD.has(p.kind) ? plantWeather(p.kind, L.wet[L.cell(p.x,p.z)], this.ambient(p.x,p.z), this.snow(p.x,p.z), W).growth : 1;
      p.age = Math.min(1, p.age + STEP / 14 * Math.max(0.28, growth)); continue;
    } if (p.kind === 'fall') { p.food -= STEP / 70 * (this.weatherLife && W.kind === 'heat' ? 1.5 : 1); if (p.food <= 0) this.plants.splice(i, 1); continue; } const m = PLANTS[p.kind].max, s = p.kind === 'root' ? [0.8, 0.7, 1, 0.9] : p.kind === 'tree' ? [0.6, 1.25, 1.35, 0.2] : [0.9, 1.3, 0.9, 0.14]; if (this.weatherLife || NOVEL_FOOD.has(p.kind)) {
      const k = L.cell(p.x, p.z), effect = plantWeather(p.kind, L.wet[k], this.ambient(p.x,p.z), this.snow(p.x,p.z), W);
      const seasonal = p.kind === 'snowberry' ? [0.8,0.6,1.1,1.25][this.si] : p.kind === 'pear' ? [1,1.4,0.85,0.36][this.si] : s[this.si];
      p.food = clamp(p.food + (0.03 * seasonal * effect.growth * (this.o.dry ? 0.45 : 1) - effect.wilt) * STEP, 0, m);
    } else p.food = Math.min(m, p.food + 0.03 * s[this.si] * (this.o.dry ? 0.45 : 1) * STEP); if (p.kind === 'tree' && p.food > 5 && r.chance(0.0016)) { const a = r.next() * TAU; this.plant('fall', p.x + Math.cos(a) * 1.3, p.z + Math.sin(a) * 1.3); p.food -= 1; } }
    for (let i = this.meat.length - 1; i >= 0; i--) { const m = this.meat[i]; m.left -= STEP / 80; if (m.left <= 0) this.meat.splice(i, 1); }
    this.index(); this.due = this.packs = 0; for (const c of this.creatures) { if (c.preg) this.due += c.preg.kids.length; if (c.p.hunter) this.packs++; } if (this.o.wild !== false) this.visitors(); const n = this.creatures.length; for (let i = 0; i < n; i++) this.live(this.creatures[i]);
    if (this.creatures.some((c) => c.gone)) { for (const c of this.creatures) if (c.gone) { this.byId.delete(c.id); this.used.delete(c.name); } this.creatures = this.creatures.filter((c) => !c.gone); }
    if (this.tick % 50 === 0) this.sortKinds(); this.story.step(); if (this.tick % 600 === 0) this.prune();
  }
  /** On a wild island, animals that die out can swim ashore again. */
  /** On a kind island (the journey) a small family lands when the grazers are nearly gone. */
  rescue() { if (!this.o.kind || this.tick % 100 || this.creatures.length - this.packs >= 4) return; const [x, z] = this.find(0, this.rng, 18); this.arrive('meadow', 5, [x, z]); for (const c of this.creatures) if (c.p.hunter) c.energy = 1; }
  visitors() { this.rescue(); if (this.packs > 0 || this.creatures.length < 26) { this.quiet = this.t; return; } if (this.t - (this.quiet ?? 0) > 110) { this.quiet = this.t; for (let i = 0; i < 60; i++) { const a = this.rng.next() * TAU, x = Math.cos(a) * (this.land.frontier?80:44), z = Math.sin(a) * (this.land.frontier?80:44); if (this.land.height(x, z) > 0.3) { this.arrive('hunter', 3, [x, z]); return; } } } }
  index() { const g = this.grid; g.clear(); for (const c of this.creatures) { const k = ((c.x + this.gridOrigin) >> 3) * 64 + ((c.z + this.gridOrigin) >> 3); const a = g.get(k); if (a) a.push(c); else g.set(k, [c]); }  }
  around(x, z, R, f) { const a = Math.max(0, (x - R + this.gridOrigin) >> 3), b = (x + R + this.gridOrigin) >> 3, c = Math.max(0, (z - R + this.gridOrigin) >> 3), d = (z + R + this.gridOrigin) >> 3, q = R * R; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = this.grid.get(i * 64 + j); if (l) for (const o of l) if (!o.gone && (o.x - x) ** 2 + (o.z - z) ** 2 < q) f(o); } }

  live(c) {
    const p = c.p, L = this.land, r = this.rng, dt = STEP; c.px = c.x; c.pz = c.z; c.ph = c.h; c.age += dt; c.at += dt; if (c.gone) return; if (c.dying != null) { c.dying -= dt; c.v = 0; if (c.dying <= 0) c.gone = true; return; }
    let localWeather;
    if (this.weatherLife) {
      const W=localWeather=creatureWeather(this,c);
      c.weatherCover = (W.kind !== 'clear' || c.wetK > 0.02) && shelterAt(this,c);
      c.wetK = nextWetness(c,W,c.weatherCover,dt);
    }
    const grown = c.age >= GROWN, gk = clamp(c.age / GROWN), T = this.temp(c.x, c.z), [cold, hot] = this.comfort(c, T); c.cold = cold; c.hot = hot; c.T = T; if(this.frontier)hydration(this,c,dt,localWeather);
    if (this.socialPlay && (this.yard.sunstone.length || this.yard.shade.length)) {
      const ambient = this.comfort(c, this.ambient(c.x, c.z));
      if (ambient[0] + ambient[1] - cold - hot > 0.15) recordCare(this, 'climate', c.id);
    }
    // the cost of living
    const move = c.v / 3; let use = (0.0052 + 0.0052 * p.cost) * (grown ? 1 : 0.5 + 0.35 * gk) * (c.act === 'sleep' ? 0.5 : 1) * (1 + move * 0.55) * (1 + cold * 1.7 + hot * 0.7); if (c.swim) use *= 1.5; if (c.preg) use *= 1.25; c.energy = Math.max(0, c.energy - use * dt);
    c.cool = Math.max(0, c.cool - dt); c.fear = Math.max(0, c.fear - dt * 0.25); c.tired = Math.max(0, c.tired - dt * 0.12); c.sleepy = clamp(c.sleepy + (c.act === 'sleep' ? (nearest(this, 'bed', c, 1.1) ? -0.075 : -0.045) : this.frontier?nightSleepRate(c,this.night):0.0065 + 0.02 * this.night) * dt * (grown ? 1 : 1.25)); if (!this.weatherLife) c.wetK = clamp(c.wetK + (c.swim ? 0.2 : this.weather.kind === 'rain' ? 0.02 * this.weather.k : -0.02));
    if (c.energy <= 0) { c.hp -= dt / 22; c.hurt = 'hunger'; } else if (cold > 0.45) { c.hp -= (dt / 34) * cold; c.hurt = 'cold'; } else if (hot > 0.45) { c.hp -= (dt / 34) * hot; c.hurt = 'heat'; } else c.hp = Math.min(1, c.hp + dt / 30);
    if (c.age > c.life) return this.die(c, 'age'); if (c.hp <= 0) return this.die(c, c.hurt);
    if (c.held) { c.act = 'held'; c.v = 0; c.goal = null; return; }
    if (c.preg) { c.preg.t -= dt; if (c.preg.t <= 0 && c.act !== 'flee') this.birth(c); }
    const k = L.cell(c.x, c.z); if (c.v > 0.3) L.trod[k] = Math.min(1, L.trod[k] + 0.012 * p.scale);
    c.next -= dt; if (c.next <= 0) { this.decide(c, grown); c.next = 0.45 + r.next() * 0.5; }
    this.act(c, grown, gk);
  }

  // ------------------------------------------------------------ choosing
  go(c, act, goal, why = '') { if (c.act !== act) { c.act = act; c.at = 0; } c.goal = goal; c.why = why; }
  // A short, mutual greeting. Keep the normal decision timer so danger, food,
  // shelter and the player's call can still interrupt either animal.
  greet(c) {
    if (!freeToGreet(c, this.t) || !this.rng.chance(0.12 + c.p.social * 0.43)) return false;
    let friend = null, best = Infinity;
    this.around(c.x, c.z, 1.8 + 2.2 * c.p.social, o => {
      if (c === o || o.p.hunter !== c.p.hunter || !freeToGreet(o, this.t)) return;
      const family = o.line === c.line || c.mom === o.id || o.mom === c.id || c.dad === o.id || o.dad === c.id;
      if (!family && Math.min(c.p.nerve, o.p.nerve) < 0.4) return;
      const score = near2(c, o) * (family ? 0.55 : 1);
      if (score < best) { friend = o; best = score; }
    });
    if (!friend) return false;
    for (const [a, b] of [[c, friend], [friend, c]]) {
      this.go(a, 'greet', { id: b.id }, 'greeting ' + b.name);
      a.greetAfter = this.t + 32 - 22 * a.p.social;
    }
    return true;
  }
  decide(c, grown) {
    const p = c.p, r = this.rng, L = this.land;
    if (!this.frontier&&c.act === 'court' && c.at < 4.5 || c.act === 'birth' && c.at < 4) return;
    // danger first
    let foe = null, fd = 1e9; if (!p.hunter || !grown) { const R = Math.max(p.sight * (1 - 0.55 * this.night * (1 - p.eyes)), p.hearing); this.around(c.x, c.z, R + 2, (o) => { if (!o.p.hunter || o.age < GROWN || o === c || o.line === c.line || o.id === c.mom || o.act === 'sleep' || o.dying != null) return; const sneak = o.act === 'stalk' ? 0.55 - 0.2 * this.hidden(o) : 1, d = Math.sqrt(near2(o, c)); if (d < R * sneak * (c.act === 'sleep' ? 0.4 : 1) && d < fd) { fd = d; foe = o; } }); }
    if (foe) { const hunting = foe.act === 'stalk' || foe.act === 'chase'; if (fd < 4.2 + (hunting ? 5 : 0) - p.nerve * 2.4) { if (c.act !== 'flee') { this.events.push({ t: this.t, type: 'flee', id: c.id, foe: foe.id }); this.around(c.x, c.z, 5, (o) => { if (!o.p.hunter && o.p.social > 0.35 && o.act !== 'flee') o.next = Math.min(o.next, 0.15); }); } c.fear = 1; return this.go(c, 'flee', { foe: foe.id }, 'running from ' + foe.name); } if (c.act !== 'eat' || hunting) { if (c.energy > 0.3) return this.go(c, 'alert', { foe: foe.id }, 'watching ' + foe.name); } }
    if (c.act === 'flee' && c.at < 2.2) return;
    if(this.frontier&&c.act==='court'){const q=this.byId.get(c.goal?.id);if(q&&q.act==='court'&&q.goal?.id===c.id&&readyToCourt(this,c,true)&&readyToCourt(this,q,true))return;this.go(c,'idle',null);}
    // out of its depth: make for the nearest beach before anything else
    { const h = L.height(c.x, c.z); if (h < -0.55 && p.swim <= 0.4 || h < -0.8 && c.sleepy > 0.6) { if (c.goal?.shore && c.at < 8) return; const to = this.shore(c); if (to) return this.go(c, 'trot', { x: to[0], z: to[1], near: 0.3, shore: 1 }, 'paddling to shore'); } }
    // Very young stay by their mother for milk.
    const mom = !grown && this.byId.get(c.mom); if (mom && mom.dying == null && !mom.held) { const d = Math.sqrt(near2(mom, c)); if (c.energy < 0.62 && c.age < GROWN * 0.72 && mom.energy > 0.24) return this.go(c, d < 1.15 * mom.p.scale + 0.5 ? 'nurse' : 'walk', { id: mom.id, near: 0.8 }, 'going to ' + mom.name + ' for milk'); if (d > (c.age < GROWN * 0.5 ? 4 : 8)) return this.go(c, 'trot', { id: mom.id, near: 1.4 }, 'catching up with ' + mom.name); }
    const call = this.calls.find((q) => (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < q.r * q.r); if (call && c.act !== 'sleep' && hyp(call.x - c.x, call.z - c.z) > 2.6) return this.go(c, 'trot', { x: call.x, z: call.z, near: 1.6 + (c.id % 5) * 0.4 }, 'coming to your call');
    // Refuge stations offer a predictable place to recover from harsh
    // weather, even before a sleepy animal commits to another nap.
    if ((c.cold > 0.12 || c.hot > 0.12) && c.energy > 0.25) {
      const kind = c.cold > c.hot ? 'sunstone' : 'shade', label = kind === 'sunstone' ? 'warming stone' : 'shade canopy';
      if (this.yard[kind].length) {
        const here = this.comfort(c, this.temp(c.x, c.z)), station = nearest(this, kind, c, 10);
        if (station) {
          const there = this.comfort(c, this.temp(station.x, station.z));
          const benefit = here[0] + here[1] - there[0] - there[1];
          if (benefit > 0.08 && near2(c, station) > 0.8)
            return this.go(c, 'walk', { x: station.x, z: station.z, near: 0.55, refuge: station }, 'seeking the ' + label);
          if (near2(c, station) < 2) {
            const normal = this.comfort(c, this.ambient(c.x, c.z));
            if (normal[0] + normal[1] - here[0] - here[1] > 0.12 && here[0] + here[1] < 0.65)
              return this.go(c, 'rest', null, 'resting by the ' + label);
          }
        } else {
          const gate = viaGate(this, c, kind, 12);
          if (gate) return this.go(c, 'walk', gate, 'going through the gate for ' + label);
        }
      }
    }
    if (this.weatherLife && needsDryShelter(c, creatureWeather(this,c))) {
      if (shelterAt(this,c)) return c.wetK>.46 ? this.go(c,'groom',null,'shaking off the rain under shelter') : this.go(c,'rest',null,'keeping dry under shelter');
      let shelter = null, best=100;
      for(const list of [this.yard.cottage,this.yard.shade,this.dens]) for(const q of list) {
        const d=near2(q,c); if(d<best && L.height(q.x,q.z)>0 && !blocked(this.yard,c,q) && safeForagePath(L,c,q.x,q.z)){shelter=q;best=d;}
      }
      if (shelter) return this.go(c,'walk',{x:shelter.x,z:shelter.z,near:0.6,dryShelter:shelter},'seeking dry shelter');
      const gate=viaGate(this,c,'cottage',12)??viaGate(this,c,'shade',12);
      if(gate && safeForagePath(L,c,gate.x,gate.z)) return this.go(c,'walk',gate,'going through the gate for dry shelter');
    }
    // sleep
    if (c.act === 'sleep') { if (c.sleepy > 0.04 && c.energy > 0.14 && !(this.night < 0.3 && c.sleepy < 0.25)) return; }
    if ((c.sleepy > 0.85 || (this.night > 0.5 && c.sleepy > (this.frontier?nightSleepAt(c):.28))) && c.energy > 0.2) {
      const home = nearest(this, 'bed', c, 10) ?? nearest(this, 'cottage', c, 12);
      if (home) {
        if (near2(home, c) > 0.81) return this.go(c, 'walk', { x: home.x, z: home.z, near: 0.55 }, 'heading to bed');
        return this.go(c, 'sleep', null, home.k === 'bed' ? 'curled up in bed' : 'asleep in the cottage');
      }
      if (this.yard.gate.length) {
        const gate = viaGate(this, c, 'bed', 12) ?? viaGate(this, c, 'cottage', 12);
        if (gate) return this.go(c, 'walk', gate, 'going through the gate to bed');
      }
      let best = null, bd = 16; for (const d of this.dens) { const q = hyp(d.x - c.x, d.z - c.z); if (q < bd) { bd = q; best = d; } } if (best && bd > best.r) return this.go(c, 'walk', { x: best.x + Math.sin(c.id * 2.4) * 1.1, z: best.z + Math.cos(c.id * 2.4) * 1.1, near: 0.5 }, 'heading for the shelter'); let kin = null, kd = 9; if (!best) this.around(c.x, c.z, 9, (o) => { if (o !== c && o.p.hunter === p.hunter && o.act === 'sleep') { const q = Math.sqrt(near2(o, c)); if (q < kd) { kd = q; kin = o; } } }); if (kin && kd > 1.1 * (kin.p.scale + p.scale) * 0.7 && p.social > 0.3 && c.at < 8) return this.go(c, 'walk', { id: kin.id, near: 1.0 }, 'going to curl up by ' + kin.name); return this.go(c, 'sleep', null, 'asleep'); }
    if(this.frontier&&drinkChoice(this,c))return;
    if(this.frontier&&this.frontier.routes[c.line]?.phase==='travel'&&c.energy>.73&&!['eat','graze','reach','dig'].includes(c.act)&&migrationChoice(this,c))return;
    // too hot or cold: look for a better place
    if ((c.cold > 0.12 || c.hot > 0.12) && c.energy > 0.25 && r.chance(0.6)) { const now = this.comfort(c, this.temp(c.x, c.z)), s0 = now[0] + now[1]; let bx = 0, bz = 0, bs = s0 - 0.04; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + r.next(), d = i % 2 ? 9 : 16, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (Math.abs(x) > this.edge(6) || Math.abs(z) > this.edge(6) || L.height(x, z) < 0.2 || this.weatherLife && !safeForagePath(L,c,x,z)) continue; const q = this.comfort(c, this.temp(x, z)), s = q[0] + q[1]; if (s < bs) { bs = s; bx = x; bz = z; } } if (bs < s0 - 0.04) return this.go(c, 'walk', { x: bx, z: bz, near: 1.5 }, c.cold > c.hot ? 'looking for somewhere warmer' : 'looking for somewhere cooler'); }
    if (!p.hunter && c.energy < (c.goal?.bowl ? 0.96 : 0.66)) {
      const bowl = nearest(this, 'bowl', c, 9);
      if (bowl) return near2(c, bowl) > 1.44
        ? this.go(c, 'walk', { x: bowl.x, z: bowl.z, near: 0.8 }, bowl.k === 'trough' ? 'heading for the trail trough' : 'heading for the fruit bowl')
        : this.go(c, 'eat', { bowl }, bowl.k === 'trough' ? 'eating from the trail trough' : 'eating from the fruit bowl');
      if (this.yard.gate.length && this.yard.bowl.length) {
        const gate = viaGate(this, c, 'bowl', 12);
        if (gate) return this.go(c, 'walk', gate, 'going through the gate for fruit');
      }
    }
    if(this.frontier&&familyFood(this,c))return;
    // hunger
    const eating = c.act === 'graze' || c.act === 'eat' || c.act === 'reach' || c.act === 'dig'; if (c.energy < (eating ? 0.96 : p.hunter ? 0.74 : 0.66)) { if (p.hunter && grown ? this.seekPrey(c) : p.hunter ? this.seekMeat(c) || this.seekFood(c) : this.seekFood(c)) return; }
    if(this.frontier&&migrationChoice(this,c))return;
    if (this.socialPlay && !grown && c.energy > 0.5 && !c.swim && c.fear < 0.2 && c.hp > 0.5 && !(c.hot > 0.12 || c.cold > 0.12)) {
      const dad = this.byId.get(c.dad);
      if ((!mom || mom.held || mom.dying != null) && dad && !dad.held && dad.dying == null && near2(c, dad) > 16) {
        return this.go(c, 'trot', { id: dad.id, near: 1.5 }, 'catching up with ' + dad.name);
      }
      if (c.act === 'idle' || c.act === 'sit' || (c.act === 'walk' && c.goal?.roam)) {
        // Parents bend down to groom their young. Either one can break away.
        for (const parent of [mom, dad]) {
          if (!parent || near2(c, parent) > 5 || !freeToGreet(parent, this.t) || c.greetAfter > this.t) continue;
          this.go(parent, 'tend', { id: c.id }, 'grooming ' + c.name);
          this.go(c, 'snuggle', { id: parent.id }, 'snuggling with ' + parent.name);
          parent.greetAfter = c.greetAfter = this.t + 18;
          return;
        }
      }
    }
    if (c.act === 'tend' || c.act === 'snuggle') {
      if (c.at < 3) return;
      this.go(c, 'idle', null);
    }
    if (c.act === 'greet') {
      if (c.at < 2.4) return;
      this.go(c, 'idle', null);
    }
    // company
    if (grown && c.energy > (p.hunter ? 0.5 : 0.66) && c.cool <= 0 && !c.preg && c.age < c.life * 0.86 && (this.night < 0.6||this.frontier&&p.hunter&&p.eyes>.62)) { const m = this.mate(c); if (m) { if (near2(m, c) < (1.15 * (m.p.scale + p.scale)) ** 2 * 0.55) { for (const [a, b] of [[c, m], [m, c]]) { this.go(a, 'court', { id: b.id }, 'courting ' + b.name); a.next = 0.5; } return; } if (near2(m, c) < 64) { m.next = Math.min(m.next, 0.3); } return this.go(c, 'walk', { id: m.id, near: 1.0, mate: 1 }, 'following ' + m.name); } }
    if (this.socialPlay && grown && this.night < 0.55 && this.greet(c)) return;
    if (this.socialPlay && c.act === 'play' && c.at >= 6) return this.go(c, 'rest', null, 'catching a breath');
    // Answer a nearby play bow on the youngster's own turn, after food and safety.
    if (!grown && c.energy > 0.45) {
      const invite = r.chance(0.5);
      let pal = null, best = Infinity;
      const available = this.socialPlay && !c.swim && c.fear < 0.2 && (c.act !== 'rest' || c.at >= 6);
      if (available || (!this.socialPlay && invite)) this.around(c.x, c.z, 7, o => {
        if (o === c) return;
        if (this.socialPlay ? !playmate(o, c) : o.age >= GROWN * 1.1 || o.act === 'sleep') return;
        const d = near2(o, c), answering = this.socialPlay && o.act === 'play' && d <= 3;
        if (!invite && !answering) return;
        const score = answering ? d - 4 : d;
        if (score < best) { pal = o; best = score; }
      });
      if (pal) return near2(pal, c) > 3
        ? this.go(c, 'trot', { id: pal.id, near: 1.2, play: this.socialPlay }, 'off to play with ' + pal.name)
        : this.go(c, 'play', { id: pal.id }, 'playing with ' + pal.name);
    }
    if(this.weatherLife && c.wetK>.48 && !c.swim && c.energy>.65 && c.fear<.2 && creatureWeather(this,c).kind!=='rain' && c.cold<.18 && c.hot<.18)
      return this.go(c,'groom',null,'grooming to dry the coat');
    if ((c.act === 'rest' || c.act === 'groom' || c.act === 'sit' || c.act === 'play') && c.at < 6) return;
    if ((c.act === 'walk' || c.act === 'trot') && c.goal && c.at < 9 && !c.goal.mate) return;
    if (c.energy > 0.68 && !c.swim && this.t >= (c.playAgain ?? 0)) {
      const ball = nearest(this, 'ball', c, 5);
      if (ball) {
        c.playAgain = this.t + 20;
        return this.go(c, 'play', { ball }, 'chasing the ball');
      }
    }
    // stay with the group, or wander
    let sx = 0, sz = 0, n = 0; this.around(c.x, c.z, 15, (o) => { if (o !== c && o.p.hunter === p.hunter) { const w = o.line === c.line ? 2 : o.kg === c.kg ? 1 : 0.12; sx += o.x * w; sz += o.z * w; n += w; } }); if (n) { sx /= n; sz /= n; const d = hyp(sx - c.x, sz - c.z); if (d > 3.2 + 5.5 * (1 - p.social) && r.chance(0.3 + 0.6 * p.social)) return this.go(c, 'walk', { x: sx + r.range(-2, 2), z: sz + r.range(-2, 2), near: 1 }, 'keeping up with the others'); }
    const q = r.next(); if (q < 0.34) return this.go(c, q < 0.12 ? 'rest' : q < 0.2 ? 'groom' : q < 0.27 ? 'sit' : 'idle', null, 'taking it easy'); const ideal = 0.28 - 0.67 * p.warmth, fit = (x, z) => Math.abs(L.baseT(L.cell(x, z)) - ideal), here = fit(c.x, c.z); if (here > 0.16 && r.chance(0.5)) { let b = here - 0.08, to = null; for (let i = 0; i < 7; i++) { const a = r.range(-Math.PI, Math.PI), d = r.range(8, 34), x = clamp(c.x + Math.sin(a) * d, -this.edge(8), this.edge(8)), z = clamp(c.z + Math.cos(a) * d, -this.edge(8), this.edge(8)); if (L.height(x, z) < 0.3) continue; const f = fit(x, z); if (f < b) { b = f; to = [x, z]; } } if (to) return this.go(c, 'walk', { x: to[0], z: to[1], near: 2 }, ideal < 0.1 ? 'looking for cooler ground' : 'looking for warmer ground'); } const a = c.h + r.range(-1.3, 1.3), d = r.range(3, 9) * (0.6 + p.nerve); this.go(c, 'walk', { x: clamp(c.x + Math.sin(a) * d, -this.edge(6), this.edge(6)), z: clamp(c.z + Math.cos(a) * d, -this.edge(6), this.edge(6)), near: 0.8, roam: true }, 'wandering');
  }
  shore(c) { const L = this.land; for (let d = 1.5; d < this.edge(4); d += 2) { let best = null, bh = 0.12; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + d, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (Math.abs(x) > this.edge(4) || Math.abs(z) > this.edge(4)) continue; const h = L.height(x, z); if (h > bh) { bh = h; best = [x, z]; } } if (best) return best; } return null; }
  // Coarse static buckets preserve tie order and avoid inspecting every plant for every animal.
  foodCandidates(c, R) {
    if (!this.pg || this.pgRef !== this.plants || this.pgn !== this.plants.length) {
      this.pg = new Map(); this.pgQuery = new Map(); this.pgRef = this.plants; this.pgn = this.plants.length;
      for (let i=0;i<this.plants.length;i++) {
        const p=this.plants[i], key=(Math.floor((p.x+this.gridOrigin)/8))*64+Math.floor((p.z+this.gridOrigin)/8), row=this.pg.get(key);
        if(row) row.push(i); else this.pg.set(key,[i]);
      }
    }
    const loX=Math.floor((c.x-R+this.gridOrigin)/8), hiX=Math.floor((c.x+R+this.gridOrigin)/8), loZ=Math.floor((c.z-R+this.gridOrigin)/8), hiZ=Math.floor((c.z+R+this.gridOrigin)/8);
    const key = ((loX+8)*64+(hiX+8))*4096+(loZ+8)*64+(hiZ+8);
    const prior=this.pgQuery.get(key); if(prior) return prior;
    const found=[];
    for(let x=loX;x<=hiX;x++) for(let z=loZ;z<=hiZ;z++) { const row=this.pg.get(x*64+z); if(row) found.push(...row); }
    found.sort((a,b)=>a-b);
    const plants=found.map(i=>this.plants[i]);
    if(this.pgQuery.size>=512)this.pgQuery.clear();
    this.pgQuery.set(key,plants); return plants;
  }
  seekFood(c) {
    const p = c.p, L = this.land, need = 1 - c.energy, r = this.rng, R = 9 + 5 * need + 3 * p.eyes, baby = c.age < GROWN * 0.55; const ideal = 0.28 - 0.67 * p.warmth, like = (x, z) => 1.25 - clamp(Math.abs(L.baseT(L.cell(x, z)) - ideal) * 1.6, 0, 0.8); let best = null, bs = 0; const sc = lerp(0.34, 1, clamp(c.age / GROWN));
    for (const f of this.foodCandidates(c,R)) { const dx = f.x - c.x, dz = f.z - c.z, d2 = dx * dx + dz * dz; if (d2 > R * R || f.food < 0.8 && f.kind !== 'fall' || f.age < 1 || c.bad[f.id] > this.t || (this.yard.fence.length && blocked(this.yard, c, f))) continue; let v = 0; if (NOVEL_FOOD.has(f.kind)) { v = novelPreference(p,f.kind)*(f.kind==='sunpetal'&&baby?1.22:1); if (!v) continue; } else if (f.kind === 'pumpkin') v = baby ? 1.65 : 1.18; else if (f.kind === 'bush') v = 1.0; else if (f.kind === 'fall') v = 1.1; else if (f.kind === 'tree') { if (p.reach * sc < f.h) continue; v = 1.75; } else if (f.kind === 'root') { if (p.dig < 0.3 || baby) continue; v = 0.75 + p.dig * 0.8; } else { if (p.swim < 0.42 && p.legLen * p.scale < 0.55) continue; v = 1.25; } if (this.weatherLife && !safeForagePath(L,c,f.x,f.z)) continue; const s = v * like(f.x, f.z) * Math.min(1, f.food / 2) / (3 + Math.sqrt(d2)); if (s > bs) { bs = s; best = f; } }
    // grass, here or a little way off; snow hides most of it
    let gx = c.x, gz = c.z, gs = 0; for (let i = 0; i < 9; i++) { let x = c.x, z = c.z, d = 0; if (i) { const a = c.h + (i % 2 ? 1 : -1) * (i * 0.34) + r.range(-0.2, 0.2); d = 2.4 + r.next() * R * 0.8; x += Math.sin(a) * d; z += Math.cos(a) * d; } if (this.weatherLife && i && !safeForagePath(L,c,x,z)) continue; const k = L.cell(x, z), s = Math.max(0, L.grass[k] * (1 - 0.8 * this.snow(x, z) * (1 - p.dig * 0.55)) - 0.05) * like(x, z) * (i === 0 ? 1.25 : 1) / (3 + d) * 0.95; if (s > gs) { gs = s; gx = x; gz = z; } }
    if (!best && gs < 0.012) { if (r.chance(0.75)) { const a = r.next() * TAU, d = r.range(9, 20), x = clamp(c.x + Math.cos(a) * d, -this.edge(8), this.edge(8)), z = clamp(c.z + Math.sin(a) * d, -this.edge(8), this.edge(8)); if (L.height(x, z) > 0.2 && (!this.weatherLife || safeForagePath(L,c,x,z))) { this.go(c, 'walk', { x, z, near: 1.5 }, 'searching for food'); return true; } } return false; }
    if (bs > gs) { const near = best.kind === 'tree' ? 0.95 : best.kind === 'fall' ? 0.4 : 0.85; if (hyp(best.x - c.x, best.z - c.z) < near + 0.35 + 0.3 * p.scale) this.go(c, best.kind === 'tree' ? 'reach' : best.kind === 'root' ? 'dig' : 'eat', { plant: best }, best.kind === 'tree' ? 'reaching for high fruit' : best.kind === 'root' ? 'digging for roots' : best.kind === 'pumpkin' ? 'eating pumpkin' : best.kind === 'pear' ? 'eating prickly pear' : best.kind === 'snowberry' ? 'eating snowberries' : best.kind === 'lotus' ? 'eating lotus seedpods' : best.kind === 'sunpetal' ? 'eating sunpetals' : best.kind === 'morel' ? 'foraging morels' : best.kind === 'waterleaf' ? 'feeding on waterleaf' : best.kind === 'reed' ? 'eating reeds' : best.kind === 'fall' ? 'eating fallen fruit' : 'eating berries'); else this.go(c, c.energy < 0.25 ? 'trot' : 'walk', { x: best.x, z: best.z, near: near + 0.2 * p.scale, plant: best }, 'walking to food'); return true; }
    if (gx === c.x && gz === c.z) this.go(c, 'graze', null, 'grazing'); else this.go(c, 'walk', { x: gx, z: gz, near: 0.5, grass: 1 }, 'walking to better grass'); return true;
  }
  seekMeat(c) { let b = null, bd = 22 * 22; for (const m of this.meat) { const d = near2(m, c); if (d < bd && m.food > 0) { bd = d; b = m; } } if (!b) return false; if (bd < (1 + 0.4 * c.p.scale) ** 2) this.go(c, 'eat', { meat: b }, 'eating a kill'); else this.go(c, 'trot', { x: b.x, z: b.z, near: 0.8, meat: b }, 'going to a kill'); return true; }
  seekPrey(c) {
    if (this.seekMeat(c)) return true; const p = c.p; if (c.act === 'chase' && c.tired < 1) return true; if (c.tired > 0.3) { if (c.energy < 0.5 && this.seekFood2(c)) return true; this.go(c, 'rest', null, 'getting breath back'); return true; }
    let best = null, bs = 0; const R = (7 + p.sight * 1.7)*(this.frontier?nightVision(c,this.night):1); this.around(c.x, c.z, R, (o) => { if (o === c || o.p.hunter || o.dying != null || o.held || c.bad[o.id] > this.t) return; const d = Math.sqrt(near2(o, c)), hid = this.hidden(o), seen = R * (1 - 0.72 * hid); if (d > seen || (this.yard.fence.length && blocked(this.yard, c, o))) return; let den = false; for (const q of this.dens) if (hyp(q.x - o.x, q.z - o.z) < q.r + 0.6) den = true; if (den) return; const g = clamp(o.age / GROWN), s = (1.2 - 0.75 * o.p.guard * g + (g < 0.8 ? 0.2 : 0) + (o.hp < 0.6 ? 0.35 : 0) - o.p.speed * 0.13) / (5 + d); if (s > bs) { bs = s; best = o; } });
    if (!best) { if (c.energy < 0.4 && this.seekFood2(c)) return true; const r = this.rng, a = c.h + r.range(-0.8, 0.8), d = r.range(8, 16); this.go(c, 'walk', { x: clamp(c.x + Math.sin(a) * d, -this.edge(8), this.edge(8)), z: clamp(c.z + Math.cos(a) * d, -this.edge(8), this.edge(8)), near: 2 }, 'looking for prey'); return true; }
    const d = Math.sqrt(near2(best, c)); this.go(c, d < 5.2 || best.act === 'flee' ? 'chase' : 'stalk', { prey: best.id }, (d < 5.2 ? 'chasing ' : 'creeping up on ') + best.name); return true;
  }
  seekFood2(c) { return this.rng.chance(0.5) ? this.seekFood(c) : false; }
  mate(c) {
    if(this.frontier)return this.mateFrontier(c);
    const p = c.p; if (p.hunter && this.creatures.length - this.packs < (this.packs + 1) * 8) return null; // hunters only raise young while there is plenty to eat
       let best = null, bs = 0; const full = this.creatures.length + this.due, limit=this.land.frontier?FRONTIER_CROWD:CROWD, soft=this.land.frontier?124:66, crowd = c.p.hunter ? 0 : Math.max(clamp((full - soft) / (limit - soft)), clamp(((c.kin ?? 0) - 26) / 34)); if (this.rng.next() < crowd ** 0.6 || full >= limit || this.fertile <= 0) return null;
    this.around(c.x, c.z, 24, (o) => { if (o.sex === c.sex || (this.yard.fence.length && blocked(this.yard, c, o)) || o.age < GROWN || o.age > o.life * 0.86 || o.cool > 0 || o.preg || o.energy < 0.5 || o.dying != null || o.held || o.act === 'flee' || o.act === 'sleep' || (o.act === 'court' && o.goal?.id !== c.id)) return; const few = p.hunter ? this.packs < 9 : this.creatures.length < 14; if (!few && (o.mom && (o.mom === c.mom || o.mom === c.id) || c.mom === o.id || o.dad && (o.dad === c.dad || o.dad === c.id) || c.dad === o.id)) return; const a = apart(o.g, c.g);
      // Close, unrelated grazers can cross family boundaries in the sandbox.
      const cross = this.socialPlay && !p.hunter && !o.p.hunter && c.line !== o.line &&
        near2(c, o) <= 36 && c.mom !== o.id && c.dad !== o.id && o.mom !== c.id && o.dad !== c.id &&
        !(c.mom && c.mom === o.mom || c.dad && c.dad === o.dad);
      if (!cross && a > KIN) return;
      const distance = cross ? Math.min(a, 0.04) : a;
      const s = (0.5 + o.energy + 0.4 * o.p.horns + 0.3 * o.p.tail - distance * 5) / (6 + Math.sqrt(near2(o, c))); if (s > bs) { bs = s; best = o; } }); return best;
  }

  mateFrontier(c){
    if(!readyToCourt(this,c)||this.fertile<=0||this.creatures.length+this.due>=FRONTIER_CROWD)return null;
    const p=c.p,pack=this.packs??this.creatures.filter(o=>o.p.hunter&&o.dying==null).length;
    if(p.hunter&&this.creatures.length-pack<(pack+1)*8)return null;
    const pressure=breedingPressure(this,c);
    if(pressure>0&&this.rng.chance(pressure)){c.cool=6+pressure*11;return null;}
    let best=null,score=0;const sparse=this.creatures.length-pack<45,range=sparse&&!p.hunter?38:23;
    this.around(c.x,c.z,range,o=>{
      if(!fertilePartner(this,c,o)||!readyToCourt(this,o)||o.act==='flee'||o.act==='sleep'||o.act==='court'&&o.goal?.id!==c.id||blocked(this.yard,c,o)||!safeForagePath(this.land,c,o.x,o.z))return;
      const a=apart(o.g,c.g),cross=this.socialPlay&&!p.hunter&&c.line!==o.line&&near2(c,o)<=(sparse?30**2:10**2);
      if(!cross&&a>KIN)return;
      const rel=relatedness(this,c,o),value=(.65+o.energy+.25*o.p.horns+.16*o.p.tail-Math.min(cross?.04:a,a)*4)/(7+Math.sqrt(near2(c,o)))*(rel?.56:c.line!==o.line?1.12:1);
      if(value>score){score=value;best=o;}
    });
    return best;
  }

  // ------------------------------------------------------------ doing
  act(c, grown, gk) {
    const p = c.p, L = this.land, r = this.rng, dt = STEP, g = c.goal, sc = lerp(0.34, 1, gk), base = p.speed * (0.45 + 0.55 * p.scale ** 0.5) * lerp(0.62, 1, gk) * (1 - 0.3 * (c.hot ?? 0)) * (c.age > c.life * 0.86 ? 0.72 : 1); let want = 0, tx = null, tz = null, near = 0.6;
    const walk = base * 0.52 * (this.frontier?trailSpeed(this,c.x,c.z):1), run = base * 1.5;
    if (this.socialPlay && !g?.ball && (c.act === 'play' || g?.play)) {
      const pal = this.byId.get(g?.id);
      if (grown || c.swim || c.fear >= 0.2 || c.energy <= 0.45 || !playmate(pal, c) || (c.act === 'play' && near2(pal, c) > 9)) {
        this.go(c, 'idle', null);
        c.next = 0;
      }
    }
    switch (c.act) {
      case 'walk': case 'trot': { if (!g) break; if((g.migration||g.springTarget)&&(g._yard!==this.yard||g._landVersion!==L.version)&&!safeTrail(this,c,c,g)||g.springTarget&&!springActive(this,g.springTarget)||g.waterTarget&&(!this.yard.waterpan?.includes(g.waterTarget)||g.waterTarget.water<=.016||g.panX!==g.waterTarget.x||g.panZ!==g.waterTarget.z)){c.goal=null;c.next=0;c.act='idle';break;} if (g.dryShelter && (!((g.dryShelter.k ? this.yard[g.dryShelter.k] : this.dens)?.includes(g.dryShelter)) || g.x !== g.dryShelter.x || g.z !== g.dryShelter.z)) { c.goal = null; c.next = 0; c.act = 'idle'; break; } if (g.refuge && (!this.yard[g.refuge.k]?.includes(g.refuge) || g.x !== g.refuge.x || g.z !== g.refuge.z)) { c.goal = null; c.next = 0; c.act = 'idle'; break; } if (g.id) { const o = this.byId.get(g.id); if (!o || o.dying != null) { c.goal = null; c.next = 0; break; } tx = o.x; tz = o.z; } else { tx = g.x; tz = g.z; } near = g.near ?? 0.7; want = c.act === 'trot' ? base * 1.02 : walk; if (hyp(tx - c.x, tz - c.z) < near + 0.05) { want = 0; c.next = Math.min(c.next, 0.05); } else if (c.at > 14) { if (g.plant) c.bad[g.plant.id] = this.t + 40; c.next = 0; c.goal = null; } break; }
      case 'drink': drinkAt(this,c,dt); break;
      case 'graze': { const k = L.cell(c.x, c.z), sn = this.snow(c.x, c.z) * (1 - p.dig * 0.55), have = L.grass[k] * (1 - 0.8 * sn); if (have > 0.05 && c.at > 0.3) { const e = 0.062 * dt * (0.6 + 0.8 * have) * (0.7 + 0.5 * gk); c.energy = Math.min(1, c.energy + e / (0.55 + 0.45 * p.scale)); L.grass[k] = Math.max(0, L.grass[k] - e * 0.95); c.fed.grass += e; } else if (have <= 0.05) c.next = 0; if (c.at % 2.4 < dt) { want = walk; tx = c.x + Math.sin(c.h + r.range(-1, 1)) * 0.8; tz = c.z + Math.cos(c.h) * 0.8; } if (c.energy >= 0.99) c.next = 0; break; }
      case 'eat': case 'reach': case 'dig': {
        if (g?.bowl) {
          const b = g.bowl;
          if (nearest(this, 'bowl', c, 1.3) !== b || c.energy >= 0.99) {
            this.go(c, 'idle', null); c.next = 0; break;
          }
          this.face(c, b.x, b.z, 5);
          const bite = Math.min(b.food, 0.11 * dt);
          b.food -= bite; c.energy = Math.min(1, c.energy + bite); c.fed.bush += bite; if (bite > 0) recordCare(this, 'bowl', c.id);
          break;
        }
        const f = g?.plant, m = g?.meat, s = f ?? m; if (!s || (this.yard.fence.length && blocked(this.yard, c, s)) || s.food <= 0.02 || (f && (!this.plants.includes(f)||(this.frontier&&near2(c,f)>2.8))) || c.energy >= 0.99) { c.goal = null; c.next = 0; c.act = 'idle'; break; } this.face(c, s.x, s.z, 5); if (c.at < 0.5) break; const rate = (f ? { pumpkin: 0.46, bush: 0.5, fall: 0.6, tree: 0.62, root: 0.32 + 0.3 * p.dig, reed: 0.5, pear: 0.52, snowberry: 0.51, waterleaf: 0.58, morel: 0.52,lotus:.55,sunpetal:.56 }[f.kind] : 0.8) * dt, take = Math.min(s.food, rate); s.food -= take; const val = f ? { pumpkin: 0.21, bush: 0.15, fall: 0.17, tree: 0.17, root: 0.19, reed: 0.15, pear: 0.2, snowberry: 0.18, waterleaf: 0.19, morel: 0.18,lotus:.2,sunpetal:.2 }[f.kind] : 0.13; c.energy = Math.min(1, c.energy + (take * val) / (0.55 + 0.45 * p.scale)); const kind = f ? (f.kind === 'fall' ? 'bush' : f.kind) : 'meat'; const was = c.fed[kind] ?? 0; c.fed[kind] = was + take * val; if(this.frontier&&g?.lesson&&take>0){const parent=this.byId.get(g.lesson);if(parent&&(parent.id===c.mom||parent.id===c.dad))lifeEvent(this,c,'lesson','Learned to forage with '+parent.name);} if (Math.floor(was * 4) !== Math.floor(c.fed[kind] * 4)) this.story.ate(c, kind); break; }
      case 'nurse': { const m = this.byId.get(g?.id); if (!m || near2(m, c) > 6) { c.next = 0; break; } this.face(c, m.x, m.z, 6); if (m.v < 0.2 && m.energy > 0.15) { m.next = Math.max(m.next, 0.4); c.energy = Math.min(1, c.energy + 0.075 * dt); m.energy -= 0.026 * dt * (0.5 + 0.5 * p.scale); c.fed.milk += 0.075 * dt; } if (c.energy > 0.95) c.next = 0; break; }
      case 'flee': { const o = this.byId.get(g?.foe); if (!o || near2(o, c) > 200) { c.act = 'alert'; c.at = 0; break; } let ax = c.x - o.x, az = c.z - o.z; const l = hyp(ax, az) || 1; ax /= l; az /= l; const j = Math.sin(this.t * 2.3 + c.id) * 0.6; tx = c.x + (ax * Math.cos(j) - az * Math.sin(j)) * 6 - c.x * 0.03; tz = c.z + (ax * Math.sin(j) + az * Math.cos(j)) * 6 - c.z * 0.03; want = run * (1 - 0.25 * c.tired); c.tired = Math.min(1, c.tired + dt * 0.16); break; }
      case 'alert': { const o = this.byId.get(g?.foe); if (o) this.face(c, o.x, o.z, 4); if (c.at > 3) c.next = 0; break; }
      case 'stalk': case 'chase': { const o = this.byId.get(g?.prey); if (!o || o.dying != null || o.held) { c.act = 'idle'; c.next = 0; break; } const d = Math.sqrt(near2(o, c)); tx = o.x + Math.sin(o.h) * o.v * 0.25; tz = o.z + Math.cos(o.h) * o.v * 0.25; near = 0.1; if (c.act === 'stalk') { want = walk * 0.95; if (d < 4.4 || o.act === 'flee') { c.act = 'chase'; c.at = 0; this.events.push({ t: this.t, type: 'chase', id: c.id, prey: o.id }); } else if (c.at > 16) { c.bad[o.id] = this.t + 25; c.next = 0; c.act = 'idle'; } } else { want = run * 1.16 * (1 - 0.22 * c.tired); c.tired += dt * 0.135; if (d < 0.55 + 0.35 * (p.scale + o.p.scale * lerp(0.34, 1, clamp(o.age / GROWN)))) this.pounce(c, o); else if (c.tired >= 1) { c.tired = 1; c.bad[o.id] = this.t + 30; this.events.push({ t: this.t, type: 'escape', id: o.id, foe: c.id }); this.story.fled(o, c); c.act = 'rest'; c.at = 0; c.next = 3; } } break; }
      case 'tend': case 'snuggle': {
        const partner = this.byId.get(g?.id), adult = c.act === 'tend';
        if (partner?.act !== (adult ? 'snuggle' : 'tend') || partner.goal?.id !== c.id ||
            partner.held || partner.dying != null || partner.swim || partner.energy < 0.5 ||
            partner.fear >= 0.2 || near2(c, partner) > 7) {
          this.go(c, 'idle', null);
          c.next = 0;
        } else {this.face(c, partner.x, partner.z, 4);if(this.frontier&&!adult&&c.at>.7)lifeEvent(this,c,'groomed','Groomed by '+partner.name);}
        break;
      }
      case 'greet': {
        const other = this.byId.get(g?.id);
        if (other?.act !== 'greet' || other.goal?.id !== c.id || !comfortable(c) || !comfortable(other) || near2(c, other) > 25) {
          this.go(c, 'idle', null);
          c.next = 0;
        } else this.face(c, other.x, other.z, 2.5 + 2 * p.nerve);
        break;
      }
      case 'court': { const o = this.byId.get(g?.id); if (!o || o.dying != null || near2(o, c) > 16 || this.frontier&&(o.act!=='court'||o.goal?.id!==c.id||!readyToCourt(this,c,true)||!readyToCourt(this,o,true))) { c.act = 'idle'; c.next = 0; break; } this.face(c, o.x, o.z, 5); if (c.at > 4) { const f = c.sex === 0 ? c : o, m = f === c ? o : c; if (!f.preg && f.cool <= 0 && m.cool <= 0 && (!this.frontier||readyToCourt(this,f,true)&&readyToCourt(this,m,true))) this.pair(f, m); c.act = 'nuzzle'; c.at = 0; c.next = 1.6; o.act = 'nuzzle'; o.at = 0; o.next = 1.6; } break; }
      case 'play': {
        if (g?.ball) {
          const ball = g.ball;
          if (c.at > 6 || near2(c, ball) > 36 || !this.yard.ball.includes(ball) || blocked(this.yard, c, ball)) {
            this.go(c, 'rest', null, 'catching a breath'); c.next = 0; break;
          }
          if (near2(ball, c) > 1) { tx = ball.x; tz = ball.z; want = walk; near = 0.6; }
          else {
            this.face(c, ball.x, ball.z, 5);
            if (c.at % 1.5 < 0.45) {
              const next = { x: ball.x + Math.sin(c.h) * 3 * dt, z: ball.z + Math.cos(c.h) * 3 * dt };
              if (Math.max(Math.abs(next.x), Math.abs(next.z)) < this.edge(2) && L.height(next.x, next.z) > 0.18 && !blocked(this.yard, ball, next)) {
                ball.x = next.x; ball.z = next.z; ball.a += dt * 6; recordCare(this, 'ball', c.id);
              }
            }
          }
          break;
        }
        const o = this.byId.get(g?.id); if (o) { if (near2(o, c) > 9) c.next = 0; else if (near2(o, c) > 1.6) { tx = o.x; tz = o.z; want = walk; near = 1; } else {this.face(c, o.x, o.z, 3);if(this.frontier&&c.at>.8&&!grown)lifeEvent(this,c,'play','Played with '+o.name);} } break; }
      case 'sleep': { c.huddle = 0; if (this.socialPlay && c.sleepy > 0.04 && nearest(this, 'bed', c, 1.1)) recordCare(this, 'bed', c.id); if (nearest(this, 'cottage', c, 1.9)) { c.huddle = 1.8; break; } this.around(c.x, c.z, 2.2, (o) => { if (o !== c && o.act === 'sleep') c.huddle = Math.min(1, c.huddle + 0.35); }); for (const d of this.dens) if (hyp(d.x - c.x, d.z - c.z) < d.r + 0.5) c.huddle = 1.8; break; }
    }
    if (c.act !== 'sleep') c.huddle = 0;
    // moving
    const h0 = L.height(c.x, c.z), ashore = c.goal?.shore && c.act === 'trot', can = p.swim > 0.4 || c.p.legLen * p.scale * sc > -h0 * 1.15 && h0 > -0.6; c.swim = h0 < -0.22 - p.legLen * p.scale * sc * 0.35;
    const oldX = c.x, oldZ = c.z;
    // room for each other: two soft circles, one at the shoulders and one at the hips, so nobody stands inside a neighbor
    {
      const e = 0.36 * p.scale * sc, fx = Math.sin(c.h) * e, fz = Math.cos(c.h) * e;
      let mx = 0, mz = 0;
      const grooming = c.act === 'tend' || c.act === 'snuggle';
      const facing = grooming || c.act === 'greet';
      this.around(c.x, c.z, facing ? 3 : 2.4, (o) => {
        if (o === c || o.dying != null || o.held) return;
        const os = o.p.scale * lerp(0.34, 1, clamp(o.age / GROWN));
        // Partners facing each other need room for both muzzles as they nod.
        if (facing && g.id === o.id) {
          const reach = grooming ? 0.81 : 0.94;
          const gap = (reach + 0.16 * p.snout) * p.scale * sc + (reach + 0.16 * o.p.snout) * os;
          const d = Math.sqrt(near2(c, o));
          if (d > 0 && d < gap) {
            const m = (gap - d) * 0.24 / d;
            mx += (c.x - o.x) * m; mz += (c.z - o.z) * m;
          }
        }
        const q = 0.4 * (p.scale * sc + os) * (c.act === 'sleep' ? 0.85 : 1);
        const oe = 0.36 * os, ox = Math.sin(o.h) * oe, oz = Math.cos(o.h) * oe;
        for (const u of [1, -1]) for (const v of [1, -1]) {
          const dx = c.x + fx * u - o.x - ox * v, dz = c.z + fz * u - o.z - oz * v;
          const d = Math.sqrt(dx * dx + dz * dz) + 0.01;
          if (d < q) { const m = (q - d) * 0.14; mx += (dx / d) * m; mz += (dz / d) * m; }
        }
      });
      if (mx || mz) {
        const nx = clamp(c.x + clamp(mx, -0.09, 0.09), -this.edge(2), this.edge(2)), nz = clamp(c.z + clamp(mz, -0.09, 0.09), -this.edge(2), this.edge(2));
        if (L.height(nx, nz) > Math.min(h0, 0) - 0.2) { c.x = nx; c.z = nz; }
      }
    }
    if (want > 0 && tx !== null) {
      let a = Math.atan2(tx - c.x, tz - c.z);
      if (!ashore && !this.dry(c, a, 1.3 + want * 0.25, can)) { const s = (c.id + Math.floor(c.at / 5)) % 2 ? 1 : -1; for (const o of [0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7]) if (this.dry(c, a + o * s, 1.3, can)) { a += o * s; break; } }
      const da = wrap(a - c.h), rate = (want > walk * 1.5 ? 5.5 : 3.6) * dt; c.h = wrap(c.h + clamp(da, -rate, rate)); if (Math.abs(da) > 1.2) want *= 0.35;
    } else want = 0;
    if (c.swim) want *= (ashore ? 0.45 : 0.25) + 0.6 * p.swim; want *= 1 - 0.35 * this.snow(c.x, c.z) * (1 - p.legs) * (p.webs > 0.5 ? 0.4 : 1);
    c.v += clamp(want - c.v, -9 * dt, 6 * dt); if (c.v > 0.01) { let nx = c.x + Math.sin(c.h) * c.v * dt, nz = c.z + Math.cos(c.h) * c.v * dt; const h1 = L.height(nx, nz); if (!can && !ashore && h1 < -0.28 && h1 < h0) { c.v *= 0.3; nx = c.x; nz = c.z; c.h += 0.5; } c.x = clamp(nx, -this.edge(2), this.edge(2)); c.z = clamp(nz, -this.edge(2), this.edge(2)); this.bump(c); }
    if (this.yard.fence.length) slide(this.yard, c, oldX, oldZ);
  }
  dry(c, a, d, can) { const L = this.land; if (can) return L.height(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d) > (c.p.swim > 0.4 ? -2.9 : -0.55); return L.height(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d) > -0.16 && L.height(c.x + Math.sin(a) * d * 0.5, c.z + Math.cos(a) * d * 0.5) > -0.2; }
  bump(c) { if (!this.tg) { this.tg = new Map(); const put = (t, r) => { const k = ((t.x + this.gridOrigin) >> 2) * 128 + ((t.z + this.gridOrigin) >> 2); const a = this.tg.get(k); if (a) a.push([t.x, t.z, r]); else this.tg.set(k, [[t.x, t.z, r]]); }; for (const t of this.trees) put(t, t.r * t.s); for (const m of this.marks) if (m.k === 'ring') for (let i = 0; i < 7; i++) put({ x: m.x + Math.cos(m.a + i * 0.897) * 2.3, z: m.z + Math.sin(m.a + i * 0.897) * 2.3 }, 0.4); else if (m.k === 'arch') for (const q of [-1, 1]) put({ x: m.x + Math.cos(m.a) * 1.75 * q, z: m.z - Math.sin(m.a) * 1.75 * q }, 0.7); else if (m.k !== 'spring') put(m, m.r * 0.85); for (const p of this.plants) if (p.kind === 'tree') put(p, 0.4); } const i = (c.x + this.gridOrigin) >> 2, j = (c.z + this.gridOrigin) >> 2; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const l = this.tg.get(a * 128 + b); if (l) for (const t of l) { const dx = c.x - t[0], dz = c.z - t[1], R = t[2] + 0.28 * c.p.scale, d2 = dx * dx + dz * dz; if (d2 < R * R && d2 > 1e-6) { const d = Math.sqrt(d2); c.x = t[0] + (dx / d) * R; c.z = t[1] + (dz / d) * R; } } } }
  face(c, x, z, k) { const d = wrap(Math.atan2(x - c.x, z - c.z) - c.h), m = k * STEP; c.h = wrap(c.h + clamp(d, -m, m)); }
  pounce(c, o) {
    if (blocked(this.yard, c, o)) { c.bad[o.id] = this.t + 10; this.go(c, 'rest', null); return; }
    const g = clamp(o.age / GROWN), odds = clamp(0.72 + 0.5 * c.p.bite - 0.6 * o.p.guard * g - (o.tired < 0.3 ? 0.1 : 0) + (g < 0.7 ? 0.1 : 0), 0.12, 0.92); c.at = 0; if (this.rng.chance(odds)) { this.meat.push({ id: this.nextId++, x: o.x, z: o.z, food: 2.2 + 4.2 * o.p.scale * lerp(0.4, 1, g), left: 1, a: this.rng.next() * TAU }); this.count.hunted++; this.story.caught(o, c); this.die(o, 'hunted', c); c.act = 'eat'; c.goal = { meat: this.meat[this.meat.length - 1] }; c.next = 1.5; }
    else { c.tired = 1; c.bad[o.id] = this.t + 30; c.act = 'rest'; c.next = 3; o.hp = Math.max(0.25, o.hp - 0.3); this.events.push({ t: this.t, type: 'fought', id: o.id, foe: c.id }); this.note(o, 'Fought off ' + c.name); this.story.fled(o, c); } }
  pair(f, m) {
    const r=this.rng;
    if(this.frontier){
      if(!fertilePartner(this,f,m)||f.sex!==0||m.sex!==1||f.preg||m.preg||this.fertile<=0)return false;
      const plan=frontierLitter(this,f,m),n=Math.min(plan.n,this.frontierRoom());if(!n)return false;
      const kids=[];for(let i=0;i<n;i++)kids.push(child(r,f.g,m.g,Math.max(f.spark,m.spark),true));f.spark=m.spark=0;
      f.preg={t:plan.gestation,kids,dad:m.id};f.cool=plan.mother;m.cool=plan.father;
      lifeEvent(this,f,'courtship','Courted '+m.name);lifeEvent(this,m,'courtship','Courted '+f.name);
      this.events.push({t:this.t,type:'pair',id:f.id,dad:m.id});return true;
    }
    let n=1+(r.chance(0.55)?1:0)+(r.chance(0.18-0.1*f.p.size)?1:0);const kids=[];for(let i=0;i<n;i++)kids.push(child(r,f.g,m.g,Math.max(f.spark,m.spark),false));f.spark=m.spark=0;f.preg={t:11+4*f.p.size,kids,dad:m.id};f.cool=46/this.fertile;m.cool=24/this.fertile;this.events.push({t:this.t,type:'pair',id:f.id,dad:m.id});
  }
  birth(f) {
    const { kids, dad } = f.preg, d = this.tree.get(dad), out = []; f.preg = null; if(this.frontier)f.cool=Math.max(f.cool,BIRTH_RECOVERY); f.act = 'birth'; f.at = 0; f.next = 3; f.goal = null; f.v = 0;
    const parents = [this.tree.get(f.id)?.kit, d?.kit];
    const kit = parents.every(Boolean) ? [...new Set(parents.join('+').split('+'))].sort().join('+') : undefined;
    for (const k of kids) { const a = this.rng.next() * TAU, c = this.make(k.genome, f.x + Math.cos(a) * 0.7, f.z + Math.sin(a) * 0.7, { mom: f.id, dad, kit, gen: Math.max(f.gen, d?.gen ?? 0) + 1, line: f.line, energy: 0.72 }); out.push(c.id); f.kids++; this.tree.get(f.id)?.kids.push(c.id); d?.kids.push(c.id); const D2 = this.byId.get(dad); if (D2) D2.kids++; this.count.born++; this.count.gen = Math.max(this.count.gen, c.gen); f.energy = Math.max(0.12, f.energy - 0.08); this.story.born(c, k.news, f, d); }
    this.note(f, 'Had ' + out.map((i) => this.byId.get(i).name).join(' and ')); this.events.push({ t: this.t, type: 'birth', id: f.id, dad, kids: out }); }
  die(c, cause, by) { if (c.dying != null) return; c.dying = cause === 'hunted' ? 1.2 : 5; c.act = 'die'; c.v = 0; c.goal = null; c.cause = cause; this.count.died++; const r = this.tree.get(c.id); if (r) { r.died = this.t; r.cause = cause; if (by) r.by = by.name; } this.story.died(c, cause); this.events.push({ t: this.t, type: 'death', id: c.id, cause, name: c.name, x: c.x, z: c.z, by: by?.id }); }

  /** Which animals could still have young together. Groups that no longer can are different kinds. */
  sortKinds() { const a = this.creatures.filter((c) => c.dying == null), up = a.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (root(i) !== root(j) && apartBelow(a[i].g,a[j].g,KIN*.82)) up[root(i)] = root(j); const m = new Map(); a.forEach((c, i) => { const k = root(i); m.has(k) ? m.get(k).push(c.id) : m.set(k, [c.id]); }); for (const g of m.values()) for (const id of g) { const c = this.byId.get(id); c.kin = g.length; c.kg = g[0]; } this.kinds = [...m.values()].filter((g) => g.length >= 4).sort((x, y) => y.length - x.length); }
  prune() { if (this.tree.size < 1500) return; const keep = new Set(); const up = (id, d) => { const r = this.tree.get(id); if (!r || keep.has(id) || d > 12) return; keep.add(id); up(r.mom, d + 1); up(r.dad, d + 1); }; for (const c of this.creatures) up(c.id, 0); for (const [id, r] of this.tree) if (this.tree.size > 1200 && !keep.has(id) && r.died != null && !r.star) this.tree.delete(id); }

  /** Everyone descended from one animal, and how many generations down they are. */
  kinOf(id) { const m = new Map([[id, 0]]), q = [id]; while (q.length) { const i = q.shift(), r = this.tree.get(i); if (r) for (const k of r.kids) { const d = m.get(i) + 1; if (!(m.get(k) >= d)) { m.set(k, d); q.push(k); } } } m.delete(id); return m; }
  /** The two groups living furthest apart, and how different their genes are. */
  split() { const a = this.creatures.filter((c) => c.dying == null && !c.p.hunter); if (a.length < 6) return { n: 0, far: 0 }; let p = a[0], q = a[1], bd = 0; for (const c of a) { const d = near2(c, a[0]); if (d > bd) { bd = d; p = c; } } bd = 0; for (const c of a) { const d = near2(c, p); if (d > bd) { bd = d; q = c; } } let A = { x: p.x, z: p.z }, B = { x: q.x, z: q.z }, ga, gb; for (let k = 0; k < 5; k++) { ga = []; gb = []; for (const c of a) (near2(c, A) < near2(c, B) ? ga : gb).push(c); const m = (g, o) => (g.length ? { x: g.reduce((s, c) => s + c.x, 0) / g.length, z: g.reduce((s, c) => s + c.z, 0) / g.length } : o); A = m(ga, A); B = m(gb, B); } const n = Math.min(ga.length, gb.length); if (n < 3) return { n, far: 0 }; const mean = (g) => ({ q: g[0].g.q.map((_, i) => g.reduce((s, c) => s + c.g.q[i], 0) / g.length) }); return { n, far: apart(mean(ga), mean(gb)), a: ga.map((c) => c.id), b: gb.map((c) => c.id) }; }
  nudge(c, S) { for (const k in S) { const i = QI[k] * 2; for (const j of [i, i + 1]) c.g.q[j] = Math.round(clamp(c.g.q[j] + this.rng.norm() * S[k]) * 1000) / 1000; } }
  carry(c, gene, value) { const i = DK.indexOf(gene) * 2; c.g.d[i] = 0; c.g.d[i + 1] = value ? D[gene].indexOf(value) : 0; }
  refresh(c) { c.p = express(c.g); }

  // ------------------------------------------------------------ your hands
  use(tool, x, z, o = {}) {
    const L = this.land, h = L.height(x, z), dry = h > 0.18; const no = (why) => ({ ok: false, why });
    if(L.frontier&&(!Number.isFinite(x+z)||Math.max(Math.abs(x),Math.abs(z))>this.edge(2)))return no('Stay within the Frontier map.');
    switch (tool) {
      case 'item': case 'prop': return editItem(this, x, z, o);
      case 'lotus': case 'sunpetal': if(!this.frontier)return no('These foods grow on the Frontier.');
      // fall through
      case 'morel': case 'pear': case 'snowberry': case 'waterleaf': case 'fall': case 'reed': case 'pumpkin':
      case 'bush': case 'tree': case 'root': {
        if (WATER_FOOD.has(tool) ? h > -0.1 || h < (tool === 'waterleaf'||tool==='lotus' ? -1.1 : -0.7) : !dry) return no(WATER_FOOD.has(tool) ? 'Choose shallow water.' : 'That needs dry ground.');
        if (tool === 'fall' && this.plants.filter(p => p.kind === 'fall').length >= 40) return no('Let them finish the fruit first.'); if (this.plants.some((p) => p.kind !== 'fall' && (p.x - x) ** 2 + (p.z - z) ** 2 < 2.2)) return no('Something already grows there.'); const p = this.plant(tool, x, z); p.age = tool === 'fall' ? 1 : 0; p.food = PLANTS[tool].max; this.tg = null; return { ok: true, id: p.id }; }
      case 'rain': {
        if(this.weatherLife){
          if(!Number.isFinite(x+z)||Math.max(Math.abs(x),Math.abs(z))>this.edge(2))return no('Keep the shower near the island.');
          const old=this.clouds.find(c=>(c.x-x)**2+(c.z-z)**2<1.7**2);
          if(old){old.left=9;return {ok:true};}
          if(this.clouds.length>=24)return no('Let the rain pass before starting another shower.');
        }
        this.clouds.push({ x, z, r: 9, left: 9 }); return { ok: true };
      }
      case 'warm': case 'cool': { const GN=L.gn,HALF=L.half;for(let j=Math.max(0,Math.floor((z+HALF-11)/GS));j<=Math.min(GN-1,Math.ceil((z+HALF+9)/GS));j++)for(let i=Math.max(0,Math.floor((x+HALF-11)/GS));i<=Math.min(GN-1,Math.ceil((x+HALF+9)/GS));i++){ const q = hyp(i * GS - HALF + 1 - x, j * GS - HALF + 1 - z) / 10; if (q < 1) { const k = j * GN + i; L.warp[k] = clamp(L.warp[k] + (tool === 'warm' ? 0.11 : -0.11) * (1 - q * q), -0.75, 0.75); } } if(!L.frontier)L.version++; return { ok: true }; }
      case 'causeway':{
        if(!L.frontier||!L.causeway(x,z))return no('Choose a shallow water crossing, not deep sea or dry land.');
        this.yard=indexItems(this.props,L);
        this.plants=this.plants.filter(p=>!WATER_FOOD.has(p.kind)||hyp(p.x-x,p.z-z)>3||L.height(p.x,p.z)<.06);
        this.pg=null;this.tg=null;
        return {ok:true};
      }
      case 'raise': case 'dig': L.shape(x, z, 4.2, tool === 'raise' ? 0.55 : -0.62); if (this.props.length) this.yard = indexItems(this.props, L); for (const p of [...this.plants]) if (hyp(p.x - x, p.z - z) < 5 && (!WATER_FOOD.has(p.kind) && L.height(p.x,p.z)<-0.1 || (p.kind==='waterleaf'||p.kind==='lotus') && L.height(p.x,p.z)>=0.05)) this.plants.splice(this.plants.indexOf(p),1); this.trees = this.trees.filter((t) => hyp(t.x - x, t.z - z) > 5 || L.height(t.x, t.z) > 0); this.tg = null; return { ok: true };
      case 'den': if (!dry) return no('That needs dry ground.'); if (this.dens.some((d) => hyp(d.x - x, d.z - z) < 4)) return no('There is a shelter here already.'); this.dens.push({ id: this.nextId++, x, z, r: 2.1, a: this.rng.next() * TAU }); return { ok: true };
      case 'spark': { const c = this.nearest(x, z, 3); if (!c) return no('Tap a creature to give it a spark.'); c.spark = 1; this.note(c, 'You gave them a spark'); return { ok: true, id: c.id }; }
      case 'pet': { const c = this.byId.get(o.id); if (!c || c.dying != null) return no('They are gone.'); this.go(c, 'nuzzle', null, 'enjoying the attention'); c.at = 0; c.next = 1.8; c.fear = 0; c.energy = Math.min(1, c.energy + 0.03); return { ok: true }; }
      case 'call': this.calls.push({ x, z, r: 26, left: 9 }); for (const c of this.creatures) if (hyp(c.x - x, c.z - z) < 26 && c.act !== 'flee') { c.next = Math.min(c.next, 0.1 + (c.id % 7) * 0.12); if (c.act === 'sleep' && c.sleepy < 0.5) c.act = 'idle'; } return { ok: true };
      case 'arrive': if (!dry) return no('They need dry ground to land on.'); if (L.frontier ? this.frontierRoom()<(o.n??(o.kit==='hunter'?2:4)) : this.creatures.length > CROWD - 8) return no('The island is full right now.'); return { ok: true, ids: this.arrive(o.kit, o.n ?? (o.kit === 'hunter' ? 2 : 4), [x, z]).map((c) => c.id) };
    } return no('Nothing happens.');
  }
  nearest(x, z, R) { let b = null, bd = R * R; for (const c of this.creatures) { const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd && c.dying == null) { bd = d; b = c; } } return b; }
  hold(id, x, z) { const c = this.byId.get(id); if (!c || c.dying != null) return false; if (!c.held) { c.held = true; c.act = 'held'; } c.x = c.px = clamp(x, -this.edge(4), this.edge(4)); c.z = c.pz = clamp(z, -this.edge(4), this.edge(4)); return true; }
  drop(id) { const c = this.byId.get(id); if (!c) return; c.held = false; c.act = 'idle'; c.next = 0.6; c.goal = null; c.bad = {}; }
  /** Plain numbers for tests, goals and the comparison page. */
  census() { const a = this.creatures.filter((c) => c.dying == null), h = a.filter((c) => c.p.hunter).length; return { n: a.length, hunters: h, grazers: a.length - h, young: a.filter((c) => c.age < GROWN).length, energy: a.reduce((s, c) => s + c.energy, 0) }; }
}
export { SIZE, HALF, furColor, D };
