import assert from 'node:assert/strict';
import {
  PlayableScenarios,
  PLAYABLE_SCENARIOS,
  buildScenarioObjectives
} from '../creature-sim/src/playable-scenarios.js';
import { buildScenarioResult } from '../creature-sim/src/upgrade-data.js';
import { gameState } from '../creature-sim/src/game-state.js';
import { restoreRuntimeSaveMetadata } from '../creature-sim/src/runtime-save-metadata.js';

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
test('failure receipt is immutable, can be saved and retried', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('drought_rescue', { announce: false });
  populate(world, 4);
  world.t = 35;
  scenarios.update(1);
  const ended = scenarios.getSnapshot();
  assert.equal(ended.active, false);
  assert.equal(ended.failure?.scenario.id, 'drought_rescue');
  assert.match(ended.failure.reason, /4.*10/);
  assert.equal(ended.failure.metrics.alive, 4);
  assert.equal(ended.failure.elapsed, 35);
  assert.equal(buildScenarioResult(ended).medal, null);
  populate(world, 32);
  world.t = 80;
  scenarios.update(1);
  assert.deepEqual(scenarios.getSnapshot().failure, ended.failure);
  const restored = new PlayableScenarios({ world });
  restored.restore(JSON.parse(JSON.stringify(scenarios.serialize())));
  restored.update(1);
  assert.deepEqual(restored.getSnapshot().failure, ended.failure);
  restored.startScenario('drought_rescue', { announce: false });
  assert.equal(restored.getSnapshot().failure, null);
  assert.equal(restored.getSnapshot().state, 'running');
  assert.equal(restored.progress.drought_rescue?.completions || 0, 0);
});
test('Drought displays the real threshold that prevents completion', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('drought_rescue', { announce: false });
  populate(world, 41);
  world.creatures.forEach(c => (c.needs.stress = 82));
  world.t = 234;
  scenarios.update(1);
  assert.equal(scenarios.getSnapshot().state, 'running');
  const blockers = scenarios.getSnapshot().requirements.filter(r => !r.met);
  assert.equal(blockers.length, 1);
  assert.equal(blockers[0].label, 'Stress');
  assert.equal(blockers[0].value, '82 / max 58');
  assert.match(blockers[0].hint, /refuge|calm/i);
  world.creatures.forEach(c => (c.needs.stress = 58));
  scenarios.update(1);
  assert.equal(scenarios.getSnapshot().state, 'complete');
});
test('finish displays actual population against its goal, not a false survival percentage', () => {
  const [world, scenarios] = make();
  scenarios.startScenario('first_ecosystem', { announce: false });
  populate(world, 32);
  world.t = 125;
  scenarios.update(1);
  const result = buildScenarioResult(scenarios.getSnapshot());
  assert.equal(result.statCards[0].label, 'Alive / goal');
  assert.equal(result.statCards[0].value, '32 / 25');
  assert.equal(result.medal, 'Gold');
});
test('loading a legacy sandbox clears an unrelated expedition and selection, not imported ecology', () => {
  const [world, scenarios] = make();
  const director = { storyMode: false };
  scenarios.autoDirector = director;
  scenarios.startScenario('drought_rescue', { announce: false });
  assert.equal(scenarios.getSnapshot().active, true);
  assert.equal(director.storyMode, true);
  gameState.watchModeEnabled = true;
  gameState.selectedId = 77;
  gameState.pinnedId = 77;
  gameState.lineageRootId = 77;
  // SaveSystem has already imported the legacy habitat into the active World.
  world.environment.foodRateMultiplier = 0.73;
  world.environment.currentSeason = 'winter';
  world.autoBalanceSettings.enabled = false;
  restoreRuntimeSaveMetadata({ populationSize: 1 }, { playableScenarios: scenarios, gameState });
  assert.equal(scenarios.getSnapshot().active, false);
  assert.equal(scenarios.getSnapshot().scenario, null);
  assert.equal(director.storyMode, false);
  assert.equal(gameState.autoDirectorEnabled, false);
  assert.equal(gameState.watchModeEnabled, false);
  assert.deepEqual([gameState.selectedId, gameState.pinnedId, gameState.lineageRootId], [null, null, null]);
  assert.equal(world.environment.foodRateMultiplier, 0.73);
  assert.equal(world.environment.currentSeason, 'winter');
  assert.equal(world.autoBalanceSettings.enabled, false);
});
assert.deepEqual(failures, []);
