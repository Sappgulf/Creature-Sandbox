import assert from 'node:assert/strict';
import { createHabitatScenery } from '../creature-sim/src/habitat-render-layer.js';
import { habitatGeometryKey, habitatLayoutKey } from '../creature-sim/src/habitat-terrain.js';

// This is presentation-only data for a synthetic world, not a production save.
const world = {
  width: 4000,
  height: 2800,
  biomeGenerator: { seed: 0.6151 },
  ecosystem: { foodPatches: [] },
  decorations: [],
  getBiomeAt(x, y) {
    if (x > 1300 && x < 2400) return { type: 'water' };
    return { type: y < 1200 ? 'forest' : 'meadow' };
  }
};
const first = createHabitatScenery(world);
assert.ok(first.length > 500 && first.length <= 8000);
assert.ok(first.every(d => world.getBiomeAt(d.x, d.y).type !== 'water'));
assert.ok(
  first.some(d => d.type === 'tree') && first.some(d => d.type === 'flower') && first.some(d => d.type === 'grass')
);
assert.deepEqual(createHabitatScenery(world), first, 'same real terrain produces same scenery');
assert.equal(world.decorations.length, 0, 'presentation never writes model decoration or save data');
const geometryKey = habitatGeometryKey(world);
const layoutKey = habitatLayoutKey(world);
world.ecosystem.foodPatches.push({ x: 1250, y: 900, radius: 80, fertility: 1 });
assert.equal(habitatGeometryKey(world), geometryKey);
assert.notEqual(habitatLayoutKey(world), layoutKey);
assert.deepEqual(createHabitatScenery(world), first, 'feeding cannot rearrange the whole forest');
world.biomeGenerator.seed = 0.6152;
assert.notDeepEqual(createHabitatScenery(world), first);
console.log('Habitat art: deterministic seeded vegetation, dry ground only, stable after feeding, no model mutation.');
