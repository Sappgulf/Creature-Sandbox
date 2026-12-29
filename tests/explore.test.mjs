import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { pack, unpack } from '../src/sim/save.js';
import { STEPS } from '../src/game/journey.js';
import { recordSight, sightProgress, atlasMarks, saveView, removeView, readExplore } from '../src/sim/explore.js';
import { Land, GN, GS, HALF, ZT, ZGRASS } from '../src/sim/land.js';
import { clamp, smooth } from '../src/core/math.js';

test('an actual sight is credited once across a saved journey and previous progress is not lost', () => {
  const w = new World({ seed: 4243, families: [] });
  const s = { sights: 0 }, mission = STEPS.find(s => s.id === 'sights');
  assert.ok(recordSight(w, 'ring')); assert.equal(sightProgress(w, s), 1);
  const restored = unpack(pack(w));
  assert.equal(recordSight(restored, 'ring'), false);
  assert.equal(sightProgress(restored, s), 1); assert.equal(mission.test(restored, s).win, false);
  assert.ok(recordSight(restored, 'arch')); assert.equal(sightProgress(restored, s), 2);
  assert.ok(recordSight(restored, 'nest')); assert.equal(sightProgress(restored, s), 3);
  assert.equal(mission.test(restored, s).win, true);
  const old = pack(w); delete old.explore;
  const oldWorld = unpack(old), oldProgress = { sights: 2 };
  recordSight(oldWorld, 'ring'); assert.equal(sightProgress(oldWorld, oldProgress), 2);
});

test('atlas uses the current seeded landmarks, reveals only locally discovered names, and records views', () => {
  const w = new World({ seed: 4243, families: [] });
  const a = atlasMarks(w), actual = w.marks;
  assert.equal(a.length, actual.length); assert.ok(a.every(m => !m.found));
  recordSight(w, a[0].id);
  assert.equal(atlasMarks(w)[0].found, true);
  for (let i = 0; i < 4; i++) assert.ok(saveView(w, { x: i, z: 8, dist: 9, yaw: 0.8, tilt: 0.45 }));
  assert.equal(saveView(w, { x: 1, z: 2, dist: 3, yaw: 0, tilt: 0 }), false);
  const copy = unpack(pack(w));
  assert.deepEqual(copy.views, w.views); assert.deepEqual(atlasMarks(copy), atlasMarks(w));
  removeView(copy, copy.views[0].id); assert.ok(saveView(copy, { x: 3, z: -4, dist: 12, yaw: 1, tilt: 0.5 }));
  assert.equal(new Set(copy.views.map(p => p.id)).size, 4);
  assert.deepEqual(readExplore({ seen: ['ring', 'ring', 'constructor', 'unknown'], views: [{ id: 1, x: 0, z: 0, dist: -9 }] }).seen, { ring: 1 });
});

test('cell lookup fast path exactly matches old elevation, wetness, and biome formulas after terrain edits', () => {
  for (const seed of [4243, 63]) {
    const L = new Land(seed, { wide: true });
    for (let i = 0; i < 4; i++) {
      L.shape(i * 2 - 3, 2, 4.2, i % 2 ? -0.62 : 0.55);
      for (let k = 0; k < GN * GN; k++) {
        L.wet[k] = (k % 9) / 8; L.bare[k] = (k % 11) / 10; L.warp[k] = 0.03;
        const x = (k % GN) * GS - HALF + 1, z = Math.floor(k / GN) * GS - HALF + 1, h = L.height(x, z);
        let t = 0, s = 0; for (let q = 0; q < 5; q++) { t += L.zone[k * 5 + q] * ZT[q]; s += L.zone[k * 5 + q] * ZGRASS[q]; }
        const cap = h < 0.16 || h > 7.5 ? 0 : clamp(s * (0.45 + 0.75 * L.wet[k]) * smooth(0.1, 0.34, h) * (1 - 0.5 * smooth(4.5, 7.5, h)), 0, 1) * (1 - L.bare[k]);
        assert.equal(L.baseT(k), t - Math.max(0, h - 2.2) * 0.05 + L.warp[k]); assert.equal(L.cap(k), cap);
      }
    }
  }
});

test('a landmark requires a continuous visible visit, not looking away or opening a modal between glimpses', async () => {
  const { Sights } = await import('../src/game/sights.js');
  const w = new World({ seed: 4243, families: [] }), pin = w.marks[0], found = [];
  let projected = [100, 100, 0];
  const g = { mode: 'open', w, set: {}, ui: { modal: null }, stage: {
    cam: {}, focus: { x: pin.x, z: pin.z }, dist: 12, w: 320, h: 568, t: 0, q: { bits: 1 }, screen: () => projected
  } };
  const s = Object.create(Sights.prototype); Object.assign(s, { g, wo: { tick() {}, now: {} }, pins: [pin], hold: {}, find: id => found.push(id) });
  s.tick(0.5, 1); projected = [-60, 100, 0]; s.tick(0.4, 1);
  assert.deepEqual(found, []);
  projected = [100, 100, 0]; s.tick(0.5, 1); g.ui.modal = 'Island Atlas';s.tick(0.5, 0);
  assert.deepEqual(found, []); g.ui.modal = null; s.tick(0.5, 1); s.tick(0.4, 1);
  assert.deepEqual(found, [pin.k]);
});
