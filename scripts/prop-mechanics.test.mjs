import assert from 'node:assert/strict';
import { World } from '../creature-sim/src/core/index.js';
import { calculateCurrentSpeed } from '../creature-sim/src/creature-combat.js';
import { GameEvents, eventSystem } from '../creature-sim/src/event-system.js';
import { SANDBOX_PROP_TYPES } from '../creature-sim/src/sandbox-props.js';

const worldAndAnimal = () => {
  const world = new World(600, 400);
  world.getBiomeAt = () => ({ type: 'grassland' });
  const animal = world.spawnCreatureType('herbivore', 212, 200);
  animal.age = 30;
  animal.energy = 50;
  animal.target = null;
  animal.dir = 0;
  return { world, animal };
};

const directions = {
  bounce: (x, y) => x > 0 && Math.abs(y) < 0.01,
  spring: (x, y) => x > 0 && Math.abs(y) < 0.01,
  spinner: (x, y) => Math.abs(x) < 0.01 && y > 0,
  seesaw: (x, y) => x > 0 && y < 0,
  conveyor: (x, y) => Math.abs(x) < 0.01 && y > 0,
  slope: (x, y) => Math.abs(x) < 0.01 && y > 0,
  fan: (x, y) => Math.abs(x) < 0.01 && y > 0,
  gravity: (x, y) => x < 0 && Math.abs(y) < 0.01,
  launch: (x, y) => x > 0 && y < 0
};

for (const [type, predicate] of Object.entries(directions)) {
  const { world, animal } = worldAndAnimal();
  world.sandbox.addProp(type, 200, 200, { dir: Math.PI / 2 });
  world.sandbox.update(1 / 30);
  assert.ok(predicate(animal.externalImpulse.vx, animal.externalImpulse.vy), type + ' has its actual physical effect');
}

{
  const { world, animal } = worldAndAnimal();
  const normal = calculateCurrentSpeed(animal, 1 / 30, world);
  world.sandbox.addProp('sticky', 200, 200);
  world.sandbox.update(1 / 30);
  assert.ok(calculateCurrentSpeed(animal, 1 / 30, world) < normal * 0.9, 'unshoved walking slows inside Sticky');
  world.t += 1 / 30;
  animal.x = 450;
  world.sandbox.update(1 / 30);
  assert.equal(calculateCurrentSpeed(animal, 1 / 30, world), normal, 'walking speed returns outside the prop');
}

{
  const { world, animal } = worldAndAnimal();
  const notes = [];
  const unsubscribe = eventSystem.on(GameEvents.SANDBOX_PROP_TRIGGERED, event => notes.push(event));
  try {
    const before = world.food.length;
    const prop = world.sandbox.addProp('button', 200, 200);
    world.sandbox.update(1 / 30);
    assert.equal(world.food.length - before, 12, 'Food Button adds actual edible food');
    assert.equal(notes.at(-1).foodAdded, 12, 'the feedback reports committed, not projected, food');
    assert.equal(notes.at(-1).creatureId, animal.id);
    assert.equal(notes.at(-1).propId, prop.id);
    const savedProps = JSON.parse(JSON.stringify(world.sandbox.serialize()));
    world.sandbox.restore(savedProps);
    world.sandbox.update(1 / 30);
    assert.equal(world.food.length - before, 12, 'a saved Food Button does not recharge on file reload');
    world.sandbox.update(SANDBOX_PROP_TYPES.button.cooldown);
    assert.equal(world.food.length - before, 24, 'normal simulation time recharges the prop');
  } finally {
    unsubscribe();
  }
}

console.log('All 11 props have verified effects; Sticky affects real travel and Food output/cooldown are accurate.');
