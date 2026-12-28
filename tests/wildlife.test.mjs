import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { build, frame } from '../src/art/body.js';
import { Stage } from '../src/render/stage.js';
import { Rig } from '../src/render/rig.js';
import { Scenery } from '../src/render/scenery.js';
import { Wonders } from '../src/render/wonders.js';
import { MOOD, temperament } from '../src/ui/words.js';

function neighbors() {
  const w = new World({ seed: 4243, families: [['meadow', 2]] });
  w.socialPlay = true;
  const [a, b] = w.creatures;
  for (const c of [a, b]) Object.assign(c, { x: c === a ? 0 : 1, z: 0, energy: 0.89, cool: 15 });
  w.index();
  return { w, a, b };
}

test('open island adults greet by name, make room for their noses and take a break', () => {
  const { w, a, b } = neighbors();
  w.decide(a, true);
  assert.equal(MOOD(a), 'Greeting ' + b.name);
  assert.equal(MOOD(b), 'Greeting ' + a.name);
  assert.equal(temperament(a.p), 'Steady and outgoing');
  for (let i = 0; i < 12; i++) w.step();
  assert.equal(a.act, 'greet');
  const nose = c => c.p.scale * frame(c.p).tip[2];
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > nose(a) + nose(b));
  for (let i = 0; i < 28; i++) w.step();
  assert.notEqual(a.act, 'greet');
  assert.notEqual(b.act, 'greet');
  w.go(a, 'idle', null);
  w.go(b, 'idle', null);
  for (let i = 0; i < 16; i++) assert.equal(w.greet(a), false);
});

test('shy adults reserve greetings for family and guided worlds keep their original decisions', () => {
  const { w, a, b } = neighbors();
  a.p.nerve = 0.2;
  b.line++;
  for (let i = 0; i < 16; i++) assert.equal(w.greet(a), false);
  b.line = a.line;
  for (let i = 0; i < 16 && a.act !== 'greet'; i++) w.greet(a);
  assert.equal(a.act, 'greet');
  const guided = neighbors();
  guided.w.socialPlay = false;
  guided.w.decide(guided.a, true);
  assert.notEqual(guided.a.act, 'greet');
  assert.notEqual(guided.b.act, 'greet');
});

test('a greeting releases the partner immediately when care or danger intervenes', () => {
  for (const change of [{ dying: 1 }, { fear: 1 }, { energy: 0.3 }, { held: true }, { swim: true }, { hot: 0.5 }, null]) {
    const { w, a, b } = neighbors();
    w.decide(a, true);
    assert.equal(b.act, 'greet');
    if (change) Object.assign(a, change);
    else assert.ok(w.use('pet', a.x, a.z, { id: a.id }).ok);
    w.act(b, true, 1);
    assert.equal(b.act, 'idle');
    assert.equal(b.goal, null);
    assert.equal(b.next, 0);
  }
});

test('curiosity turns an idle head toward a discovery without changing the animal’s plans', () => {
  const { w, a } = neighbors();
  a.h = a.ph = 0;
  const s = Object.create(Stage.prototype);
  Object.assign(s, { world: w, t: 1, focus: new THREE.Vector3(), v3: new THREE.Vector3(),
    cam: new THREE.PerspectiveCamera(40, 1, 0.1, 100), flora: { cast: 5 }, herd: { all: new Map() } });
  s.cam.position.set(0, 3, 7);
  s.cam.lookAt(0, 0, 0);
  s.planes();
  const b = { rig: new Rig(a.p, build(a.p, 0.1), 0, 0.2), cast: {} };
  const pose = () => s.pose(b, a, 1, 1 / 60, s.cam.position, 500);
  const seed = w.rng.s;
  s.notice({ x: 1, y: 1, z: 2, visible: true });
  pose();
  assert.ok(b.rig.g.headY > 0 && b.rig.g.earP > 0);
  assert.equal(a.act, 'idle');
  assert.equal(a.goal, null);
  assert.equal(w.rng.s, seed);
  s.t += 3;
  pose();
  assert.ok(b.rig.g.earP <= 0);
});

test('small wildlife use their habitats, share shadow transforms and reuse batches across resets', () => {
  const w = new World({ seed: 4243 }), scene = new THREE.Scene(), shadow = new THREE.Scene();
  const effects = new Wonders(scene, shadow), cam = new THREE.PerspectiveCamera();
  const seed = w.rng.s;
  effects.reset(w);
  // The whale has its own mesh created on the first tick.
  const batches = () => [...scene.children, ...shadow.children].filter(m => m.isInstancedMesh).map(m => m.id);
  const initial = batches();
  for (const [k, zone] of [['squirrel', 0], ['turtle', 4]]) {
    const q = effects.small.find(a => a.k === k);
    assert.ok(q);
    assert.equal(w.land.zoneOf(q.x, q.z), zone);
    if (k === 'turtle') assert.ok(Math.abs(w.land.height(q.x, q.z)) < 0.3);
    const { m, c } = q.group, full = m.geometry.index.count;
    const tick = (dist, light) => effects.tick(1 / 60, 1, cam, q, dist, 5, false, light);
    tick(10, true);
    assert.ok(m.count > 0 && m.count === c.count);
    assert.equal(m.instanceMatrix, c.instanceMatrix);
    assert.ok(m.geometry.index.count < full);
    assert.equal(m.count, effects.small.filter(a => a.k === k && a.visible).length);
    tick(80, false);
    assert.equal(m.geometry.index.count, full);
    assert.ok(!m.visible && !c.visible && !q.visible);
  }
  effects.reset(w, true);
  assert.deepEqual(batches(), initial);
  assert.equal(w.rng.s, seed);
});

test('off-camera props keep casting shadows and refresh after a turn, pan or resize', () => {
  const w = new World({ seed: 4243 }), s = new Scenery(new THREE.Scene(), new THREE.Scene(), { sheet: 32 });
  const cam = new THREE.PerspectiveCamera(32, 1.6, 0.25, 900), fr = new THREE.Frustum();
  const focus = new THREE.Vector3(0, 3, -4);
  cam.position.set(0, 3, 0);
  const view = () => {
    cam.updateMatrixWorld();
    return fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  };
  s.sync(w, 0, focus, 12, cam.position, 1, true, view());
  const pebble = s.sets.pebble;
  const { n, m } = pebble;
  for (const z of [-10, 14]) s.put('pebble', 0, 3, z, 0, 1, 1, 0.5, 0);
  assert.equal(pebble.n, n + 1);
  assert.equal(pebble.m, m + 2);
  cam.position.x = 1;
  assert.equal(s.needsView(cam.position, view()), false);
  cam.position.x = 3;
  assert.equal(s.needsView(cam.position, view()), true);
  cam.position.x = 0;
  cam.rotation.y = Math.PI;
  assert.equal(s.needsView(cam.position, view()), true);
  cam.rotation.y = 0;
  cam.aspect = 0.48;
  cam.updateProjectionMatrix();
  assert.equal(s.needsView(cam.position, view()), true);
});

test('cattails follow the waterline after terrain edits and flowers stay on land', () => {
  const w = new World({ seed: 4243 }), s = new Scenery(new THREE.Scene(), new THREE.Scene(), { sheet: 32 });
  s.scatter(w);
  const rush = s.bits.find(([k]) => k === 'rush');
  const lupine = s.bits.find(([k]) => k === 'lupine');
  assert.ok(rush && lupine);
  const eye = new THREE.Vector3(0, 3, 0), focus = new THREE.Vector3();
  s.bits = [rush, lupine].map(([k]) => [k, 0, 0, 0, 1, 0.5]);
  for (const [height, reeds, flowers] of [[0, 1, 0], [1, 0, 1], [-1, 0, 0]]) {
    w.land.h.fill(height);
    s.sync(w, 0, focus, 8, eye);
    assert.equal(s.sets.rush.g.instanceCount, reeds);
    assert.equal(s.sets.lupine.g.instanceCount, flowers);
  }
});
