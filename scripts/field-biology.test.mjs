import assert from 'node:assert/strict';
import { World } from '../creature-sim/src/world-core.js';
import { Creature } from '../creature-sim/src/creature.js';
import { eventSystem, GameEvents } from '../creature-sim/src/event-system.js';
import { livingFamily, intervention } from '../creature-sim/src/field-biology.js';
import { LineageTracker } from '../creature-sim/src/lineage-tracker.js';
import { createCreatureBuffer, packCreature, unpackCreature } from '../creature-sim/src/simulation-state.js';
import { makeGenes } from '../creature-sim/src/genetics.js';
const w = new World(480, 360, { seed: 'field-lifecycle' });
let births = 0,
  introduced = 0;
eventSystem.on(GameEvents.CREATURE_INTRODUCED, () => introduced++);
eventSystem.on(GameEvents.CREATURE_BORN, () => births++);
const founder = w.addCreature(new Creature(150, 100, makeGenes()));
const clone = w.creatureManager.cloneCreature(founder);
assert.equal(clone.parentId, founder.id);
assert.equal(births, 0);
assert.equal(introduced, 2);
const child = w.creatureManager.spawnChild(founder);
assert.equal(child.parentId, founder.id);
assert.equal(births, 1);
const parents = new Map([
  [founder.id, null],
  [child.id, founder.id]
]);
founder.alive = false;
assert.deepEqual(
  livingFamily([child, founder], founder.id, parents).map(c => c.id),
  [child.id]
);
child.alive = false;
assert.deepEqual(livingFamily([child, founder], founder.id, parents), []);
assert.deepEqual(
  livingFamily(
    [{ id: 1 }],
    4,
    new Map([
      [1, 2],
      [2, 1]
    ])
  ),
  []
);
const tracker = new LineageTracker(),
  missing = { getAnyCreatureById: id => (id === 2 ? { id: 2, parentId: 1 } : null) };
assert.equal(tracker.getRoot(missing, 2), 1);
const buf = createCreatureBuffer(1);
for (const pose of ['idle', 'walking', 'running', 'eating', 'sleeping']) {
  const observed = { ...founder, animation: { state: pose }, socialRank: 'alpha' };
  packCreature(observed, buf, 0);
  const remote = unpackCreature(buf, 0);
  assert.equal(remote.state, pose);
  assert.equal(remote.socialRank, 'alpha');
  assert.equal(remote.statusBits, 0);
}
const old = w.food.length;
intervention(w, founder, 'food');
assert.equal(w.food.length - old, 16);
const oldZ = w.environment.calmZones.length;
intervention(w, founder, 'refuge');
assert.equal(w.environment.calmZones.length - oldZ, 1);
console.log(
  'Field biology: introductions, cloned ancestry, actual offspring, family succession and extinction, cyclic/incomplete lineage, all five poses and rescue treatments passed.'
);
