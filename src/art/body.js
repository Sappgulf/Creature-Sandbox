// From genes to a body. Everything you see is decided here by the expressed
// genes, so two creatures that look different really are different.
import { Sculpt } from './sdf.js';
import { clamp, lerp } from '../core/math.js';

export const BONES = ['hips', 'chest', 'neck', 'head', 'earL', 'earR', 'tail1', 'tail2', 'tail3', 'jaw',
  'fl1', 'fl2', 'fl3', 'fr1', 'fr2', 'fr3', 'bl1', 'bl2', 'bl3', 'br1', 'br2', 'br3'];
export const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
export const PARENT = [-1, 0, 1, 2, 3, 3, 0, 6, 7, 3, 1, 10, 11, 1, 13, 14, 0, 16, 17, 0, 19, 20];
const FUR = 0, NOSE = 1, HORN = 2, PINK = 3, FOOT = 4, LEAF = 6;

/** Joints and key sizes in body space: z forward, y up, feet at 0. */
export function frame(p) {
  const r = p.radius, L = p.legLen, bl = 0.25 + 0.05 * p.girth + 0.07 * p.legs, yb = L + r * 0.62;
  const chest = [0, yb + 0.02 + 0.03 * p.neck, bl * 0.62], hips = [0, yb, -bl * 0.62];
  const hr = (0.275 + 0.03 * p.eyes - 0.045 * p.neck) * (p.hunter ? 0.95 : 1), nl = p.neckLen, up = lerp(0.42, 1.28, clamp(p.neck * 1.5));
  const n0 = [0, chest[1] + r * 0.42, chest[2] + r * 0.42], head = [0, n0[1] + Math.sin(up) * nl + hr * 0.55, n0[2] + Math.cos(up) * nl * 0.8 + hr * 0.42];
  const sl = 0.05 + 0.27 * p.snout, lx = r * 0.62, lr = 0.062 + 0.034 * p.girth + 0.012 * p.size - 0.012 * p.legs;
  return { r, L, bl, yb, chest, hips, hr, nl, up, n0, head, sl, lx, lr, tip: [0, head[1] - hr * 0.3, head[2] + hr * 0.72 + sl], tailRoot: [0, yb + r * 0.32, -bl * 0.62 - r * 0.8] };
}

export function build(p, cell = 0.042) {
  const f = frame(p), S = new Sculpt(), { r, chest, hips, head, hr, n0, sl, lr } = f, V = (a, b, c) => [a, b, c];
  const rest = BONES.map(() => [0, 0, 0]);
  rest[B.hips] = hips.slice(); rest[B.chest] = chest.slice(); rest[B.neck] = n0.slice(); rest[B.head] = V(0, head[1] - hr * 0.35, head[2] - hr * 0.3); rest[B.jaw] = V(0, head[1] - hr * 0.4, head[2] + hr * 0.2);
  // trunk
  S.ell(B.chest, V(0, chest[1], chest[2]), V(r * 0.93, r * 1.0, r * 1.05), { k: 0.14 });
  S.ell(B.hips, V(0, hips[1] + 0.01, hips[2]), V(r * 1.0, r * 1.02, r * 1.06), { k: 0.16 });
  S.ell(B.hips, V(0, f.yb - r * 0.16, 0), V(r * (0.92 + 0.12 * p.girth), r * 0.9, f.bl * 0.95), { k: 0.14, bw: 0.4 });
  // neck and head
  const nr = 0.135 + 0.035 * p.girth - 0.035 * p.neck;
  S.cap(B.neck, V(0, n0[1] - r * 0.25, n0[2] - r * 0.22), V(0, head[1] - hr * 0.3, head[2] - hr * 0.25), nr * 1.35, nr, { k: 0.12 });
  S.ell(B.head, head, V(hr * 1.04, hr * 0.96, hr), { k: 0.09, fur: 0.5 });
  for (const s of [1, -1]) S.ell(B.head, V(s * hr * 0.5, head[1] - hr * 0.36, head[2] + hr * 0.34), V(hr * 0.52, hr * 0.46, hr * 0.5), { k: 0.08, fur: 0.45 }); // cheeks
  const mr = hr * lerp(0.5, 0.36, p.snout) * (p.hunter ? 1.12 : 1), tip = f.tip;
  S.cap(B.head, V(0, head[1] - hr * 0.26, head[2] + hr * 0.4), V(0, tip[1], tip[2] - mr * 0.7), mr * 1.12, mr, { k: 0.08, fur: 0.12 });
  S.cap(B.jaw, V(0, head[1] - hr * 0.52, head[2] + hr * 0.3), V(0, tip[1] - mr * 0.62, tip[2] - mr * 0.95), mr * 0.62, mr * 0.5, { k: 0.05, fur: 0.12 });
  S.ell(B.head, V(0, tip[1] + mr * 0.42, tip[2] + mr * 0.08), V(mr * 0.46, mr * 0.34, mr * 0.32), { k: 0.012, mat: NOSE, fur: 0 });
  ears(S, p, f, rest); tail(S, p, f, rest); horns(S, p, f);
  // legs: thigh, shin, foot
  const legs = [[B.fl1, 1, 1], [B.fr1, -1, 1], [B.bl1, 1, -1], [B.br1, -1, -1]];
  f.legs = [];
  for (const [b, sx, sz] of legs) {
    const c = sz > 0 ? chest : hips, top = V(sx * f.lx, f.yb - r * 0.28, c[2] + (sz > 0 ? 0.03 : -0.03)), mid = V(sx * f.lx * 1.03, Math.max(lr * 1.1, top[1] * 0.5), top[2] + (sz > 0 ? -0.035 : 0.05) * (0.4 + p.legs)), foot = V(sx * f.lx * 1.03, lr * 0.85, top[2] + (sz > 0 ? 0.01 : -0.01));
    rest[b] = top; rest[b + 1] = mid; rest[b + 2] = foot; const hip = sz < 0 ? 1.22 : 1.05;
    S.cap(b, top, mid, lr * 1.45 * hip, lr * 1.02, { k: 0.075 }); S.cap(b + 1, mid, foot, lr * 1.02, lr * 0.88, { k: 0.04, fur: 0.6 });
    const w = 1 + p.webs * 0.75; S.ell(b + 2, V(foot[0], lr * 0.72, foot[2] + lr * 0.42), V(lr * 1.12 * w, lr * 0.74, lr * (1.42 + 0.35 * p.webs)), { k: 0.035, mat: FOOT, fur: 0.15 });
    if (p.webs > 0.5) for (const t of [-1, 0, 1]) S.ell(b + 2, V(foot[0] + t * lr * 0.8 * w, lr * 0.5, foot[2] + lr * 1.5), V(lr * 0.34, lr * 0.36, lr * 0.62), { k: 0.03, mat: FOOT, fur: 0 });
    f.legs.push({ b, top, mid, foot, sx, sz });
  }
  if (p.magic === 'moss') for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.3 + (i % 3) * 0.28; S.ell(i % 2 ? B.hips : B.chest, V(Math.sin(a) * r * 0.42 * q * 1.6, f.yb + r * (0.98 - q * 0.12), Math.cos(a) * f.bl * 0.95 * q * 1.3), V(0.075, 0.055, 0.075), { k: 0.03, mat: LEAF, fur: 0.9 }); }
  const m = S.mesh(cell); m.rest = rest; m.frame = f;
  eyes(m, p, f);
  return m;
}

function ears(S, p, f, rest) {
  const { hr, head } = f, e = 0.085 + 0.36 * p.ears, w = 0.05 + 0.055 * p.ears, t = 0.036;
  for (const s of [1, -1]) {
    const b = s > 0 ? B.earL : B.earR, base = [s * hr * 0.62, head[1] + hr * 0.62, head[2] - hr * 0.08]; rest[b] = base.slice();
    const at = (dx, dy, dz) => [base[0] + s * dx, base[1] + dy, base[2] + dz], o = { k: 0.035, fur: 0.35 }, pink = { k: 0.012, mat: PINK, fur: 0 };
    if (p.ear === 'round') { const R = 0.07 + 0.13 * p.ears; S.ell(b, at(R * 0.45, R * 0.55, 0), [R, R, t], { ...o, rot: [0, s * 18, 0] }); S.ell(b, at(R * 0.47, R * 0.53, t * 0.62), [R * 0.64, R * 0.64, t * 0.62], { ...pink, rot: [0, s * 18, 0] }); }
    else if (p.ear === 'point') { S.cap(b, at(0, -0.02, 0), at(e * 0.38, e * 0.95, -0.02), w * 1.25, 0.022, o); S.cap(b, at(0.012, 0.02, w * 0.75), at(e * 0.33, e * 0.74, 0.02), w * 0.68, 0.014, pink); }
    else if (p.ear === 'lop') { S.chain(b, [at(-0.01, 0, 0), at(e * 0.36, 0.03, 0), at(e * 0.5 + 0.03, -e * 0.62, 0.03), at(e * 0.46 + 0.02, -e * 1.02, 0.05)], [w * 0.9, w * 1.0, w * 1.15, w * 0.8], { ...o, fur: 0.7 }); }
    else if (p.ear === 'fan') { const R = 0.11 + 0.26 * p.ears; S.ell(b, at(R * 0.8, R * 0.42, -0.02), [R, R * 0.94, t], { ...o, rot: [0, s * 30, s * -14] }); S.ell(b, at(R * 0.82, R * 0.4, t * 0.5), [R * 0.74, R * 0.68, t * 0.66], { ...pink, rot: [0, s * 30, s * -14] }); }
    else if (p.ear === 'tuft') { S.cap(b, at(0, -0.02, 0), at(e * 0.3, e * 0.72, -0.01), w * 1.35, 0.03, o); S.cap(b, at(0.012, 0.02, w * 0.8), at(e * 0.26, e * 0.5, 0.025), w * 0.75, 0.018, pink); S.cap(b, at(e * 0.3, e * 0.7, -0.01), at(e * 0.42, e * 0.7 + 0.15, -0.03), 0.034, 0.012, { k: 0.02, mat: HORN, fur: 1 }); }
    else { S.chain(b, [at(-0.02, -0.02, 0), at(0.02, e * 0.7, -0.01), at(0.06, e * 1.5, -0.05)], [w * 0.8, w * 1.05, 0.03], o); S.chain(b, [at(-0.015, 0.04, w * 0.6), at(0.022, e * 0.7, w * 0.78), at(0.05, e * 1.3, 0.0)], [w * 0.4, w * 0.62, 0.015], pink); }
  }
}

function tail(S, p, f, rest) {
  const a = f.tailRoot, L = 0.1 + 0.62 * p.tail, sh = p.tailShape, P = (dy, dz) => [0, a[1] + dy * L, a[2] - dz * L];
  let pts, rad; const thick = 0.045 + 0.02 * p.girth;
  if (sh === 'nub') { pts = [P(0, -0.1), P(0.05, 0.08), P(0.1, 0.16), P(0.14, 0.22)]; const R = 0.08 + 0.05 * p.tail; rad = [R * 0.7, R, R * 1.05, R * 0.8]; }
  else if (sh === 'brush') { pts = [P(0, -0.1), P(0.12, 0.35), P(0.4, 0.72), P(0.86, 0.86)]; const R = 0.075 + 0.075 * p.tail; rad = [thick, R, R * 1.35, R * 0.45]; }
  else if (sh === 'whip') { pts = [P(0, -0.1), P(0.02, 0.45), P(0.2, 0.95), P(0.62, 1.25)]; rad = [thick * 1.1, thick * 0.8, thick * 0.62, thick * 0.5]; }
  else if (sh === 'fan') { pts = [P(0, -0.1), P(0.02, 0.3), P(0.06, 0.62), P(0.08, 0.95)]; rad = [thick * 1.3, thick * 1.1, thick, thick * 0.9]; }
  else if (sh === 'curl') { pts = [P(0, -0.1), P(0.38, 0.4), P(0.86, 0.3), P(0.78, -0.06)]; rad = [thick * 1.25, thick * 1.15, thick, thick * 0.8]; }
  else { pts = [P(0, -0.1), P(0.02, 0.36), P(-0.04, 0.72), P(0.02, 1.0)]; rad = [thick * 1.5, thick * 1.2, thick * 1.0, thick]; }
  rest[B.tail1] = pts[0].slice(); rest[B.tail2] = pts[1].slice(); rest[B.tail3] = pts[2].slice();
  S.cap(B.hips, [0, a[1] - 0.02, a[2] + 0.1], pts[1], thick * 1.6, rad[1] * 0.8, { k: 0.09, bw: 0.5 });
  S.chain([B.tail1, B.tail2, B.tail3], pts, rad, { k: 0.05, fur: sh === 'whip' ? 0.3 : 1 });
  const e = pts[3];
  if (sh === 'whip') S.ell(B.tail3, e, [thick * 1.5, thick * 1.7, thick * 1.5], { k: 0.03 });
  if (sh === 'fan') for (const t of [-1, 0, 1]) S.ell(B.tail3, [t * (0.06 + 0.12 * p.tail), e[1] + 0.02, e[2] - 0.03 + Math.abs(t) * 0.05], [0.055 + 0.05 * p.tail, 0.028, 0.12 + 0.09 * p.tail], { k: 0.05, fur: 0.3, rot: [0, t * 32, 0] });
  if (sh === 'club') { const R = 0.075 + 0.055 * p.tail; S.ell(B.tail3, [0, e[1], e[2] - R * 0.5], [R * 1.1, R, R * 1.15], { k: 0.04, mat: HORN, fur: 0 }); for (const s of [1, -1]) S.cap(B.tail3, [s * R * 0.7, e[1] + R * 0.4, e[2] - R * 0.5], [s * R * 1.7, e[1] + R * 1.0, e[2] - R * 0.6], R * 0.4, 0.014, { k: 0.02, mat: HORN, fur: 0 }); }
}

function horns(S, p, f) {
  if (p.horn === 'none') return; const { hr, head } = f, h = 0.05 + 0.4 * p.horns, o = { k: 0.02, mat: HORN, fur: 0 }, w = 0.038 + 0.026 * p.horns;
  const y = head[1] + hr * 0.78, z = head[2] + hr * 0.16;
  if (p.horn === 'uni') { S.chain(B.head, [[0, y + 0.02, z + hr * 0.2], [0, y + h * 0.75, z + hr * 0.2 + h * 0.42], [0, y + h * 1.3, z + hr * 0.2 + h * 0.62]], [w * 1.4, w * 0.8, 0.01], o); return; }
  if (p.horn === 'crest') { for (let i = 0; i < 6; i++) { const t = i / 5, a = lerp(0.9, 2.5, t), R = hr * 0.9, l = h * (0.45 + 0.75 * Math.sin(t * Math.PI)) + 0.05; const c = [0, head[1] + Math.sin(a) * R, head[2] + Math.cos(a) * R]; S.cap(i > 4 ? B.neck : B.head, c, [0, c[1] + Math.sin(a) * l, c[2] + Math.cos(a) * l - 0.03], 0.052, 0.024, { k: 0.05, mat: PINK, fur: 0 }); } return; }
  for (const s of [1, -1]) {
    const x = s * hr * 0.34, a = [x, y - 0.02, z];
    if (p.horn === 'nubs') S.cap(B.head, a, [x * 1.15, y + 0.05 + h * 0.25, z + 0.01], w * 1.25, w * 1.05, { ...o, fur: 0.2 });
    if (p.horn === 'sweep') S.chain(B.head, [a, [x * 1.7, y + h * 0.55, z - h * 0.35], [x * 1.9 + s * h * 0.1, y + h * 0.75, z - h * 1.05]], [w * 1.2, w * 0.85, 0.01], o);
    if (p.horn === 'spiral') { const pts = [a], rad = [w * 1.35]; const c = [x + s * (0.03 + h * 0.18), y - h * 0.12, z - h * 0.22]; for (let i = 1; i <= 7; i++) { const t = i / 7, an = 1.9 + t * 5.0, R = (0.05 + h * 0.36) * (1 - t * 0.35); pts.push([c[0] + s * t * h * 0.35, c[1] + Math.sin(an) * R, c[2] - Math.cos(an) * R * -1 * -1]); rad.push(lerp(w * 1.3, 0.012, t)); } S.chain(B.head, pts, rad, o); }
    if (p.horn === 'antler') { const m = [x * 1.7 + s * h * 0.2, y + h * 0.62, z - h * 0.2], e = [x * 1.8 + s * h * 0.42, y + h * 1.35, z - h * 0.05]; S.chain(B.head, [a, m, e], [w, w * 0.72, 0.014], o); S.cap(B.head, m, [m[0] + s * h * 0.05, m[1] + h * 0.42, m[2] + h * 0.42], w * 0.62, 0.013, o); S.cap(B.head, [(m[0] + e[0]) / 2, (m[1] + e[1]) / 2, (m[2] + e[2]) / 2], [e[0] + s * h * 0.35, e[1] - h * 0.1, e[2] - h * 0.25], w * 0.55, 0.012, o); }
  }
}

/** Eyeballs join the same mesh, with their own flat map so the iris, glint and lids are drawn in the shader. */
function eyes(m, p, f) {
  const { hr, head } = f, R = hr * (0.31 + 0.2 * p.eyes), az = p.hunter ? 0.5 : 0.78, el = 0.1;
  m.eyeR = R; addEyes(m, [1, -1].map((s) => { const d = [Math.sin(az) * Math.cos(el) * s, Math.sin(el), Math.cos(az) * Math.cos(el)]; return { s, d, R, bone: B.head, c: [head[0] + d[0] * hr * 0.99 - d[0] * R * 0.72, head[1] + d[1] * hr - 0.004, head[2] + d[2] * hr * 0.97 - d[2] * R * 0.72] }; }));
}
export function addEyes(m, list) {
  const N = 18, M = 6, n0 = m.n, n = n0 + list.length * (N * M + 1), grow = (a, k, T) => { const o = new T(n * k); o.set(a); return o; };
  m.pos = grow(m.pos, 3, Float32Array); m.nor = grow(m.nor, 3, Float32Array); m.si = grow(m.si, 4, Uint8Array); m.sw = grow(m.sw, 4, Uint8Array); m.info = grow(m.info, 4, Uint8Array); m.mats = grow(m.mats, 4, Uint8Array); m.eye = new Float32Array(n * 2);
  const idx = Array.from(m.index); let i = n0;
  for (const { s, d, c, R, bone } of list) {
    const u = [d[2], 0, -d[0]], ul = Math.hypot(...u) || 1; u[0] /= ul; u[2] /= ul; const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], start = i;
    for (let j = 0; j < n0; j++) { const q = Math.hypot(m.pos[j * 3] - c[0], m.pos[j * 3 + 1] - c[1], m.pos[j * 3 + 2] - c[2]) / R; if (q < 2.3) m.info[j * 4 + 1] *= clamp((q - 1.05) / 1.25); }
    const put = (th, ph) => { const x = Math.sin(th) * Math.cos(ph), y = Math.sin(th) * Math.sin(ph), z = Math.cos(th); for (let k = 0; k < 3; k++) { const q = u[k] * x + v[k] * y + d[k] * z; m.nor[i * 3 + k] = q; m.pos[i * 3 + k] = c[k] + q * R * (k === 1 ? 1.08 : 1); } m.si[i * 4] = bone; m.sw[i * 4] = 255; m.info[i * 4] = 255; m.info[i * 4 + 2] = 255; m.eye[i * 2] = x * s; m.eye[i * 2 + 1] = y; i++; };
    put(0, 0); for (let a = 1; a <= M; a++) for (let b = 0; b < N; b++) put((a / M) * 1.45, (b / N) * Math.PI * 2); const ring = (a, b) => start + 1 + (a - 1) * N + (b % N);
    for (let b = 0; b < N; b++) { idx.push(start, ring(1, b), ring(1, b + 1)); for (let a = 1; a < M; a++) idx.push(ring(a, b), ring(a + 1, b), ring(a + 1, b + 1), ring(a, b), ring(a + 1, b + 1), ring(a, b + 1)); }
  }
  m.n = n; m.index = n < 65536 ? new Uint16Array(idx) : new Uint32Array(idx); return m;
}
