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
// A later specimen can reach a cached grandparent after walking several
// links. Cache hits must add those links rather than replace their depth.
const familyNodes = new Map(Array.from({ length: 5 }, (_, i) => [i + 1, { id: i + 1, parentId: i || null }]));
const familyWorld = { getAnyCreatureById: id => familyNodes.get(id) };
const familyTracker = new LineageTracker();
assert.equal(familyTracker.generation(familyWorld, 3), 2);
assert.equal(familyTracker.generation(familyWorld, 5), 4, 'cached deep ancestor must not erase traveled edges');
assert.equal(familyTracker.getRoot(familyWorld, 5), 1);
familyTracker.onCreatureDied(familyNodes.get(4));
familyNodes.delete(4);
familyNodes.delete(3);
familyNodes.delete(2);
familyNodes.delete(1);
familyNodes.set(6, { id: 6, parentId: 5 });
assert.equal(familyTracker.generation(familyWorld, 6), 5, 'dead ancestors must not truncate descendants');
assert.equal(familyTracker.getRoot(familyWorld, 6), 1);

const outOfOrder = new LineageTracker();
const partialNodes = new Map([[9, { id: 9, parentId: 8 }]]);
const partial = { getAnyCreatureById: id => partialNodes.get(id) };
assert.equal(outOfOrder.generation(partial, 9), 1);
partialNodes.set(8, { id: 8, parentId: 7 });
partialNodes.set(7, { id: 7, parentId: null });
assert.equal(outOfOrder.generation(partial, 9), 2, 'partial lookups must not cache a temporary result');

const restoredTracker = new LineageTracker();
restoredTracker.restoreParents(Array.from({ length: 5 }, (_, i) => ({ parentId: i + 1, childIds: [i + 2] })));
assert.equal(restoredTracker.generation(familyWorld, 6), 5);
assert.equal(restoredTracker.getRoot(familyWorld, 6), 1);
restoredTracker.reset();
assert.equal(restoredTracker.generation({ getAnyCreatureById: () => ({ id: 6, parentId: null }) }, 6), 0);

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
