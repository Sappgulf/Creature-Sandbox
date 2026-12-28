import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { Stage } from '../src/render/stage.js';
import { Rig } from '../src/render/rig.js';
import { build } from '../src/art/body.js';
import { Wonders } from '../src/render/wonders.js';

function pair() {
  const w = new World({ seed: 4243, families: [['meadow', 2]] });
  w.socialPlay = true;
  const [a, b] = w.creatures;
  for (const c of [a, b]) Object.assign(c, { x: c === a ? 0 : 1, z: 0, age: 30, energy: 0.9 });
  w.index();
  w.go(a, 'play', { id: b.id });
  w.decide(b, false);
  return { w, a, b };
}

test('a youngster answers a play bow and stops when their partner is being petted', () => {
  const { w, a, b } = pair();
  assert.equal(b.act, 'play');
  assert.equal(b.goal.id, a.id);
  assert.ok(w.use('pet', a.x, a.z, { id: a.id }).ok);
  w.act(b, false, 0.5);
  assert.equal(a.act, 'nuzzle');
  assert.equal(b.act, 'idle');
  assert.equal(b.goal, null);
  assert.equal(b.next, 0);
});

test('a play bout ends with rest and cannot keep a hungry or unavailable partner', () => {
  const { w, a, b } = pair();
  a.at = 6;
  w.decide(a, false);
  assert.equal(a.act, 'rest');
  w.act(b, false, 0.5);
  assert.equal(b.act, 'idle');
  for (const change of [{ dying: 1 }, { held: true }, { energy: 0.2 }, { swim: true }, { x: 8 }]) {
    const { w, a, b } = pair();
    Object.assign(a, change);
    w.act(b, false, 0.5);
    assert.equal(b.goal, null);
  }
});

test('hidden bodies keep moving and resume posing for a shadow or a returning camera', () => {
  const { w, a } = pair();
  const s = Object.create(Stage.prototype), eye = new THREE.Vector3(0, 3, 7);
  Object.assign(s, { world: w, t: 1, focus: new THREE.Vector3(), v3: new THREE.Vector3(),
    cam: new THREE.PerspectiveCamera(40, 1, 0.1, 100), flora: { cast: 5 }, herd: { all: new Map() } });
  s.cam.position.copy(eye);
  s.cam.lookAt(0, 0, 0);
  s.planes();
  const b = { rig: new Rig(a.p, build(a.p, 0.1), 0, 0.2), cast: {} };
  const pose = () => s.pose(b, a, 1, 1 / 60, eye, 500);
  a.x = 32;
  const start = b.rig.t;
  pose();
  assert.equal(b.rig.t, start);
  assert.equal(b.rig.head[0], 32);
  s.focus.x = 32;
  pose();
  assert.ok(b.cast.visible && !b.seen && b.rig.t > start);
  a.x = 0;
  pose();
  assert.ok(b.seen && b.rig.head.every(Number.isFinite));
  assert.ok(Math.abs(b.rig.head[0]) < 2);
});

test('swimming wakes respect distance, cooldown and the per-burst budget', () => {
  const w = new World({ seed: 4243, families: [['reed', 12]] });
  const effects = Object.create(Wonders.prototype);
  Object.assign(effects, { w, parts: [], N: 420, wakeIn: 0 });
  w.land.h.fill(-1);
  for (const c of w.creatures) Object.assign(c, { x: 0, z: 0, swim: true, v: 1 });
  w.index();
  effects.waterLife(0.3, { x: 40, z: 0 }, 10, w.land);
  assert.equal(effects.parts.length, 0);
  effects.waterLife(0.3, { x: 0, z: 0 }, 10, w.land);
  effects.waterLife(0.01, { x: 0, z: 0 }, 10, w.land);
  assert.equal(effects.parts.length, 8);
  assert.ok(effects.parts.every(p => p.kind === 3 && p.s1 > p.s0));
});
