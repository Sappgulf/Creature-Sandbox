// The leaf sheet: eight painted sprigs in one picture, made by code when the game starts.
import { Rng } from '../core/rng.js';
import { TAU } from '../core/math.js';
export const TILE = { leaf: [0, 0], small: [1, 0], needle: [2, 0], strand: [3, 0], frond: [0, 1], heath: [1, 1], broad: [2, 1], petal: [3, 1] };
export function leafSheet(n = 256) {
  const W = n * 4, H = n * 2, px = new Uint8Array(W * H * 4), r = new Rng(91); for (let i = 0; i < W * H; i++) px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 150;
  let ox = 0, oy = 0; const dot = (x, y, v, tint = 0) => { x = Math.round(x); y = Math.round(y); if (x < 2 || y < 2 || x > n - 3 || y > n - 3) return; const o = ((y + oy) * W + x + ox) * 4; px[o] = v; px[o + 1] = v; px[o + 2] = tint; px[o + 3] = 255; };
  // v = light and dark; the third channel says how much it is a flower
  const leaf = (x, y, a, l, w, v, pow = 0.8, tint = 0) => { const c = Math.cos(a), s = Math.sin(a), R = Math.ceil(l * 0.55) + 1, cx = x + c * l * 0.5, cy = y + s * l * 0.5; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = (i * c + j * s) / l + 0.5, q = (-i * s + j * c) / w; if (u < 0 || u > 1) continue; const e = Math.abs(q) / (Math.sin(Math.PI * u ** pow) + 0.001); if (e < 1) dot(cx + i, cy + j, Math.max(40, Math.min(255, v + 46 * u - 20 - (Math.abs(q) < 0.12 ? 26 : 0) + (q > 0 ? 10 : -8) - 14 * e)), tint); } };
  const line = (x, y, a, l, w, v, tint = 0) => { const c = Math.cos(a), s = Math.sin(a); for (let t = 0; t < l; t += 0.5) { const q = w * (1 - (t / l) * 0.75); for (let k = -q; k <= q; k += 0.5) dot(x + c * t - s * k, y + s * t + c * k, v + 30 * (t / l), tint); } };
  const at = (t, f) => { ox = TILE[t][0] * n; oy = TILE[t][1] * n; f(); }; const u = n / 256;
  at('leaf', () => { for (let i = 0; i < 74; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * n * 0.36; leaf(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, a + r.range(-0.9, 0.9), 34 * u, 13 * u, 120 + r.next() * 80 + d * 0.15); } });
  at('small', () => { for (let i = 0; i < 120; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * n * 0.4; leaf(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, r.next() * TAU, 20 * u, 9 * u, 125 + r.next() * 85, 0.65); } });
  at('needle', () => { line(n / 2, n * 0.03, Math.PI / 2, n * 0.9, 3 * u, 70); for (let i = 0; i < 150; i++) { const t = i / 150, y = n * (0.03 + t * 0.9), s = i % 2 ? 1 : -1, w = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.7; line(n / 2, y, Math.PI / 2 - s * (1.02 - t * 0.55 + r.range(-0.1, 0.1)), n * 0.4 * w * r.range(0.78, 1) + 5, 2.1 * u, 95 + r.next() * 85); } });
  at('strand', () => { for (const [x, k] of [[0.3, 0], [0.52, 1], [0.72, 2]]) { line(n * x, 3, Math.PI / 2, n * (0.94 - k * 0.07), 1.5 * u, 110); for (let i = 0; i < 17; i++) { const y = (i / 17) * n * 0.9; leaf(n * x, y + 4, Math.PI / 2 - (i % 2 ? 1 : -1) * 0.85, 30 * u, 8 * u, 120 + r.next() * 90, 0.7); } } });
  at('frond', () => { line(n / 2, 2, Math.PI / 2, n * 0.96, 3 * u, 100); for (let i = 0; i < 19; i++) { const t = i / 19, w = Math.sin(Math.PI * (t * 0.88 + 0.1)) ** 0.6; for (const s of [1, -1]) leaf(n / 2, n * (0.02 + t * 0.9), Math.PI / 2 - s * (1.12 - t * 0.5), n * 0.47 * w + 6, 8.6 * u, 125 + r.next() * 60, 0.6); } });
  at('heath', () => { for (let i = 0; i < 15; i++) { const x = n * (0.2 + 0.6 * r.next()), a = Math.PI / 2 + (x / n - 0.5) * -0.9, l = n * r.range(0.62, 0.92); line(n / 2 + (x - n / 2) * 0.4, 3, a, l, 1.5 * u, 90); for (let k = 0; k < 24; k++) { const t = 0.35 + 0.65 * (k / 24); leaf(n / 2 + (x - n / 2) * 0.4 + Math.cos(a) * l * t, 3 + Math.sin(a) * l * t, r.next() * TAU, 11 * u, 8 * u, 150 + r.next() * 95, 0.6, 255); } } });
  at('broad', () => { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r.range(-0.15, 0.15); leaf(n / 2 + Math.cos(a) * 6 * u, n / 2 + Math.sin(a) * 6 * u, a, 112 * u, 46 * u, 120 + r.next() * 55, 0.85); } });
  at('petal', () => { for (let i = 0; i < 30; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * n * 0.38, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d; for (let k = 0; k < 5; k++) leaf(x, y, k * 1.2566 + a, 17 * u, 12 * u, 185 + r.next() * 60, 0.95, 255); for (let k = 0; k < 9; k++) dot(x + (k % 3) - 1, y + Math.floor(k / 3) - 1, 120, 120); } });
  // spread the edge colours outward so shrinking the picture leaves no dark rim
  return { px, w: W, h: H };
}
