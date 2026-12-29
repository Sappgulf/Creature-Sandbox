import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.js';
import { pack, unpack } from '../src/sim/save.js';
import { Island } from '../src/render/island.js';
import { careProjects, stationRows } from '../src/sim/care.js';
import { indexItems } from '../src/sim/items.js';

function garden() {
  const w = new World({ seed: 4243, bare: true, families: [['meadow', 1, [0, 0]]] });
  w.land.h.fill(1);
  w.socialPlay = true;
  const [c] = w.creatures;
  Object.assign(c, { x: 0, z: 0, age: 80, energy: 0.9, h: 0, sleepy: 0 });
  w.index();
  const place = (action, x = 0, z = 0, move) => w.use('item', x, z, { action, move });
  return { w, c, place };
}

test('both fence axes snap, block movement and reopen after loading', () => {
  for (const vertical of [true, false]) {
    const { w, c, place } = garden();
    const x = vertical ? 0 : 1.5, z = vertical ? 1.5 : 0;
    assert.ok(place(vertical ? 'fenceZ' : 'fence', x + 0.4, z - 0.6).ok);
    const [rail] = w.props;
    assert.deepEqual([rail.x, rail.z], [x, z]);
    const axis = vertical ? 'x' : 'z';
    Object.assign(c, { x, z, h: vertical ? Math.PI / 2 : 0, v: 4, [axis]: -0.25 });
    w.go(c, 'trot', { x, z, [axis]: 4 });
    for (let i = 0; i < 12; i++) w.act(c, true, 1);
    assert.ok(c[axis] < 0);
    assert.ok(place('gate', x, z).ok);
    const copy = unpack(pack(w));
    assert.equal(copy.yard.fence.length, 0);
    for (let i = 0; i < 6; i++) w.act(c, true, 1);
    assert.ok(c[axis] > 0);
    assert.ok(copy.use('item', x, z, { action: 'gate' }).ok);
    assert.equal(copy.yard.fence.length, 1);
  }
});

test('the bed fits on a rug inside the cottage and sleepers get shelter warmth', () => {
  const { w, c, place } = garden();
  for (const k of ['cottage', 'rug', 'bed']) assert.ok(place(k).ok);
  c.sleepy = 0.95;
  w.decide(c, true);
  assert.equal(c.act, 'sleep');
  w.act(c, true, 1);
  assert.equal(c.huddle, 1.8);
  w.step();
  assert.ok(c.sleepy < 0.944);
  assert.ok(place('remove').ok);
  assert.equal(w.yard.bed.length, 0);
  assert.equal(w.yard.cottage.length, 1);
});

test('fruit bowl serves food, saves portions, refills and stops feeding after moving', () => {
  const { w, c, place } = garden();
  c.energy = 0.3;
  place('bowl', 0, 1);
  w.decide(c, true);
  w.act(c, true, 1);
  assert.ok(c.energy > 0.3 && w.props[0].food < 1);
  assert.equal(unpack(pack(w)).yard.bowl[0].food, w.props[0].food);
  assert.ok(place('bowl', 0, 1).filled);
  assert.equal(w.props[0].food, 1);
  const { move } = place('move', 0, 1);
  place('move', 0, 6, move);
  w.act(c, true, 1);
  assert.equal(w.props[0].food, 1);
});

test('pets nudge a ball and stop when it is removed', () => {
  const { w, c, place } = garden();
  place('ball', 0, 0.75);
  w.decide(c, true);
  w.act(c, true, 1);
  assert.equal(c.act, 'play');
  assert.ok(w.props[0].z > 0.75);
  place('remove', 0, 1);
  w.act(c, true, 1);
  assert.equal(c.act, 'rest');
});

test('visibility reuse invalidates for movement, turns, edits and quality switches', () => {
  const { w } = garden(), island = new Island(new THREE.Scene());
  const eye = new THREE.Vector3(0, 6, 3), fr = new THREE.Frustum();
  island.sync(w.land, 0, true);
  const uploads = () => { island.view(eye, fr, w.land); return island.tiles.version; };
  const first = uploads();
  assert.equal(uploads(), first);
  eye.x++;
  assert.equal(uploads(), first + 1);
  fr.planes[0].constant++;
  assert.equal(uploads(), first + 2);
  w.land.shape(0, 0, 4, 1);
  island.sync(w.land, 0);
  assert.equal(uploads(), first + 3);
  island.setGrass(45);
  assert.equal(uploads(), first + 4);
});

test('a hungry grazer finds fruit through an offset gate', () => {
  const { w, c, place } = garden();
  Object.assign(c, { x: 1.5, z: -2, energy: 0.35, h: 0.8 });
  for (const x of [-1.5, 1.5, 4.5]) place('fence', x, 0);
  place('bowl', 1.5, 2);
  w.decide(c, true);
  assert.notEqual(c.goal?.z, 2);
  place('gate', 4.5, 0);
  w.decide(c, true);
  assert.equal(c.goal.x, 4.5);
  for (let i = 0; i < 110 && !c.fed.bush; i++) w.step();
  assert.ok(c.fed.bush > 0 && c.z > 0);
});

test('a flooded fence stops blocking until the ground is raised again', () => {
  const { w, place } = garden();
  place('fence', 1.5, 0);
  for (let i = 0; i < 4; i++) w.use('dig', 1.5, 0);
  assert.equal(w.yard.fence.length, 0);
  assert.equal(unpack(pack(w)).yard.fence.length, 0);
  for (let i = 0; i < 5; i++) w.use('raise', 1.5, 0);
  assert.equal(w.yard.fence.length, 1);
});

test('ball play cooldown survives save and reload', () => {
  const { w, c, place } = garden();
  place('ball', 0, 0.75);
  w.decide(c, true);
  const copy = unpack(pack(w));
  const pet = copy.creatures[0];
  copy.decide(pet, true);
  assert.notEqual(pet.act, 'play');
});

test('moving the ball far away ends the current game', () => {
  const { w, c, place } = garden();
  place('ball', 0, 0.75);
  w.decide(c, true);
  place('move', 20, 0, place('move', 0, 0.75).move);
  w.act(c, true, 1);
  assert.equal(c.act, 'rest');
});

test('a hungry animal finds a bowl through two staggered open gates and loses the route when closed', () => {
  const { w, c, place } = garden();
  Object.assign(c, { x: 1.5, z: -3.5, px: 1.5, pz: -3.5, energy: 0.45, h: 0, cool: 100 });
  for (const z of [0, 3]) for (const x of [-4.5, -1.5, 1.5, 4.5, 7.5]) assert.ok(place('fence', x, z).ok);
  assert.ok(place('gate', 1.5, 0).ok);
  assert.ok(place('gate', 4.5, 3).ok);
  assert.ok(place('bowl', 2.5, 5).ok);
  w.decide(c, true);
  assert.equal(c.why, 'going through the gate for fruit');
  assert.equal(c.goal.x, 1.5);
  assert.ok(place('gate', 4.5, 3).ok);
  w.decide(c, true);
  assert.notEqual(c.why, 'going through the gate for fruit');
  assert.ok(place('gate', 4.5, 3).ok);
  w.decide(c, true);
  const crossed = [];
  for (let i = 0; i < 220 && !c.fed.bush; i++) {
    const z = c.z;
    w.step();
    if (z < 0 && c.z >= 0 || z < 3 && c.z >= 3) crossed.push(c.x);
  }
  assert.ok(c.fed.bush > 0, `pet never reached food, ended at ${c.x},${c.z} (${c.why})`);
  assert.equal(crossed.length, 2);
  assert.ok(Math.abs(crossed[0] - 1.5) < 1.35 && Math.abs(crossed[1] - 4.5) < 1.35);
});

test('care projects count real use, distinct pets, and survive a v3 save', () => {
  const { w, c, place } = garden();
  assert.ok(place('bowl', 0, 0.75).ok);
  assert.equal(careProjects(w)[0].count, 0, 'placing a bowl does not count as feeding');
  c.energy = 0.4; w.decide(c, true);
  w.act(c, true, 1); w.act(c, true, 1);
  assert.equal(careProjects(w)[0].count, 1);
  place('remove', 0, 0.75);
  assert.ok(place('bed', 0, 0).ok);
  c.sleepy = 0.98; c.energy = 0.99; w.decide(c, true); w.act(c, true, 1);
  assert.equal(careProjects(w)[1].count, 1);
  place('remove', 0, 0);
  assert.ok(place('ball', 0, 0.75).ok);
  c.sleepy = 0; c.act = 'idle'; w.decide(c, true); w.act(c, true, 1);
  assert.equal(careProjects(w)[2].count, 1);
  const save = pack(w), reload = unpack(save);
  assert.deepEqual(careProjects(reload), careProjects(w));
  delete save.care; assert.equal(careProjects(unpack(save))[0].count, 0);
});

test('only genuine positive bites or nudge events record care progress', () => {
  const { w, c, place } = garden();
  assert.ok(place('bowl', 0, 0.75).ok);
  Object.assign(c, { energy: 0.4 });
  w.decide(c, true); w.props[0].food = 0;
  w.act(c, true, 1);
  assert.equal(careProjects(w)[0].count, 0);
  place('remove', 0, 0.75);
  place('ball', 0, 0.75);
  Object.assign(c, { energy: 0.99, sleepy: 0, act: 'idle' });
  w.decide(c, true); c.at = 1;
  w.act(c, true, 1); assert.equal(careProjects(w)[2].count, 0);
});

test('station summary uses current portions, open status and flooding', () => {
  const { w, place } = garden();
  assert.ok(place('bowl', 0, 0).ok);
  w.props[0].food = 0.02;
  assert.equal(stationRows(w)[0].status, '2% full');
  assert.ok(place('bowl', 0, 0).ok);
  assert.equal(stationRows(w)[0].status, 'Full');
  w.land.h.fill(-1); assert.equal(stationRows(w)[0].status, 'Flooded');
});

test('a shared table completes on five distinct animals, never repeated meals from one pet', () => {
  const w = new World({ seed: 4243, bare: true, families: [['meadow', 6, [0, 0]]] });
  w.land.h.fill(1); w.socialPlay = true;
  assert.ok(w.use('item', 0, 0.75, { action: 'bowl' }).ok);
  for (const [i, pet] of w.creatures.entries()) {
    Object.assign(pet, { x: 0, z: 0, h: 0, age: 80, energy: 0.4, sleepy: 0, cold: 0, hot: 0 });
    w.index(); w.go(pet, 'eat', { bowl: w.props[0] });
    for (let k = 0; k < 2; k++) w.act(pet, true, 1);
    assert.equal(careProjects(w)[0].count, Math.min(5, i + 1));
  }
  assert.deepEqual(careProjects(unpack(pack(w))), careProjects(w));
});

test('functional climate refuges help actual animals and cannot stack or remain active underwater', () => {
  const { w, c, place } = garden();
  const ambient = w.temp(0, 0);
  assert.ok(place('sunstone', 0, 0).ok);
  const warm = w.temp(0, 0); assert.ok(warm - ambient > 0.25);
  assert.ok(place('sunstone', 0.9, 0).ok); assert.equal(w.temp(0, 0), warm);
  assert.ok(place('shade', 6, 0).ok); assert.ok(w.temp(6, 0) < w.ambient(6, 0) - 0.25);
  const copy = unpack(pack(w)); assert.equal(copy.temp(0, 0), warm);
  w.land.shape(0, 0, 3, -3); w.yard = indexItems(w.props, w.land);
  assert.equal(w.temp(0, 0), w.ambient(0, 0));
});

test('temperature-stressed grazers seek and reach a placed refuge and record actual relief', () => {
  const { w, c, place } = garden();
  w.land.warp.fill(0.75); w.weather = { kind: 'heat', k: 1, left: 200 };
  Object.assign(c, { x: -4, z: 0, px: -4, pz: 0, energy: 0.9, sleepy: 0, cool: 100, hot: 0.9, h: Math.PI / 2 });
  assert.ok(place('shade', 0, 0).ok);
  w.decide(c, true);
  assert.equal(c.why, 'seeking the shade canopy');
  const before = w.comfort(c, w.temp(c.x, c.z))[1];
  for (let i = 0; i < 100 && !careProjects(w)[3].count; i++) w.step();
  assert.ok(careProjects(w)[3].count > 0, c.why);
  assert.ok(w.comfort(c, w.temp(c.x, c.z))[1] < before);
});

test('an animal seeking warmth finds the stone but abandons the plan if moved', () => {
  const { w, c, place } = garden();
  w.land.warp.fill(-0.75); w.weather = { kind: 'snow', k: 1, left: 200 };
  Object.assign(c, { x: -4, z: 0, px: -4, pz: 0, energy: 0.9, sleepy: 0, cold: 0.8, hot: 0, h: Math.PI / 2 });
  assert.ok(place('sunstone', 0, 0).ok);
  w.decide(c, true); assert.equal(c.why, 'seeking the warming stone');
  const id = place('move', 0, 0).move;
  assert.ok(place('move', 20, 0, id).ok);
  w.act(c, true, 1); assert.equal(c.goal, null); assert.equal(c.act, 'idle');
});
