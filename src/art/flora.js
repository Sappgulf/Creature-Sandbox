import { furnishings } from './items.js';
// Everything that grows, and the stones between. Each climate has its own
// plants, each kind comes in several shapes, and each shape in a full and a
// light version for near and far.
import { Rng } from '../core/rng.js';
import { lerp, TAU, hex, clamp } from '../core/math.js';
import { TILE } from './leaves.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// material codes: 0 plain, 1 falling leaves, 2 evergreen leaves, 4 bending leaf, 5 birch bark, 6 stone, 7 fruit, 8 bark, 9 flower card, 10 sandstone
class Kit {
  constructor(lod) { this.p = []; this.n = []; this.c = []; this.e = []; this.i = []; this.lod = lod; }
  get count() { return this.p.length / 3; }
  v(p, n, c, e) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.e.push(e[0], e[1], e[2], e[3]); return this.count - 1; }
  tube(pts, rad, col, col2 = col, sides = 8, kind = 8, wob = 0) {
    if (this.lod) sides = Math.max(3, Math.ceil(sides * 0.55)); let last = null; const m = pts.length; pts.forEach((p, k) => { const d = norm(sub(pts[Math.min(m - 1, k + 1)], pts[Math.max(0, k - 1)])), u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), w = cross(d, u), ring = []; for (let s = 0; s <= sides; s++) { const t = (s / sides) * TAU, n = add(mul(u, Math.cos(t)), mul(w, Math.sin(t))), f = k / (m - 1), R = rad[k] * (1 + wob * Math.sin(t * 3 + k * 1.3) + wob * 0.6 * Math.sin(t * 5 - k)); ring.push(this.v(add(p, mul(n, R)), n, mix(col, col2, f), [0, 0, kind, s / sides])); } if (last) for (let s = 0; s < sides; s++) this.i.push(last[s], last[s + 1], ring[s], last[s + 1], ring[s + 1], ring[s]); last = ring; });
  }
  /** A trunk that flares into roots and bends a little on its way up. */
  trunk(h, r0, r1, col, col2, rng, o = {}) { const n = this.lod ? 4 : 7, pts = [], rad = [], bx = rng.range(-1, 1) * (o.bend ?? 0.12), bz = rng.range(-1, 1) * (o.bend ?? 0.12); for (let k = 0; k < n; k++) { const t = k / (n - 1); pts.push([(o.x ?? 0) + bx * Math.sin(t * 2.6) * h * 0.5 + (o.lean ?? 0) * t * h, -0.25 + t * (h + 0.25), (o.z ?? 0) + bz * Math.sin(t * 2.2 + 0.5) * h * 0.4]); rad.push(lerp(r0, r1, t ** 0.8) * (1 + (o.flare ?? 0.9) * Math.exp(-t * 9))); } this.tube(pts, rad, col, col2, 10, o.kind ?? 8, o.wob ?? 0.09); if (!this.lod && o.roots !== 0) for (let k = 0; k < 4; k++) { const a = k * 1.57 + rng.next(), R = r0 * 3; this.tube([[pts[1][0], 0.2, pts[1][2]], [Math.cos(a) * R * 0.5, 0.07, Math.sin(a) * R * 0.5], [Math.cos(a) * R, -0.07, Math.sin(a) * R]], [r0 * 0.6, r0 * 0.42, r0 * 0.15], col, col, 6, o.kind ?? 8); } return pts; }
  ball(c, r, col, seg = 10, kind = 0, ex = [0, 0], col2 = col) { const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r]; if (this.lod) seg = Math.max(5, seg >> 1); const M = Math.max(3, seg >> 1), g = []; for (let a = 0; a <= M; a++) { const row = []; for (let b = 0; b <= seg; b++) { const th = (a / M) * Math.PI, ph = (b / seg) * TAU, n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; row.push(this.v([c[0] + n[0] * rx, c[1] + n[1] * ry, c[2] + n[2] * rz], norm([n[0] / rx, n[1] / ry, n[2] / rz]), mix(col2, col, n[1] * 0.5 + 0.5), [ex[0], ex[1], kind, 0])); } g.push(row); } for (let a = 0; a < M; a++) for (let b = 0; b < seg; b++) this.i.push(g[a][b], g[a][b + 1], g[a + 1][b], g[a][b + 1], g[a + 1][b + 1], g[a + 1][b]); }
  /** A stone cut by flat planes with worn edges. */
  /** One petal: a folded leaf shape reaching from c along angle a. */
  petal(c, a, l, w, lift, col, base = col) { const x = Math.cos(a), z = Math.sin(a), n = [-x * 0.25, 1, -z * 0.25], e = [0, 0, 0, 0], p = (t, q, y) => [c[0] + x * l * t - z * w * q, c[1] + y, c[2] + z * l * t + x * w * q], A = this.v(p(0, 0, 0), n, base, e), B = this.v(p(0.62, 1, lift * 0.75), n, col, e), C = this.v(p(1, 0, lift), n, col, e), D = this.v(p(0.62, -1, lift * 0.75), n, col, e); this.i.push(A, B, C, A, C, D); if (!this.lod) { const M = this.v(p(0.55, 0, lift * 0.35), n, col, e); this.i.push(A, B, M, M, B, C, A, M, D, M, C, D); } }
  stone(c, s, col, col2, rng, o = {}) { const planes = [], np = o.planes ?? 13; for (let k = 0; k < np; k++) planes.push([norm([rng.norm(), rng.norm() * (o.flat ?? 0.8), rng.norm()]), rng.range(0.72, 1)]); planes.push([[0, 1, 0], o.top ?? 0.8]); const seg = this.lod ? 9 : o.seg ?? 20, M = seg >> 1, f = (d) => { let r = 9; for (const [n, q] of planes) { const t = dot(n, d); if (t > 0.05) { const e = q / t, k = 0.12, h = Math.max(k - Math.abs(r - e), 0) / k; r = Math.min(r, e) - h * h * k * 0.25; } } return Math.min(r, 1.25) * (1 + (o.layer ? 0.045 * Math.sin((d[1] * r * 9 + d[0]) * 2.1) : 0)); }, g = []; const P = (d) => { const r = f(d); return [c[0] + d[0] * r * s[0], c[1] + d[1] * r * s[1], c[2] + d[2] * r * s[2]]; }; const dir = (a, b) => { const th = clamp(a / M, 0.001, 0.999) * Math.PI, ph = (b / seg) * TAU; return [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; };
    for (let a = 0; a <= M; a++) { const row = []; for (let b = 0; b <= seg; b++) { const p = P(dir(a, b)), u = sub(P(dir(a, b + 0.3)), P(dir(a, b - 0.3))), w = sub(P(dir(a + 0.3, b)), P(dir(a - 0.3, b))); let n = norm(cross(u, w)); if (dot(n, dir(a, b)) < 0) n = mul(n, -1); if (len(cross(u, w)) < 1e-7) n = dir(a, b); row.push(this.v(p, n, mix(col2, col, clamp((p[1] - c[1]) / s[1] * 0.5 + 0.5)), [0, 0, o.kind ?? 6, 0])); } g.push(row); } for (let a = 0; a < M; a++) for (let b = 0; b < seg; b++) this.i.push(g[a][b], g[a][b + 1], g[a + 1][b], g[a][b + 1], g[a + 1][b + 1], g[a + 1][b]); }
  card(p, u, w, n, col, tile, kind, seed, v0 = 0, v1 = 1) { const T = TILE[tile], q = [[-1, v0], [1, v0], [1, v1], [-1, v1]].map(([a, b]) => this.v(add(p, add(mul(u, a), mul(w, b * 2 - 1))), n, col, [(T[0] + a * 0.485 + 0.5) / 4, (T[1] + 0.015 + b * 0.97) / 2, kind, seed])); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  /** Leaves over a cluster of soft balls, the way a crown really fills out. */
  crown(blobs, n, size, a, b, rng, o = {}) { if (this.lod) { n = Math.ceil(n * 0.3); size *= 1.62; } const tot = blobs.reduce((s, q) => s + q[3] * q[3], 0), lo = Math.min(...blobs.map((q) => q[1] - q[3])), hi = Math.max(...blobs.map((q) => q[1] + q[3])), cx = blobs.reduce((s, q) => s + q[0], 0) / blobs.length, cz = blobs.reduce((s, q) => s + q[2], 0) / blobs.length; let made = 0; for (const q of blobs) { const m = Math.ceil((n * q[3] * q[3]) / tot); for (let k = 0; k < m; k++) { let d, p, ok = false; for (let t = 0; t < 6 && !ok; t++) { d = norm([rng.norm(), rng.norm() + (o.up ?? 0.12), rng.norm()]); const f = rng.range(0.84, 1.04); p = [q[0] + d[0] * q[3] * f, q[1] + d[1] * q[3] * f * (o.sq ?? 0.82), q[2] + d[2] * q[3] * f]; ok = true; for (const w of blobs) if (w !== q) { const e = Math.hypot(p[0] - w[0], (p[1] - w[1]) / (o.sq ?? 0.82), p[2] - w[2]); if (e < w[3] * 0.8) ok = false; } } const g = clamp((p[1] - lo) / (hi - lo)), nn = norm(add(mul(d, 0.75), add(mul(norm([p[0] - cx, 0.2, p[2] - cz]), 0.35), [0, 0.42, 0]))), t = norm([rng.norm(), rng.norm(), rng.norm()]), f = norm(add(d, mul(t, 0.55))), u = norm(cross(f, t)), w = cross(u, f), s = size * rng.range(0.78, 1.22), ao = (ok ? 1 : 0.62) * lerp(0.5, 1.06, g ** 0.8) * (d[1] < -0.3 ? 0.78 : 1); this.card(p, mul(u, s), mul(w, s), nn, mul(mix(a, b, clamp(g * 0.7 + rng.range(-0.15, 0.4))), ao), o.tile ?? 'leaf', o.kind ?? 1, rng.next()); made++; } } return made; }
  /** A leafy ribbon that arches out and hangs down. */
  frond(root, a, l, w, rise, drop, col, col2, seed, o = {}) { const n = this.lod ? 3 : o.n ?? 5, T = TILE[o.tile ?? 'frond'], u = [-Math.sin(a), 0, Math.cos(a)], sides = o.vee ? [-1, 1] : [0]; for (const s of sides) { let last = null; for (let k = 0; k <= n; k++) { const f = k / n, x = f * l * (1 - (o.curl ?? 0.15) * f), y = root[1] + Math.sin(f * 1.7) * rise - f * f * drop, c = [root[0] + Math.cos(a) * x, y, root[2] + Math.sin(a) * x], nn = norm([Math.cos(a) * 0.35 + u[0] * s * 0.5, 0.9, Math.sin(a) * 0.35 + u[2] * s * 0.5]), cc = mul(mix(col, col2, f), 0.8 + 0.3 * f), dip = o.vee ? -w * 0.45 : 0; const e = (s ? [0, s] : [-1, 1]).map((m) => this.v([c[0] + u[0] * m * w, c[1] + (m && s ? dip : 0), c[2] + u[2] * m * w], nn, cc, [(T[0] + 0.5 + m * 0.485) / 4, (T[1] + 0.015 + f * 0.97) / 2, o.kind ?? 2, seed])); if (last) this.i.push(last[0], last[1], e[0], last[1], e[1], e[0]); last = e; } } }
  done() { const n = this.count; return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), col: new Float32Array(this.c), ext: new Float32Array(this.e), index: n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i) }; }
}

const BARK = hex('#7d6250'), BARK2 = hex('#a08369');
function broadleaf(k, r, o) { // oak, beech and their kin, from young to old
  const h = o.h, pts = k.trunk(h * 0.62, o.r, o.r * 0.55, o.bark ?? BARK, o.bark2 ?? BARK2, r, { bend: o.bend ?? 0.14 }), top = pts[pts.length - 1], blobs = [], nb = o.limbs; for (let i = 0; i < nb; i++) { const a = (i / nb) * TAU + r.range(-0.3, 0.3), l = o.w * r.range(0.62, 0.95), y = h * r.range(0.62, 0.86), b = pts[Math.max(2, pts.length - 2 - (i % 2))], e = [top[0] + Math.cos(a) * l, y, top[2] + Math.sin(a) * l]; k.tube([b, mix(b, [e[0], y - 0.1, e[2]], 0.55), e], [o.r * 0.42, o.r * 0.3, o.r * 0.1], o.bark ?? BARK, o.bark2 ?? BARK2, 6); blobs.push([e[0], y + 0.12, e[2], o.w * r.range(0.42, 0.56)]); }
  { const q = new Rng(Math.round(h * 100)), tw = (p, d, l, w) => { const e = add(p, mul(d, l)), m = add(mix(p, e, 0.5), [0, l * 0.1, 0]); k.tube([p, m, e], [w, w * 0.7, w * 0.2], o.bark ?? BARK, o.bark2 ?? BARK2, 5); return m; }; // twigs, seen when the leaves are down
    for (const b of [...blobs.map((b) => [b[0], b[1] - 0.12, b[2]]), top]) for (let j = 0; j < (k.lod ? 2 : 3); j++) { const c = b === top ? 0 : 1, a = Math.atan2(b[2] - top[2], b[0] - top[0]) + (c ? q.range(-1.1, 1.1) : j * 2.1), d = norm([Math.cos(a) * 0.7, q.range(0.5, 1.3), Math.sin(a) * 0.7]), p = c ? mix(top, b, q.range(0.55, 0.95)) : top, m = tw(p, d, o.w * q.range(0.4, 0.62), o.r * 0.16); if (!k.lod) tw(m, norm([d[0] + q.range(-0.7, 0.7), d[1] * 0.8, d[2] + q.range(-0.7, 0.7)]), o.w * 0.28, o.r * 0.09); } }
  blobs.push([top[0], h * 0.95, top[2], o.w * 0.66]); if (o.tall) blobs.push([top[0] + r.range(-0.1, 0.1), h * 1.2, top[2], o.w * 0.48]); k.crown(blobs, o.n, o.s, hex(o.a), hex(o.b), r, { sq: o.sq ?? 0.8, tile: o.tile ?? 'leaf' });
}
function spruce(k, r, o) { // needle boughs that droop and lift at the tip
  k.trunk(o.h, o.r, 0.02, hex('#6a5043'), hex('#8a6a56'), r, { bend: 0.03, flare: 0.6 }); const A = hex(o.a), B = hex(o.b), L = o.rows + 4; for (let i = 0; i < L; i++) { const u = i / (L - 1), t = 1 - (1 - u) ** 1.42, y = lerp(o.base, o.h * 1.0, t), R = o.w * (1 - t) ** 0.94 + 0.13, nb = Math.max(4, Math.round((k.lod ? 5 : 9) * (1 - t * 0.45))); for (let j = 0; j < nb; j++) { if (o.gappy && r.chance(o.gappy)) continue; const a = (j / nb) * TAU + i * 0.9 + r.range(-0.16, 0.16), l = R * r.range(0.82, 1.12), d = [Math.cos(a), 0, Math.sin(a)], side = [-d[2], 0, d[0]], c = mul(mix(A, B, r.next() * 0.6 + t * 0.4), lerp(0.72, 1.05, t)), wd = (0.17 + 0.2 * (1 - t)) * (k.lod ? 1.5 : 1), yy = y + r.range(-0.06, 0.06);
    for (const roll of k.lod ? [(i + j) % 2 ? 0.75 : -0.75] : [-0.5, 0.5]) { const T = TILE.needle, n = k.lod ? 2 : 3; let last = null; for (let q = 0; q <= n; q++) { const f = q / n, x = l * f, p = [d[0] * x, yy - l * (0.42 * f - 0.24 * f * f * f) * (o.droop ?? 1), d[2] * x], sd = [side[0] * Math.cos(roll), Math.sin(roll), side[2] * Math.cos(roll)], nn = norm([d[0] * 0.55 + side[0] * roll * 0.5, 0.85, d[2] * 0.55 + side[2] * roll * 0.5]), cc = mul(c, 0.66 + 0.46 * f); const e = [-1, 1].map((m) => k.v(add(p, mul(sd, m * wd)), nn, cc, [(T[0] + 0.5 + m * 0.485) / 4, (T[1] + 0.015 + f * 0.97) / 2, 2, (i + j * 0.13) % 1])); if (last) k.i.push(last[0], last[1], e[0], last[1], e[1], e[0]); last = e; } } } }
  for (let j = 0; j < 4; j++) { const a = j * 1.57; k.card([0, o.h + 0.03, 0], [Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075], [0, 0.15, 0], [0, 1, 0], B, 'needle', 2, 0.9); }
}

export function flora(lod = 0) {
  const out = {}, make = (k, seed, f) => { const kit = new Kit(lod); f(kit, new Rng(seed)); out[k] = kit.done(); };
  // Flower spikes rise above the grass, with pale unopened tips.
  make('lupine', 152, (k, r) => {
    const leaf = hex('#4c804c'), tip = hex('#efd9ff');
    for (let i = 0; i < (lod ? 2 : 4); i++) {
      const a = 2.4 * i, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15, h = r.range(0.52, 0.85);
      const c = hex(i === 1 ? '#cb689e' : '#6353c9');
      k.tube([[x, -0.1, z], [x * 1.2, h * 0.76, z * 1.2]], [0.012, 0.006], leaf, leaf, 4, 0);
      for (let j = 0; j < (lod ? 3 : 6); j++) k.petal([x, 0.09, z], a + j * 2.4, 0.18, 0.037, 0.14, hex('#8fba62'), leaf);
      if (lod) {
        k.tube([[x * 1.15, h * 0.55, z * 1.15], [x * 1.3, h, z * 1.3]], [0.064, 0.016], c, tip, 6, 0);
      } else {
        for (let j = 0; j < 22; j++) {
          const f = j / 22, bloom = mix(c, tip, f * f), angle = a + j * 2.4;
          k.petal([x * (1.15 + f * 0.15), h * (0.55 + f * 0.41), z * (1.15 + f * 0.15)],
            angle, 0.078 - 0.05 * f, 0.036 - 0.018 * f, 0.043, bloom, c);
        }
      }
    }
  });
  make('rush', 153, (k, r) => {
    const green = hex('#597c46');
    for (let i = 0; i < (lod ? 3 : 6); i++) {
      const a = i * 2.4, x = Math.cos(a) * 0.23, z = Math.sin(a) * 0.23, h = r.range(0.69, 1.15);
      k.tube([[x, -0.1, z], [x * 1.3, h, z * 1.3]], [0.016, 0.01], green, hex('#dfbf69'), 4, 0);
      k.tube([[x * 1.25, h - 0.23, z * 1.25], [x * 1.3, h - 0.2, z * 1.3], [x * 1.3, h - 0.04, z * 1.3], [x * 1.3, h - 0.02, z * 1.3]],
        [0.01, 0.038, 0.035, 0.008], hex('#6e3722'), hex('#c48147'), 6, 0);
      for (let j = 0; j < (lod ? 2 : 4); j++) k.petal([x, 0, z], a + j * 2.4, 0.23, 0.033, h * r.range(0.42, 0.78), hex('#b0bd58'), green);
    }
  });
  // ---- meadow and forest
  furnishings(make, lod);
  make('blossom', 155, (k, r) => broadleaf(k, r, { h: 2.6, r: 0.15, w: 1.26, limbs: 7, n: 440, s: 0.245, a: '#db5383', b: '#ffe1e5', sq: 0.74 }));
  make('lantern', 156, k => {
    const wood = hex('#633d32'), gold = hex('#ffc05e');
    k.tube([[0, -0.1, 0], [0, 1.74, 0]], [0.085, 0.05], wood, BARK, 7);
    k.tube([[-0.18, 1.62, 0], [0.62, 1.74, 0]], [0.045, 0.056], wood, BARK, 6);
    k.tube([[0.48, 1.67, 0], [0.48, 1.44, 0]], [0.014, 0.014], wood, wood, 4);
    k.ball([0.48, 1.22, 0], [0.21, 0.27, 0.21], gold, lod ? 7 : 12, 11);
    for (const y of [1, 1.44]) k.tube([[0.48, y - 0.04, 0], [0.48, y + 0.04, 0]], [0.16, 0.1], wood, BARK, 8);
    k.tube([[0.48, 1, 0], [0.48, 0.76, 0]], [0.018, 0.048], gold, hex('#cd4737'), 5);
  });
  make('pumpkin', 157, k => {
    for (let i = 0; i < 12; i++) k.petal([0, 0, 0], i * 2.4, 0.63, 0.14, 0.24, hex('#79b445'), hex('#337247'));
    for (let j = 0; j < 3; j++) {
      const x = Math.sin(j * 2.1) * 0.31, z = Math.cos(j * 2.1) * 0.31;
      const n = lod ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const a = i * 6.283 / n;
        k.ball([x + Math.sin(a) * 0.106, 0.18, z + Math.cos(a) * 0.106], [0.13, 0.18, 0.13],
          hex('#ff9e28'), lod ? 5 : 8, 7, [(j + 0.5) / 3, 0], hex('#db5822'));
      }
      k.ball([x, 0.35, z], [0.039, 0.078, 0.039], hex('#85933d'), 7, 7, [(j + 0.5) / 3, 0]);
    }
  });
  make('oak0', 3, (k, r) => broadleaf(k, r, { h: 3.0, r: 0.17, w: 1.12, limbs: 6, n: 330, s: 0.225, a: '#3f7a3a', b: '#9cc65c' }));
  make('oak1', 8, (k, r) => broadleaf(k, r, { h: 2.3, r: 0.12, w: 0.84, limbs: 4, n: 210, s: 0.21, a: '#4b8a3e', b: '#aed067' }));
  make('oak2', 21, (k, r) => broadleaf(k, r, { h: 3.7, r: 0.25, w: 1.4, limbs: 7, n: 430, s: 0.245, a: '#386d3a', b: '#8bb653', bend: 0.22 }));
  make('beech0', 5, (k, r) => broadleaf(k, r, { h: 3.9, r: 0.15, w: 0.92, limbs: 5, n: 330, s: 0.215, a: '#2f6b45', b: '#7fb964', tall: 1, sq: 1.05, bark: hex('#7c746c'), bark2: hex('#a39a8e') }));
  make('beech1', 12, (k, r) => broadleaf(k, r, { h: 3.2, r: 0.12, w: 0.74, limbs: 4, n: 250, s: 0.2, a: '#3a7748', b: '#93c56a', tall: 1, sq: 1.1, bark: hex('#7c746c'), bark2: hex('#a39a8e') }));
  for (const [q, s] of [[0, 15], [1, 28]]) make('birch' + q, s, (k, r) => { const W = hex('#f1ece2'), W2 = hex('#d6cdbf'); for (const [x, z, h, l] of q ? [[0, 0, 3.3, 0.04]] : [[0, 0, 3.2, 0.05], [0.4, 0.2, 2.5, 0.1], [-0.25, 0.32, 2.0, -0.12]]) { const p = k.trunk(h, 0.085, 0.022, W, W2, r, { x, z, lean: l, bend: 0.06, kind: 5, roots: 0, flare: 0.5 }), t = p[p.length - 1]; for (let j = 0; j < (k.lod ? 4 : 9); j++) { const f = 0.45 + 0.06 * j, a = j * 2.4 + z * 3, b = p[Math.min(p.length - 1, Math.round(f * (p.length - 1)))], y = h * f, l = 0.62 - 0.04 * j; k.tube([[b[0], y, b[2]], [b[0] + Math.cos(a) * l * 0.5, y + l * 0.55, b[2] + Math.sin(a) * l * 0.5], [b[0] + Math.cos(a) * l, y + l * 0.8, b[2] + Math.sin(a) * l]], [0.02, 0.013, 0.004], hex('#8a7f76'), hex('#a89b8e'), 4); } k.crown([[t[0], h * 0.86, t[2], 0.5], [t[0] + 0.12, h * 0.63, t[2] - 0.1, 0.46], [t[0] - 0.16, h * 0.72, t[2] + 0.14, 0.42], [t[0], h * 1.03, t[2], 0.32]], q ? 200 : 120, 0.175, hex('#6fa544'), hex('#d0dc70'), r, { tile: 'small', sq: 1.15 }); } });
  make('log', 31, (k, r) => { k.tube([[-1.05, 0.14, 0.05], [-0.4, 0.2, 0], [0.4, 0.18, 0.04], [1.0, 0.15, -0.03]], [0.2, 0.22, 0.2, 0.17], hex('#6b5344'), hex('#84695a'), 11, 8, 0.05); k.ball([1.0, 0.15, -0.03], [0.02, 0.165, 0.165], hex('#d2b189'), 10); k.ball([-1.05, 0.14, 0.05], [0.02, 0.19, 0.19], hex('#c4a27c'), 10); k.crown([[-0.35, 0.3, 0, 0.2], [0.15, 0.3, 0.02, 0.17]], 46, 0.08, hex('#4c7f3c'), hex('#96bd58'), r, { tile: 'small', kind: 2, sq: 0.5 }); k.tube([[0.25, 0.3, 0.05], [0.4, 0.55, 0.2]], [0.06, 0.02], BARK, BARK2, 6); });
  make('stump', 33, (k, r) => { k.trunk(0.36, 0.23, 0.21, BARK, BARK2, r, { bend: 0.02, flare: 0.5 }); k.ball([0, 0.36, 0], [0.2, 0.025, 0.2], hex('#dcbd93'), 12); k.crown([[0.2, 0.14, 0.12, 0.14]], 14, 0.09, hex('#4c7f3c'), hex('#96bd58'), r, { tile: 'small', kind: 2 }); });
  make('fern0', 51, (k, r) => { const n = lod ? 9 : 15; for (let i = 0; i < n; i++) { const q = i / n, up = q > 0.6; k.frond([0, 0.02, 0], i * 2.4 + r.range(-0.2, 0.2), up ? r.range(0.32, 0.48) : r.range(0.6, 0.86), up ? 0.12 : 0.15, up ? 0.62 : 0.44, up ? 0.16 : 0.42, hex('#356f3e'), hex(up ? '#a5cf6a' : '#83b557'), r.next(), { n: 5 }); } });
  make('shroom', 49, (k) => { for (const [x, z, s, b] of [[0, 0, 1, 0.02], [0.15, 0.07, 0.62, -0.03], [-0.1, 0.14, 0.46, 0.01]]) { k.tube([[x, -0.03, z], [x + b, 0.08 * s, z], [x + b * 0.5, 0.17 * s, z]], [0.036 * s, 0.026 * s, 0.022 * s], hex('#fbeedd'), hex('#fff8ec'), 9, 0); k.ball([x + b * 0.5, 0.165 * s, z], [0.105 * s, 0.07 * s, 0.105 * s], hex('#d95a3f'), 14, 0, [0, 0], hex('#f6dcc4')); for (let i = 0; i < 6; i++) { if (lod) break; const a = i * 2.4, q = 0.03 + (i % 3) * 0.026; k.ball([x + b * 0.5 + Math.cos(a) * q * s, 0.165 * s + 0.068 * s * Math.sqrt(1 - (q / 0.107) ** 2), z + Math.sin(a) * q * s], [0.013 * s, 0.007 * s, 0.013 * s], hex('#fff7ea'), 6); } } });
  make('bells', 53, (k, r) => { for (let i = 0; i < 7; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * 0.26, x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.2, 0.34), t = r.range(-0.08, 0.08); k.tube([[x, -0.02, z], [x + t * 0.3, h * 0.7, z], [x + t, h, z + t]], [0.008, 0.007, 0.004], hex('#5f8f4a'), hex('#6f9f55'), 4, 4); for (let j = 0; j < 4; j++) if (!lod || j % 2) k.ball([x + t * (0.4 + j * 0.2) + 0.02, h * (0.68 + j * 0.1) - 0.02, z + t * (0.3 + j * 0.2)], lod ? [0.027, 0.04, 0.027] : [0.02, 0.026, 0.02], hex('#7f78d8'), lod ? 4 : 6, 0, [0, 0], hex('#b9a9f2')); } for (let i = 0; i < 5; i++) k.frond([0, 0, 0], i * 1.257, 0.3, 0.03, 0.18, 0.16, hex('#4d8346'), hex('#7eae58'), 0.2, { n: 3, tile: 'broad', kind: 4 }); });
  make('daisy', 55, (k, r) => { const C = ['#fffaf0', '#ffe39a', '#f7b3c6', '#fffaf0']; for (let i = 0; i < 8; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.13, 0.27), c = hex(C[i % 4]); k.tube([[x, -0.02, z], [x * 1.05, h, z * 1.05]], [0.007, 0.006], hex('#6c9a4e'), hex('#7faa58'), lod ? 3 : 4, 4); const np = lod ? 5 : 9; for (let j = 0; j < np; j++) k.petal([x * 1.05, h, z * 1.05], (j / np) * TAU + i, 0.062, lod ? 0.024 : 0.014, 0.008, c, mix(c, hex('#f3b13c'), 0.25)); k.ball([x * 1.05, h + 0.004, z * 1.05], [0.02, 0.013, 0.02], hex('#f3b13c'), lod ? 3 : 7); } });
  // ---- snowy hills
  make('spruce0', 7, (k, r) => spruce(k, r, { h: 4.0, r: 0.13, w: 1.12, rows: 12, base: 0.55, a: '#24564c', b: '#5f9a7c' }));
  make('spruce1', 9, (k, r) => spruce(k, r, { h: 2.6, r: 0.09, w: 0.86, rows: 9, base: 0.3, a: '#2a6153', b: '#74ab88' }));
  make('spruce2', 19, (k, r) => spruce(k, r, { h: 5.0, r: 0.16, w: 1.05, rows: 14, base: 1.0, a: '#1f4d47', b: '#4f8a72', gappy: 0.12, droop: 1.25 }));
  make('snag', 23, (k, r) => { const p = k.trunk(2.3, 0.16, 0.03, hex('#8d8580'), hex('#b9b1a9'), r, { bend: 0.2 }); for (let i = 0; i < 6; i++) { const b = p[Math.min(p.length - 1, 2 + (i % (p.length - 2)))], a = i * 2.1, l = r.range(0.4, 0.8); k.tube([b, [b[0] + Math.cos(a) * l * 0.6, b[1] + l * 0.35, b[2] + Math.sin(a) * l * 0.6], [b[0] + Math.cos(a) * l, b[1] + l * 0.75, b[2] + Math.sin(a) * l]], [0.05, 0.032, 0.01], hex('#8d8580'), hex('#c3bbb2'), 6); } });
  make('heather', 57, (k, r) => { for (let i = 0; i < (lod ? 7 : 17); i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * 0.42, t = r.next() * TAU, s = r.range(0.11, 0.18), c = mix(hex('#7d6a92'), hex('#bd92b4'), r.next()); k.card([Math.cos(a) * d, s * 0.92, Math.sin(a) * d], [Math.cos(t) * s, 0, Math.sin(t) * s], [Math.cos(a) * 0.06, s, Math.sin(a) * 0.06], norm([Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4]), c, 'heath', 9, r.next()); } });
  make('crag', 59, (k, r) => { const a = hex('#a7a3a6'), b = hex('#6d6a74'); k.stone([0, 0.62, 0], [0.95, 1.15, 0.8], a, b, r, { top: 0.95, flat: 0.5, seg: 26 }); k.stone([0.85, 0.22, 0.35], [0.55, 0.52, 0.5], a, b, r, { flat: 0.6 }); k.stone([-0.75, 0.16, 0.45], [0.42, 0.36, 0.4], a, b, r, { flat: 0.6 }); });
  make('ice', 61, (k, r) => { for (let i = 0; i < 6; i++) { const a = r.next() * TAU, d = r.next() * 0.28, h = r.range(0.25, 0.7), t = [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35], p = [Math.cos(a) * d, -0.05, Math.sin(a) * d]; k.tube([p, add(p, mul(t, h * 0.75)), add(p, mul(t, h))], [0.085, 0.07, 0.004], hex('#8fcbe8'), hex('#eefaff'), 5, 0); } });
  // ---- dunes
  for (const [q, s, h] of [[0, 11, 3.0], [1, 13, 2.2]]) make('palm' + q, s, (k, r) => { const c = hex('#a98360'), d = hex('#d1ab7d'), L = q ? -0.28 : 0.24, pts = [], rad = [], n = lod ? 5 : 13; for (let i = 0; i < n; i++) { const t = i / (n - 1); pts.push([L * t * t * h, -0.2 + t * (h + 0.2), Math.sin(t * 2) * 0.1]); rad.push(lerp(0.16, 0.085, t) * (1 + (i % 2 ? 0.12 : -0.04)) * (1 + 0.6 * Math.exp(-t * 10))); } k.tube(pts, rad, c, d, 10); const T = pts[n - 1]; for (let i = 0; i < (lod ? 8 : 15); i++) { const a = (i / (lod ? 8 : 15)) * TAU * 1.62, y = i % 3; k.frond([T[0], T[1], T[2]], a, r.range(1.15, 1.45), 0.3, 0.62 - y * 0.2, 0.75 + y * 0.35, hex(y ? '#4b8b4e' : '#6da552'), hex(y ? '#8fc063' : '#c1d874'), r.next(), { n: 6, vee: 1 }); } for (let i = 0; i < 4; i++) k.ball([T[0] + Math.cos(i * 1.6) * 0.13, T[1] - 0.08, T[2] + Math.sin(i * 1.6) * 0.13], 0.085, hex('#b07a44'), 8, 0, [0, 0], hex('#7a4f30')); });
  make('acacia', 17, (k, r) => { const p = k.trunk(1.7, 0.15, 0.09, hex('#8b6248'), hex('#b0835f'), r, { bend: 0.25 }), t = p[p.length - 1], b = []; for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, l = r.range(0.85, 1.25), e = [t[0] + Math.cos(a) * l, 2.35 + r.range(-0.08, 0.12), t[2] + Math.sin(a) * l]; k.tube([t, mix(t, e, 0.5), e], [0.075, 0.05, 0.018], hex('#8b6248'), hex('#b0835f'), 6); b.push([e[0], e[1] + 0.12, e[2], 0.52]); } b.push([t[0], 2.55, t[2], 0.72]); k.crown(b, 260, 0.18, hex('#7d8f3f'), hex('#cfcf6e'), r, { sq: 0.36, tile: 'small', kind: 2 }); });
  const cactus = (k, pts, R, a, b) => { const n = lod ? 7 : 16, ringP = []; let last = null; pts.forEach((p, i) => { const f = i / (pts.length - 1), rr = R * (i === pts.length - 1 ? 0.12 : i === pts.length - 2 ? 0.72 : 1), d = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), w = cross(d, u), ring = []; for (let s = 0; s <= n; s++) { const t = (s / n) * TAU, rib = lod ? 1 : s % 2 ? 0.86 : 1.06, nn = add(mul(u, Math.cos(t)), mul(w, Math.sin(t))); ring.push(k.v(add(p, mul(nn, rr * rib)), norm(add(nn, mul(d, f > 0.8 ? 0.8 : 0))), mul(mix(a, b, f), rib > 1 ? 1.1 : 0.8), [0, 0, 0, 0])); } if (last) for (let s = 0; s < n; s++) k.i.push(last[s], last[s + 1], ring[s], last[s + 1], ring[s + 1], ring[s]); last = ring; ringP.push(ring); }); };
  make('cactus0', 14, (k) => { const a = hex('#4e8a63'), b = hex('#93c088'); cactus(k, [[0, -0.2, 0], [0, 0.6, 0], [0.02, 1.4, 0], [0.02, 1.85, 0], [0.02, 1.98, 0]], 0.2, a, b); cactus(k, [[0.1, 0.75, 0], [0.4, 0.78, 0.02], [0.5, 1.0, 0.02], [0.5, 1.4, 0.02], [0.5, 1.5, 0.02]], 0.115, a, b); cactus(k, [[-0.1, 1.0, 0], [-0.36, 1.03, -0.02], [-0.44, 1.22, -0.02], [-0.44, 1.5, -0.02], [-0.44, 1.58, -0.02]], 0.1, a, b); for (const p of [[0.02, 2.0, 0], [0.5, 1.52, 0.02], [-0.44, 1.6, -0.02]]) for (let j = 0; j < 6; j++) k.ball([p[0] + Math.cos(j * 1.05) * 0.05, p[1], p[2] + Math.sin(j * 1.05) * 0.05], [0.036, 0.024, 0.036], hex('#f58aa6'), 6, 0, [0, 0], hex('#ffd0c4')); });
  make('cactus1', 16, (k, r) => { for (const [x, z, s] of [[0, 0, 0.36], [0.46, 0.18, 0.25], [-0.3, 0.38, 0.2]]) { cactus(k, [[x, -0.12, z], [x, s * 0.4, z], [x, s * 1.1, z], [x, s * 1.42, z], [x, s * 1.5, z]], s, hex('#588f5f'), hex('#a3c98a')); for (let j = 0; j < 7; j++) k.ball([x + Math.cos(j * 0.9) * s * 0.2, s * 1.5, z + Math.sin(j * 0.9) * s * 0.2], [s * 0.1, s * 0.09, s * 0.1], hex(j % 2 ? '#ffb347' : '#ff8f5a'), 6); } void r; });
  make('agave', 63, (k, r) => { for (let i = 0; i < (lod ? 8 : 17); i++) { const a = i * 2.4, q = i / 17, l = lerp(0.55, 0.3, q), up = lerp(0.12, 0.52, q), w = 0.06, u = [-Math.sin(a), 0, Math.cos(a)], c = mix(hex('#5d9484'), hex('#a9cdb0'), r.next()); let last = null; for (let s = 0; s <= 4; s++) { const f = s / 4, ww = w * Math.sin(Math.PI * (0.32 + f * 0.67)), p = [Math.cos(a) * l * f * (1 - q * 0.5), 0.03 + up * (f - 0.25 * f * f), Math.sin(a) * l * f * (1 - q * 0.5)], e = [-1, 0, 1].map((m) => k.v(add(add(p, mul(u, m * ww)), [0, m ? 0.02 : 0, 0]), norm([Math.cos(a) * -0.3 - u[0] * m * 0.5, 1, Math.sin(a) * -0.3 - u[2] * m * 0.5]), mul(c, 0.72 + 0.4 * f), [0, 0, 0, 0])); if (last) for (const j of [0, 1]) k.i.push(last[j], last[j + 1], e[j], last[j + 1], e[j + 1], e[j]); last = e; } } });
  make('scrub', 65, (k, r) => { for (let i = 0; i < 12; i++) { const a = r.next() * TAU, l = r.range(0.25, 0.45); k.tube([[0, -0.02, 0], [Math.cos(a) * l * 0.5, l * 0.6, Math.sin(a) * l * 0.5], [Math.cos(a) * l, l * 0.95, Math.sin(a) * l]], [0.018, 0.012, 0.004], hex('#a3825c'), hex('#d0b183'), 4); } k.crown([[0, 0.3, 0, 0.3], [0.14, 0.25, 0.1, 0.2]], 50, 0.1, hex('#a09a55'), hex('#dcd08a'), r, { tile: 'small', kind: 2 }); });
  make('mesa', 67, (k, r) => { const a = hex('#e2a56c'), b = hex('#b46b48'); k.stone([0, 0.45, 0], [1.05, 0.85, 0.85], a, b, r, { top: 0.72, flat: 0.25, layer: 1, seg: 28, kind: 10 }); k.stone([0.25, 1.05, 0.05], [0.72, 0.42, 0.6], a, b, r, { top: 0.7, flat: 0.25, layer: 1, seg: 24, kind: 10 }); k.stone([-0.95, 0.14, 0.5], [0.42, 0.3, 0.4], a, b, r, { flat: 0.4, layer: 1, kind: 10 }); });
  // ---- marsh
  for (const [q, s, h] of [[0, 25, 2.9], [1, 27, 2.2]]) make('willow' + q, s, (k, r) => { const p = k.trunk(h * 0.62, 0.21, 0.13, hex('#6b5f4e'), hex('#93836a'), r, { bend: 0.3 }), t = p[p.length - 1], bl = []; for (let i = 0; i < 6; i++) { const a = i * 1.047, l = r.range(0.6, 0.95), e = [t[0] + Math.cos(a) * l, h * 0.86, t[2] + Math.sin(a) * l]; k.tube([t, mix(t, e, 0.5), e], [0.09, 0.06, 0.02], hex('#6b5f4e'), hex('#93836a'), 6); bl.push([e[0], e[1], e[2], 0.42]); } bl.push([t[0], h * 0.98, t[2], 0.62]); k.crown(bl, 150, 0.2, hex('#567f45'), hex('#a7c76a'), r, { sq: 0.6, tile: 'small' }); const T = TILE.strand; for (let i = 0; i < (lod ? 16 : 46); i++) { const a = r.next() * TAU, R = r.range(0.72, 1.34), x = t[0] + Math.cos(a) * R, z = t[2] + Math.sin(a) * R, y0 = h * 0.86 + (1.3 - R) * 0.3, L = r.range(0.9, 1.65) * (h / 2.9), w = lod ? 0.27 : 0.17, u = [-Math.sin(a), 0, Math.cos(a)], c = mix(hex('#4f7f45'), hex('#98bf66'), r.next()), sd = r.next(); let last = null; for (let j = 0; j <= 3; j++) { const f = j / 3, o = 0.1 * Math.sin(f * 2), e = [-1, 1].map((m) => k.v([x + Math.cos(a) * o + u[0] * m * w, Math.max(0.12, y0 - L * f), z + Math.sin(a) * o + u[2] * m * w], norm([Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8]), mul(c, 1.05 - 0.3 * f), [(T[0] + 0.5 + m * 0.48) / 4, (T[1] + 0.015 + f * 0.97) / 2, 1, sd])); if (last) k.i.push(last[0], last[1], e[0], last[1], e[1], e[0]); last = e; } } });
  make('mangrove', 29, (k, r) => { const c = hex('#6e5644'), d = hex('#9a7d63'); for (let i = 0; i < 7; i++) { const a = i * 0.9, R = r.range(0.45, 0.75); k.tube([[0, 0.95, 0], [Math.cos(a) * R * 0.55, 0.62, Math.sin(a) * R * 0.55], [Math.cos(a) * R, -0.5, Math.sin(a) * R]], [0.075, 0.05, 0.035], c, d, 6); } k.tube([[0, 0.8, 0], [0.08, 1.4, 0.03], [0, 1.95, 0]], [0.13, 0.1, 0.06], c, d, 9); k.crown([[0, 2.15, 0, 0.72], [0.62, 1.95, 0.2, 0.5], [-0.55, 1.98, 0.25, 0.48], [0.05, 1.92, -0.6, 0.5]], 230, 0.21, hex('#2f6f58'), hex('#86bd74'), r, { sq: 0.72, kind: 2 }); });
  make('lily', 71, (k, r) => { for (const [x, z, s] of [[0, 0, 0.24], [0.4, 0.16, 0.18], [-0.2, 0.36, 0.2], [0.18, -0.34, 0.15]]) { const a0 = r.next() * TAU, n = lod ? 8 : 16, c = k.v([x, 0.028, z], [0, 1, 0], hex('#79ad62'), [0, 0, 0, 0]); let last = null; for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (TAU - 0.55), e = k.v([x + Math.cos(a) * s, 0.035 + 0.008 * Math.sin(a * 5), z + Math.sin(a) * s], norm([Math.cos(a) * 0.15, 1, Math.sin(a) * 0.15]), hex('#4f8d56'), [0, 0, 0, 0]); if (last != null) k.i.push(c, last, e); last = e; } } for (const [R, n, y, c] of [[0.1, 8, 0.07, '#f5b7d0'], [0.06, 6, 0.1, '#ffe3ec']]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU; k.petal([Math.cos(a) * R * 0.15, y - 0.02, Math.sin(a) * R * 0.15], a, R * 1.15, R * 0.36, R * 0.55, hex(c), mix(hex(c), hex('#e98fb4'), 0.5)); } k.ball([0, 0.105, 0], 0.024, hex('#ffc94d'), 6); });
  make('giant', 73, (k, r) => { for (let i = 0; i < 7; i++) { const a = i * 0.9 + r.range(-0.2, 0.2), l = r.range(0.5, 0.85), h = r.range(0.5, 0.95), b = [Math.cos(a) * l * 0.55, h, Math.sin(a) * l * 0.55]; k.tube([[0, -0.1, 0], [b[0] * 0.6, h * 0.75, b[2] * 0.6], b], [0.03, 0.022, 0.014], hex('#5a8a52'), hex('#86ad63'), 5, 4); const u = [-Math.sin(a), 0, Math.cos(a)], c = mix(hex('#2f7a56'), hex('#79b768'), r.next()); let last = null; for (let s = 0; s <= 5; s++) { const f = s / 5, w = 0.26 * Math.sin(Math.PI * (0.16 + f * 0.83)) ** 0.8, p = [b[0] + Math.cos(a) * (f - 0.25) * 0.62, h + 0.08 * Math.sin(f * 3) - f * f * 0.26, b[2] + Math.sin(a) * (f - 0.25) * 0.62], e = [-1, 0, 1].map((m) => k.v(add(add(p, mul(u, m * w)), [0, m ? 0.045 : 0, 0]), norm([Math.cos(a) * 0.3 - u[0] * m * 0.4, 1, Math.sin(a) * 0.3 - u[2] * m * 0.4]), mul(c, m ? 1.05 : 0.9), [m, f, 4, i / 7])); if (last) for (const j of [0, 1]) k.i.push(last[j], last[j + 1], e[j], last[j + 1], e[j + 1], e[j]); last = e; } } });
  // ---- stones and shore
  for (const [q, s] of [[0, 35], [1, 37]]) make('rock' + q, s, (k, r) => { const a = hex('#b0a89f'), b = hex('#77716f'); k.stone([0, 0.2, 0], q ? [0.8, 0.42, 0.55] : [0.58, 0.55, 0.52], a, b, r, { seg: 24 }); k.stone([0.55, 0.06, 0.3], [0.3, 0.26, 0.26], a, b, r); if (q) k.stone([-0.6, 0.04, 0.32], [0.22, 0.17, 0.2], a, b, r); });
  make('pebble', 41, (k, r) => { for (const [x, z, q] of [[0, 0, 0.12], [0.2, 0.07, 0.075], [-0.13, 0.16, 0.055]]) k.stone([x, q * 0.35, z], [q, q * 0.6, q * 0.85], hex(q > 0.1 ? '#c2b5a4' : '#a89d95'), hex('#8c8178'), r, { seg: 10, planes: 7 }); });
  make('shell', 43, (k) => { for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; k.ball([Math.sin(a) * 0.075, 0.03, Math.cos(a) * 0.075], [0.024, 0.026, 0.085], hex(i % 2 ? '#ffe9da' : '#f3a894'), 7); } k.ball([0, 0.025, -0.015], [0.055, 0.024, 0.036], hex('#fff1e4'), 8); });
  make('star', 44, (k) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.tube([[0, 0.03, 0], [Math.cos(a) * 0.08, 0.028, Math.sin(a) * 0.08], [Math.cos(a) * 0.16, 0.012, Math.sin(a) * 0.16]], [0.045, 0.032, 0.01], hex('#f0835a'), hex('#ffb98a'), 7, 0); } });
  make('drift', 45, (k) => { k.tube([[-0.6, 0.04, 0], [-0.1, 0.1, 0.05], [0.35, 0.07, -0.03], [0.65, 0.16, 0.03]], [0.05, 0.08, 0.06, 0.018], hex('#c4b29a'), hex('#e6d9c4'), 9, 8, 0.08); k.tube([[0.1, 0.09, 0.02], [0.28, 0.24, 0.18]], [0.04, 0.012], hex('#c4b29a'), hex('#e6d9c4'), 6); k.tube([[-0.25, 0.08, 0.03], [-0.34, 0.2, -0.12]], [0.03, 0.01], hex('#c4b29a'), hex('#e6d9c4'), 5); });
  make('tuft', 47, (k, r) => { for (let i = 0; i < (lod ? 9 : 20); i++) { const a = r.next() * TAU, l = r.range(0.24, 0.48), d = r.range(0.05, 0.24), c = mix(hex('#b9a566'), hex('#e6d796'), r.next()); k.tube([[Math.cos(a) * 0.04, -0.03, Math.sin(a) * 0.04], [Math.cos(a) * d * 0.6, l * 0.62, Math.sin(a) * d * 0.6], [Math.cos(a) * d * 1.6, l, Math.sin(a) * d * 1.6]], [0.014, 0.011, 0.002], mul(c, 0.75), c, 3, 4); } });
  // ---- food
  const fruit = (id, seed, o) => make(id, seed, (k, r) => { const B1 = hex(o.b1 ?? '#8d6550'), B2 = hex(o.b2 ?? '#b98e6c'), p = k.trunk(1.7, o.r ?? 0.13, 0.085, B1, B2, r, { bend: 0.16, kind: o.bark ?? 8 }), t = p[p.length - 1], bl = [], n = o.limbs ?? 6; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2, e = [t[0] + Math.cos(a) * o.w, 2.2 + r.range(-0.05, 0.1), t[2] + Math.sin(a) * o.w]; k.tube([t, mix(t, [e[0], 2.02, e[2]], 0.55), e], [0.065, 0.045, 0.016], B1, B2, 6); bl.push([e[0], e[1] + o.up, e[2], o.R]); } for (const q of o.top) bl.push([t[0] + (q[3] ?? 0), q[0], t[2] + (q[2] ?? 0), q[1]]); k.crown(bl, o.n ?? 300, o.s ?? 0.21, hex(o.a), hex(o.b), r, { sq: o.sq, tile: o.tile ?? 'leaf', kind: o.kind ?? 1 }); const m = o.m ?? 9; for (let i = 0; i < m; i++) { const a = i * 2.4, R = 0.34 + (i % 3) * o.w * 0.36, y = 1.98 + (i % 2) * 0.07, x = t[0] + Math.cos(a) * R, z = t[2] + Math.sin(a) * R; k.tube([[x, y + 0.27, z], [x, y + 0.08, z]], [0.008, 0.008], B1, B1, 4); if (o.bunch) for (let b = 0; b < (k.lod ? 3 : 7); b++) k.ball([x + Math.cos(b * 2.4) * 0.06, y + 0.06 - b * 0.03, z + Math.sin(b * 2.4) * 0.06], 0.05, hex(o.f1), 7, 7, [(i + 0.4) / m, 0], hex(o.f2)); else k.ball([x, y, z], [0.115 * (o.fw ?? 1), 0.13, 0.115 * (o.fw ?? 1)], hex(o.f1), k.lod ? 8 : 13, 7, [(i + 0.4) / m, 0], hex(o.f2)); } });
  fruit('apple0', 117, { w: 0.86, up: 0.2, R: 0.56, top: [[2.75, 0.86], [2.6, 0.5, 0.5, 0.3]], sq: 0.8, n: 360, a: '#347a45', b: '#a3cf69', f1: '#ffb155', f2: '#ee4f66' });
  fruit('apple1', 217, { w: 0.7, up: 0.18, R: 0.5, limbs: 5, top: [[2.7, 0.74], [3.05, 0.5, -0.2, 0.2]], sq: 0.86, n: 300, a: '#3a7f3f', b: '#b5d670', f1: '#ffd45e', f2: '#f0853f' });
  fruit('plum', 317, { w: 0.62, up: 0.2, R: 0.46, limbs: 5, r: 0.11, top: [[2.75, 0.62], [3.25, 0.56], [3.7, 0.38]], sq: 1.0, n: 340, a: '#2f6d49', b: '#7fbf62', f1: '#b88ae0', f2: '#6a3fa0', fw: 0.88, b1: '#6b5a57', b2: '#94827a' });
  fruit('rowan', 417, { w: 0.6, up: 0.16, R: 0.42, limbs: 6, top: [[2.7, 0.56], [3.05, 0.4]], sq: 0.9, n: 260, s: 0.17, tile: 'small', kind: 2, a: '#2c6253', b: '#84b08a', f1: '#ff7a54', f2: '#d42f3c', bunch: 1, m: 8, b1: '#7c7470', b2: '#aaa19a' });
  fruit('fig', 517, { w: 0.92, up: 0.06, R: 0.5, limbs: 7, top: [[2.55, 0.8]], sq: 0.66, n: 210, s: 0.27, tile: 'broad', a: '#28664d', b: '#6fb06a', f1: '#e98fb0', f2: '#7f3f78', fw: 0.95, b1: '#6e5644', b2: '#9a7d63' });
  make('date', 617, (k, r) => { const c = hex('#9c7350'), d = hex('#c79a6c'), n = lod ? 5 : 12, pts = [], rad = []; for (let i = 0; i < n; i++) { const t = i / (n - 1); pts.push([Math.sin(t * 2) * 0.06, -0.2 + t * 2.75, 0]); rad.push(lerp(0.2, 0.13, t) * (1 + (i % 2 ? 0.14 : -0.05)) * (1 + 0.5 * Math.exp(-t * 9))); } k.tube(pts, rad, c, d, 10); const T = pts[n - 1], q = lod ? 8 : 14; for (let i = 0; i < q; i++) k.frond(T, (i / q) * TAU * 1.62, r.range(1.0, 1.25), 0.24, 0.7 - (i % 3) * 0.2, 0.55 + (i % 3) * 0.3, hex('#5c9150'), hex('#bcd277'), r.next(), { n: 6, vee: 1 }); for (let i = 0; i < 6; i++) { const a = i * 1.047, x = T[0] + Math.cos(a) * 0.36, z = T[2] + Math.sin(a) * 0.36; k.tube([[T[0], 2.45, T[2]], [x, 2.35, z], [x * 1.1, 2.1, z * 1.1]], [0.02, 0.016, 0.01], c, c, 4); for (let b = 0; b < (lod ? 4 : 12); b++) k.ball([x * 1.1 + Math.cos(b * 2.4) * 0.075, 2.16 - b * 0.028, z * 1.1 + Math.sin(b * 2.4) * 0.075], [0.035, 0.05, 0.035], hex('#ffb04a'), 6, 7, [(i + 0.4) / 6, 0], hex('#c9622a')); } });
  // ---- snow country: low evergreens and wind-blown drifts
  make('juniper', 131, (k, r) => { k.crown([[0, 0.2, 0, 0.36], [0.4, 0.16, 0.12, 0.28], [-0.36, 0.15, 0.16, 0.27], [0.06, 0.14, -0.36, 0.26]], 90, 0.14, hex('#2b5a4c'), hex('#6f9f80'), r, { sq: 0.7, tile: 'needle', kind: 2, up: 0.4 }); });
  for (const [q, s] of [[0, 133], [1, 135]]) make('mound' + q, s, (k) => { const W = hex('#ffffff'); k.ball([0, -0.12, 0], q ? [1.7, 0.5, 0.8] : [1.0, 0.42, 0.85], W, 22, 12); k.ball([q ? 1.1 : 0.7, -0.14, 0.25], [0.8, 0.36, 0.55], W, 16, 12); k.ball([q ? -1.2 : -0.6, -0.16, -0.2], [0.75, 0.34, 0.5], W, 16, 12); });
  // ---- landmarks
  make('oldoak', 141, (k, r) => { broadleaf(k, r, { h: 5.6, r: 0.62, w: 2.7, limbs: 9, n: 1150, s: 0.33, a: '#2f6a3b', b: '#93bd56', bend: 0.1, sq: 0.72 }); const g = hex('#2a1c18'), y = hex('#ffe08a'); k.ball([0.05, 1.35, 0.52], [0.24, 0.32, 0.16], g, 14); for (const s of [1, -1]) k.ball([0.05 + s * 0.08, 1.4, 0.65], 0.045, y, 9, 11); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; k.tube([[Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4], [Math.cos(a) * 1.0, 0.16, Math.sin(a) * 1.0], [Math.cos(a) * 1.8, -0.1, Math.sin(a) * 1.8]], [0.26, 0.19, 0.05], BARK, BARK2, 8); } k.tube([[1.5, 3.1, 0.6], [1.5, 1.1, 0.6]], [0.014, 0.014], hex('#d8c39a'), hex('#d8c39a'), 4); k.tube([[1.5, 3.1, 1.3], [1.5, 1.1, 1.3]], [0.014, 0.014], hex('#d8c39a'), hex('#d8c39a'), 4); k.tube([[1.5, 1.08, 0.5], [1.5, 1.08, 1.4]], [0.07, 0.07], BARK2, hex('#c9a37c'), 7); });
  make('ring', 143, (k, r) => { const a = hex('#b7b2ab'), b = hex('#807b80'); for (let i = 0; i < 7; i++) { const t = i * 0.897, x = Math.cos(t) * 2.3, z = Math.sin(t) * 2.3, h = i === 4 ? 0.32 : r.range(0.8, 1.15); k.stone([x, h * 0.72, z], [0.42, h, 0.34], a, b, r, { flat: 0.35, top: 0.94, seg: 18 }); if (i !== 4) for (let q = 0; q < 3; q++) { const y = h * (0.62 + q * 0.3), n = [-Math.cos(t), 0, -Math.sin(t)]; k.ball([x + n[0] * 0.33, y, z + n[2] * 0.33], [0.05, 0.07, 0.05], hex('#8ff0df'), 7, 11); } } k.stone([0, 0.02, 0], [0.75, 0.2, 0.7], a, b, r, { flat: 0.4 }); });
  make('spring', 145, (k, r) => { const a = hex('#c9b7a4'), b = hex('#8d8790'); for (let i = 0; i < 15; i++) { const t = (i / 15) * TAU, R = 1.55 + r.range(-0.12, 0.2); k.stone([Math.cos(t) * R, 0.04, Math.sin(t) * R], [r.range(0.24, 0.42), r.range(0.18, 0.34), r.range(0.24, 0.4)], a, b, r, { seg: 12 }); } const n = lod ? 14 : 28, c = k.v([0, 0.17, 0], [0, 1, 0], hex('#b8fff0'), [0, 0, 13, 0]); let last = null; for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, e = k.v([Math.cos(t) * 1.5, 0.17, Math.sin(t) * 1.5], [0, 1, 0], hex('#3fb8b8'), [1, 0, 13, 0]); if (last != null) k.i.push(c, e, last); last = e; } });
  // Natural groundwater seep: irregular mossy rim, turquoise water and
  // a distinct trickle from a leaning stone. Near/light share the silhouette.
  make('seep',146,(k,r)=>{
    const light=hex('#b0af87'),dark=hex('#657d65'),n=lod?9:14;
    for(let i=0;i<n;i++){const a=i*TAU/n,R=1.12+.10*Math.sin(a*3)+r.range(-.05,.06),x=Math.cos(a)*R,z=Math.sin(a)*R;
      k.stone([x,.035,z],[r.range(.22,.34),r.range(.14,.28),r.range(.19,.33)],light,dark,r,{flat:.35,seg:lod?8:13});
      if(!lod&&i%3===0)k.ball([x*1.04,.16,z*1.04],[.18,.065,.14],hex('#91ac57'),8,6);
    }
    const m=lod?14:30,center=k.v([0,.14,0],[0,1,0],hex('#baffee'),[0,0,13,0]);let prev=null;
    for(let i=0;i<=m;i++){const a=i*TAU/m,R=1.07+.085*Math.sin(a*3),e=k.v([Math.cos(a)*R,.14,Math.sin(a)*R],[0,1,0],hex('#3cb4c0'),[1,0,13,0]);if(prev!=null)k.i.push(center,e,prev);prev=e;}
    k.stone([-.68,.15,-.85],[.36,.34,.28],light,dark,r,{flat:.45,seg:lod?8:13});
    k.tube([[-.68,.42,-.79],[-.56,.29,-.67],[-.46,.17,-.53]],[.045,.043,.055],hex('#9df9f1'),hex('#59c5cc'),lod?5:9,13);
    if(!lod)for(const a of [.25,2.25,4.5]){const x=Math.cos(a)*1.28,z=Math.sin(a)*1.28;k.tube([[x,0,z],[x+.035,.23,z],[x+.08,.45,z+.025]],[.022,.018,.006],hex('#6f9451'),hex('#a4c566'),5);}
  });
  make('arch', 147, (k, r) => { const a = hex('#e8aa6e'), b = hex('#b2623f'), o = { flat: 0.3, layer: 1, seg: 26, kind: 10, top: 0.95 }; for (const s of [-1, 1]) { k.stone([s * 1.75, 0.5, 0], [0.85, 1.0, 0.75], a, b, r, o); k.stone([s * 1.6, 1.6, 0.05], [0.62, 1.0, 0.56], a, b, r, o); k.stone([s * 1.1, 2.7, 0], [0.75, 0.6, 0.52], a, b, r, o); } k.stone([0, 3.05, 0], [1.25, 0.42, 0.5], a, b, r, o); });
  make('spiral', 149, (k) => { // a giant old sea shell, half sunk, its coil turned up to the sky
    const A = hex('#f6ecd4'), B2 = hex('#c0793f'), n = lod ? 130 : 230, sides = lod ? 8 : 16, T = 0.7, N = [0, Math.cos(T), Math.sin(T)], U = [1, 0, 0], W = [0, -Math.sin(T), Math.cos(T)], pts = [], rad = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = 0.6 - t * TAU * 2.9, R = 1.5 * Math.exp(-2.5 * (1 - t)), r = R * 0.47; pts.push(add(add(add([0, 0.5, 0], mul(U, Math.cos(a) * R * 0.8)), mul(W, Math.sin(a) * R * 0.8)), mul(N, (1 - t) * 0.42))); rad.push(r); }
    let last = null; for (let i = 0; i < n; i++) { const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), w = norm(cross(t, N)), s = Math.sin((i / (n - 1)) * 2.9 * 15 * TAU / (lod ? 2 : 1)), col = mix(A, B2, Math.max(0, Math.min(1, s * 2.2 + 0.15))), row = []; for (let q = 0; q <= sides; q++) { const a = (q / sides) * TAU, d = add(mul(w, Math.cos(a)), mul(N, Math.sin(a))), rr = rad[i] * (1 + 0.035 * s); row.push(k.v(add(pts[i], mul(d, rr)), d, mul(mix(col, A, Math.max(0, -d[1])), 0.8 + 0.2 * Math.max(0, d[1])), [0, 0, 0, 0])); } if (last) for (let q = 0; q < sides; q++) k.i.push(last[q], row[q], last[q + 1], last[q + 1], row[q], row[q + 1]); last = row; }
    const e = pts[n - 1], r = rad[n - 1]; k.ball(e, [r * 0.8, r * 0.86, r * 0.86], hex('#5a3a30'), 16); for (let i = 0; i < 6; i++) k.ball([Math.cos(i * 1.05) * 1.25, 0.05, Math.sin(i * 1.05) * 1.1], [0.42, 0.17, 0.36], hex(i % 2 ? '#5f8a4a' : '#6f9a50'), 10, 6); });
  make('nest', 151, (k, r) => { const c = hex('#8a6a4c'), d = hex('#c9a77c'); for (let i = 0; i < (lod ? 40 : 110); i++) { const a = r.next() * TAU, y = r.range(0.0, 0.5), R = 0.85 + y * 0.75 + r.range(-0.08, 0.1), q = r.range(0.35, 0.7) * (r.chance(0.5) ? 1 : -1), P = (t, u) => [Math.cos(a + t) * R, y + u, Math.sin(a + t) * R]; k.tube([P(-q, r.range(-0.08, 0.08)), P(0, 0.03), P(q, r.range(-0.08, 0.12))], [0.02, 0.035, 0.018], c, d, 4); } k.ball([0, 0.02, 0], [0.85, 0.16, 0.85], hex('#a98a63'), 14); for (const [x, z, h] of [[0.2, 0.1, '#bfe3dc'], [-0.28, 0.16, '#f2d9b8'], [0.0, -0.32, '#e6c0cf']]) { k.ball([x, 0.36, z], [0.24, 0.33, 0.24], hex(h), 14); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = -0.7 + (i / 9) * 1.4, q = Math.sqrt(1 - y * y); k.ball([x + Math.cos(a) * q * 0.235, 0.36 + y * 0.32, z + Math.sin(a) * q * 0.235], [0.022, 0.022, 0.022], hex('#8a6d6a'), 5); } } });
  // Three outer-island discoveries. Distant forms retain their silhouette.
  make('cairn', 153, (k, r) => {
    const a = hex('#b9aa86'), b = hex('#756b5c');
    for (let j = 0; j < 6; j++) { const f = 1 - j / 7;
      k.stone([Math.sin(j * 2.1) * 0.10, 0.2 + j * 0.28, 0], [f * 0.85, 0.20, f * 0.62], a, b, r, { seg: lod ? 9 : 16, kind: 10, flat: 0.5 });
    }
    for (let j = 0; j < 5; j++) { const q = j * TAU / 5; k.stone([Math.cos(q)*1.55, 0.1, Math.sin(q)*1.55], [0.28,0.18,0.24], a,b,r,{seg: lod?6:10,kind:10}); }
  });
  make('basalt', 155, (k, r) => {
    const a = hex('#626d79'), b = hex('#333b43');
    for (let j = 0; j < 7; j++) { const q = j * TAU / 6, x=j?Math.cos(q)*0.95:0, z=j?Math.sin(q)*0.95:0, h=j?1.1+0.8*Math.sin(q*1.3)**2:2.8;
      k.tube([[x,-0.04,z],[x,h*0.92,z],[x+0.06,h,z]], [0.38,0.34,0.31],b,a,6,10);
      k.ball([x+0.06,h,z],[0.33,0.10,0.3],a,8,10);
    }
  });
  make('reef', 157, (k,r) => {
    const sand=hex('#d2a46e'), sea=hex('#52bcbd'), shell=hex('#f1be93');
    k.ball([0,0.035,0],[1.7,0.16,1.4],sand,24,10);
    k.ball([0,0.20,0],[1.18,0.035,0.96],sea,24,13);
    for(let i=0;i<(lod?8:14);i++){const a=i*TAU/(lod?8:14),d=1.25+r.range(-0.06,0.12);k.ball([Math.cos(a)*d,0.20,Math.sin(a)*d*0.86],[0.18,0.13,0.17],i%2?shell:sand,8,10);}
    for(let i=0;i<4;i++){const a=i*2.4;k.tube([[Math.cos(a)*0.7,0.19,Math.sin(a)*0.6],[Math.cos(a)*0.7,0.42,Math.sin(a)*0.6],[Math.cos(a)*0.75,0.60,Math.sin(a)*0.65]],[0.055,0.045,0.025],shell,hex('#eb8758'),5);}
  });
  // Large-world waymarks are legible as silhouettes even at the distant LOD.
  make('glacier', 201, (k,r) => {
    const a=hex('#c8f1f9'), b=hex('#578da9'), c=hex('#e8fbff');
    k.stone([0,0.09,0],[1.72,0.23,1.4],a,b,r,{kind:12,seg:18});
    for(let i=0;i<5;i++){const t=i*TAU/5,x=Math.cos(t)*.86,z=Math.sin(t)*.77,h=i===2?3.1:1.25+1.2*Math.sin(i*2.4)**2;
      k.tube([[x,-.05,z],[x,h*.48,z],[x*.8,h*.88,z*.8],[x*.65,h,z*.65]],[.39,.34,.21,.012],b,a,5,14,.08);
      k.tube([[x-.07,.10,z+.23],[x-.04,h*.6,z+.28],[x*.72,h*.94,z*.8]],[.035,.026,.012],a,c,4,11);
    }
    k.ball([0,.33,0],[.58,.09,.52],c,14,11);
  });
  make('redmesa', 203, (k,r) => {
    const a=hex('#d68f52'),b=hex('#8a4638'),sun=hex('#ffe2a1');
    k.stone([0,.04,0],[1.85,.29,1.46],a,b,r,{kind:10,layer:1});
    for(const x of [-.95,.95]) for(let i=0;i<4;i++) k.stone([x,0.35+i*.56,0],[.53-i*.065,.37,.58-i*.055],a,b,r,{kind:10,layer:1,seg:16});
    k.stone([0,2.38,0],[1.36,.32,.53],a,b,r,{kind:10,layer:1});
    k.ball([0,2.45,.51],[.37,.37,.085],sun,16,11);
    if(!lod)for(let i=0;i<8;i++){const t=i*TAU/8;k.tube([[Math.cos(t)*.43,2.45+Math.sin(t)*.43,.51],[Math.cos(t)*.57,2.45+Math.sin(t)*.57,.51]],[.025,.014],sun,sun,4,14);}
  });
  make('delta',205,(k,r)=>{
    const a=hex('#8bafa1'),b=hex('#435e56'),gold=hex('#e6ca84'),leaf=hex('#73a46b');
    k.stone([0,.035,0],[1.65,.32,1.4],a,b,r,{kind:6,seg:18});
    k.ball([0,.26,0],[1.05,.035,.78],hex('#5dbeb8'),22,13);
    for(let i=0;i<6;i++){const t=i*TAU/6,x=Math.cos(t)*1.28,z=Math.sin(t)*1.08,h=.62+.38*Math.sin(i*3.0)**2;
      k.stone([x,h*.50,z],[.28,h*.58,.31],a,b,r,{kind:6,seg:12});
      k.ball([x,h+.06,z],[.16,.12,.16],gold,9,11);
      if(!lod)for(let j=0;j<3;j++)k.frond([x,.14,z],t+j*.68,.48,.075,.74,.12,b,leaf,j/3,{n:4,kind:2,tile:'frond'});
    }
  });
  make('flowerhill',207,(k,r)=>{
    // A flowering tree shaped like an airy parasol above a small ring of stones.
    const pink=hex('#e888a5'),white=hex('#ffe8d8'),green=hex('#76b985');
    k.trunk(2.8,.30,.06,BARK,BARK2,r,{bend:.1});
    const blobs=[];
    for(let i=0;i<7;i++){const t=i*TAU/7,x=Math.cos(t)*1.05,z=Math.sin(t)*1.05,h=2.2+.3*Math.cos(i*2.4);k.tube([[0,1.25,0],[x*.55,1.8,z*.55],[x,h,z]],[.14,.075,.02],BARK,BARK2,6);blobs.push([x,h+.3,z,.65]);}
    blobs.push([0,2.75,0,.9]);k.crown(blobs,430,.24,pink,white,r,{kind:2,tile:'small',sq:.77});
    for(let i=0;i<9;i++){const t=i*TAU/9,x=Math.cos(t)*1.58,z=Math.sin(t)*1.54;k.stone([x,.07,z],[.24,.15,.21],hex('#b7b0a7'),green,r,{seg:10});if(!lod)for(let j=0;j<5;j++)k.petal([x,.18,z],j*TAU/5,.17,.075,.025,pink,white);}
  });
  make('cedar',209,(k,r)=>{
    const a=hex('#5a7855'),b=hex('#a9bc81'),bark=hex('#6f503a');
    k.trunk(5.2,.49,.035,bark,BARK2,r,{bend:.045,flare:1.1});
    for(let j=0;j<6;j++){const y=1.95+j*.52,R=1.8-j*.22;
      for(let i=0;i<(lod?4:7);i++){const t=i*TAU/(lod?4:7)+j*.6,x=Math.cos(t)*R,z=Math.sin(t)*R;
        k.tube([[0,y,0],[x*.55,y+.09,z*.55],[x,y-.08,z]],[.12,.064,.012],bark,BARK2,5);
        k.crown([[x*.75,y+.09,z*.75,R*.35]],lod?38:62,.18,a,b,r,{kind:2,tile:'small',sq:.38});
      }
    }
    k.ball([0,.73,.56],[.24,.37,.08],hex('#382b23'),12);
    k.ball([0,1.0,.62],[.085,.095,.06],hex('#f0d47b'),8,11);
  });
  make('morel',211,(k,r)=>{
    const stem=hex('#e9d7ae'),cap=hex('#b2844e'),pore=hex('#694c31'),rim=hex('#e6ba7a');
    for(let j=0;j<6;j++){const t=j*2.4,d=.15+(.15*(j%3)),x=Math.cos(t)*d,z=Math.sin(t)*d,h=.29+.15*r.next(),f=(j+.45)/6;
      k.ball([x,h*.3,z],[.062,h*.31,.065],stem,8,7,[f,0]);
      k.ball([x,h*.83,z],[.116,h*.46,.115],cap,12,7,[f,0],rim);
      if(!lod)for(let i=0;i<12;i++){const a=i*2.4,y=(i%4-1.5)*.20,rr=.115*Math.sqrt(1-y*y);k.ball([x+Math.cos(a)*rr,h*.83+y*h*.43,z+Math.sin(a)*rr],[.033,.038,.033],pore,5,7,[f,0]);}
    }
  });
  make('lotus',223,(k,r)=>{
    const green=hex('#5a9d76'),dark=hex('#367d6f'),pink=hex('#da8fb5'),white=hex('#ffe7ee'),seed=hex('#d5b665');
    for(let j=0;j<6;j++){const a=j*2.4,d=.2+.14*(j%3),x=Math.cos(a)*d,z=Math.sin(a)*d;
      k.ball([x,.025,z],[.26,.023,.22],green,18,0,[0,0],dark);
      const h=.21+.25*r.next();
      k.tube([[x,.04,z],[x,h,z]],[.021,.012],dark,green,5,4);
      if(j%2===0){for(let i=0;i<(lod?6:10);i++)k.petal([x,h,z],i*Math.PI*2/(lod?6:10),.17,.065,.06,white,pink);}
      k.ball([x,h+.035,z],[.095,.055,.095],seed,12,7,[(j+.5)/6,0]);
      if(!lod)for(let i=0;i<5;i++)k.ball([x+.05*Math.cos(i*1.257),h+.075,z+.05*Math.sin(i*1.257)],[.018,.012,.018],dark,5,7,[(j+.5)/6,0]);
    }
  });
  make('sunpetal',225,(k,r)=>{
    const stem=hex('#4b8859'),green=hex('#93c77a'),orange=hex('#f19b45'),yellow=hex('#ffe1a0'),core=hex('#95613d');
    for(let j=0;j<6;j++){
      const t=j*2.4,d=.16+(j%3)*.10,x=Math.cos(t)*d,z=Math.sin(t)*d,h=.30+r.next()*.38;
      k.tube([[x,0,z],[x,h*.55,z],[x+.04,h,z]],[.022,.017,.012],stem,green,5,4);
      for(let i=0;i<3;i++)k.petal([x,h*.43,z],i*2.1+t,.16,.055,.06,green,stem);
      for(let i=0;i<(lod?6:10);i++)k.petal([x+.04,h,z],i*TAU/(lod?6:10),.14,.065,.035,yellow,orange);
      k.ball([x+.04,h+.025,z],[.086,.039,.086],core,12,7,[(j+.5)/6,0],yellow);
    }
  });
  make('bush', 119, (k, r) => { k.crown([[0, 0.34, 0, 0.44], [0.36, 0.26, 0.18, 0.31], [-0.32, 0.25, 0.2, 0.3], [0.05, 0.25, -0.36, 0.3]], 170, 0.115, hex('#2f6b3f'), hex('#8fbe5a'), r, { sq: 0.88, tile: 'small', up: 0.3, kind: 2 }); for (let i = 0; i < 24; i++) { const a = i * 2.4, y = 0.2 + ((i * 7) % 10) * 0.05, R = 0.62 * Math.sqrt(Math.max(0.1, 1 - ((y - 0.3) / 0.46) ** 2)) - 0.035; k.ball([Math.cos(a) * R, y, Math.sin(a) * R], 0.047, hex('#f0496a'), 9, 7, [((i % 6) + 0.5) / 6, 0], hex('#a81a48')); } });
  make('root', 121, (k, r) => { for (let i = 0; i < 9; i++) k.frond([0, 0.05, 0], i * 0.698 + r.range(-0.1, 0.1), r.range(0.42, 0.64), 0.12, 0.4, 0.28, hex('#4a8a5c'), hex('#a9d38a'), i / 9, { n: 4, tile: 'frond', kind: 2 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; k.ball([Math.cos(a) * 0.19, 0.06, Math.sin(a) * 0.19], [0.125, 0.135, 0.125], hex('#c78ee0'), 12, 7, [(i + 0.4) / 5, 0], hex('#f6e4ec')); } });
  make('reed', 123, (k, r) => { for (let i = 0; i < (lod ? 10 : 24); i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * 0.5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.9, 1.75), t = r.range(-0.24, 0.24), c = mix(hex('#5f9550'), hex('#b7cc72'), r.next()); k.tube([[x, -0.5, z], [x + t * 0.25, h * 0.5, z], [x + t, h, z + t * 0.5]], [0.02, 0.017, 0.004], mul(c, 0.7), c, 4, 4); if (i % 4 === 0) { k.tube([[x + t * 0.45, h * 0.7, z + t * 0.2], [x + t * 0.8, h * 0.9, z + t * 0.38]], [0.042, 0.038], hex('#7e4a2e'), hex('#a5663f'), 8, 7); } } for (let i = 0; i < 6; i++) k.ball([Math.cos(i * 1.05) * 0.3, 0.1, Math.sin(i * 1.05) * 0.3], 0.05, hex('#ffe08a'), 7, 7, [(i + 0.5) / 6, 0], hex('#e7a93c')); });
  make('pear', 163, (k,r) => {
    const dark=hex('#276448'), green=hex('#76ad64'), pink=hex('#e15c55'), gold=hex('#ffb665');
    for(let i=0;i<(lod?4:6);i++) {
      const a=i*2.399, d=i?0.29:0, x=Math.cos(a)*d,z=Math.sin(a)*d,y=0.30+(i%3)*0.21;
      k.ball([x,y,z],[0.18,0.35,0.12],green,12,0,[0,0],dark);
      if(!lod) for(let j=0;j<5;j++) k.ball([x+(j%2?0.10:-0.1),y-0.13+j*0.065,z+0.105],0.013,hex('#fff0c4'),5);
      k.ball([x,y+0.33,z],[0.085,0.125,0.085],pink,10,7,[(i+0.5)/6,0],gold);
    }
  });
  make('snowberry',165,(k,r)=>{
    const leaf=hex('#a0bfad'), dark=hex('#4e8279'), twig=hex('#826a73'), berry=hex('#cc264e');
    for(let i=0;i<(lod?5:8);i++){
      const a=i*2.399,d=0.28+(i%3)*0.055,x=Math.cos(a)*d,z=Math.sin(a)*d,y=0.30+(i%4)*0.12;
      k.tube([[0,-0.06,0],[x*0.45,y*0.6,z*0.45],[x,y,z]],[0.022,0.015,0.009],twig,twig,5);
      k.ball([x,y,z],[0.17,0.095,0.16],leaf,10,0,[0,0],dark);
      for(let j=0;j<(lod?1:3);j++) k.ball([x+Math.cos(j*2.1+a)*0.10,y+0.075,z+Math.sin(j*2.1+a)*0.10],0.065,berry,9,7,[((i+j)%6+0.5)/6,0],hex('#8c284d'));
    }
  });
  make('waterleaf',167,(k,r)=>{
    const jade=hex('#2e8f77'), light=hex('#aada83'), fruit=hex('#ffd36c');
    for(let i=0;i<(lod?5:8);i++){
      const a=i*2.399,d=0.13+(i%3)*0.11,x=Math.cos(a)*d,z=Math.sin(a)*d,y=0.04+(i%2)*0.025;
      k.ball([x,y,z],[0.22,0.032,0.19],jade,12,0,[0,0],light);
      k.tube([[0,0.04,0],[x,0.075,z]],[0.014,0.008],light,light,4,0);
      k.ball([x,y+0.085,z],0.065,fruit,10,7,[(i%5+0.5)/5,0],hex('#e28b42'));
    }
    k.ball([0,0.16,0],[0.09,0.08,0.09],hex('#f2f0bd'),10);
  });
  make('fall', 125, (k) => { k.ball([0, 0.12, 0], [0.125, 0.135, 0.125], hex('#ffb155'), 14, 0, [0, 0], hex('#ee4f66')); k.tube([[0, 0.24, 0], [0.03, 0.31, 0]], [0.013, 0.009], BARK, BARK, 5); k.card([0.07, 0.29, 0], [0.05, 0.02, 0], [0, 0.02, 0.05], [0, 1, 0], hex('#7fb45a'), 'broad', 2, 0.5); });
  make('den', 127, (k, r) => { const s = hex('#a9855f'), g = hex('#8db85c'); k.ball([0, -0.1, -0.25], [1.5, 1.2, 1.35], g, 26, 6, [0, 0], s); k.ball([0, 0.2, 0.93], [0.68, 0.6, 0.32], hex('#33241f'), 18); for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI; k.stone([Math.cos(a) * 0.76, 0.2 + Math.sin(a) * 0.68, 1.02], [0.16, 0.14, 0.15], hex(i % 2 ? '#c3b6a3' : '#aea196'), hex('#857a70'), r, { seg: 10, planes: 8 }); } k.crown([[-0.75, 0.82, -0.3, 0.3], [0.72, 0.8, -0.45, 0.32], [0, 1.02, -0.6, 0.34], [-0.2, 0.9, 0.35, 0.2]], 130, 0.12, hex('#417a3f'), hex('#a7ca62'), r, { tile: 'small', sq: 0.5, kind: 2 }); for (let i = 0; i < 9; i++) { const a = i * 2.4; k.ball([Math.cos(a) * 0.7, 1.02 - (i % 3) * 0.05, -0.3 + Math.sin(a) * 0.6], [0.045, 0.03, 0.045], hex(['#ffe08a', '#f7a8bd', '#fff6e8'][i % 3]), 7); } });
  make('meat', 129, (k) => { for (let i = 0; i < 5; i++) { const x = -0.34 + i * 0.17; k.tube([[x, 0, -0.26], [x * 0.9, 0.28, -0.2], [x * 0.85, 0.37, 0.03], [x * 0.95, 0.22, 0.24], [x, 0.03, 0.28]], [0.018, 0.03, 0.034, 0.028, 0.012], hex('#efe4d0'), hex('#fffaf0'), 7, 0); } k.ball([0, 0.08, 0], [0.42, 0.13, 0.25], hex('#c25d55'), 14, 0, [0, 0], hex('#8c3a3a')); });
  make('bloom', 131, (k, r) => { for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.1 * Math.sqrt(i) + 0.05, x = Math.cos(a) * d * 1.5, z = Math.sin(a) * d * 1.5, h = r.range(0.18, 0.38), c = hex(['#fff5e6', '#ffd883', '#f7adc5', '#cdbcf5'][i % 4]); k.tube([[x, -0.05, z], [x * 1.1, h, z * 1.1]], [0.01, 0.008], hex('#6fa050'), hex('#7fb05c'), 4, 4); for (let j = 0; j < 7; j++) k.petal([x * 1.1, h, z * 1.1], j * 0.8976 + i, 0.09, 0.028, 0.016, c, mix(c, hex('#ffb84a'), 0.3)); k.ball([x * 1.1, h + 0.008, z * 1.1], [0.026, 0.018, 0.026], hex('#ffb84a'), lod ? 4 : 7); } });
  return out;
}
/** Which shapes stand for each thing the simulation knows about. */
export const SHAPES = { oak: ['oak0', 'oak1', 'oak2'], beech: ['beech0', 'beech1'], birch: ['birch0', 'birch1'], pine: ['spruce0', 'spruce1', 'spruce2'], willow: ['willow0', 'willow1'], palm: ['palm0', 'palm1'], cactus: ['cactus0', 'cactus1'], rock: ['rock0', 'rock1'], mound: ['mound0', 'mound1'] };
export const FRUIT = [['apple0', 'apple1'], ['rowan'], ['plum'], ['date'], ['fig']];
