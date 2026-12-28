// Keeps the picture smooth: picks settings for this device and steps down if frames run late.
export const LEVELS = {
  low: { mp: 0.62, shadow: 1024, grass: 45, fur: 1, aa: 0, dof: 0, lod: 14, bits: 0.45 },
  medium: { mp: 1.15, shadow: 1536, grass: 70, fur: 1, aa: 2, dof: 0.7, lod: 20, bits: 0.7 },
  high: { mp: 2.1, shadow: 2048, grass: 100, fur: 2, aa: 4, dof: 1, lod: 27, bits: 1 },
};
const ORDER = ['low', 'medium', 'high'];
export class Pace {
  constructor(g) { this.g = g; this.ms = []; this.k = 1; this.fail = {}; this.pick(); }
  tag(k) { return this.level + Math.round(k * 10); }
  guess() { const d = matchMedia('(pointer: coarse)').matches, c = navigator.hardwareConcurrency ?? 4; const gl = this.g.stage.gl.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; if (/swiftshader|llvmpipe|software/i.test(name)) return 'low'; if (d) return c >= 6 ? 'medium' : 'low'; return /Apple M|Apple GPU|NVIDIA|Radeon|RTX|GTX/i.test(name) ? 'high' : 'medium'; }
  pick() { const s = this.g.set.quality; this.auto = s === 'auto'; this.level = this.auto ? this.guess() : s; this.k = 1; this.use(); }
  use() { this.g.stage.quality(LEVELS[this.level]); this.ms.length = 0; this.wait = 150; this.good = 0; if (this.w) this.size(this.w, this.h); }
  size(w, h) { this.w = w; this.h = h; const q = LEVELS[this.level], cap = Math.sqrt((q.mp * 1e6 * this.k) / (w * h)); this.g.stage.size(w, h, Math.max(0.5, Math.min(devicePixelRatio || 1, cap))); }
  /** Called with how long the last frame took. */
  beat(ms) {
    if (ms > 250) return; this.fps = this.fps ? this.fps * 0.95 + (1000 / Math.max(ms, 1)) * 0.05 : 60; if (!this.auto || this.wait-- > 0 || this.g.ui?.modal) return; this.ms.push(ms); if (this.ms.length < 100) return; const a = this.ms.sort((x, y) => x - y), mid = a[50], late = a[85]; this.ms = [];
    if (mid < 17.6 && late < 19) { // plenty of room: try a sharper picture again, but only as far as it held before
      if (++this.good > 5 && this.k < 0.99 && (this.fail[this.tag(Math.min(1, this.k * 1.2))] ?? 0) < 2) { this.good = 0; this.k = Math.min(1, this.k * 1.2); this.wait = 30; this.size(this.w, this.h); } return; } this.good = 0;
    if (mid > 19.5 || late > 26) { { const t = this.tag(this.k); this.fail[t] = (this.fail[t] ?? 0) + 1; } if (this.k > 0.72) { this.k *= 0.8; this.wait = 30; this.size(this.w, this.h); } else { const i = ORDER.indexOf(this.level); if (i > 0) { this.level = ORDER[i - 1]; this.k = 1; this.use(); } else if (this.k > 0.45) { this.k *= 0.85; this.wait = 30; this.size(this.w, this.h); } } }
  }
}
