import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { pack, unpack } from '../src/sim/save.js';
import { Air } from '../src/render/air.js';
import { Island } from '../src/render/island.js';

test('wide shores grow the playable island while keeping the nest offshore and old saves intact', () => {
  for (const seed of [4243, 5000, 1234]) {
    const classic = new World({ seed }), wide = new World({ seed, land: { wide: true } });
    const dry = w => w.land.h.filter(h => h > 0).length;
    assert.ok(dry(wide) > dry(classic) * 1.3);
    const [x, z] = wide.land.islet;
    assert.ok(wide.land.height(x, z) > 0);
    for (let a = 0; a < 6.28; a += 0.1) {
      assert.ok(wide.land.height(x + 11 * Math.sin(a), z + 11 * Math.cos(a)) < 0);
    }
    for (const w of [classic, wide]) {
      w.land.shape(52, 3, 4, 2);
      const copy = unpack(pack(w));
      assert.deepEqual(copy.land.h, w.land.h);
      assert.deepEqual(copy.marks, w.marks);
    }
  }
});

function family() {
  const w = new World({ seed: 4243, families: [['meadow', 3]] });
  w.socialPlay = true;
  const [mom, dad, kid] = w.creatures;
  for (const [i, c] of w.creatures.entries()) Object.assign(c, { x: i - 1, z: 0, energy: 0.9, cool: 10 });
  Object.assign(kid, { age: 24, mom: mom.id, dad: dad.id });
  w.index();
  return { w, mom, dad, kid };
}

test('young accept grooming from either parent and release them when petted', () => {
  for (const held of [true, false]) {
    const { w, mom, dad, kid } = family();
    mom.held = held;
    const parent = held ? dad : mom;
    w.decide(kid, false);
    assert.equal(kid.act, 'snuggle');
    assert.equal(kid.goal.id, parent.id);
    assert.equal(parent.act, 'tend');
    assert.equal(parent.goal.id, kid.id);
    assert.ok(w.use('pet', kid.x, kid.z, { id: kid.id }).ok);
    w.act(parent, true, 1);
    assert.equal(parent.act, 'idle');
    assert.equal(kid.act, 'nuzzle');
  }
});

test('youngsters follow an available father and prioritize milk over grooming', () => {
  const { w, mom, dad, kid } = family();
  mom.held = true;
  dad.x = 8;
  w.decide(kid, false);
  assert.equal(kid.goal.id, dad.id);
  assert.equal(kid.act, 'trot');
  mom.held = false;
  kid.x = mom.x + 0.7;
  kid.energy = 0.33;
  w.decide(kid, false);
  assert.equal(kid.act, 'nurse');
});

test('weather scales with intensity and device budget and clears completely', () => {
  const w = new World({ seed: 4243 }), air = new Air(new THREE.Scene());
  w.weather = { kind: 'rain', k: 0.5 };
  air.set(w, 5, 0);
  const half = air.bits.geometry.instanceCount;
  w.weather.k = 1;
  air.set(w, 5, 0);
  const full = air.bits.geometry.instanceCount;
  assert.ok(half > 0 && full > half);
  air.density = 0.67;
  air.set(w, 5, 0);
  assert.ok(air.bits.geometry.instanceCount < full);
  w.weather.k = 0;
  air.set(w, 5, 0);
  assert.equal(air.bits.visible, false);
});

test('coarse grass has a smaller index buffer and follows terrain edits and quality changes', () => {
  const scene = new THREE.Scene(), island = new Island(scene), w = new World({ seed: 4243 });
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().makeOrthographic(-40, 40, 15, -3, -40, 40));
  for (const level of [45, 100]) {
    island.setGrass(level);
    w.land.h.fill(1);
    island.sync(w.land, 0, true);
    island.view(new THREE.Vector3(0, 6, 3), view, w.land);
    assert.ok(island.farGrass.geometry.index.count < island.grass.geometry.index.count);
    assert.ok(island.farGrass.geometry.instanceCount > 0);
    w.land.h.fill(-1);
    island.sync(w.land, 0, true);
    island.view(new THREE.Vector3(0, 6, 3), view, w.land);
    assert.equal(island.farGrass.geometry.instanceCount, 0);
  }
});

test('nearby Aster and Briar court, pass down both genomes and keep ancestry after loading', () => {
  const w = new World({ seed: 4243, land: { wide: true }, families: [['aster', 1], ['briar', 1]] });
  const [a, b] = w.creatures;
  Object.assign(a, { sex: 0, energy: 0.95, x: 0, z: 0, cool: 0 });
  Object.assign(b, { sex: 1, energy: 0.95, x: 1, z: 0, cool: 0 });
  w.index();
  assert.equal(w.mate(a), null);
  w.socialPlay = true;
  w.decide(a, true);
  assert.equal(a.act, 'court');
  for (let i = 0; i < 240 && !w.count.born; i++) w.step();
  const child = w.creatures.find(c => c.mom === a.id);
  assert.equal(child.dad, b.id);
  assert.notDeepEqual(child.g, a.g);
  assert.notDeepEqual(child.g, b.g);
  const saved = unpack(pack(w));
  assert.equal(saved.tree.get(child.id).kit, 'aster+briar');
  assert.ok(saved.tree.get(b.id).kids.includes(child.id));
});

test('decorations move, reject bad terrain, survive reload and leave natural scenery alone', () => {
  const w = new World({ seed: 4243 }), seed = w.rng.s;
  const place = (action, x, move) => w.use('prop', x, 0, { action, move });
  assert.ok(place('lantern', 0).ok);
  assert.equal(place('lily', 0).ok, false);
  const { move } = place('move', 0);
  assert.ok(move);
  assert.ok(place('move', 1, move).ok);
  assert.equal(w.props[0].x, 1);
  assert.equal(w.rng.s, seed);
  const copy = unpack(pack(w));
  assert.deepEqual(copy.props, w.props);
  assert.ok(copy.use('prop', 1, 0, { action: 'remove' }).ok);
  assert.equal(copy.props.length, 0);
  assert.equal(copy.trees.length, w.trees.length);
  const old = pack(w);
  delete old.props;
  assert.deepEqual(unpack(old).props, []);
});

test('new foods grow in the right places and actually feed grazers', () => {
  for (const kind of ['pumpkin', 'fall', 'reed']) {
    const w = new World({ seed: 4243, bare: true, families: [['reed', 1, [0, 0]]] });
    const [c] = w.creatures;
    Object.assign(c, { x: 0, z: 0, energy: 0.3 });
    w.land.h.fill(kind === 'reed' ? -0.2 : 1);
    w.land.grass.fill(0);
    assert.ok(w.use(kind, 0, 0).ok);
    const food = w.plants[0];
    assert.equal(food.age, kind === 'fall' ? 1 : 0);
    for (let i = 0; i < 145 && food.age < 1; i++) w.step();
    Object.assign(c, { x: 0, z: 0, energy: 0.3 });
    assert.ok(w.seekFood(c));
    assert.equal(c.goal.plant, food);
    const before = food.food;
    c.at = 1;
    w.act(c, true, 1);
    assert.ok(food.food < before && c.energy > 0.3);
  }
});
