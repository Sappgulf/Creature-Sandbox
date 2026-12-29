import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { Stage } from '../src/render/stage.js';
import { Rig } from '../src/render/rig.js';
import { B, build } from '../src/art/body.js';
import { poseData } from '../src/render/skin.js';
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

test('the idle listening motion reaches the ear bones', () => {
  const { creatures: [c] } = new World({ seed: 4243, families: [['meadow', 1]] });
  const rig = new Rig(c.p, build(c.p, 0.1), 0, 0.2);
  const s = { x: 0, y: 0, z: 0, h: 0, speed: 0, grow: 1, act: 'idle' };
  rig.update(1 / 60, s);
  const ear = rig.loc[B.earL][3];
  rig.update(0.2, s);
  assert.notEqual(rig.loc[B.earL][3], ear);
});

test('a fruit bowl lifts the rendered muzzle above the grazing pose as the animal grows', () => {
  const w = new World({ seed: 4243, families: [['meadow', 1], ['stilt', 1], ['frost', 1], ['reed', 1]] });
  for (const c of w.creatures) {
    const mesh = build(c.p, 0.1);
    for (const grow of [0, 0.45, 1]) {
      const muzzleHeight = bowlHeight => {
        const r = new Rig(c.p, mesh, 0, 0.2);
        const state = { x: 0, y: 0, z: 0, h: 0, speed: 0, grow, act: 'eat', bowlHeight };
        for (let i = 0; i < 90; i++) r.update(1 / 60, state);
        const j = B.head * 12 + 4;
        return mesh.frame.tip.reduce((v, x, i) => v + x * poseData[j + i], poseData[j + 3]);
      };
      assert.ok(muzzleHeight(0.38) > muzzleHeight(undefined) + 0.12);
    }
  }
});

test('four paws stay continuous through the walk-to-run threshold', () => {
  const { creatures: [c] } = new World({ seed: 4243, families: [['stilt', 1]] });
  const mesh = build(c.p, 0.1);
  function paws(speed, phase) {
    const r = new Rig(c.p, mesh, 0, 0.2);
    r.phase = phase; r.spd = speed;
    r.update(1 / 60, { x: 0, y: 0, z: 0, h: 0.34, speed: speed * c.p.scale, act: 'trot', grow: 1 });
    // Read the same skin matrices and rest points that place the paws on screen.
    return [B.fl3, B.fr3, B.bl3, B.br3].map((bone, i) => {
      const xyz = mesh.frame.legs[i].foot;
      return [0, 4, 8].map(offset => {
        const k = bone * 12 + offset;
        return poseData[k] * xyz[0] + poseData[k + 1] * xyz[1] + poseData[k + 2] * xyz[2] + poseData[k + 3];
      });
    });
  }
  let worst = 0;
  for (let i = 0; i < 32; i++) {
    const a = paws(2.6499, i / 32), b = paws(2.6501, i / 32);
    for (let leg = 0; leg < 4; leg++) worst = Math.max(worst, Math.hypot(...a[leg].map((n, axis) => n - b[leg][axis])));
  }
  assert.ok(worst < 0.002, `a near-zero speed change moved a paw by ${worst} world units`);
});

test('a selected animal tracks its ball, then returns its attention after play', () => {
  const { w, a } = pair();
  Object.assign(a, { x: 0, z: 0, px: 0, pz: 0, h: 0, ph: 0, goal: { ball: { x: 0.8, z: 1 } }, act: 'play' });
  const stage = Object.create(Stage.prototype), eye = new THREE.Vector3(-2, 3, 7);
  Object.assign(stage, { world: w, t: 1, sel: a.id, focus: new THREE.Vector3(), v3: new THREE.Vector3(),
    cam: new THREE.PerspectiveCamera(40, 1, 0.1, 100), flora: { cast: 5 }, herd: { all: new Map() } });
  stage.cam.position.copy(eye); stage.cam.lookAt(0, 0, 0); stage.planes();
  const body = { rig: new Rig(a.p, build(a.p, 0.1), 0, 0.2), cast: {} };
  const pose = () => { stage.pose(body, a, 1, 1 / 60, eye, 500); return body.rig.g.headY; };
  assert.ok(pose() > 0, 'the pet turns toward the ball on its right, not the viewer on its left');
  a.goal.ball.x = -0.8;
  assert.ok(pose() < 0, 'it follows the ball when it moves left');
  a.act = 'idle'; a.goal = null; eye.x = 2;
  assert.ok(pose() > 0, 'it can look at the viewer again after play ends');
});

test('pose texture sends only changed rows in small scenes, unions pending rows, and batches crowds', async () => {
  const { markPoseRow, flushPoseRows, poseTex, ROW, MAXC } = await import('../src/render/skin.js');
  // First upload must initialize the complete texture.
  markPoseRow(3); assert.equal(flushPoseRows(), ROW * MAXC * 16);
  poseTex.onUpdate(); const version = poseTex.version;
  assert.equal(flushPoseRows(), 0); assert.equal(poseTex.version, version);
  markPoseRow(7); markPoseRow(7); assert.equal(flushPoseRows(), ROW * 16);
  markPoseRow(94); assert.equal(flushPoseRows(), ROW * 2 * 16);
  assert.deepEqual(poseTex.updateRanges.map(r => [r.start, r.count]), [[7 * ROW * 4, ROW * 4], [94 * ROW * 4, ROW * 4]]);
  poseTex.onUpdate(); poseTex.clearUpdateRanges();
  for (let i = 0; i < 20; i++) markPoseRow(i);
  assert.equal(flushPoseRows(), ROW * MAXC * 16);
  assert.equal(poseTex.updateRanges.length, 0);
  poseTex.onUpdate();
});
