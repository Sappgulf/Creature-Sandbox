// Physically meaningful Open Island weather. No random draws or DOM state.
import { clamp, smooth } from '../core/math.js';

export const WATER_FOOD = new Set(['reed', 'waterleaf','lotus']);
export const NOVEL_FOOD = new Set(['pear', 'snowberry', 'waterleaf', 'morel','lotus','sunpetal']);
const dry = (L, k) => L.cellHeight(k) > 0.16;
const LOCAL_RAIN = Object.freeze({kind:'rain',k:0.75});
export function creatureWeather(w,c) {
  return w.weather.kind==='rain' || !w.clouds.length ? w.weather :
    w.clouds.some(q => (q.x-c.x)**2+(q.z-c.z)**2<q.r*q.r) ? LOCAL_RAIN : w.weather;
}

export function weatherSoil(L, k, W, seasonT, dt) {
  if (!dry(L, k)) { L.snowpack[k] = 0; return; }
  const T = L.baseT(k) + seasonT + (W.kind==='heat'?0.16*W.k:W.kind==='snow'?-0.10*W.k:W.kind==='rain'?-0.07*W.k:0), wet = L.wet[k], snow = L.snowpack[k], rain = W.kind === 'rain' ? W.k : 0,
    fall = W.kind === 'snow' ? W.k : 0, heat = W.kind === 'heat' ? W.k : 0, wind = W.kind === 'wind' ? W.k : 0;
  const melt = T > 0.03 ? Math.min(snow, (0.012 + 0.05 * T + 0.018 * rain) * dt) : 0;
  const accumulation = fall * 0.033 * (1 - snow) * smooth(0.14, -0.14, T) * dt;
  L.snowpack[k] = clamp(snow + accumulation - melt);
  L.wet[k] = clamp(wet + (rain * 0.037 * (1 - wet) - heat * 0.036 * (0.25 + wet * 0.75)
    - wind * 0.012 * wet + (L.nativeWet[k] - wet) * 0.003) * dt + melt * 0.48);
}

/** Food has different ecological niches, not just different art. */
export function plantWeather(kind, wet, temp, snow, W) {
  const heat = W.kind === 'heat' ? W.k : 0, rain = W.kind === 'rain' ? W.k : 0;
  if (kind === 'pear') return { growth: (0.72 + 0.8 * smooth(-0.08, 0.45, temp)) * (1 + heat * 0.26) * (1 - snow * 0.65), wilt: snow > 0.55 ? 0.015 * snow : 0 };
  if (kind === 'snowberry') return { growth: (0.81 + 0.45 * smooth(0.25, -0.45, temp)) * (0.65 + wet * 0.55) * (1 - heat * 0.45), wilt: heat * smooth(0.35, 0.02, wet) * 0.026 };
  if (kind === 'waterleaf' || kind === 'lotus' || kind === 'reed') return { growth: (0.85 + rain * 0.38) * (1 - snow * 0.65), wilt: 0 };
  const drought = smooth(0.29, 0.06, wet);
  if(kind==='sunpetal')return {growth:(.55+wet)*smooth(-.3,.32,temp)*(1-.8*snow)*(1-.55*heat),wilt:heat*drought*.035};
  if (kind === 'morel') return { growth:(0.42+1.25*wet)*(1-0.55*heat)*(1-0.7*snow), wilt:heat*drought*0.035 };
  return { growth: (0.52 + 0.88 * wet + rain * 0.16) * (1 - snow * (kind === 'root' ? 0.25 : 0.65)) * (1 - heat * drought * 0.45),
    wilt: heat * drought * (kind === 'root' ? 0.009 : 0.042) };
}

export function shelterAt(w, c) {
  const near = (p, r) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < r * r && w.land.height(p.x,p.z)>0;
  return w.yard.cottage.some(p => near(p, 1.8)) || w.yard.shade.some(p => near(p, 1.6)) || w.dens.some(p => near(p, p.r));
}
export function nextWetness(c, W, covered, dt) {
  if (c.swim) return clamp(c.wetK + dt * 0.4);
  const wet = !covered && W.kind === 'rain' ? 0.24 * W.k * (1 - 0.45 * c.p.swim) :
    !covered && W.kind === 'snow' ? 0.035 * W.k : 0;
  return clamp(c.wetK + dt * (wet > 0 ? wet : (covered ? -0.21 : -0.075)-(c.act==='groom'?.115:0)));
}
export function weatherChill(c, W) {
  const p = c.p, wet = (c.wetK ?? 0) * (0.12 + p.coat * 0.13) * (1 - 0.72 * p.swim),
    wind = W.kind === 'wind' && !c.weatherCover ? 0.14 * W.k * (1 - clamp(0.78 * p.coat)) : 0;
  return wet + wind;
}
export function needsDryShelter(c, W) {
  if (c.swim || c.energy < 0.37 || c.p.swim >= 0.72 || (W.kind !== 'rain' && W.kind !== 'wind' && W.kind !== 'snow')) return false;
  const threshold = 0.23 + 0.5 * c.p.swim + 0.17 * c.p.warmth;
  return (W.kind === 'rain' && (c.wetK ?? 0) > threshold) || ((W.kind === 'wind' || W.kind === 'snow') && (c.cold ?? 0) > 0.2);
}
export function safeForagePath(L, c, x, z) {
  if (c.p.swim > 0.55) return true;
  const minDepth = -(0.13 + c.p.legLen * c.p.scale * 0.6);
  const dx = x - c.x, dz = z - c.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 1.6));
  for (let i = 1; i <= n; i++) if (L.height(c.x + dx * i / n, c.z + dz * i / n) < minDepth) return false;
  return true;
}
export function novelPreference(p, kind) {
  if (kind === 'lotus') return p.swim>=.62?1.55+p.swim:0;
  if (kind === 'sunpetal') return 1.30;
  if (kind === 'waterleaf') return p.swim >= 0.62 ? 1.35 + p.swim : 0;
  if (kind === 'pear') return 1.1 + clamp(0.7 - p.warmth) * 0.95 + p.dig * 0.18;
  if (kind === 'morel') return p.dig >= 0.36 ? 1.05+p.dig*1.35 : 0.65;
  if (kind === 'snowberry') return 1.12 + clamp(p.warmth) * 1.35;
  return 1;
}
export function habitatAdvice(p) {
  return p.hunter ? 'Tracks prey and prefers a dry hunting trail.' : p.swim >= 0.62 ? 'Water-adapted · swims to waterleaf. Rain is less chilling.' :
    p.warmth >= 0.48 ? 'Cold-adapted · favors snowberries. Thick fur can chill when soaked.' :
    p.warmth <= 0.14 ? 'Heat-adapted · favors prickly pears. Seeks shelter in cold rain.' :
    p.reach >= 1.2 ? 'Tall forager · reaches high fruit and wades farther into shallows.' :
    p.dig >= 0.4 ? 'Root forager · digs through snow for buried food.' : 'Generalist grazer · uses mixed food and nearby shelter.';
}

// Water is collected during showers and spent on nearby dry ground afterwards.
export function stepBarrels(w, dt) {
  const L = w.land, W = w.weather;
  for (const p of w.yard.barrel) {
    if (L.height(p.x, p.z) <= 0.18) continue;
    p.water = clamp(Number.isFinite(p.water) ? p.water : 0);
    const cloud = w.clouds.some(c => (p.x-c.x)**2+(p.z-c.z)**2 < c.r*c.r);
    if (W.kind === 'rain' || cloud) {
      p.water = Math.min(1, p.water + 0.046 * Math.max(cloud ? 0.8 : 0, W.kind === 'rain' ? W.k : 0) * dt);
      continue;
    }
    if (p.water <= 0) continue;
    const cells = new Set();
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      if (i*i+j*j > 11) continue;
      const k = L.cell(p.x+i, p.z+j);
      if (cells.has(k) || !dry(L,k)) continue;
      cells.add(k);
      const amount = Math.min(p.water, Math.max(0,0.68-L.wet[k])*0.055*dt);
      L.wet[k] = Math.min(1,L.wet[k]+amount);
      p.water -= amount;
    }
    p.water = Math.max(0,p.water);
  }
}
