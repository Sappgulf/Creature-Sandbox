// Soft sculpting. A creature is a list of round shapes, each tied to a bone.
// The shapes melt into one skin, the skin becomes triangles, and every corner
// remembers which bones move it and what it is made of.
import { clamp } from '../core/math.js';

function rotInv(r) { // degrees XYZ -> inverse matrix, row-major
  const [a, b, c] = r.map((d) => (d * Math.PI) / 180), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  const m = [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa, sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa, -sb, cb * sa, cb * ca];
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

export class Sculpt {
  constructor() { this.s = []; }
  /** Ellipsoid at p with radii r, turned by rot (degrees). */
  ell(bone, p, r, o = {}) { this.s.push({ t: 0, bone, p, r, m: o.rot ? rotInv(o.rot) : null, k: o.k ?? 0.08, mat: o.mat ?? 0, fur: o.fur ?? 1, cut: !!o.cut, bw: o.bw ?? 1, R: Math.max(r[0], r[1], r[2]) }); return this; }
  /** Round cone from a to b. */
  cap(bone, a, b, ra, rb, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-6, rr = ra - rb;
    this.s.push({ t: 1, bone, p: a, d, ra, rb, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, k: o.k ?? 0.08, mat: o.mat ?? 0, fur: o.fur ?? 1, cut: !!o.cut, bw: o.bw ?? 1 }); return this;
  }
  chain(bones, pts, radii, o = {}) { for (let i = 0; i < pts.length - 1; i++) this.cap(Array.isArray(bones) ? bones[Math.min(i, bones.length - 1)] : bones, pts[i], pts[i + 1], radii[i], radii[i + 1], o); return this; }

  mesh(cell) {
    const S = this.s, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const s of S) {
      s.lo = [0, 0, 0]; s.hi = [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        if (s.t === 0) { s.lo[i] = s.p[i] - s.R; s.hi[i] = s.p[i] + s.R; if (!s.m) { s.lo[i] = s.p[i] - s.r[i]; s.hi[i] = s.p[i] + s.r[i]; } }
        else { s.lo[i] = Math.min(s.p[i] - s.ra, s.p[i] + s.d[i] - s.rb); s.hi[i] = Math.max(s.p[i] + s.ra, s.p[i] + s.d[i] + s.rb); }
        if (!s.cut) { lo[i] = Math.min(lo[i], s.lo[i]); hi[i] = Math.max(hi[i], s.hi[i]); }
      }
    }
    for (let i = 0; i < 3; i++) { lo[i] -= cell * 2.2; hi[i] += cell * 2.2; }
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, nxy = nx * ny;
    const F = new Float32Array(nxy * nz).fill(0.5);
    // each shape only touches the cells near it
    for (const s of S) {
      const pad = s.k + cell * 2.2, a = [0, 0, 0], b = [0, 0, 0], n = [nx, ny, nz];
      for (let i = 0; i < 3; i++) { a[i] = Math.max(0, Math.floor((s.lo[i] - pad - lo[i]) / cell)); b[i] = Math.min(n[i] - 1, Math.ceil((s.hi[i] + pad - lo[i]) / cell)); }
      const k = s.k;
      for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) { let o = z * nxy + y * nx + a[0]; for (let x = a[0]; x <= b[0]; x++, o++) {
        const e = dist(s, lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell), d = F[o];
        if (s.cut) { const h = clamp(0.5 - (0.5 * (d + e)) / k); F[o] = d * (1 - h) - e * h + k * h * (1 - h); }
        else { const h = Math.max(k - Math.abs(d - e), 0) / k; F[o] = Math.min(d, e) - h * h * k * 0.25; }
      } }
    }
    // surface nets
    const id = new Int32Array(nxy * nz).fill(-1), P = [], T = [], v = new Float32Array(8);
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const o = z * nxy + y * nx + x; let neg = 0;
      for (let q = 0; q < 8; q++) { v[q] = F[o + (q & 1) + ((q >> 1) & 1) * nx + (q >> 2) * nxy]; if (v[q] < 0) neg++; }
      if (neg === 0 || neg === 8) continue;
      let sx = 0, sy = 0, sz = 0, c = 0;
      for (let q = 0; q < 24; q += 2) { const i = E[q], j = E[q + 1]; if ((v[i] < 0) === (v[j] < 0)) continue; const t = v[i] / (v[i] - v[j]); sx += (i & 1) + t * ((j & 1) - (i & 1)); sy += ((i >> 1) & 1) + t * (((j >> 1) & 1) - ((i >> 1) & 1)); sz += (i >> 2) + t * ((j >> 2) - (i >> 2)); c++; }
      id[o] = P.length / 3; P.push(lo[0] + (x + sx / c) * cell, lo[1] + (y + sy / c) * cell, lo[2] + (z + sz / c) * cell);
    }
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const o = z * nxy + y * nx + x, f = F[o] < 0;
      if (f !== F[o + 1] < 0) quad(T, id[o], id[o - nx], id[o - nx - nxy], id[o - nxy], f);
      if (f !== F[o + nx] < 0) quad(T, id[o], id[o - nxy], id[o - 1 - nxy], id[o - 1], f);
      if (f !== F[o + nxy] < 0) quad(T, id[o], id[o - 1], id[o - 1 - nx], id[o - nx], f);
    }
    const n = P.length / 3, pos = new Float32Array(P), nor = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), info = new Uint8Array(n * 4), mats = new Uint8Array(n * 4);
    // normals from the field, by trilinear differences
    const f3 = (x, y, z) => { x = clamp((x - lo[0]) / cell, 0, nx - 1.001); y = clamp((y - lo[1]) / cell, 0, ny - 1.001); z = clamp((z - lo[2]) / cell, 0, nz - 1.001); const X = x | 0, Y = y | 0, Z = z | 0, o = Z * nxy + Y * nx + X; x -= X; y -= Y; z -= Z; const a = F[o] + (F[o + 1] - F[o]) * x, b = F[o + nx] + (F[o + nx + 1] - F[o + nx]) * x, c = F[o + nxy] + (F[o + nxy + 1] - F[o + nxy]) * x, d = F[o + nxy + nx] + (F[o + nxy + nx + 1] - F[o + nxy + nx]) * x; const e = a + (b - a) * y, g = c + (d - c) * y; return e + (g - e) * z; };
    const W = new Float32Array(32), mw = new Float32Array(8), h = cell * 0.9;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const gx = f3(x + h, y, z) - f3(x - h, y, z), gy = f3(x, y + h, z) - f3(x, y - h, z), gz = f3(x, y, z + h) - f3(x, y, z - h), l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l;
      W.fill(0); mw.fill(0); let fur = 0, fw = 0;
      for (const s of S) {
        if (s.cut) continue;
        const e = Math.max(0, Math.abs(dist(s, x, y, z))) + 0.008; if (e > 0.3) continue;
        const w = s.bw / (e * e * e); W[s.bone] += w; fur += w * s.fur; fw += w; mw[s.mat] += w;
      }
      let sum = 0; const top = [];
      for (let q = 0; q < 4; q++) { let b = 0; for (let j = 1; j < 32; j++) if (W[j] > W[b]) b = j; top.push(b, W[b]); sum += W[b]; W[b] = 0; }
      let left = 255; for (let q = 3; q > 0; q--) { const u = Math.round((top[q * 2 + 1] / (sum || 1)) * 255); si[i * 4 + q] = top[q * 2]; sw[i * 4 + q] = u; left -= u; } si[i * 4] = top[0]; sw[i * 4] = left;
      // soft creases: how much of the way out is filled by the body itself
      let ao = 0; for (const a of [0.05, 0.12, 0.22]) ao += clamp(f3(x + nor[i * 3] * a, y + nor[i * 3 + 1] * a, z + nor[i * 3 + 2] * a) / a);
      info[i * 4] = Math.round(clamp(mw[6] / (fw || 1)) * 127); for (let q = 0; q < 4; q++) mats[i * 4 + q] = Math.round(clamp(mw[q + 1] / (fw || 1)) * 255); info[i * 4 + 1] = Math.round(clamp(fw ? fur / fw : 0) * 255); info[i * 4 + 2] = Math.round(clamp(0.25 + ao / 3 * 0.75) * 255); info[i * 4 + 3] = 0;
    }
    return { pos, nor, si, sw, info, mats, index: n < 65536 ? new Uint16Array(T) : new Uint32Array(T), n };
  }
}
const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
function quad(T, a, b, c, d, f) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) T.push(a, b, c, a, c, d); else T.push(a, c, b, a, d, c); }
function dist(s, x, y, z) {
  x -= s.p[0]; y -= s.p[1]; z -= s.p[2];
  if (s.t === 0) {
    const m = s.m; if (m) { const a = m[0] * x + m[1] * y + m[2] * z, b = m[3] * x + m[4] * y + m[5] * z; z = m[6] * x + m[7] * y + m[8] * z; x = a; y = b; }
    const r = s.r, ax = x / r[0], ay = y / r[1], az = z / r[2], bx = ax / r[0], by = ay / r[1], bz = az / r[2], k0 = Math.sqrt(ax * ax + ay * ay + az * az), k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  }
  const d = s.d, rr = s.rr, l2 = s.l2, il2 = s.il2;
  if (s.a2 <= 0) return Math.min(Math.sqrt(x * x + y * y + z * z) - s.ra, Math.sqrt((x - d[0]) ** 2 + (y - d[1]) ** 2 + (z - d[2]) ** 2) - s.rb);
  const yy = x * d[0] + y * d[1] + z * d[2], zz = yy - l2, qx = x * l2 - d[0] * yy, qy = y * l2 - d[1] * yy, qz = z * l2 - d[2] * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * s.a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - s.rb;
  if (Math.sign(yy) * s.a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - s.ra;
  return (Math.sqrt(x2 * s.a2 * il2) + yy * rr) * il2 - s.ra;
}
