// Which colours a coat uses, worked out from the genes.
import { mix3, hsl, clamp, lerp } from '../core/math.js';
import { D } from '../sim/genes.js';
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const IRIS = [[0.52, 0.32, 0.12], [0.72, 0.5, 0.14], [0.36, 0.5, 0.24], [0.26, 0.48, 0.62], [0.5, 0.34, 0.58]];
export function paint(p) {
  const a = p.color, L = lum(a), dark = L < 0.42;
  let b = dark ? mix3(a, [0.97, 0.9, 0.78], 0.62) : mix3(a, [0.24, 0.13, 0.12], 0.66), belly = mix3(a, [1, 0.965, 0.9], dark ? 0.42 : 0.68);
  if (p.magic === 'pearl') { b = [0.74, 0.76, 0.92]; belly = [1, 0.98, 0.98]; }
  if (p.magic === 'ember') { b = [1.0, 0.42, 0.1]; belly = [0.3, 0.2, 0.19]; }
  if(p.magic==='moon'){b=[.20,.27,.51];belly=[.82,.89,.98];}
  if (p.magic === 'star') { b = mix3(a, [0.16, 0.14, 0.36], 0.72); }
  const nose = mix3([0.28, 0.16, 0.17], [0.86, 0.5, 0.48], clamp(0.75 - p.shade * 1.3)), pink = mix3([0.93, 0.62, 0.56], a, 0.28), horn = p.magic === 'glow' ? [0.75, 1, 0.92] : mix3([0.93, 0.86, 0.72], [0.36, 0.28, 0.25], p.shade * 0.8), foot = mix3(b, dark ? a : [0.3, 0.2, 0.18], 0.45);
  const i = clamp(p.eyes * 0.6 + p.hue * 0.55) * (IRIS.length - 1.01), q = Math.floor(i), iris = p.hunter ? [0.86, 0.6, 0.12] : mix3(IRIS[q], IRIS[q + 1], i - q);
  return { a, b, belly, nose, pink, horn, foot, iris, mark: D.coatMark.indexOf(p.coatMark), magic: D.magic.indexOf(p.magic), marks: p.coatMark === 'plain' ? 0 : lerp(0.55, 1, p.marks), grain: lerp(9.5, 4.2, p.grain), furLen: lerp(0.008, 0.092, p.coat ** 1.25) };
}
void hsl;
