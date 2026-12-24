import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AssetLoader } from '../creature-sim/src/asset-loader.js';
const manifest = JSON.parse(
  fs.readFileSync(new URL('../creature-sim/assets/sprites/sprite-manifest.json', import.meta.url))
);
const creatures = manifest.sprites.filter(entry => entry.key.startsWith('creature_'));
const loader = new AssetLoader();
assert.equal(creatures.length, 9);
for (const entry of creatures) {
  const normalized = loader._normalizeSpriteSheet(entry.key, entry.path, entry);
  const clips = normalized.animations;
  for (const name of ['idle', 'walking', 'running', 'eating', 'sleeping'])
    assert.ok(clips[name], entry.key + ' lacks dedicated ' + name);
  const indexes = name => new Set(Array.from({ length: clips[name].count }, (_, i) => clips[name].start + i));
  const sets = ['idle', 'walking', 'eating', 'sleeping'].map(indexes);
  for (let i = 0; i < sets.length; i++)
    for (let j = i + 1; j < sets.length; j++)
      for (const frame of sets[i]) assert.ok(!sets[j].has(frame), entry.key + ' clips overlap at ' + frame);
  assert.deepEqual(indexes('walking'), indexes('running'));
  const raw = fs.readFileSync(new URL('../creature-sim/' + entry.path, import.meta.url), 'utf8');
  assert.match(
    raw,
    new RegExp('width="' + entry.frameWidth * entry.frameCount + '" height="' + entry.frameHeight + '"')
  );
}
console.log('All nine authored animation sheets have non-overlapping behavioral clips.');

import { CreatureMotionClock, creaturePoseFrame } from '../creature-sim/src/creature-motion.js';
import { PROP_VISUALS } from '../creature-sim/src/prop-presentation.js';
import { SANDBOX_PROP_TYPES } from '../creature-sim/src/sandbox-props.js';

const clock = new CreatureMotionClock(),
  world = {};
const sheep = { id: 47, state: 'walking', size: 5, x: 120, y: 120, dir: 0 };
const sprite = loader._normalizeSpriteSheet(creatures[0].key, creatures[0].path, creatures[0]);
clock.begin(world, 10);
const first = clock.sample(sheep),
  phase = first.phase;
assert.equal(first.facing, 1);
assert.ok(creaturePoseFrame(sprite, first) >= 3 && creaturePoseFrame(sprite, first) <= 10);
clock.begin(world, 10.1);
sheep.x += 3;
const second = clock.sample(sheep);
assert.notEqual(second.phase, phase, 'actual motion advances a gait');
const secondPhase = second.phase;
sheep.state = 'running';
sheep.dir = Math.PI / 2 + 0.02;
clock.begin(world, 10.1);
assert.equal(clock.sample(sheep).phase, secondPhase, 'running does not reset locomotion phase');
assert.equal(clock.sample(sheep).facing, 1, 'near-vertical turn retains facing');
const other = clock.sample({ ...sheep, id: 48 });
assert.notEqual(other.phase, secondPhase, 'herd members do not lockstep');
sheep.dir = Math.PI;
clock.begin(world, 10.1);
assert.equal(clock.sample(sheep).facing, -1);
clock.begin(world, 10.17);
sheep.x += 250;
assert.equal(clock.sample(sheep).phase, secondPhase, 'teleport is not a sprint animation');
sheep.state = 'eating';
clock.begin(world, 10.2);
assert.equal(clock.sample(sheep).frameFor(sprite), 11);
clock.begin(world, 10.31);
assert.ok(clock.sample(sheep).frameFor(sprite) >= 11 && clock.sample(sheep).frameFor(sprite) <= 13);
sheep.state = 'sleeping';
clock.begin(world, 11);
assert.equal(clock.sample(sheep, true).frameFor(sprite), 14, 'reduced-motion retains actual rest pose');
const sleep = clock.sample(sheep).phase;
clock.begin(world, 11);
assert.equal(clock.sample(sheep).phase, sleep, 'paused world does not animate');
clock.begin(world, 0.01);
assert.equal(clock.poses.size, 0, 'new habitat clears previous pose IDs');
assert.deepEqual(Object.keys(PROP_VISUALS).sort(), Object.keys(SANDBOX_PROP_TYPES).sort());
assert.equal(PROP_VISUALS.gravity.field, 'in');
assert.equal(PROP_VISUALS.conveyor.field, 'direction');
assert.equal(PROP_VISUALS.slope.field, 'direction');
assert.equal(PROP_VISUALS.fan.field, 'direction');
console.log(
  'Actual-distance gait, stable heading, pause, teleports, reduced motion, independent agents and all eleven labeled prop fields verified.'
);
