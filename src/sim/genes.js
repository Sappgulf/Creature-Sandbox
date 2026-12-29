// Inheritance. Every creature carries two copies of every gene, one from each
// parent, and passes on one of the two at random. Sliding genes (leg length,
// coat) show the average of the pair. Shape genes (ears, horns) show the
// stronger copy, so a hidden one can travel for generations and then appear.
import { clamp, lerp, hsl } from '../core/math.js';

export const Q = ['size', 'legs', 'neck', 'girth', 'snout', 'ears', 'tail', 'coat', 'eyes', 'webs', 'hue', 'shade', 'marks', 'grain', 'horns', 'nerve', 'social', 'diet'];
export const QI = Object.fromEntries(Q.map((k, i) => [k, i]));
// earlier in the list = stronger; later ones only show when both copies match or outrank
export const D = {
  ear: ['round', 'point', 'lop', 'fan', 'tuft', 'tall'],
  tailShape: ['nub', 'brush', 'whip', 'fan', 'curl', 'club'],
  horn: ['none', 'nubs', 'sweep', 'spiral', 'antler', 'crest', 'uni'],
  coatMark: ['plain', 'patch', 'spot', 'stripe', 'saddle', 'ring', 'mask', 'speckle'],
  magic: ['none', 'glow', 'pearl', 'ember', 'moss', 'star','moon'],
};
export const DK = Object.keys(D), DI = Object.fromEntries(DK.map((k, i) => [k, i]));

export const LABEL = {
  size: 'Size', legs: 'Legs', neck: 'Neck', girth: 'Build', snout: 'Snout', ears: 'Ear size', tail: 'Tail length', coat: 'Coat', eyes: 'Eyes', webs: 'Webbed feet', hue: 'Color', shade: 'Shade', marks: 'Markings', grain: 'Mark size', horns: 'Horn size', nerve: 'Boldness', social: 'Closeness', diet: 'Appetite for meat',
  ear: 'Ears', tailShape: 'Tail', horn: 'Horns', coatMark: 'Pattern', magic: 'Rare gift',
};
export const NAMES = {
  ear: { round: 'Round ears', point: 'Pointed ears', lop: 'Lop ears', fan: 'Fan ears', tuft: 'Tufted ears', tall: 'Tall ears' },
  tailShape: { nub: 'Nub tail', brush: 'Brush tail', whip: 'Whip tail', fan: 'Fan tail', curl: 'Curled tail', club: 'Club tail' },
  horn: { none: 'No horns', nubs: 'Horn nubs', sweep: 'Swept horns', spiral: 'Spiral horns', antler: 'Antlers', crest: 'Head crest', uni: 'Single horn' },
  coatMark: { plain: 'Plain coat', patch: 'Patched coat', spot: 'Spotted coat', stripe: 'Striped coat', saddle: 'Saddled coat', ring: 'Ringed coat', mask: 'Masked face', speckle: 'Speckled coat' },
  magic: { none: 'None', glow: 'Glowing', pearl: 'Pearl', ember: 'Ember', moss: 'Mossback', star: 'Starry', moon:'Moonveil' },
};

/** Build a genome from plain values; hidden: shape genes carried but not shown. */
export function founder(rng, base, hidden = {}, spread = 0.05) {
  const q = [], d = [];
  for (const k of Q) for (let i = 0; i < 2; i++) q.push(r3(clamp((base[k] ?? 0.5) + rng.norm() * spread)));
  for (const k of DK) { const a = Math.max(0, D[k].indexOf(base[k] ?? D[k][0])), b = hidden[k] ? Math.max(0, D[k].indexOf(hidden[k])) : a; d.push(a, b); }
  return { q, d };
}
const r3 = (v) => Math.round(v * 1000) / 1000;

export function child(rng, a, b, spark = 0, frontier=false) {
  const q = [], d = [], news = [], wild = 1 + spark * 9;
  for (let i = 0; i < Q.length; i++) for (const p of [a, b]) {
    let v = p.q[i * 2 + (rng.chance(0.5) ? 0 : 1)];
    if (rng.chance(0.4)) v += rng.norm() * 0.045 * (1 + spark);
    if (rng.chance(0.014 * wild)) v += rng.norm() * 0.24;
    q.push(r3(clamp(v)));
  }
  for (let i = 0; i < DK.length; i++) for (const p of [a, b]) {
    let v = p.d[i * 2 + (rng.chance(0.5) ? 0 : 1)]; const n = DK[i]==='magic'&&!frontier?6:D[DK[i]].length;
    if (rng.chance((DK[i] === 'magic' ? 0.003 : 0.01) * wild)) { const w = DK[i] === 'magic' ? 1 + rng.int(n - 1) : rng.int(n); if (w !== v) { v = w; news.push(DK[i]); } }
    d.push(v);
  }
  return { genome: { q, d }, news };
}

/** The painted colour ramp: neighbours blend, so a cream parent and a rust parent make gold. */
const RAMP = [[0.11, 0.3, 0.86], [0.115, 0.56, 0.7], [0.09, 0.66, 0.56], [0.045, 0.6, 0.48], [0.965, 0.46, 0.57], [0.78, 0.32, 0.58], [0.61, 0.42, 0.56], [0.48, 0.42, 0.48], [0.29, 0.38, 0.45]];
export const HUES = ['cream', 'wheat', 'gold', 'rust', 'rose', 'plum', 'dusk blue', 'teal', 'moss green'];
export function furColor(hue, shade) {
  const x = clamp(hue) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(x)), f = x - i, A = RAMP[i], B = RAMP[i + 1];
  let h0 = A[0], h1 = B[0]; if (h1 - h0 > 0.5) h0 += 1; if (h0 - h1 > 0.5) h1 += 1;
  const a = hsl(h0, A[1], A[2]), b = hsl(h1, B[1], B[2]), k = lerp(1.2, 0.36, clamp(shade)), c = [0, 1, 2].map((j) => lerp(a[j], b[j], f) * k), m = Math.max(...c);
  return m > 0.97 ? c.map((v) => v * 0.97 / m) : c;
}
export const hueName = (h) => HUES[Math.round(clamp(h) * (HUES.length - 1))];

/** What the genes build: the body anyone can see, and what that body is good at. */
export function express(g) {
  const p = {};
  for (let i = 0; i < Q.length; i++) p[Q[i]] = (g.q[i * 2] + g.q[i * 2 + 1]) / 2;
  p.carries = {};
  for (let i = 0; i < DK.length; i++) { const a = g.d[i * 2], b = g.d[i * 2 + 1], k = DK[i]; p[k] = D[k][Math.min(a, b)]; if (a !== b) p.carries[k] = D[k][Math.max(a, b)]; }
  if (p.horn === 'none') p.horns = 0;
  p.color = furColor(p.hue, p.shade);
  if (p.magic === 'pearl') p.color = [0.93, 0.91, 0.95]; if (p.magic === 'ember') p.color = [0.16, 0.13, 0.14];if(p.magic==='moon')p.color=[.47,.63,.81];
  // measures, in world units for a grown animal
  p.scale = lerp(0.62, 1.55, p.size);
  p.legLen = 0.17 + 0.62 * p.legs ** 1.15; p.neckLen = 0.05 + 0.78 * p.neck ** 1.25; p.radius = 0.23 + 0.15 * p.girth;
  p.reach = (p.legLen + p.radius * 1.3 + p.neckLen + 0.28) * p.scale;
  p.dig = clamp(p.snout * 1.15 - 0.1);
  p.speed = 1.25 + 1.5 * p.legs - 0.5 * p.girth - 0.3 * p.coat - 0.25 * p.webs + 0.25 * p.size - 0.15 * p.neck;
  p.swim = clamp(0.12 + p.webs * 1.05 + (p.tailShape === 'fan' ? 0.15 : 0));
  p.warmth = 0.62 * p.coat + 0.2 * p.size + 0.18 * p.girth - 0.2 * p.ears - 0.1 * p.legs; // about -0.3 to 1
  p.sight = 5 + 6 * p.eyes; p.hearing = 3 + 7 * p.ears * (p.ear === 'fan' || p.ear === 'tall' ? 1.15 : 1);
  p.guard = clamp(0.5 * p.size + 0.45 * p.horns + (p.tailShape === 'club' ? 0.15 : 0));
  p.bite = clamp(0.35 * p.diet + 0.35 * p.size + 0.3 * p.snout);
  p.cost = 0.5 + 0.55 * p.scale ** 1.3 * (0.72 + 0.22 * p.legs + 0.22 * p.neck + 0.12 * p.horns + 0.1 * p.tail + 0.08 * p.ears + 0.1 * p.eyes);
  p.hunter = p.diet > 0.58;
  return p;
}

/** How far apart two genomes are, 0 to about 1. KIN is the normal pairing threshold. Open islands also allow nearby grazers to cross. */
export const KIN = 0.115;
const WEIGHT = { size: 1.3, legs: 1.2, neck: 1.2, girth: 0.8, snout: 0.8, ears: 0.7, tail: 0.4, coat: 1, eyes: 0.4, webs: 1, hue: 1.2, shade: 0.5, marks: 0.2, grain: 0.1, horns: 0.3, nerve: 0.2, social: 0.2, diet: 2.4 };
const WS = Q.map((k) => WEIGHT[k]), WT = WS.reduce((a, b) => a + b, 0);
export function apart(a, b) { let s = 0; for (let i = 0; i < Q.length; i++) { const d = (a.q[i * 2] + a.q[i * 2 + 1] - b.q[i * 2] - b.q[i * 2 + 1]) / 2; s += WS[i] * d * d; } return Math.sqrt(s / WT); }
// Positive squared terms can only grow. Leave a conservative margin near
// the threshold, then use the exact original comparison for boundary pairs.
export function apartBelow(a,b,limit){
  if(limit<=0)return false;
  const threshold=WT*limit*limit+1e-12;let s=0;
  for(let i=0;i<Q.length;i++){const d=(a.q[i*2]+a.q[i*2+1]-b.q[i*2]-b.q[i*2+1])/2;s+=WS[i]*d*d;if(s>threshold)return false;}
  return Math.sqrt(s/WT)<limit;
}
