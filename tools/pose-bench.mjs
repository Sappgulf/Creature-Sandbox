// CPU-only benchmark for the renderer. Pass another checkout's src directory
// to repeat the identical workload against a baseline on the same machine.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const src = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + '/') : new URL('../src/', import.meta.url);
const { World } = await import(new URL('sim/world.js', src));
const { Rig } = await import(new URL('render/rig.js', src));
const { build } = await import(new URL('art/body.js', src));
const world = new World({ seed: 4243, families: [['meadow', 2], ['stilt', 2], ['frost', 2]] });
const meshes = world.creatures.map(c => build(c.p, 0.1));
const rigs = Array.from({ length: 100 }, (_, i) => {
  const j = i % meshes.length;
  return new Rig(world.creatures[j].p, meshes[j], i, i / 100);
});
const actions = ['idle', 'walk', 'trot', 'play', 'flee'];
const states = rigs.map((_, i) => ({
  x: 0, y: 0, z: 0, h: 1, speed: i % 5, act: actions[i % 5], grow: 1, wet: 0, snow: 0
}));
const batches = [];
for (let k = 0; k < 11; k++) {
  const start = performance.now();
  for (let frame = 0; frame < 130; frame++) {
    for (let i = 0; i < rigs.length; i++) rigs[i].update(1 / 60, states[i]);
  }
  batches.push((performance.now() - start) / 130);
}
assert.ok(rigs.every(r => r.head.every(Number.isFinite)));
console.log(JSON.stringify({ seed: 4243, creatures: rigs.length, framesPerBatch: 130,
  batches: batches.length, medianMsPerHerdPose: batches.sort((a, b) => a - b)[5] }));
