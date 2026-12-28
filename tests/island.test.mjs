import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Island } from '../src/render/island.js';
import { Land } from '../src/sim/land.js';

test('sculpting and loading rebuild both the ground and grass visibility maps', () => {
  const island = new Island(new THREE.Scene()), land = new Land(4243);
  const eye = new THREE.Vector3(0, 8, 0);
  const view = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().makeOrthographic(-1, 1, 10, 2, -1, 1)
  );
  function inspect(snap = false) {
    island.sync(land, 0, snap);
    island.view(eye, view, land);
    return [island.ground.geometry.instanceCount, island.grass.geometry.instanceCount];
  }
  land.h.fill(-1);
  assert.deepEqual(inspect(), [0, 0]);
  land.shape(0, 0, 6, 8);
  const [tiles, patches] = inspect();
  assert.equal(tiles, 4, 'the new peak crosses four tile corners');
  assert.ok(patches > 0);
  land.h.fill(-1);
  assert.deepEqual(inspect(true), [0, 0], 'a fresh world can share the last version number');
});

test('submerged patches skip grass even in ankle-deep water at either detail level', () => {
  const island = new Island(new THREE.Scene()), land = new Land(4243);
  land.h.fill(-0.05);
  island.sync(land, 0, true);
  for (const level of [45, 100]) {
    island.setGrass(level);
    island.view(new THREE.Vector3(0, 3, 0), new THREE.Frustum(), land);
    assert.equal(island.grass.geometry.instanceCount, 0);
  }
});
