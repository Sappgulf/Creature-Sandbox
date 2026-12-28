import { build } from './body.js';
/** Asks helpers for bodies; without helpers (tests, very old browsers) it does the work itself. */
export class Mesher {
  constructor(make) { this.n = 0; this.ready = []; this.wait = new Map(); this.w = []; if (make) try { for (let i = 0; i < 2; i++) { const w = make(); w.onmessage = ({ data }) => { const f = this.wait.get(data.n); this.wait.delete(data.n); this.ready.push([f, data.out]); }; w.onerror = () => { this.broken(); }; this.w.push(w); } } catch { this.w = []; } }
  broken() { const l = [...this.wait.values()]; this.wait.clear(); this.w = []; for (const f of l) this.ready.push([f, f.cells.map((c) => build(f.p, c))]); }
  ask(p, cells, f) { if (!this.w.length) { f(cells.map((c) => build(p, c))); return; } f.p = p; f.cells = cells; const n = ++this.n; this.wait.set(n, f); this.w[n % this.w.length].postMessage({ n, p, cells }); }
  /** Hand over at most a few finished bodies a frame: sending them to the screen takes time too. */
  take(max = 1) { while (max-- > 0 && this.ready.length) { const [f, o] = this.ready.shift(); f?.(o); } }
  get busy() { return this.wait.size + this.ready.length; }
}
