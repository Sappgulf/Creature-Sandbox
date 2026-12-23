import assert from 'node:assert/strict';
import { createWatch, noteHungryVisit, watchSummary } from '../creature-sim/src/field-watch.js';
import { restoreFieldJournal, serializeFieldJournal } from '../creature-sim/src/field-journal-save.js';
import { fieldSampler } from '../creature-sim/src/renderer-config.js';
const w = createWatch({ kind: 'food', x: 100, y: 200, time: 10, subject: 9, token: 1 });
assert.equal(noteHungryVisit(w, { id: 1, x: 100, y: 200 }, 12), true);
assert.equal(noteHungryVisit(w, { id: 1, x: 100, y: 200 }, 12.01), false, 'repeated meal is one visitor');
assert.equal(noteHungryVisit(w, { id: 2, x: 100, y: 200 }, 12), true, 'two animals eating in the same tick both count');
assert.equal(noteHungryVisit(w, { id: 3, x: 900, y: 900 }, 12), false);
assert.equal(noteHungryVisit(w, { id: 3, x: 100, y: 200 }, 9), false);
assert.equal(noteHungryVisit(w, { id: 3, x: 100, y: 200 }, 56), false);
assert.equal(noteHungryVisit({ ...w, kind: 'refuge' }, { id: 3, x: 100, y: 200 }, 12), false);
assert.equal(watchSummary(w, 56).goalMet, true);
assert.equal(watchSummary(w, 56).remaining, 0);
const focus = { id: 9, x: 100, y: 200, needs: { stress: 22 } };
const r = createWatch({ kind: 'refuge', x: 100, y: 200, time: 50, subject: 9, startStress: 30 });
assert.match(watchSummary(r, 51, focus).detail, /inside/i);
assert.match(watchSummary(r, 51, { ...focus, x: 880 }).detail, /outside/i);
assert.match(watchSummary(r, 99, focus).detail, /ended/i);
assert.match(watchSummary(r, 51, null).detail, /not in view|no longer observed/i);
assert.equal(fieldSampler(1.2, 1, 'high'), 'low', 'prefiltered art at field scale gets linear interpolation');
assert.equal(fieldSampler(0.4, 1, 'high'), 'high', 'map magnification preserves preferred minification');
assert.equal(fieldSampler(0.4, 2, 'medium'), 'medium', 'borderline map stays in its original profile');
assert.equal(fieldSampler(NaN, 1, 'high'), 'high');
console.log(
  'Field watch: distinct real meals, both animals in one tick, boundary, expiry, refuge whereabouts, zoom-aware sampling.'
);

const savedJournal = JSON.parse(
  JSON.stringify(
    serializeFieldJournal({
      root: 9,
      focal: 2,
      candidate: 2,
      nextSupplyAt: 40,
      action: w,
      notes: ['A real grazer ate at the patch.']
    })
  )
);
const journal = restoreFieldJournal(savedJournal, { time: 32, width: 4000, height: 2800, token: 11 });
assert.equal(journal.root, 9);
assert.equal(journal.focal, 2);
assert.equal(journal.nextSupplyAt, 40);
assert.deepEqual(journal.notes, ['A real grazer ate at the patch.']);
assert.equal(journal.action.last, 2);
assert.equal(journal.action.token, 11);
assert.deepEqual([...journal.action.feeders], [1, 2]);
assert.equal(
  noteHungryVisit(journal.action, { id: 1, x: 100, y: 200 }, 33),
  false,
  'reload cannot count the same animal twice'
);
assert.equal(restoreFieldJournal(undefined, { time: 32 }), null, 'old files lack the optional journal');
assert.equal(
  restoreFieldJournal(savedJournal, { time: 9, width: 4000, height: 2800 }).action,
  null,
  'future observations did not happen yet'
);
assert.equal(
  restoreFieldJournal(savedJournal, { time: 32, width: 10, height: 2800 }).action,
  null,
  'off-map sites are ignored'
);
console.log(
  'Field journal: JSON round trip preserves real visits, distinct IDs and supply interval; legacy and impossible observations are safe.'
);
