import test from 'node:test';
import assert from 'node:assert/strict';

// Pretend devices: how long a frame takes at each setting, and whether the picture ends up as good as it can be.
globalThis.matchMedia = () => ({ matches: false }); globalThis.screen = { width: 1440, height: 900 }; globalThis.devicePixelRatio = 2;
const { Pace } = await import('../src/game/pace.js');
const play = (cost, held, frames = 30000) => { const g = { set: { quality: 'auto', held }, keep() {}, ui: {}, stage: { gl: { getContext: () => ({ getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }), getParameter: () => 'Apple M1' }) }, quality() {}, size() {} } }, p = new Pace(g); p.size(1440, 800); let slow = 0; for (let i = 0; i < frames; i++) { const c = cost(p.level, p.k, i); if (c > 16.7) slow++; p.beat(c < 16.7 ? 16.7 : c < 33 ? 16.7 + (i % 3 ? 8 : 0) : 33.4); } return { p, g, slow }; };
test('a fast computer keeps the full picture', () => { const { p, slow } = play(() => 8); assert.equal(p.level + p.k, 'high1'); assert.equal(slow, 0); });
test('a slow device settles on a lighter picture and rarely tries a heavier one', () => { const { p, g, slow } = play((l) => ({ low: 7, medium: 12, high: 24 })[l]); assert.ok(p.level !== 'high' || slow < 1500); assert.ok(slow < 30000 * 0.05, 'slow frames ' + slow); assert.ok(Number.isInteger(g.set.held)); });
test('one busy moment does not leave the picture blurry for good', () => { const { p } = play((l, k, i) => (i > 2000 && i < 4000 ? 40 : 9)); assert.equal(p.level + p.k, 'high1'); });
test('a poor last visit is not held against a good computer', () => { const { p } = play(() => 8, 0, 1); assert.equal(p.level, 'medium'); assert.equal(play(() => 8, 0).p.level, 'high'); });
