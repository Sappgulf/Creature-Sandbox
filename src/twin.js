// The real simulation with no pictures, for running two habitats side by side.
import { World } from './sim/world.js';
export const VERSION = 1;
/** One island from a seed with ten extra berry bushes on its west or east side, run for some steps. Same input, same answer. */
export function habitat(seed, side = 'west', steps = 100) {
  const w = new World({ seed: seed >>> 0, families: [['meadow', 9], ['stilt', 9], ['hunter', 2]], wild: false }), L = w.land, s = side === 'east' ? 1 : -1; let n = 0;
  for (let i = 0; i < 400 && n < 10; i++) { const x = s * (14 + (i % 8) * 2.2), z = -10 + Math.floor(i / 8) * 2.2; if (L.height(x, z) > 0.4 && w.use('bush', x, z).ok) { w.plants[w.plants.length - 1].age = 1; n++; } }
  const round = (v) => Math.round(v * 100) / 100, at = (p) => [round(((p.x + 64) / 128) * 640), round(((p.z + 64) / 128) * 380)];
  const look = () => { const a = w.creatures.filter((c) => c.dying == null), f = w.plants.filter((p) => p.food > 0.5); return { population: a.length, food: f.length, energy: round(a.reduce((t, c) => t + c.energy * 100, 0)), agents: a.map(at), foodPoints: f.map(at), tick: w.tick }; };
  const initial = look(), t0 = w.tick; while (w.tick - t0 < steps) { w.step(); w.events.length = 0; } return { initial, final: { ...look(), tick: steps } };
}
