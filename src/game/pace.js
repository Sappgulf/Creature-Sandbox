// Keeps the picture smooth: picks settings for this device and steps down if frames run late.
export const LEVELS = {
  low: { mp: 0.62, shadow: 1024, grass: 45, fur: 1, aa: 0, dof: 0, lod: 14, bits: 0.45, half: 1 },
  medium: { mp: 1.15, shadow: 1536, grass: 70, fur: 1, aa: 2, dof: 0.7, lod: 20, bits: 0.7, half: 1 },
  high: { mp: 2.1, shadow: 2048, grass: 100, fur: 2, aa: 4, dof: 1, lod: 27, bits: 1 },
};
// Every setting from lightest to richest: a level, and how sharp the picture is within it.
const LADDER = [['low', 0.4], ['low', 0.55], ['low', 0.75], ['low', 1], ['medium', 0.64], ['medium', 0.8], ['medium', 1], ['high', 0.64], ['high', 0.8], ['high', 1]];
const rung = (l, k = 1) => LADDER.findIndex((r) => r[0] === l && r[1] >= k - 0.01);
export class Pace {
  constructor(g) { this.g = g; this.ms = []; this.k = 1; this.need = 6; this.touch = matchMedia('(pointer: coarse)').matches; this.top = rung(this.touch && Math.min(screen.width, screen.height) < 700 ? 'medium' : 'high'); this.pick(); }
  guess() { const gl = this.g.stage.gl.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; if (/swiftshader|llvmpipe|software/i.test(name)) return 'low'; if (this.touch) return (navigator.deviceMemory ?? 8) <= 2 ? 'low' : 'medium'; return /Apple M|Apple GPU|NVIDIA|Radeon|RTX|GTX/i.test(name) ? 'high' : 'medium'; }
  /** Start from the player's choice, or from what ran well here last time, never far below what this device should manage. */
  pick() { const s = this.g.set.quality; this.auto = s === 'auto'; const at = this.auto ? rung(this.guess()) : rung(s), was = this.auto && this.g.set.held; this.at = Number.isInteger(was) ? Math.max(0, Math.min(this.top, Math.max(was, at - 3))) : at; this.use(true); }
  use(all) { const [l, k] = LADDER[this.at]; this.k = k; if (all || l !== this.level) { this.level = l; this.g.stage.quality(LEVELS[l]); this.wait = 120; } else this.wait = 30; this.ms.length = 0; this.good = 0; if (this.w) this.size(this.w, this.h); }
  size(w, h) { this.w = w; this.h = h; const q = LEVELS[this.level], cap = Math.sqrt((q.mp * 1e6 * this.k) / (w * h)); this.g.stage.size(w, h, Math.max(0.5, Math.min(devicePixelRatio || 1, cap))); }
  go(d) { const to = Math.max(0, Math.min(this.top, this.at + d)); if (to === this.at) return false; this.at = to; this.use(); this.g.set.held = to; this.g.keep(); return true; }
  /** Called with how long the last frame took. */
  beat(ms) {
    if (ms > 250 || !this.auto || this.wait-- > 0 || this.g.ui?.modal) return; this.ms.push(ms); if (this.ms.length < 100) return; const a = this.ms.sort((x, y) => x - y), mid = a[50], late = a[85]; this.ms = []; this.since = (this.since ?? 99) + 1;
    if (mid > 19.5 || late > 26) { if (this.since < 4) this.need = Math.min(180, this.need * 2.5); this.since = 99; this.go(mid > 30 ? -2 : -1); } // too slow: lighter, and be slower to try again if it had only just gone up
    else if (mid < 17.6 && late < 19) { if (++this.good > this.need && this.go(1)) this.since = 0; } else this.good = 0;
  }
}
