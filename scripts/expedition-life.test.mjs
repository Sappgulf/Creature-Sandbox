import assert from 'node:assert/strict';
import {
  PlayableScenarios,
  PLAYABLE_SCENARIOS,
  buildScenarioObjectives
} from '../creature-sim/src/playable-scenarios.js';
import { buildScenarioResult } from '../creature-sim/src/upgrade-data.js';
import { gameState } from '../creature-sim/src/game-state.js';

const failures = [];
const test = (name, run) => {
  gameState.reset();
  try {
    run();
    console.log('PASS', name);
  } catch (error) {
    failures.push(name);
    console.error('FAIL', name, error.message);
  }
};
const make = () => {
  const world = {
    t: 0,
    width: 1000,
    height: 1000,
    reset() {
      this.t = 0;
      this.creatures.length = 0;
    },
    creatures: [],
    food: [],
    environment: {},
    autoBalanceSettings: { enabled: true },
    setSeason(value) {
      this.environment.currentSeason = value;
    }
  };
  return [world, new PlayableScenarios({ world })];
};
const populate = (world, count) => {
  world.creatures = Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    alive: true,
    needs: { stress: 22 }
  }));
  world.food = Array.from({ length: 180 }, () => ({}));
};

test('Drought duration is precise instead of rounded up', () => {
  const drought = PLAYABLE_SCENARIOS.find(s => s.id === 'drought_rescue');
  assert.equal(buildScenarioObjectives(drought)[0].description, 'Run for 3:30');
});
test('guided feed/follow are explicit, sticky and survive saving', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('first_ecosystem', { announce: false });
  populate(world, 29);
  assert.deepEqual(scenarios.getSnapshot().guidedSteps, []);
  scenarios.recordGuidedStep('observe');
  scenarios.recordGuidedStep('influence');
  scenarios.recordGuidedStep('discover');
  const saved = JSON.parse(JSON.stringify(scenarios.serialize()));
  const restored = new PlayableScenarios({ world });
  restored.restore(saved);
  restored.update(1);
  assert.deepEqual(restored.getSnapshot().guidedSteps, ['observe', 'influence', 'discover']);
  assert.equal(restored.getSnapshot().guidedSteps.includes('preserve'), false);
});
test('finish freezes the official medal, clock and population as live habitat changes', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('drought_rescue', { announce: false });
  populate(world, 34);
  world.t = 212;
  scenarios.update(1);
  const finished = scenarios.getSnapshot();
  const official = JSON.parse(JSON.stringify(scenarios.progress.drought_rescue.lastResult));
  assert.equal(finished.state, 'complete');
  assert.equal(buildScenarioResult(finished).score, official.score, 'one scoring rule and denominator');
  populate(world, 10);
  world.t = 245;
  scenarios.update(1);
  assert.equal(scenarios.getSnapshot().metrics.alive, 34);
  assert.equal(scenarios.getSnapshot().elapsed, 212);
  assert.equal(buildScenarioResult(scenarios.getSnapshot()).score, official.score);
  assert.deepEqual(scenarios.progress.drought_rescue.lastResult, official);
  const restored = new PlayableScenarios({ world });
  restored.restore(JSON.parse(JSON.stringify(scenarios.serialize())));
  restored.update(1);
  assert.equal(restored.getSnapshot().metrics.alive, 34);
  assert.equal(buildScenarioResult(restored.getSnapshot()).score, official.score);
});
test('first expedition marks Preserve only after the actual finish', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('first_ecosystem', { announce: false });
  populate(world, 29);
  world.t = 2;
  scenarios.update(1);
  assert.deepEqual(scenarios.getSnapshot().guidedSteps, []);
  world.t = 121;
  scenarios.update(1);
  assert.deepEqual(scenarios.getSnapshot().guidedSteps, ['preserve']);
});
test('restoring a Drought expedition does not reset autumn to its opening summer', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('drought_rescue', { announce: false });
  assert.equal(world.environment.currentSeason, 'summer');
  populate(world, 35);
  world.environment.currentSeason = 'autumn';
  world.t = 78;
  scenarios.update(1);
  scenarios.restore(JSON.parse(JSON.stringify(scenarios.serialize())));
  assert.equal(world.environment.currentSeason, 'autumn');
  assert.equal(scenarios.getSnapshot().elapsed, 78);
});
test('Lineage Guardian can finish before ten minutes only if generation four is real', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('lineage_guardian', { announce: false });
  populate(world, 30);
  world.creatures[0].generation = 3;
  world.t = 190;
  scenarios.update(1);
  assert.equal(scenarios.getSnapshot().state, 'running');
  world.creatures[0].generation = 4;
  scenarios.update(1);
  assert.equal(scenarios.getSnapshot().state, 'complete');
  assert.equal(scenarios.getSnapshot().result.seconds, 190);
});
test('Herd Rescue can recover a depleted herd but still fails on real extinction', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('first_ecosystem', { announce: false });
  populate(world, 7);
  world.t = 60;
  scenarios.update(1);
  assert.equal(scenarios.getSnapshot().state, 'running', 'a small living herd can still be rescued');
  populate(world, 27);
  world.t = 121;
  scenarios.update(1);
  assert.equal(scenarios.getSnapshot().state, 'complete');
  scenarios.startScenario('first_ecosystem', { announce: false });
  populate(world, 0);
  world.t = 60;
  scenarios.update(1);
  assert.equal(scenarios.activeRun, null, 'true extinction ends the expedition');
});
assert.deepEqual(failures, []);
