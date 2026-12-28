// Sculpts bodies away from the picture, so a birth never makes a frame late.
import { build } from './body.js';
self.onmessage = ({ data }) => { const out = data.cells.map((c) => build(data.p, c)), move = new Set(); for (const m of out) for (const k of ['pos', 'nor', 'si', 'sw', 'info', 'mats', 'eye', 'index']) move.add(m[k].buffer); self.postMessage({ n: data.n, out }, [...move]); };
