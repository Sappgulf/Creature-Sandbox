import test from 'node:test';
import assert from 'node:assert/strict';
import { care } from '../src/ui/words.js';

test('the herd separates urgent needs from milder warnings and keeps combined needs visible', () => {
  assert.deepEqual(care({ energy: 0.4, hp: 0.4, hot: 0.1 }), { rank: 0, text: '' });
  assert.deepEqual(care({ energy: 0.15, hp: 1, cold: 0.45 }), { rank: 1, text: 'Hungry · Chilly' });
  assert.deepEqual(care({ energy: 0.12, hp: 0.3, hot: 0.6 }), { rank: 2, text: 'Starving · Weak · Too hot' });
  assert.equal(care({ energy: 1, hp: 1, cold: 0.5 }).rank, 2);
});
