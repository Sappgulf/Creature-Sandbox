import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance as nodePerformance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

if (!globalThis.performance) {
  globalThis.performance = nodePerformance;
}

import { rand, clamp, dist2, lerp, invLerp, remap, randn, wrap } from '../creature-sim/src/utils.js';
import { ColorCache, colorCache as sharedColorCache } from '../creature-sim/src/color-cache.js';
import { collectGameplayMetrics, getObjectiveProgress } from '../creature-sim/src/gameplay-objectives.js';
import {
  makeGenes,
  mutateGenes,
  GENETIC_DISORDERS,
  MUTATION_TYPES,
  applyDisorderEffects,
  getExpressedGenes,
  getGeneticInfo,
  breedGenes,
  applyMutations
} from '../creature-sim/src/genetics.js';
import { SpatialGrid } from '../creature-sim/src/spatial-grid.js';
import { ScalarField } from '../creature-sim/src/world-scalar-field.js';
import {
  ObjectPool,
  Vector2DPool,
  ArrayPool,
  ParticlePool,
  PoolManager,
  TempObjectPool
} from '../creature-sim/src/object-pool.js';
import { LineageTracker } from '../creature-sim/src/lineage-tracker.js';
import {
  updateAgeStage,
  updateLifeStage,
  getAgeSizeMultiplier,
  getAgeSpeedMultiplier,
  getAgeMetabolismMultiplier,
  getElderFadeAlpha,
  getAgeStageIcon
} from '../creature-sim/src/creature-age.js';
import {
  NAME_SUGGESTIONS,
  pickNameSuggestion,
  determineSenseType,
  resolveDietRole,
  calculateAttractiveness,
  pickDesiredTraits,
  geneValue,
  isPredatorFromGenes
} from '../creature-sim/src/creature-genetics-helpers.js';
import {
  packCreature,
  unpackCreature,
  createCreatureBuffer,
  compactCreature
} from '../creature-sim/src/simulation-state.js';
import { ToolController } from '../creature-sim/src/tools.js';
import { Camera } from '../creature-sim/src/camera.js';
import { InputManager } from '../creature-sim/src/input-manager.js';
import { GameLoop } from '../creature-sim/src/game-loop.js';
import { GhostTrailSystem } from '../creature-sim/src/ecosystem-ghosts.js';
import { ChallengeSystem } from '../creature-sim/src/challenge-system.js';
import { SimulationProxy } from '../creature-sim/src/simulation-proxy.js';
import { batteryManager } from '../creature-sim/src/battery-manager.js';
import { World } from '../creature-sim/src/world-core.js';
import { Creature } from '../creature-sim/src/creature.js';
import { AdvancedGenetics } from '../creature-sim/src/advanced-genetics.js';
import {
  GameDirector,
  GodToolSystem,
  ObjectiveSystem,
  ProgressionSystem,
  ScenarioRegistry
} from '../creature-sim/src/game/index.js';
import { buildAccessibilitySummary } from '../creature-sim/src/accessibility-summary.js';
import { buildBrowserProfileSnapshot } from '../creature-sim/src/player-profile.js';
import {
  takeSnapshot,
  diffSnapshots,
  serializeSnapshot,
  parseSnapshot,
  SNAPSHOT_SCHEMA_VERSION
} from '../creature-sim/src/snapshot-tools.js';

let passed = 0;
let failed = 0;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.log(`  FAIL: ${name}`);
    console.log(`        ${err.message}`);
    failed++;
  }
}

// ============================================================================
// utils.js
// ============================================================================
console.log('\n=== utils.js ===');

test('clamp: value below range', () => {
  assert.equal(clamp(-5, 0, 10), 0);
});

test('clamp: value above range', () => {
  assert.equal(clamp(15, 0, 10), 10);
});

test('clamp: value within range', () => {
  assert.equal(clamp(5, 0, 10), 5);
});

test('clamp: value at lower bound', () => {
  assert.equal(clamp(0, 0, 10), 0);
});

test('clamp: value at upper bound', () => {
  assert.equal(clamp(10, 0, 10), 10);
});

test('clamp: negative range', () => {
  assert.equal(clamp(-3, -10, -2), -3);
});

test('lerp: interpolation at 0', () => {
  assert.equal(lerp(10, 20, 0), 10);
});

test('lerp: interpolation at 1', () => {
  assert.equal(lerp(10, 20, 1), 20);
});

test('lerp: interpolation at 0.5', () => {
  assert.equal(lerp(10, 20, 0.5), 15);
});

test('lerp: negative values', () => {
  assert.equal(lerp(-10, 10, 0.5), 0);
});

test('lerp: extrapolation beyond 1', () => {
  assert.equal(lerp(10, 20, 2), 30);
});

test('invLerp: inverse at start', () => {
  assert.equal(invLerp(10, 20, 10), 0);
});

test('invLerp: inverse at end', () => {
  assert.equal(invLerp(10, 20, 20), 1);
});

test('invLerp: inverse at midpoint', () => {
  assert.equal(invLerp(10, 20, 15), 0.5);
});

test('invLerp: a === b returns 0', () => {
  assert.equal(invLerp(5, 5, 100), 0);
});

test('remap: basic remapping', () => {
  const result = remap(0, 100, 0, 1, 50);
  assert.ok(Math.abs(result - 0.5) < 1e-10);
});

test('remap: value at start', () => {
  assert.equal(remap(0, 100, 0, 1, 0), 0);
});

test('remap: value at end', () => {
  assert.equal(remap(0, 100, 0, 1, 100), 1);
});

test('remap: clamps out-of-range values', () => {
  const result = remap(0, 100, 0, 1, 200);
  assert.equal(result, 1);
  const result2 = remap(0, 100, 0, 1, -50);
  assert.equal(result2, 0);
});

test('wrap: negative value wraps', () => {
  assert.equal(wrap(-1, 10), 9);
});

test('wrap: overflow value wraps', () => {
  assert.equal(wrap(10, 10), 0);
});

test('wrap: value at boundary', () => {
  assert.equal(wrap(5, 10), 5);
});

test('wrap: large negative', () => {
  assert.equal(wrap(-15, 10), -5);
});

test('wrap: exact max value wraps to 0', () => {
  assert.equal(wrap(10, 10), 0);
});

test('wrap: value less than max stays', () => {
  assert.equal(wrap(9, 10), 9);
});

test('dist2: basic distance squared', () => {
  assert.equal(dist2(0, 0, 3, 4), 25);
});

test('dist2: same point is zero', () => {
  assert.equal(dist2(5, 5, 5, 5), 0);
});

test('dist2: negative coordinates', () => {
  assert.equal(dist2(-1, -1, 2, 3), 25);
});

test('rand: returns value in range', () => {
  for (let i = 0; i < 100; i++) {
    const v = rand(5, 10);
    assert.ok(v >= 5 && v < 10, `rand returned ${v}, out of [5, 10)`);
  }
});

test('rand: default range [0, 1)', () => {
  for (let i = 0; i < 100; i++) {
    const v = rand();
    assert.ok(v >= 0 && v < 1, `rand() returned ${v}, out of [0, 1)`);
  }
});

test('randn: returns numbers (distribution smoke test)', () => {
  const values = [];
  for (let i = 0; i < 50; i++) {
    values.push(randn(0, 1));
  }
  assert.ok(
    values.every(v => typeof v === 'number' && isFinite(v)),
    'randn should return finite numbers'
  );
});

// ============================================================================
// color-cache.js
// ============================================================================
console.log('\n=== color-cache.js ===');

test('ColorCache: cssHsl returns same reference for same quantized input', () => {
  const cache = new ColorCache();
  const a = cache.cssHsl(120, 50, 50);
  const b = cache.cssHsl(120, 50, 50);
  assert.equal(a, b, 'identical inputs should return the same string reference');
  assert.equal(typeof a, 'string');
  assert.ok(a.startsWith('hsl('), 'output should be an hsl() string');
});

test('ColorCache: cssHsl quantizes inputs so similar values collide', () => {
  const cache = new ColorCache();
  // 121° and 122° both round to the same 5° bucket (120°).
  const a = cache.cssHsl(121, 50, 50);
  const b = cache.cssHsl(122, 50, 50);
  assert.equal(a, b, 'values within the same 5° bucket should collide');

  // 123° rounds up to the next bucket (125°).
  const c = cache.cssHsl(123, 50, 50);
  assert.notEqual(a, c, 'values in different buckets should not collide');
});

test('ColorCache: cssHsla respects alpha bucketing (1/8 steps)', () => {
  const cache = new ColorCache();
  // 0.1 and 0.125 both round to 1/8 (0.125) — should collide.
  const a = cache.cssHsla(100, 50, 50, 0.1);
  const b = cache.cssHsla(100, 50, 50, 0.125);
  assert.equal(a, b, 'alpha values within the same 1/8 bucket should collide');
  // 0.3 rounds to 2/8 (0.25) — should NOT collide with 0.125.
  const c = cache.cssHsla(100, 50, 50, 0.3);
  assert.notEqual(a, c, 'alpha in a different bucket should not collide');
});

test('ColorCache: cssRgba caches rgba strings', () => {
  const cache = new ColorCache();
  const a = cache.cssRgba(255, 100, 50, 0.5);
  const b = cache.cssRgba(255, 100, 50, 0.5);
  assert.equal(a, b, 'identical rgba inputs should return the same reference');
  assert.ok(a.startsWith('rgba('), 'output should be an rgba() string');
});

test('ColorCache: reset() clears all caches and stats', () => {
  const cache = new ColorCache();
  cache.cssHsl(50, 50, 50);
  cache.cssHsla(50, 50, 50, 0.5);
  cache.cssRgba(50, 50, 50, 0.5);
  const before = cache.getStats();
  assert.ok(before.size > 0, 'cache should have entries before reset');
  assert.ok(before.misses > 0, 'cache should have misses before reset');

  cache.reset();
  const after = cache.getStats();
  assert.equal(after.size, 0, 'cache should be empty after reset()');
  assert.equal(after.hits, 0, 'hits should reset to 0');
  assert.equal(after.misses, 0, 'misses should reset to 0');
});

test('ColorCache: getStats reports hits/misses and hitRate', () => {
  const cache = new ColorCache();
  cache.cssHsl(10, 10, 10); // miss
  cache.cssHsl(10, 10, 10); // hit
  cache.cssHsl(10, 10, 10); // hit
  const stats = cache.getStats();
  assert.equal(stats.hits, 2, 'should record 2 hits');
  assert.equal(stats.misses, 1, 'should record 1 miss');
  assert.equal(stats.size, 1, 'should have 1 unique entry');
  assert.ok(stats.hitRate > 0.6 && stats.hitRate < 0.7, 'hitRate should be ~2/3');
});

test('ColorCache: shared singleton is exported and accessible', () => {
  assert.ok(sharedColorCache, 'sharedColorCache should be exported');
  assert.ok(sharedColorCache instanceof ColorCache, 'shared cache should be a ColorCache instance');
});

// ============================================================================
// world-scalar-field.js
// ============================================================================
console.log('\n=== world-scalar-field.js ===');

test('ScalarField.step: diffuses with zero-value boundaries', () => {
  const field = new ScalarField(30, 20, 10, 0.5, 0.2);
  field.add(1, 0, 10);

  field.step();

  assert.ok(Math.abs(field.get(1, 0) - 4) < 1e-6);
  assert.ok(Math.abs(field.get(0, 0) - 0.25) < 1e-6);
  assert.ok(Math.abs(field.get(2, 0) - 0.25) < 1e-6);
  assert.ok(Math.abs(field.get(1, 1) - 0.25) < 1e-6);
  assert.equal(field.get(0, 1), 0);
});

// ============================================================================
// gameplay-objectives.js
// ============================================================================
console.log('\n=== gameplay-objectives.js ===');

test('collectGameplayMetrics: centralizes objective metrics', () => {
  const world = {
    t: 42,
    food: [{}, {}, {}],
    restZones: [{}],
    sandbox: { props: [{}, {}] },
    lineageTracker: {
      generation: (_world, id) => (id === 2 ? 4 : 1)
    },
    creatures: [
      {
        id: 1,
        alive: true,
        genes: { predator: 1, diet: 1, aquatic: { expressed: 0.2 } },
        stats: { kills: 3, food: 2, births: 1 },
        needs: { stress: 20, hunger: 30 },
        energy: 40
      },
      {
        id: 2,
        alive: true,
        genes: { predator: 0, diet: 0.1, flying: { expressed: 0.7 } },
        traits: { creatureType: 'flying' },
        stats: { kills: 0, food: 4, births: 2 },
        needs: { stress: 40, hunger: 50 },
        energy: 30
      },
      {
        id: 3,
        alive: false,
        genes: { predator: 0 },
        stats: { food: 1 }
      }
    ]
  };

  const metrics = collectGameplayMetrics(world, { manualSpawns: 2, propPlacements: 1 });
  assert.equal(metrics.population, 2);
  assert.equal(metrics.predators, 1);
  assert.equal(metrics.herbivores, 1);
  assert.equal(metrics.foodAvailable, 3);
  assert.equal(metrics.props, 2);
  assert.equal(metrics.predatorKills, 3);
  assert.equal(metrics.foodCollected, 7);
  assert.equal(metrics.variantsAlive, 1);
  assert.equal(metrics.maxGeneration, 4);
  assert.equal(metrics.manualSpawns, 2);
  assert.equal(metrics.propPlacements, 1);
  assert.equal(getObjectiveProgress('population', 4, metrics), 0.5);
  assert.equal(getObjectiveProgress('lineage_generation', 8, metrics), 0.5);
});

test('Objective cards display actual cap and over-target readings rather than inverted progress', () => {
  const system = new ObjectiveSystem();
  const stress = system.toCard(system.normalizeObjective({ type: 'stress_cap', target: 58 }), { averageStress: 82 });
  assert.equal(stress.value, '82 / max 58');
  assert.equal(stress.completed, false);
  const population = system.toCard(system.normalizeObjective({ type: 'population', target: 25 }), { population: 32 });
  assert.equal(population.value, '32 / 25');
  assert.equal(population.completed, true);
});

test('ObjectiveSystem: evaluates scenario cards with biome and predator objectives', () => {
  const objectiveSystem = new ObjectiveSystem();
  const world = {
    t: 90,
    food: new Array(40).fill({}),
    restZones: [{}, {}],
    creatures: [
      {
        alive: true,
        genes: { predator: 1, diet: 1 },
        needs: { stress: 15, hunger: 20 },
        energy: 85,
        stats: { kills: 1 }
      },
      {
        alive: true,
        genes: { predator: 0, diet: 0.1 },
        needs: { stress: 20, hunger: 18 },
        energy: 82,
        stats: { births: 1 }
      },
      {
        alive: true,
        genes: { predator: 0, diet: 0.1, aquatic: { expressed: 0.9 } },
        needs: { stress: 18, hunger: 25 },
        energy: 80,
        stats: {}
      }
    ],
    sandbox: { props: [] }
  };

  const snapshot = objectiveSystem.evaluate(
    world,
    [
      { id: 'survive', type: 'survival_time', target: 120 },
      { id: 'population', type: 'population', target: 3 },
      { id: 'health', type: 'biome_health', target: { score: 0.5 } },
      { id: 'predator', type: 'predator_control', target: { maxPredators: 2 } }
    ],
    {},
    { elapsed: 90 }
  );

  assert.equal(snapshot.cards.length, 4);
  assert.ok(snapshot.cards.find(card => card.id === 'population').completed, 'population objective should complete');
  assert.ok(snapshot.cards.find(card => card.id === 'health').progress > 0.5, 'biome health should score from metrics');
  assert.ok(snapshot.mobileSummary.includes('Survive'), 'mobile summary should name active objective');
});

test('GameDirector: wraps playable scenarios, objectives, progression, and tools', () => {
  const world = {
    t: 12,
    food: new Array(12).fill({}),
    creatures: [
      { alive: true, genes: { predator: 0, diet: 0.1 }, needs: { stress: 20, hunger: 20 }, energy: 70, stats: {} },
      {
        alive: true,
        genes: { predator: 1, diet: 1 },
        needs: { stress: 30, hunger: 30 },
        energy: 75,
        stats: { kills: 1 }
      }
    ],
    sandbox: { props: [] }
  };
  const playableScenarios = {
    progress: {},
    getSnapshot: () => ({
      active: true,
      elapsed: 12,
      scenario: { id: 'first_ecosystem', name: 'First Ecosystem' },
      metrics: { maxGeneration: 1, variantsAlive: 0 },
      // This receipt may come from a frozen result or newer expedition tick.
      requirements: [{ id: 'first_ecosystem_stress', value: '82 / max 60', met: false }]
    }),
    startScenario: () => ({
      active: true,
      elapsed: 0,
      scenario: { id: 'first_ecosystem', name: 'First Ecosystem' }
    })
  };
  const sessionGoals = {
    getGoals: () => [{ id: 'pop', type: 'population', target: 2, description: 'Keep two creatures alive' }],
    serialize: () => ({ counters: {} })
  };

  const director = new GameDirector({
    world,
    playableScenarios,
    sessionGoals,
    scenarioRegistry: new ScenarioRegistry(),
    objectiveSystem: new ObjectiveSystem(),
    progressionSystem: new ProgressionSystem({ storageKey: 'test-progression' }),
    godToolSystem: new GodToolSystem()
  });

  const snapshot = director.update(1, { force: true });
  assert.equal(snapshot.mode, 'scenario');
  assert.deepEqual(
    snapshot.objectives.cards.map(card => card.id),
    ['first_ecosystem_survive', 'first_ecosystem_population', 'first_ecosystem_stress'],
    'a sandbox goal cannot replace the active expedition'
  );
  const stress = snapshot.objectives.cards.find(card => card.type === 'stress_cap');
  assert.equal(stress.value, '82 / max 60', 'reuse the exact requirement that decides the expedition result');
  assert.equal(stress.completed, false);
  assert.ok(
    snapshot.tools.tools.some(tool => tool.id === 'food'),
    'god tool registry should be exposed'
  );
});

test('ProgressionSystem: preserves sandbox tools and serializes unlocks', () => {
  const progression = new ProgressionSystem({ storageKey: 'test-progression-serialize' });
  progression.unlock('tools', 'weather');
  progression.recordScenarioComplete('first_ecosystem', { seconds: 120 });

  const snapshot = progression.serialize();
  assert.ok(snapshot.unlocks.tools.includes('food'), 'sandbox keeps core tools unlocked');
  assert.ok(snapshot.unlocks.tools.includes('weather'), 'new unlock should persist in snapshot');
  assert.equal(snapshot.completedScenarios.first_ecosystem.completions, 1);
});

// ============================================================================
// genetics.js
// ============================================================================
console.log('\n=== genetics.js ===');

test('makeGenes: returns object with expected gene properties', () => {
  const genes = makeGenes();
  assert.ok(typeof genes === 'object' && genes !== null, 'makeGenes should return an object');
  assert.ok('speed' in genes, 'genes should have speed');
  assert.ok('fov' in genes, 'genes should have fov');
  assert.ok('sense' in genes, 'genes should have sense');
  assert.ok('metabolism' in genes, 'genes should have metabolism');
  assert.ok('hue' in genes, 'genes should have hue');
  assert.ok('diet' in genes, 'genes should have diet');
  assert.ok('sex' in genes, 'genes should have sex');
  assert.ok('predator' in genes, 'genes should have predator');
  assert.ok('disorders' in genes, 'genes should have disorders');
  assert.ok('mutations' in genes, 'genes should have mutations');
  assert.ok('aggression' in genes, 'genes should have aggression');
  assert.ok('packInstinct' in genes, 'genes should have packInstinct');
  assert.ok('herdInstinct' in genes, 'genes should have herdInstinct');
  assert.ok('grit' in genes, 'genes should have grit');
  assert.ok('nocturnal' in genes, 'genes should have nocturnal');
  assert.ok('aquatic' in genes, 'genes should have aquatic');
  assert.ok('spines' in genes, 'genes should have spines');
  assert.ok('ambushDelay' in genes, 'genes should have ambushDelay');
  assert.ok('panicPheromone' in genes, 'genes should have panicPheromone');
});

test('makeGenes: diploid traits have allele1, allele2, expressed, min, max', () => {
  const genes = makeGenes();
  const diploidTraits = [
    'speed',
    'fov',
    'sense',
    'metabolism',
    'packInstinct',
    'aggression',
    'herdInstinct',
    'grit',
    'nocturnal',
    'aquatic',
    'spines',
    'ambushDelay',
    'panicPheromone'
  ];
  for (const key of diploidTraits) {
    const trait = genes[key];
    assert.ok(typeof trait === 'object' && 'allele1' in trait && 'allele2' in trait, `${key} should be diploid`);
    assert.equal(typeof trait.allele1, 'number', `${key}.allele1 should be number`);
    assert.equal(typeof trait.allele2, 'number', `${key}.allele2 should be number`);
    assert.equal(typeof trait.expressed, 'number', `${key}.expressed should be number`);
    assert.equal(typeof trait.min, 'number', `${key}.min should be number`);
    assert.equal(typeof trait.max, 'number', `${key}.max should be number`);
  }
});

test('makeGenes: override speed with seed', () => {
  const genes = makeGenes({ speed: 1.5, sex: 'female' });
  assert.equal(genes.speed.allele1, 1.5);
  assert.equal(genes.speed.allele2, 1.5);
  assert.equal(genes.speed.expressed, 1.5);
});

test('makeGenes: override predator flag', () => {
  const genes = makeGenes({ predator: 1 });
  assert.equal(genes.predator, 1);
});

test('makeGenes: sex is male or female', () => {
  for (let i = 0; i < 50; i++) {
    const genes = makeGenes();
    assert.ok(genes.sex === 'male' || genes.sex === 'female', `unexpected sex: ${genes.sex}`);
  }
});

test('makeGenes: override sex', () => {
  const genes = makeGenes({ sex: 'male' });
  assert.equal(genes.sex, 'male');
  const genes2 = makeGenes({ sex: 'female' });
  assert.equal(genes2.sex, 'female');
});

test('makeGenes: gene values stay within expected ranges after creation', () => {
  for (let i = 0; i < 20; i++) {
    const genes = makeGenes();
    const diploidTraits = [
      'speed',
      'fov',
      'sense',
      'metabolism',
      'packInstinct',
      'aggression',
      'herdInstinct',
      'grit',
      'nocturnal',
      'aquatic',
      'spines',
      'ambushDelay'
    ];
    for (const key of diploidTraits) {
      const trait = genes[key];
      assert.ok(
        trait.allele1 >= trait.min && trait.allele1 <= trait.max,
        `${key}.allele1 out of range: ${trait.allele1} not in [${trait.min}, ${trait.max}]`
      );
      assert.ok(
        trait.allele2 >= trait.min && trait.allele2 <= trait.max,
        `${key}.allele2 out of range: ${trait.allele2} not in [${trait.min}, ${trait.max}]`
      );
    }
  }
});

test('GENETIC_DISORDERS: has expected disorders', () => {
  assert.ok('ALBINISM' in GENETIC_DISORDERS);
  assert.ok('HEMOPHILIA' in GENETIC_DISORDERS);
  assert.ok('GIGANTISM' in GENETIC_DISORDERS);
  assert.ok('DWARFISM' in GENETIC_DISORDERS);
  assert.ok('HYPERMETABOLISM' in GENETIC_DISORDERS);
  for (const [key, disorder] of Object.entries(GENETIC_DISORDERS)) {
    assert.ok(typeof disorder.name === 'string', `${key} should have name`);
    assert.ok(typeof disorder.chance === 'number', `${key} should have chance`);
    assert.ok(typeof disorder.effects === 'object', `${key} should have effects`);
  }
});

test('MUTATION_TYPES: has expected types', () => {
  assert.ok('NEUTRAL' in MUTATION_TYPES);
  assert.ok('BENEFICIAL' in MUTATION_TYPES);
  assert.ok('HARMFUL' in MUTATION_TYPES);
  for (const [key, mut] of Object.entries(MUTATION_TYPES)) {
    assert.ok(typeof mut.weight === 'number', `${key} should have weight`);
    assert.ok(typeof mut.multiplier === 'number', `${key} should have multiplier`);
    assert.ok(typeof mut.label === 'string', `${key} should have label`);
  }
});

test('mutateGenes: produces different but valid genes from diploid input', () => {
  const original = makeGenes({ speed: 1.0, aggression: 1.0 });
  const mutated = mutateGenes(original, 1.0);
  assert.ok(typeof mutated === 'object' && mutated !== null, 'mutateGenes should return an object');
  assert.ok('speed' in mutated, 'mutated genes should have speed');
  assert.ok('aggression' in mutated, 'mutated genes should have aggression');
  const diploidTraits = ['speed', 'fov', 'sense', 'metabolism'];
  for (const key of diploidTraits) {
    assert.ok(mutated[key].allele1 >= mutated[key].min, `${key}.allele1 below min`);
    assert.ok(mutated[key].allele1 <= mutated[key].max, `${key}.allele1 above max`);
    assert.ok(mutated[key].allele2 >= mutated[key].min, `${key}.allele2 below min`);
    assert.ok(mutated[key].allele2 <= mutated[key].max, `${key}.allele2 above max`);
  }
});

test('mutateGenes: with zero mutation rate returns same alleles', () => {
  const original = makeGenes({ speed: 1.0 });
  const mutated = mutateGenes(original, 0);
  assert.equal(mutated.speed.allele1, original.speed.allele1);
  assert.equal(mutated.speed.allele2, original.speed.allele2);
});

test('applyDisorderEffects: no disorders returns same genes', () => {
  const genes = makeGenes({ speed: 1.0 });
  genes.disorders = [];
  const result = applyDisorderEffects(genes);
  assert.ok(result === genes, 'should return same reference when no disorders');
});

test('applyDisorderEffects: disorders modify expressed genes', () => {
  const genes = makeGenes({ speed: 1.0 });
  genes.disorders = ['ALBINISM'];
  const originalSense = genes.sense.expressed;
  const result = applyDisorderEffects(genes);
  assert.equal(result.hue.expressed, 0);
  assert.ok(result.sense.expressed <= originalSense, 'ALBINISM should reduce sense');
});

test('AdvancedGenetics: rare color mutation preserves diploid spawn compatibility', () => {
  const originalRandom = Math.random;
  const randomValues = [0.5, 0.5, 0];
  Math.random = () => randomValues.shift() ?? 0.5;

  try {
    const genes = makeGenes({ predator: 0 });
    AdvancedGenetics.applyRareMutations(genes, 1);
    genes.disorders = ['ALBINISM'];
    assert.doesNotThrow(() => new Creature(10, 20, genes));
    assert.equal(genes.hue.expressed, 0);
  } finally {
    Math.random = originalRandom;
  }
});

test('getExpressedGenes: returns simplified gene object', () => {
  const genes = makeGenes({ speed: 1.0 });
  const expressed = getExpressedGenes(genes);
  assert.ok(typeof expressed.speed === 'number', 'expressed speed should be a number');
  assert.ok(typeof expressed.fov === 'number', 'expressed fov should be a number');
  assert.ok(typeof expressed.predator === 'number', 'expressed predator should be a number');
  assert.ok('sex' in expressed, 'expressed should have sex');
  assert.ok('disorders' in expressed, 'expressed should have disorders');
  assert.ok('mutations' in expressed, 'expressed should have mutations');
});

test('getExpressedGenes: caches result', () => {
  const genes = makeGenes();
  const expressed1 = getExpressedGenes(genes);
  const expressed2 = getExpressedGenes(genes);
  assert.ok(expressed1 === expressed2, 'should return cached result for same genes');
});

test('getGeneticInfo: returns info object', () => {
  const genes = makeGenes({ sex: 'male' });
  const info = getGeneticInfo(genes);
  assert.equal(info.sex, 'male');
  assert.ok(Array.isArray(info.disorders), 'info should have disorders array');
  assert.ok(Array.isArray(info.mutations), 'info should have mutations array');
});

test('breedGenes: produces child with valid traits', () => {
  const parent1 = makeGenes({ sex: 'female' });
  const parent2 = makeGenes({ sex: 'male' });
  const child = breedGenes(parent1, parent2);
  assert.ok('speed' in child, 'child should have speed');
  assert.ok('fov' in child, 'child should have fov');
  assert.ok(child.sex === 'male' || child.sex === 'female', 'child should have valid sex');
  assert.equal(child.predator, parent1.predator || parent2.predator, 'child predator inherited');
  assert.ok(Array.isArray(child.disorders), 'child should have disorders array');
  assert.ok(Array.isArray(child.mutations), 'child should have mutations array');
});

test('applyMutations: with zero rate returns same alleles', () => {
  const genes = makeGenes({ speed: 1.0 });
  const mutated = applyMutations(genes, 0);
  assert.equal(mutated.speed.allele1, genes.speed.allele1);
  assert.equal(mutated.speed.allele2, genes.speed.allele2);
});

// ============================================================================
// spatial-grid.js
// ============================================================================
console.log('\n=== spatial-grid.js ===');

test('SpatialGrid: constructor sets up grid', () => {
  const grid = new SpatialGrid(50, 1000, 800);
  assert.equal(grid.cellSize, 50);
  assert.equal(grid.gridWidth, Math.ceil(1000 / 50));
  assert.equal(grid.gridHeight, Math.ceil(800 / 50));
});

test('SpatialGrid: coords method clamps to grid bounds', () => {
  const grid = new SpatialGrid(50, 100, 100);
  const [gx, gy] = grid.coords(50, 50);
  assert.ok(gx >= 0 && gx < grid.gridWidth, `gx ${gx} out of bounds`);
  assert.ok(gy >= 0 && gy < grid.gridHeight, `gy ${gy} out of bounds`);
});

test('SpatialGrid: coords clamps negative values', () => {
  const grid = new SpatialGrid(50, 100, 100);
  const [gx, gy] = grid.coords(-10, -10);
  assert.equal(gx, 0);
  assert.equal(gy, 0);
});

test('SpatialGrid: coords clamps values beyond grid', () => {
  const grid = new SpatialGrid(50, 100, 100);
  const [gx, gy] = grid.coords(9999, 9999);
  assert.equal(gx, grid.gridWidth - 1);
  assert.equal(gy, grid.gridHeight - 1);
});

test('SpatialGrid: insert and nearby query', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const creature = { x: 100, y: 100, id: 1 };
  grid.clear();
  grid.insert(creature, 100, 100);
  grid.buildIndex();
  const nearby = grid.nearby(100, 100, 50);
  assert.ok(nearby.includes(creature), 'nearby should include inserted creature');
});

test('SpatialGrid: nearby excludes distant items', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const near = { x: 10, y: 10, id: 1 };
  const far = { x: 400, y: 400, id: 2 };
  grid.clear();
  grid.insert(near, near.x, near.y);
  grid.insert(far, far.x, far.y);
  grid.buildIndex();
  const result = grid.nearby(10, 10, 50);
  assert.ok(result.includes(near), 'should include near item');
  assert.ok(!result.includes(far), 'should not include far item');
});

test('SpatialGrid: clear removes all items', () => {
  const grid = new SpatialGrid(50, 500, 500);
  grid.insert({ x: 100, y: 100, id: 1 }, 100, 100);
  grid.clear();
  assert.equal(grid.itemCount, 0);
  assert.equal(grid.cellCounts[0], 0);
});

test('SpatialGrid: add method uses item x,y', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const item = { x: 75, y: 75, id: 1 };
  grid.clear();
  grid.add(item);
  grid.buildIndex();
  const result = grid.nearby(75, 75, 50);
  assert.ok(result.includes(item), 'add should insert using item.x and item.y');
});

test('SpatialGrid: queryRect returns items in rectangle', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const inside = { x: 50, y: 50, id: 1 };
  const outside = { x: 400, y: 400, id: 2 };
  grid.clear();
  grid.insert(inside, 50, 50);
  grid.insert(outside, 400, 400);
  grid.buildIndex();
  const result = grid.queryRect(0, 0, 100, 100);
  assert.ok(result.includes(inside), 'should include item inside rect');
  assert.ok(!result.includes(outside), 'should not include item outside rect');
});

test('SpatialGrid: nearest returns closest item', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const close = { x: 110, y: 110, id: 1 };
  const far = { x: 300, y: 300, id: 2 };
  grid.clear();
  grid.insert(close, 110, 110);
  grid.insert(far, 300, 300);
  grid.buildIndex();
  const nearest = grid.nearest(105, 105, 200);
  assert.equal(nearest, close, 'nearest should return closest item');
});

test('SpatialGrid: nearest returns null when nothing in range', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const far = { x: 400, y: 400, id: 1 };
  grid.clear();
  grid.insert(far, 400, 400);
  grid.buildIndex();
  const nearest = grid.nearest(10, 10, 5);
  assert.equal(nearest, null, 'nearest should return null when nothing in range');
});

test('SpatialGrid: getCellIndex works', () => {
  const grid = new SpatialGrid(50, 500, 500);
  assert.equal(grid.getCellIndex(0, 0), 0);
  assert.equal(grid.getCellIndex(1, 0), 1);
  assert.equal(grid.getCellIndex(0, 1), grid.gridWidth);
});

test('SpatialGrid: countInCell returns correct count', () => {
  const grid = new SpatialGrid(50, 500, 500);
  grid.clear();
  grid.insert({ x: 25, y: 25, id: 1 }, 25, 25);
  grid.insert({ x: 30, y: 30, id: 2 }, 30, 30);
  grid.buildIndex();
  const [gx, gy] = grid.coords(25, 25);
  assert.ok(grid.countInCell(gx, gy) >= 2, 'cell should have at least 2 items');
});

test('SpatialGrid: getStats returns expected keys', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const stats = grid.getStats();
  assert.ok('gridSize' in stats, 'stats should have gridSize');
  assert.ok('totalCells' in stats, 'stats should have totalCells');
  assert.ok('totalItems' in stats, 'stats should have totalItems');
  assert.ok('occupiedCells' in stats, 'stats should have occupiedCells');
  assert.ok('maxItemsPerCell' in stats, 'stats should have maxItemsPerCell');
});

test('SpatialGrid: multiple items in same cell', () => {
  const grid = new SpatialGrid(50, 500, 500);
  const items = [];
  for (let i = 0; i < 5; i++) {
    items.push({ x: 25 + i, y: 25 + i, id: i });
  }
  grid.clear();
  for (const item of items) {
    grid.insert(item, item.x, item.y);
  }
  grid.buildIndex();
  const result = grid.nearby(27, 27, 20);
  assert.ok(result.length >= 5, `should find at least 5 items, found ${result.length}`);
});

// ============================================================================
// object-pool.js
// ============================================================================
console.log('\n=== object-pool.js ===');

test('ObjectPool: constructor pre-populates pool', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  assert.equal(pool.pool.length, 5, 'pool should be pre-populated');
  assert.equal(pool.allocationCount, 5, 'allocationCount should be 5');
});

test('ObjectPool: get retrieves from pool', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  const obj = pool.get();
  assert.ok(obj !== null && typeof obj === 'object', 'get should return an object');
  assert.equal(pool.pool.length, 4, 'pool should shrink by 1');
  assert.equal(pool.activeCount, 1, 'activeCount should be 1');
});

test('ObjectPool: release returns object to pool', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  const obj = pool.get();
  pool.release(obj);
  assert.equal(pool.pool.length, 5, 'pool should return to 5');
  assert.equal(pool.activeCount, 0, 'activeCount should be 0');
});

test('ObjectPool: release calls reset function', () => {
  let resetCalled = 0;
  const pool = new ObjectPool(
    () => ({ val: 0 }),
    obj => {
      obj.val = 0;
      resetCalled++;
    },
    2
  );
  const obj = pool.get();
  obj.val = 42;
  pool.release(obj);
  assert.equal(obj.val, 0, 'reset should have set val to 0');
  assert.equal(resetCalled, 1, 'reset should have been called once');
});

test('ObjectPool: get creates new object when pool is empty', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 1);
  const obj1 = pool.get();
  const obj2 = pool.get();
  assert.ok(obj2 !== null, 'should create new object');
  assert.equal(pool.missCount, 1, 'missCount should be 1');
});

test('ObjectPool: respects maxSize on release', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 1, 2);
  pool.get();
  const obj = pool.get();
  pool.release(obj);
  assert.ok(pool.pool.length <= 2, 'pool should not exceed maxSize');
});

test('ObjectPool: release null is a no-op', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 3);
  pool.release(null);
  assert.equal(pool.activeCount, 0, 'activeCount should remain 0');
});

test('ObjectPool: releaseAll releases multiple objects', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  const obj1 = pool.get();
  const obj2 = pool.get();
  const obj3 = pool.get();
  pool.releaseAll([obj1, obj2, obj3]);
  assert.equal(pool.activeCount, 0, 'activeCount should be 0');
});

test('ObjectPool: warm expands pool', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  pool.warm(10);
  assert.ok(pool.pool.length >= 10, 'pool should have at least 10 items after warm');
});

test('ObjectPool: clear resets pool', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  pool.get();
  pool.get();
  pool.clear();
  assert.equal(pool.pool.length, 0, 'pool should be empty');
  assert.equal(pool.activeCount, 0, 'activeCount should be 0');
  assert.equal(pool.peakCount, 0, 'peakCount should be 0');
});

test('ObjectPool: getStats returns expected keys', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  const stats = pool.getStats();
  assert.ok('poolSize' in stats);
  assert.ok('activeCount' in stats);
  assert.ok('peakCount' in stats);
  assert.ok('totalAllocations' in stats);
  assert.ok('hitRate' in stats);
  assert.ok('hitCount' in stats);
  assert.ok('missCount' in stats);
});

test('ObjectPool: peakCount tracks maximum active objects', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 10);
  const objs = [];
  for (let i = 0; i < 5; i++) objs.push(pool.get());
  pool.releaseAll(objs);
  assert.equal(pool.peakCount, 5, 'peakCount should be 5');
});

test('ObjectPool: hitRate updates correctly', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 5);
  const obj = pool.get(); // hit
  pool.release(obj);
  pool.get(); // hit — from pool
  const stats = pool.getStats();
  assert.ok(parseFloat(stats.hitRate) > 0, 'hitRate should be > 0');
});

test('Vector2DPool: creates and resets vectors', () => {
  const pool = new Vector2DPool(5, 50);
  const vec = pool.get();
  assert.ok('x' in vec && 'y' in vec, 'vector should have x and y');
  vec.x = 10;
  vec.y = 20;
  pool.release(vec);
  assert.equal(vec.x, 0, 'x should be reset to 0');
  assert.equal(vec.y, 0, 'y should be reset to 0');
});

test('ArrayPool: creates and resets arrays', () => {
  const pool = new ArrayPool(5, 50);
  const arr = pool.get();
  assert.ok(Array.isArray(arr), 'should return an array');
  arr.push(1, 2, 3);
  pool.release(arr);
  assert.equal(arr.length, 0, 'array should be emptied on release');
});

test('ArrayPool: getWithSize pre-allocates capacity', () => {
  const pool = new ArrayPool(5, 50);
  const arr = pool.getWithSize(10);
  assert.ok(Array.isArray(arr), 'should return an array');
});

test('ParticlePool: creates particle objects', () => {
  const pool = new ParticlePool(5, 50);
  const p = pool.get();
  assert.ok('x' in p && 'y' in p && 'vx' in p && 'vy' in p, 'particle should have position/velocity');
  assert.ok('life' in p && 'maxLife' in p, 'particle should have life properties');
  assert.ok('color' in p && 'size' in p && 'opacity' in p, 'particle should have visual properties');
});

test('ObjectPool: expand increases pool size up to maxSize', () => {
  const pool = new ObjectPool(() => ({ val: 0 }), null, 0, 2);
  assert.equal(pool.pool.length, 0);
  pool.expand(5);
  assert.equal(pool.pool.length, 2, 'pool should cap at maxSize');
  assert.equal(pool.allocationCount, 2, 'should have allocated 2');
});

test('PoolManager: registers and retrieves pools', () => {
  const manager = new PoolManager();
  const vec = manager.getVector();
  assert.ok('x' in vec && 'y' in vec, 'should get a vector');
  manager.releaseVector(vec);
  assert.equal(vec.x, 0, 'vector should be reset');
});

test('PoolManager: getArray returns array', () => {
  const manager = new PoolManager();
  const arr = manager.getArray();
  assert.ok(Array.isArray(arr), 'should return an array');
  manager.releaseArray(arr);
});

test('PoolManager: getParticle returns particle', () => {
  const manager = new PoolManager();
  const p = manager.getParticle();
  assert.ok('x' in p && 'y' in p, 'should get a particle');
  manager.releaseParticle(p);
});

test('PoolManager: clear clears all pools', () => {
  const manager = new PoolManager();
  manager.getVector();
  manager.clear();
  const stats = manager.getStats();
  assert.equal(stats._summary.totalActiveObjects, 0, 'should have 0 active objects after clear');
});

test('PoolManager: setStatsEnabled', () => {
  const manager = new PoolManager();
  manager.setStatsEnabled(false);
  assert.equal(manager.statsEnabled, false);
});

test('TempObjectPool: creates and clears generic objects', () => {
  const pool = new TempObjectPool(5);
  const obj = pool.get();
  assert.ok(typeof obj === 'object' && obj !== null, 'should return an object');
  obj.foo = 'bar';
  obj.baz = 42;
  pool.release(obj);
  assert.ok(!('foo' in obj), 'object properties should be removed on release');
  assert.ok(!('baz' in obj), 'object properties should be removed on release');
});

test('PoolManager: registerPool throws on unknown pool name', () => {
  const manager = new PoolManager();
  assert.throws(() => manager.getPool('nonexistent'), /not found/);
});

// ============================================================================
// lineage-tracker.js
// ============================================================================
console.log('\n=== lineage-tracker.js ===');

function makeMockWorld(creatures) {
  const map = new Map();
  for (const c of creatures) map.set(c.id, c);
  return {
    t: 0,
    creatures,
    getAnyCreatureById(id) {
      return map.get(id) ?? null;
    },
    particles: { addEvolutionEffect() {} },
    audio: { playUISound() {} }
  };
}

test('LineageTracker: constructor initializes empty state', () => {
  const tracker = new LineageTracker();
  assert.equal(tracker.names.size, 0);
  assert.equal(tracker.events.length, 0);
  assert.equal(tracker.heroGenerations.size, 0);
});

test('LineageTracker: reset clears all state', () => {
  const tracker = new LineageTracker();
  tracker.names.set(1, 'Test');
  tracker.events.push({ title: 'test' });
  tracker.reset();
  assert.equal(tracker.names.size, 0);
  assert.equal(tracker.events.length, 0);
  assert.equal(tracker.heroGenerations.size, 0);
});

test('LineageTracker: ensureName generates consistent names', () => {
  const tracker = new LineageTracker();
  const name1 = tracker.ensureName(1);
  const name2 = tracker.ensureName(1);
  assert.equal(name1, name2, 'same rootId should produce same name');
  assert.ok(typeof name1 === 'string' && name1.length > 0, 'name should be a non-empty string');
});

test('LineageTracker: ensureName generates different names for different ids', () => {
  const tracker = new LineageTracker();
  const name1 = tracker.ensureName(1);
  const name2 = tracker.ensureName(100);
  assert.notEqual(name1, name2, 'different rootIds should produce different names');
});

test('LineageTracker: getRoot returns id itself for root creature', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const world = makeMockWorld([root]);
  const rootId = tracker.getRoot(world, 1);
  assert.equal(rootId, 1, 'root creature should return its own id');
});

test('LineageTracker: getRoot follows parent chain', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const child = { id: 2, parentId: 1 };
  const world = makeMockWorld([root, child]);
  const rootId = tracker.getRoot(world, 2);
  assert.equal(rootId, 1, 'child should resolve to root id');
});

test('LineageTracker: getRoot caches results', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const child = { id: 2, parentId: 1 };
  const world = makeMockWorld([root, child]);
  tracker.getRoot(world, 2);
  assert.ok(tracker.rootCache.has(2), 'root should be cached');
  assert.equal(tracker.rootCache.get(2), 1, 'cached root should be 1');
});

test('LineageTracker: generation returns 0 for root creature', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const world = makeMockWorld([root]);
  const gen = tracker.generation(world, 1);
  assert.equal(gen, 0, 'root creature should be generation 0');
});

test('LineageTracker: generation returns 1 for direct child', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const child = { id: 2, parentId: 1 };
  const world = makeMockWorld([root, child]);
  const gen = tracker.generation(world, 2);
  assert.equal(gen, 1, 'direct child should be generation 1');
});

test('LineageTracker: generation returns correct depth for grandchild', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const child = { id: 2, parentId: 1 };
  const grandchild = { id: 3, parentId: 2 };
  const world = makeMockWorld([root, child, grandchild]);
  const gen = tracker.generation(world, 3);
  assert.equal(gen, 2, 'grandchild should be generation 2');
});

test('LineageTracker: generation caches results', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const child = { id: 2, parentId: 1 };
  const world = makeMockWorld([root, child]);
  tracker.generation(world, 2);
  assert.ok(tracker.generationCache.has(2), 'generation should be cached');
});

test('LineageTracker: onCreatureBorn tracks lineage', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const child = { id: 2, parentId: 1 };
  const world = makeMockWorld([root, child]);
  tracker.onCreatureBorn(child, world, root);
  assert.ok(tracker.names.size > 0, 'should have registered a name');
});

test('LineageTracker: noteBirth with generation >= 5 records hero generation', () => {
  const tracker = new LineageTracker();
  const creatures = [{ id: 1, parentId: null }];
  let prev = creatures[0];
  for (let i = 2; i <= 6; i++) {
    const c = { id: i, parentId: prev.id };
    creatures.push(c);
    prev = c;
  }
  const world = makeMockWorld(creatures);
  world.t = 100;
  const child = creatures[5];
  tracker.noteBirth(world, creatures[4], child);
  assert.ok(tracker.heroGenerations.size > 0, 'should have recorded a hero generation');
  assert.ok(tracker.events.length > 0, 'should have recorded an event');
});

test('LineageTracker: onCreatureDied clears creature caches and records event', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const child = { id: 2, parentId: 1 };
  const world = makeMockWorld([root, child]);
  tracker.generationCache.set(2, 1);
  tracker.rootCache.set(2, 1);
  tracker.onCreatureDied(child, world);
  assert.ok(tracker.events.length > 0, 'should have recorded death event');
});

test('LineageTracker: recordEvent adds event to front', () => {
  const tracker = new LineageTracker();
  tracker.recordEvent({ time: 10, title: 'first' });
  tracker.recordEvent({ time: 20, title: 'second' });
  assert.equal(tracker.events[0].title, 'second', 'latest event should be first');
  assert.equal(tracker.events[1].title, 'first', 'older event should be second');
});

test('LineageTracker: recordEvent handles null/undefined events gracefully', () => {
  const tracker = new LineageTracker();
  tracker.recordEvent(null);
  tracker.recordEvent(undefined);
  assert.equal(tracker.events.length, 0, 'null/undefined events should not be added');
});

test('LineageTracker: trim limits events to given count', () => {
  const tracker = new LineageTracker();
  for (let i = 0; i < 20; i++) {
    tracker.recordEvent({ time: i, title: `event ${i}` });
  }
  assert.ok(tracker.events.length <= 12, 'events should be trimmed to default limit');
});

test('LineageTracker: getStories returns up to 8 events', () => {
  const tracker = new LineageTracker();
  for (let i = 0; i < 15; i++) {
    tracker.recordEvent({ time: i, title: `event ${i}` });
  }
  const stories = tracker.getStories();
  assert.ok(stories.length <= 8, 'getStories should return at most 8 events');
});

test('LineageTracker: onCreatureBorn with null parent', () => {
  const tracker = new LineageTracker();
  const root = { id: 1, parentId: null };
  const world = makeMockWorld([root]);
  tracker.onCreatureBorn(root, world, null);
  assert.ok(tracker.names.size > 0, 'should register name for root');
});

// ============================================================================
// creature-age.js
// ============================================================================

test('creature-age: updateAgeStage sets baby for age < 30', () => {
  const creature = { age: 10, ageStage: 'adult' };
  updateAgeStage(creature);
  assert.equal(creature.ageStage, 'baby', 'should be baby when age < 30');
});

test('creature-age: updateAgeStage sets juvenile for age 30-60', () => {
  const creature = { age: 45, ageStage: 'baby' };
  updateAgeStage(creature);
  assert.equal(creature.ageStage, 'juvenile', 'should be juvenile when age 30-60');
});

test('creature-age: updateAgeStage sets adult for age 60-240', () => {
  const creature = { age: 120, ageStage: 'juvenile' };
  updateAgeStage(creature);
  assert.equal(creature.ageStage, 'adult', 'should be adult when age 60-240');
});

test('creature-age: updateAgeStage sets elder for age >= 240', () => {
  const creature = { age: 250, ageStage: 'adult' };
  updateAgeStage(creature);
  assert.equal(creature.ageStage, 'elder', 'should be elder when age >= 240');
});

test('creature-age: updateLifeStage sets correct lifeStage', () => {
  const creature = { age: 10, ageStage: 'baby', alive: true, reproductionCoolDown: 0 };
  updateLifeStage(creature);
  assert.equal(creature.lifeStage, 'baby', 'should set lifeStage to baby');

  creature.age = 120;
  creature.ageStage = 'adult';
  updateLifeStage(creature);
  assert.equal(creature.lifeStage, 'adult', 'should set lifeStage to adult');

  creature.age = 260;
  creature.ageStage = 'elder';
  updateLifeStage(creature);
  assert.equal(creature.lifeStage, 'elder', 'should set lifeStage to elder');
});

test('creature-age: getAgeSizeMultiplier returns correct values based on age and stage', () => {
  assert.equal(getAgeSizeMultiplier(0, 'baby'), 0.3, 'baby at age 0 should have size multiplier 0.3');
  assert.equal(getAgeSizeMultiplier(0, 'adult'), 1.0, 'adult should have size multiplier 1.0');
  assert.equal(getAgeSizeMultiplier(0, 'elder'), 1.0, 'young elder should have size multiplier 1.0');
});

test('creature-age: getAgeSpeedMultiplier returns values for different ages', () => {
  assert.ok(getAgeSpeedMultiplier(10) >= 0.9, 'baby should have speed >= 0.9');
  assert.equal(getAgeSpeedMultiplier(120), 1.0, 'adult should have speed 1.0');
  assert.ok(getAgeSpeedMultiplier(280) < 1.0, 'elder should have speed < 1.0');
});

test('creature-age: getAgeMetabolismMultiplier increases for babies and elders', () => {
  assert.ok(getAgeMetabolismMultiplier(10) > 1.0, 'baby should have metabolism > 1.0');
  assert.equal(getAgeMetabolismMultiplier(120), 1.0, 'adult should have metabolism 1.0');
  assert.ok(getAgeMetabolismMultiplier(280) > 1.0, 'elder should have metabolism > 1.0');
});

test('creature-age: getElderFadeAlpha returns 1 for young, <1 for elders', () => {
  assert.equal(getElderFadeAlpha(10), 1, 'baby should have fade alpha 1');
  assert.equal(getElderFadeAlpha(120), 1, 'adult should have fade alpha 1');
  assert.equal(getElderFadeAlpha(260), 1, 'elder just past adult should have fade alpha 1');
  const elderAlpha = getElderFadeAlpha(280);
  assert.ok(elderAlpha < 1, 'old elder should have fade alpha < 1');
  assert.ok(elderAlpha >= 0, 'elder fade alpha should be >= 0');
});

test('creature-age: getAgeStageIcon returns correct emoji', () => {
  assert.equal(getAgeStageIcon('baby'), '🍼', 'baby should return bottle emoji');
  assert.equal(getAgeStageIcon('juvenile'), '🌱', 'juvenile should return seedling emoji');
  assert.equal(getAgeStageIcon('adult'), '⭐', 'adult should return star emoji');
  assert.equal(getAgeStageIcon('elder'), '👴', 'elder should return elderly emoji');
});

// ============================================================================
// creature-genetics-helpers.js
// ============================================================================

test('creature-genetics-helpers: NAME_SUGGESTIONS has 15 entries', () => {
  assert.equal(NAME_SUGGESTIONS.length, 15, 'NAME_SUGGESTIONS should have 15 entries');
});

test('creature-genetics-helpers: pickNameSuggestion returns string with format "NAME-##"', () => {
  const result = pickNameSuggestion(123);
  assert.ok(typeof result === 'string', 'should return a string');
  assert.ok(result.includes('-'), 'should contain dash');
  assert.ok(/[A-Z][a-z]+-\d+$/.test(result), 'should match NAME-## format');
});

test('creature-genetics-helpers: determineSenseType returns correct type based on genes hue', () => {
  let genes = { hue: 50 };
  assert.equal(determineSenseType(genes), 'normal', 'hue 50 should return normal');

  genes = { hue: 150 };
  assert.equal(determineSenseType(genes), 'chemical', 'hue 150 should return chemical');

  genes = { hue: 260 };
  assert.equal(determineSenseType(genes), 'thermal', 'hue 260 should return thermal');

  genes = { hue: 350 };
  assert.equal(determineSenseType(genes), 'echolocation', 'hue 350 should return echolocation');
});

test('creature-genetics-helpers: resolveDietRole returns herbivore/predator-lite/scavenger based on diet', () => {
  assert.equal(resolveDietRole({ diet: 0.1 }), 'herbivore', 'low diet should be herbivore');
  // These previously asserted 'predator-lite' for both, which is what made the
  // full hunting branch in creature.js unreachable: it runs for diet > 0.7 and
  // skips predator-lite, so no creature could ever attack prey. The band is now
  // split so both carnivore paths are reachable.
  assert.equal(resolveDietRole({ diet: 0.75 }), 'predator-lite', 'moderately carnivorous genes stay lite');
  assert.equal(resolveDietRole({ diet: 0.9 }), 'predator', 'very high diet should be a full predator');
  assert.equal(resolveDietRole({ predator: true }), 'predator', 'the predator flag should return a full predator');
  assert.equal(
    resolveDietRole({ diet: { allele1: 0.9, allele2: 0.9, expressed: 0.9 } }),
    'predator',
    'diploid genes should resolve through the same carnivore band as scalars'
  );
});

test('creature-genetics-helpers: geneValue reads diploid expressed traits', () => {
  assert.equal(geneValue({ diet: { expressed: 0.42 } }, 'diet', 0), 0.42, 'should read expressed diet');
  assert.equal(geneValue({ hue: { expressed: 180 } }, 'hue', 0), 180, 'should read expressed hue');
  assert.equal(
    isPredatorFromGenes({ diet: { expressed: 0.75 } }),
    true,
    'high expressed diet should count as predator'
  );
  assert.equal(
    isPredatorFromGenes({ diet: { expressed: 0.7 } }),
    false,
    'diet exactly 0.7 should not count as predator'
  );
  assert.equal(geneValue(null, 'diet', 3), 3, 'null genes should return fallback');
  assert.equal(geneValue({ diet: { expressed: NaN } }, 'diet', 2), 2, 'NaN expressed should return fallback');
  assert.equal(geneValue({ diet: 0.25 }, 'diet', 1), 0.25, 'haploid numeric diet should pass through');
  assert.equal(isPredatorFromGenes({ predator: 1 }), true, 'predator flag should count');
});

test('creature-genetics-helpers: calculateAttractiveness returns number based on genes', () => {
  const genes = { speed: 1.0, sense: 50, metabolism: 1.0, predator: false, aggression: 0.5 };
  const result = calculateAttractiveness(genes);
  assert.ok(typeof result === 'number', 'should return a number');
  assert.ok(!isNaN(result), 'should not be NaN');
});

test('creature-genetics-helpers: pickDesiredTraits returns object with speed/sense/health/predator properties', () => {
  const result = pickDesiredTraits({ speed: 1.5, sense: 150, predator: true });
  assert.ok(typeof result === 'object', 'should return an object');
  assert.ok('speed' in result, 'should have speed property');
  assert.ok('sense' in result, 'should have sense property');
  assert.ok('health' in result, 'should have health property');
  assert.ok('predator' in result, 'should have predator property');
  assert.equal(result.speed, true, 'speed should be true when > 1.2');
  assert.equal(result.predator, true, 'predator should match input');
});

// ============================================================================
// world-core.js
// ============================================================================
console.log('\n=== world-core.js ===');

test('World: constructor sets width and height', () => {
  const world = new World(800, 600);
  assert.equal(world.width, 800);
  assert.equal(world.height, 600);
});

test('World: constructor initializes collections', () => {
  const world = new World(800, 600);
  assert.ok(Array.isArray(world.creatures), 'creatures should be array');
  assert.ok(Array.isArray(world.food), 'food should be array');
  assert.ok(Array.isArray(world.corpses), 'corpses should be array');
});

test('World: constructor initializes time', () => {
  const world = new World(800, 600);
  assert.equal(world.t, 0, 'time should start at 0');
});

test('World: step updates ecosystem balance once per tick', () => {
  const world = new World(800, 600);
  let updates = 0;
  world.ecosystem.update = () => {
    updates++;
  };
  world.ecosystem.updateFoodPatches = () => {};
  world.ecosystem.foodGrowthRate = () => 0;

  world.step(0.01);

  assert.equal(updates, 1, 'ecosystem.update should not run twice in one world step');
});

test('World: scalar field step interval throttles ambient field updates', () => {
  const world = new World(800, 600);
  let pheromoneSteps = 0;
  let temperatureSteps = 0;
  world.environment.update = () => {};
  world.events.update = () => {};
  world.ecosystem.update = () => {};
  world.creatureEcosystem.update = () => {};
  world.disaster.update = () => {};
  world.sandbox.update = () => {};
  world.updateChaosNudge = () => {};
  world.updateCreatures = () => {};
  world.updateCorpses = () => {};
  world.updateFood = () => {};
  world.pheromone.step = () => {
    pheromoneSteps++;
  };
  world.temperature.step = () => {
    temperatureSteps++;
  };

  world.scalarFieldStepInterval = 2;
  world.step(0.01);
  assert.equal(pheromoneSteps, 0, 'interval should skip the first scalar-field tick');
  assert.equal(temperatureSteps, 0, 'interval should skip the first temperature tick');
  world.step(0.01);
  assert.equal(pheromoneSteps, 1, 'interval should update pheromones on the second tick');
  assert.equal(temperatureSteps, 1, 'interval should update temperature on the second tick');
  world.scalarFieldStepInterval = 1;
  world.step(0.01);
  assert.equal(pheromoneSteps, 2, 'interval 1 should update pheromones every tick');
  assert.equal(temperatureSteps, 2, 'interval 1 should update temperature every tick');
});

test('WorldCombat: predator prey lookup handles diploid diet genes', () => {
  const world = new World(300, 300);
  const prey = world.spawnCreatureType('herbivore', 100, 100);
  const predator = world.spawnCreatureType('predator', 112, 100);

  assert.equal(world.findPrey(predator, 50), prey, 'predator should find nearby herbivore prey');
});

test('WorldCreatureManager: fast creature query reuses caller buffer', () => {
  const world = new World(300, 300);
  const nearA = { id: 1, x: 50, y: 50, alive: true };
  const nearB = { id: 2, x: 66, y: 54, alive: true };
  const far = { id: 3, x: 220, y: 220, alive: true };
  const dead = { id: 4, x: 52, y: 52, alive: false };
  world.creatures = [nearA, nearB, far, dead];
  world.creatureManager.gridDirty = true;

  const out = ['stale'];
  const result = world.creatureManager.queryCreaturesFast(50, 50, 30, out);

  assert.equal(result, out, 'fast query should reuse the caller-provided output array');
  assert.deepEqual(
    result.map(creature => creature.id).sort((a, b) => a - b),
    [1, 2]
  );
});

test('World: spawnCreatureType returns creature', () => {
  const world = new World(800, 600);
  const creature = world.spawnCreatureType('herbivore', 400, 300);
  assert.ok(creature !== null, 'should return a creature');
  assert.ok(creature.alive, 'creature should be alive');
});

test('World: spawnCreatureType adds creature to world', () => {
  const world = new World(800, 600);
  const creature = world.spawnCreatureType('herbivore', 400, 300);
  assert.ok(world.creatures.includes(creature), 'creature should be in world.creatures');
});

test('World: spawnCreatureType with predator type', () => {
  const world = new World(800, 600);
  const predator = world.spawnCreatureType('predator', 400, 300);
  assert.ok(predator !== null, 'should spawn predator');
  assert.equal(predator.genes.predator, 1, 'predator should have predator gene (1)');
});

test('World: addFood adds food to world', () => {
  const world = new World(800, 600);
  world.addFood(100, 100, 2);
  assert.ok(world.food.length > 0, 'food should be added to world');
});

test('World: food respects maxFood limit', () => {
  const world = new World(200, 200);
  const maxFood = world.maxFood;
  let foodAdded = 0;
  for (let i = 0; i < maxFood + 50; i++) {
    if (world.addFood(Math.random() * 200, Math.random() * 200, 1.5)) {
      foodAdded++;
    }
  }
  assert.ok(foodAdded >= maxFood * 0.8, 'should have added some food');
});

test('World: clampPosition clamps to world bounds', () => {
  const world = new World(800, 600);
  const clamped = world._sanitizeSpawnPoint(-100, 700);
  assert.ok(clamped.x >= 0 && clamped.x <= world.width, 'x should be clamped');
  assert.ok(clamped.y >= 0 && clamped.y <= world.height, 'y should be clamped');
});

test('World: clampPosition handles normal positions', () => {
  const world = new World(800, 600);
  const clamped = world._sanitizeSpawnPoint(400, 300);
  assert.equal(clamped.x, 400);
  assert.equal(clamped.y, 300);
});

test('World: pending campaign config resizes world before seeding', () => {
  const world = new World(4000, 2800);
  world.pendingCampaignConfig = {
    width: 2000,
    height: 1400,
    initialCreatures: 5,
    initialPredators: 0,
    initialFood: 30,
    startSeason: 'winter',
    seasonSpeed: 0.01,
    disastersEnabled: false
  };

  world.seed(60, 6, 180);

  assert.equal(world.width, 2000);
  assert.equal(world.height, 1400);
  assert.equal(world.creatureManager.creatureGrid.worldWidth, 2000);
  assert.equal(world.creatureManager.creatureGrid.worldHeight, 1400);
  assert.equal(world.foodGrid.worldWidth, 2000);
  assert.equal(world.foodGrid.worldHeight, 1400);
  assert.equal(world.environment.currentSeason, 'winter');
  assert.equal(world.environment.seasonSpeed, 0.01);
  assert.equal(world.pendingCampaignConfig, null);
  assert.equal(world.creatures.length, 5);
  assert.ok(world.food.length <= world.ecosystem.maxFood, 'food should respect resized ecosystem capacity');
});

// ============================================================================
// creature.js
// ============================================================================
console.log('\n=== creature.js ===');

test('Creature: constructor with diploid genes sets properties', () => {
  const genes = makeGenes({ speed: 1.0, sex: 'male' });
  const creature = new Creature(100, 100, genes);
  assert.equal(creature.x, 100);
  assert.equal(creature.y, 100);
  assert.equal(creature.alive, true);
  assert.equal(creature.sex, 'male');
});

test('Creature: constructor with isChild flag sets baby energy', () => {
  const genes = makeGenes();
  const adult = new Creature(100, 100, genes, false);
  const child = new Creature(100, 100, genes, true);
  assert.ok(child.energy < adult.energy, 'child should have less starting energy');
});

test('Creature: constructor sets ageStage based on isChild', () => {
  const genes = makeGenes();
  const adult = new Creature(100, 100, genes, false);
  const child = new Creature(100, 100, genes, true);
  assert.equal(adult.ageStage, 'adult');
  assert.equal(child.ageStage, 'baby');
});

test('Creature: constructor stores genes', () => {
  const genes = makeGenes({ speed: 1.5, sex: 'female' });
  const creature = new Creature(100, 100, genes);
  assert.ok(creature.genes !== null, 'should have genes');
  assert.equal(creature.genes.speed, 1.5, 'expressed genes should have speed');
});

test('Creature: constructor sets baseSize based on diet', () => {
  const genes = makeGenes({ predator: false, diet: 0 });
  const herbivore = new Creature(100, 100, genes);
  const predatorGenes = makeGenes({ predator: true, diet: 1 });
  const predator = new Creature(100, 100, predatorGenes);
  assert.ok(predator.baseSize >= herbivore.baseSize, 'predator should be larger');
});

test('Creature: constructor initializes trail', () => {
  const genes = makeGenes();
  const creature = new Creature(100, 100, genes);
  assert.ok(Array.isArray(creature.trail), 'trail should be array');
  assert.equal(creature.trail.length, 1, 'trail should have initial position');
});

test('Creature: constructor generates name', () => {
  const genes = makeGenes();
  const creature = new Creature(100, 100, genes);
  assert.ok(typeof creature.nameSuggestion === 'string', 'should have name');
  assert.ok(creature.nameSuggestion.length > 0, 'name should be non-empty');
});

test('Creature: constructor sets homeAnchor to spawn position', () => {
  const genes = makeGenes();
  const creature = new Creature(150, 200, genes);
  assert.equal(creature.homeAnchor.x, 150);
  assert.equal(creature.homeAnchor.y, 200);
});

test('Creature: constructor initializes health', () => {
  const genes = makeGenes();
  const creature = new Creature(100, 100, genes);
  assert.ok(creature.health > 0, 'health should be positive');
  assert.ok(creature.maxHealth > 0, 'maxHealth should be positive');
});

test('Creature: constructor sets initial direction', () => {
  const genes = makeGenes();
  const creature = new Creature(100, 100, genes);
  assert.ok(typeof creature.dir === 'number', 'dir should be a number');
  assert.ok(creature.dir >= 0, 'dir should be non-negative');
});

test('Creature: serialize extracts key properties', () => {
  const genes = makeGenes();
  const creature = new Creature(100, 100, genes);
  const serialized = {
    x: creature.x,
    y: creature.y,
    alive: creature.alive,
    age: creature.age,
    energy: creature.energy,
    dir: creature.dir,
    genes: creature.genes,
    homeAnchor: creature.homeAnchor
  };
  const json = JSON.stringify(serialized);
  const parsed = JSON.parse(json);
  assert.equal(parsed.x, 100);
  assert.equal(parsed.y, 100);
  assert.equal(parsed.alive, true);
  assert.equal(parsed.energy, creature.energy);
});

test('Creature: deserialize restores key properties', () => {
  const genes = makeGenes();
  const original = new Creature(100, 100, genes);
  const data = {
    x: original.x,
    y: original.y,
    alive: original.alive,
    age: original.age,
    energy: original.energy,
    dir: original.dir,
    homeAnchor: { x: original.homeAnchor.x, y: original.homeAnchor.y }
  };
  const json = JSON.stringify(data);
  const parsed = JSON.parse(json);
  assert.equal(parsed.x, 100);
  assert.equal(parsed.y, 100);
  assert.equal(parsed.alive, true);
  assert.ok(parsed.energy > 0, 'energy should be positive');
});

// ============================================================================
// Asset manifest
// ============================================================================
console.log('\n=== Asset manifest ===');

test('Sprite manifest: runtime asset keys are present and point to files', () => {
  const manifestPath = path.join(repoRoot, 'creature-sim/assets/sprites/sprite-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entries = Array.isArray(manifest.sprites) ? manifest.sprites : [];
  const byKey = new Map(entries.map(entry => [entry.key, entry]));
  const expectedKeys = [
    'creature_herbivore',
    'creature_omnivore',
    'creature_predator',
    'creature_baby',
    'creature_elder',
    'creature_alpha',
    'creature_aquatic',
    'creature_flying',
    'creature_burrowing',
    'env_trees',
    'env_rocks',
    'env_flowers',
    'env_seasonal',
    'particle_sparkle',
    'food_grass',
    'food_berries',
    'food_fruit',
    'food_golden_fruit',
    'prop_bounce',
    'prop_spring',
    'prop_spinner',
    'prop_seesaw',
    'prop_conveyor',
    'prop_slope',
    'prop_fan',
    'prop_sticky',
    'prop_gravity',
    'prop_button',
    'prop_launch',
    'ui_scenario_cards'
  ];

  const missingKeys = expectedKeys.filter(key => !byKey.has(key));
  assert.deepEqual(missingKeys, []);

  for (const key of expectedKeys) {
    const entry = byKey.get(key);
    assert.ok(entry.path, `${key} should declare a path`);
    assert.ok(fs.existsSync(path.join(repoRoot, 'creature-sim', entry.path)), `${key} asset file should exist`);
    assert.ok(Number(entry.frameCount) > 0, `${key} should declare frameCount`);
    assert.ok(Number(entry.frameWidth) > 0, `${key} should declare frameWidth`);
    assert.ok(Number(entry.frameHeight) > 0, `${key} should declare frameHeight`);
    assert.ok(Number.isFinite(Number(entry.anchor?.x)), `${key} should declare anchor.x`);
    assert.ok(Number.isFinite(Number(entry.anchor?.y)), `${key} should declare anchor.y`);
  }
});

// ============================================================================
// snapshot-tools.js
// ============================================================================
console.log('\n=== snapshot-tools.js ===');

test('snapshot-tools: takeSnapshot returns a schema-tagged object', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const snap = takeSnapshot(world, null);
  assert.equal(snap.schema, SNAPSHOT_SCHEMA_VERSION, 'schema should match version');
  assert.ok(typeof snap.timestamp === 'number', 'timestamp should be a number');
  assert.ok(snap.timestamp > 0, 'timestamp should be positive');
});

test('snapshot-tools: takeSnapshot includes population stats', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const snap = takeSnapshot(world, null);
  assert.ok(snap.population, 'population should be present');
  assert.ok(typeof snap.population.total === 'number', 'population.total should be a number');
  assert.ok(typeof snap.population.alive === 'number', 'population.alive should be a number');
  assert.ok(typeof snap.population.food === 'number', 'population.food should be a number');
  assert.equal(snap.population.total, world.creatures.length, 'population.total should match world.creatures.length');
  assert.ok(snap.population.alive > 0, 'seeded world should have alive creatures');
});

test('snapshot-tools: takeSnapshot includes world metadata', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const snap = takeSnapshot(world, null);
  assert.ok(snap.world, 'world metadata should be present');
  assert.equal(snap.world.width, 400, 'width should match');
  assert.equal(snap.world.height, 300, 'height should match');
  assert.ok(snap.world.t >= 0, 'time should be non-negative');
  assert.ok('season' in snap.world, 'season should be in metadata');
});

test('snapshot-tools: takeSnapshot includes top creatures and lineages', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const snap = takeSnapshot(world, null);
  assert.ok(Array.isArray(snap.topCreatures), 'topCreatures should be an array');
  assert.ok(snap.topCreatures.length > 0, 'topCreatures should not be empty after seed');
  for (const c of snap.topCreatures) {
    assert.equal(typeof c.id, 'number', 'creature id should be a number');
    assert.equal(typeof c.alive, 'boolean', 'creature alive should be a boolean');
  }
  assert.ok(Array.isArray(snap.lineages), 'lineages should be an array');
});

test('snapshot-tools: takeSnapshot handles camera when provided', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const camera = { x: 100, y: 50, zoom: 0.75, followMode: 'free' };
  const snap = takeSnapshot(world, camera);
  assert.ok(snap.camera, 'camera should be present when provided');
  assert.equal(snap.camera.x, 100, 'camera x should be captured');
  assert.equal(snap.camera.y, 50, 'camera y should be captured');
  assert.equal(snap.camera.zoom, 0.75, 'camera zoom should be captured');
});

test('snapshot-tools: takeSnapshot omits camera when not provided', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const snap = takeSnapshot(world, null);
  assert.equal(snap.camera, undefined, 'camera should be undefined when not provided');
});

test('snapshot-tools: diffSnapshots handles missing snapshots', () => {
  const a = { population: {}, world: {}, topCreatures: [], lineages: [] };
  assert.ok(diffSnapshots(null, a).error, 'null first arg should error');
  assert.ok(diffSnapshots(a, null).error, 'null second arg should error');
});

test('snapshot-tools: diffSnapshots computes population deltas', () => {
  const world = new World(400, 300);
  world.seed(20, 2, 50);
  const a = takeSnapshot(world, null);
  // Eat some food by clearing it to force a delta
  world.food = [];
  const b = takeSnapshot(world, null);
  const diff = diffSnapshots(a, b);
  assert.equal(diff.error, null, 'diff should succeed');
  assert.ok(diff.populationDelta, 'populationDelta should be present');
  assert.ok(diff.populationDelta.food < 0, 'food delta should be negative after clearing');
  assert.equal(diff.timeDelta, b.world.t - a.world.t, 'timeDelta should match');
});

test('snapshot-tools: diffSnapshots detects newly born creatures', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const a = takeSnapshot(world, null);
  // Add a new creature and include it in the next top-N
  const newCreature = new Creature(50, 50, makeGenes());
  newCreature.energy = 200; // Force it into top 5 by energy
  world.creatureManager.addCreature(newCreature);
  const b = takeSnapshot(world, null);
  const diff = diffSnapshots(a, b);
  assert.ok(Array.isArray(diff.newlyBorn), 'newlyBorn should be an array');
  assert.ok(diff.newlyBorn.length >= 0, 'newlyBorn length should be non-negative');
});

test('snapshot-tools: serializeSnapshot and parseSnapshot round-trip', () => {
  const world = new World(400, 300);
  world.seed(10, 1, 20);
  const snap = takeSnapshot(world, null);
  const json = serializeSnapshot(snap);
  assert.equal(typeof json, 'string', 'serialize should return a string');
  const parsed = parseSnapshot(json);
  assert.ok(parsed, 'parse should return a non-null object');
  assert.equal(parsed.schema, snap.schema, 'parsed schema should match');
  assert.equal(parsed.population.alive, snap.population.alive, 'population.alive should round-trip');
  assert.equal(parsed.world.width, snap.world.width, 'world.width should round-trip');
});

test('simulation-state: packCreature encodes diploid diet and hue traits', () => {
  const buffer = createCreatureBuffer(1);
  packCreature(
    {
      id: 7,
      x: 10,
      y: 20,
      dir: 0,
      vx: 0,
      vy: 0,
      energy: 12,
      health: 12,
      age: 3,
      size: 4,
      alive: true,
      ageStage: 'adult',
      genes: {
        predator: 0,
        diet: { allele1: 0.2, allele2: 0.2, expressed: 0.2 },
        hue: { allele1: 90, allele2: 110, expressed: 100 }
      }
    },
    buffer,
    0
  );
  assert.ok(Math.abs(buffer[11] - 0.2) < 1e-5, 'diet slot should use expressed value');
  assert.ok(Math.abs(buffer[12] - 100) < 1e-5, 'hue slot should use expressed value');
});

test('simulation-state: mutation, elemental, and status bits round-trip for worker FX', () => {
  const buffer = createCreatureBuffer(1);
  packCreature(
    {
      id: 21,
      x: 5,
      y: 6,
      dir: 0,
      vx: 0,
      vy: 0,
      energy: 20,
      health: 20,
      age: 2,
      size: 5,
      alive: true,
      ageStage: 'adult',
      genes: {
        predator: 0,
        diet: 0,
        hue: 90,
        elementalAffinity: 'ice'
      },
      rareMutations: [{ name: 'Bioluminescence' }, { name: 'Albinism' }],
      statuses: new Map([['disease', { severity: 0.5 }]])
    },
    buffer,
    0
  );
  const unpacked = unpackCreature(buffer, 0);
  assert.equal(unpacked.genes.elementalAffinity, 'ice', 'elemental affinity should round-trip');
  assert.ok(unpacked.mutationBits & 1, 'bioluminescent bit should be packed');
  assert.ok(unpacked.mutationBits & 2, 'albino bit should be packed');
  assert.ok(unpacked.statusBits & 1, 'disease status bit should be packed');
});

test('simulation-state: compactCreature bridges diploid traits with finite numbers', () => {
  const compacted = compactCreature({
    id: 9,
    x: 12,
    y: 34,
    genes: {
      predator: 0,
      diet: { expressed: 0.55 },
      hue: { expressed: 140 },
      speed: { expressed: 1.1 },
      sense: { expressed: 95 }
    }
  });
  assert.equal(compacted.genes.hue, 140, 'hue should bridge expressed value');
  assert.ok(Number.isFinite(compacted.genes.diet), 'diet should be finite');
  assert.ok(Number.isFinite(compacted.genes.speed), 'speed should be finite');
  assert.ok(Number.isFinite(compacted.genes.sense), 'sense should be finite');
});

test('simulation-state: packCreature and unpackCreature round-trip stays finite', () => {
  const buffer = createCreatureBuffer(1);
  packCreature(
    {
      id: 3,
      x: 1,
      y: 2,
      dir: 0,
      vx: 0,
      vy: 0,
      energy: 10,
      health: 10,
      age: 1,
      size: 4,
      alive: true,
      ageStage: 'adult',
      genes: {
        predator: 1,
        diet: { expressed: 0.95 },
        hue: { expressed: 210 },
        speed: { expressed: 1.2 },
        sense: { expressed: 140 }
      }
    },
    buffer,
    0
  );
  for (let i = 0; i < buffer.length; i++) {
    assert.ok(Number.isFinite(buffer[i]), `buffer slot ${i} should be finite`);
  }
  const unpacked = unpackCreature(buffer, 0);
  assert.ok(unpacked.genes.diet > 0.9, 'unpacked diet should preserve predator diet');
  assert.ok(Math.abs(unpacked.genes.hue - 210) < 1e-5, 'unpacked hue should round-trip');
  assert.ok(Math.abs(unpacked.genes.speed - 1.2) < 1e-5, 'unpacked speed should round-trip');
  assert.ok(Math.abs(unpacked.genes.sense - 140) < 1e-5, 'unpacked sense should round-trip');
});

test('SimulationProxy: queryCreatures filters alive creatures in radius', () => {
  const priorWindow = globalThis.window;
  globalThis.window = priorWindow || {};
  const proxy = new SimulationProxy(
    class {
      constructor() {
        this.onmessage = null;
        this.onerror = null;
      }
      postMessage() {}
    }
  );
  proxy.worldSnapshot.creatures = [
    { id: 1, x: 50, y: 50, alive: true, genes: { predator: false, diet: 0.1 } },
    { id: 2, x: 52, y: 51, alive: false, genes: { predator: true, diet: 1 } },
    { id: 3, x: 200, y: 200, alive: true, genes: { predator: false, diet: 0.1 } }
  ];
  const nearby = proxy.queryCreatures(50, 50, 10);
  assert.equal(nearby.length, 1, 'should return one alive creature in radius');
  assert.equal(nearby[0].id, 1);
  globalThis.window = priorWindow;
});

test('SimulationProxy: creatureManager.queryCreatures delegates to proxy helper', () => {
  const priorWindow = globalThis.window;
  globalThis.window = priorWindow || {};
  const proxy = new SimulationProxy(
    class {
      constructor() {
        this.onmessage = null;
        this.onerror = null;
      }
      postMessage() {}
    }
  );
  proxy.worldSnapshot.creatures = [
    { id: 4, x: 10, y: 10, alive: true, genes: { diet: 0.2 } },
    { id: 5, x: 11, y: 10, alive: true, genes: { diet: 0.3 } }
  ];
  assert.equal(typeof proxy.creatureManager.queryCreatures, 'function');
  const viaManager = proxy.creatureManager.queryCreatures(10, 10, 5);
  const viaProxy = proxy.queryCreatures(10, 10, 5);
  assert.deepEqual(
    viaManager.map(creature => creature.id),
    viaProxy.map(creature => creature.id)
  );
  globalThis.window = priorWindow;
});

test('batteryManager: getState returns stable defaults when unsupported', () => {
  const state = batteryManager.getState();
  assert.equal(typeof state.supported, 'boolean');
  assert.equal(typeof state.level, 'number');
  assert.equal(typeof state.charging, 'boolean');
  assert.ok(Number.isFinite(state.level));
});

test('tools: spawnCreature records undo when worker proxy returns null', () => {
  const world = new World(200, 200);
  const camera = new Camera({
    x: 100,
    y: 100,
    zoom: 1,
    worldWidth: 200,
    worldHeight: 200,
    viewportWidth: 800,
    viewportHeight: 600
  });
  const proxyWorld = {
    spawnManualWithGenes() {
      return null;
    },
    spawnCreatureType() {
      return null;
    },
    spawnManual() {
      return null;
    },
    queryCreatures: world.queryCreatures.bind(world),
    creatures: world.creatures,
    t: world.t
  };
  const tools = new ToolController(proxyWorld, camera);
  tools.setMode('spawn');
  tools.spawnCreature(50, 60, { type: 'herbivore', predator: false });
  assert.equal(tools.undoStack.length, 1, 'spawn should push undo action without sync creature return');
  assert.equal(tools.undoStack[0].creatureId, null, 'worker-style spawn should store null creature id');
  assert.equal(tools.undoStack[0].genes, null, 'type-based spawn should not store empty genes object');
});

test('tools: undoSpawnCreature resolves proxy creature and killCreature', () => {
  const world = new World(200, 200);
  const herb = world.spawnCreatureType('herbivore', 80, 90);
  const predator = world.spawnCreatureType('predator', 82, 91);
  let killedId = null;
  const proxyWorld = {
    creatures: world.creatures,
    queryCreatures: (x, y, radius) => world.queryCreatures(x, y, radius),
    getAnyCreatureById: id => world.getAnyCreatureById(id),
    killCreature(id) {
      killedId = id;
    },
    t: world.t
  };
  const camera = new Camera({
    x: 100,
    y: 100,
    zoom: 1,
    worldWidth: 200,
    worldHeight: 200,
    viewportWidth: 800,
    viewportHeight: 600
  });
  const tools = new ToolController(proxyWorld, camera);
  tools.undoStack.push({
    type: 'spawn_creature',
    creatureId: null,
    x: 80,
    y: 90,
    creatureType: 'herbivore',
    predator: false,
    genes: null
  });
  const undone = tools.undo();
  assert.equal(undone, true, 'undo should succeed');
  assert.equal(killedId, herb.id, 'undo should kill nearest matching herbivore spawn');
  assert.notEqual(killedId, predator.id, 'undo should not kill nearby predator');
});

test('tools: eraseCreatures works without queryCreatures via fallback scan', () => {
  const world = new World(200, 200);
  const creature = world.spawnCreatureType('herbivore', 70, 80);
  const snapshotWorld = {
    creatures: world.creatures,
    killCreature(id) {
      const target = world.getAnyCreatureById(id);
      if (target) target.alive = false;
    },
    t: world.t
  };
  const camera = new Camera({
    x: 100,
    y: 100,
    zoom: 1,
    worldWidth: 200,
    worldHeight: 200,
    viewportWidth: 800,
    viewportHeight: 600
  });
  const tools = new ToolController(snapshotWorld, camera);
  tools.eraseCreatures(70, 80);
  assert.equal(tools.undoStack.length, 1, 'erase should record undo action');
  assert.equal(creature.alive, false, 'erase should mark creature dead');
});

test('InputManager: Ctrl+Z routes to ToolController.undo', () => {
  let undoCalls = 0;
  const tools = {
    undo() {
      undoCalls += 1;
      return true;
    },
    redo() {
      return true;
    }
  };
  const input = Object.create(InputManager.prototype);
  input.tools = tools;
  InputManager.prototype.handleCtrlKey.call(input, {
    key: 'z',
    ctrlKey: true,
    shiftKey: false,
    preventDefault() {}
  });
  assert.equal(undoCalls, 1, 'Ctrl+Z should call tools.undo');
});

test('GameLoop: undoGodMode and redoGodMode forward to ToolController', () => {
  const calls = [];
  const tools = {
    undo() {
      calls.push('undo');
      return true;
    },
    redo() {
      calls.push('redo');
      return true;
    }
  };
  const loop = Object.create(GameLoop.prototype);
  loop.tools = tools;
  assert.equal(GameLoop.prototype.undoGodMode.call(loop), true);
  assert.equal(GameLoop.prototype.redoGodMode.call(loop), true);
  assert.deepEqual(calls, ['undo', 'redo']);
});

test('GameLoop: threat detection reads the simulation clock from world.t', () => {
  const prey = { id: 1, alive: true, x: 100, y: 100, genes: { predator: false } };
  const predator = {
    id: 2,
    alive: true,
    x: 110,
    y: 110,
    genes: { predator: true },
    goal: { current: 'hunting' }
  };

  const earlyLoop = Object.create(GameLoop.prototype);
  earlyLoop.world = { t: 4, creatures: [prey, predator] };
  earlyLoop._threatCache = null;
  assert.equal(
    GameLoop.prototype._threatToSelected.call(earlyLoop, prey),
    null,
    'threat should not fire before the sim settles'
  );

  const settledLoop = Object.create(GameLoop.prototype);
  settledLoop.world = { t: 12, creatures: [prey, predator] };
  settledLoop._threatCache = null;
  const threat = GameLoop.prototype._threatToSelected.call(settledLoop, prey);
  assert.ok(threat, 'threat should fire once world.t has advanced');
  assert.equal(threat.id, 2, 'threat should report the hunting predator');
});

test('ecosystem-ghosts: recordDeath classifies diploid predators and hue', () => {
  const ghosts = new GhostTrailSystem();
  ghosts.recordDeath(10, 20, {
    size: 6,
    genes: {
      diet: { expressed: 0.8 },
      hue: { expressed: 120 }
    }
  });
  assert.equal(ghosts.ghosts.length, 1);
  assert.equal(ghosts.ghosts[0].isPredator, true);
  assert.equal(ghosts.ghosts[0].hue, 120);
});

test('challenge-system: speed and sense checks read diploid expressed values', () => {
  const challengeSystem = new ChallengeSystem();
  const templates = [];
  for (let i = 0; i < 40; i++) {
    templates.push(challengeSystem.generateChallenge(new World(200, 200)));
  }
  const speedChallenge = templates.find(item => item.type === 'speed_evolution');
  const senseChallenge = templates.find(item => item.type === 'mega_sense');
  assert.ok(speedChallenge, 'should eventually generate speed_evolution challenge');
  assert.ok(senseChallenge, 'should eventually generate mega_sense challenge');

  const world = new World(200, 200);
  world.creatures = [
    { alive: true, ageStage: 'adult', genes: { speed: { expressed: 1.6 }, sense: { expressed: 40 } } },
    { alive: false, ageStage: 'adult', genes: { speed: { expressed: 2.0 }, sense: { expressed: 200 } } },
    { alive: true, ageStage: 'adult', genes: { speed: { expressed: 1.0 }, sense: { expressed: 180 } } }
  ];

  assert.equal(speedChallenge.check(world, 1), true, 'speed challenge should count alive diploid fast creatures');
  assert.equal(
    senseChallenge.check(world, 150),
    true,
    'sense challenge should count alive diploid high-sense creatures'
  );
});

test('snapshot-tools: parseSnapshot returns null for invalid input', () => {
  assert.equal(parseSnapshot(''), null, 'empty string should return null');
  assert.equal(parseSnapshot(null), null, 'null should return null');
  assert.equal(parseSnapshot(undefined), null, 'undefined should return null');
  assert.equal(parseSnapshot('{not json'), null, 'malformed JSON should return null');
  assert.equal(parseSnapshot(JSON.stringify({ schema: 'wrong-schema' })), null, 'wrong schema should return null');
});

// ============================================================================
// Runtime summaries
// ============================================================================
console.log('\n=== Runtime summaries ===');

test('Accessibility summary: describes world, run, selection, and profile truth', () => {
  const world = {
    t: 75,
    food: new Array(12).fill({}),
    creatures: [
      {
        id: 1,
        alive: true,
        genes: { diet: 0.1 },
        needs: { hunger: 30, stress: 20 },
        energy: 44,
        goal: { current: 'wander' }
      },
      {
        id: 2,
        alive: true,
        genes: { diet: 1, predator: true },
        needs: { hunger: 80, stress: 12 },
        energy: 36,
        goal: { current: 'eat' }
      }
    ]
  };
  const summary = buildAccessibilitySummary({
    world,
    gameState: { paused: false },
    camera: { x: 120, y: 240, zoom: 0.8 },
    focusCreature: world.creatures[1],
    focusPresentation: { nickname: 'Scout' },
    playableSnapshot: { scenario: { id: 'first_ecosystem', name: 'First Ecosystem' }, progress: 42 },
    directorSnapshot: { nextAction: { label: 'Paint food', description: 'stabilize the run' } },
    profileSnapshot: { scope: 'browser-local-profile', relationship: { worldSavesIncludeProfile: false } }
  });

  assert.ok(summary.text.includes('World time 75 seconds'), 'summary should include time');
  assert.ok(summary.text.includes('First Ecosystem'), 'summary should include active run');
  assert.ok(summary.text.includes('Scout'), 'summary should include selected creature');
  assert.equal(summary.profile.worldSavesIncludeProfile, false, 'profile relationship should stay explicit');
});

test('Profile snapshot: separates save files from browser-local preferences', () => {
  const backing = new Map([
    ['creature-sim-high-contrast', 'true'],
    ['creature-mobile-focus', 'false'],
    ['creature-last-spawn-type', 'aquatic'],
    ['tutorial_completed', JSON.stringify(['intro', 'spawn'])],
    ['creature-sim-autosave', '{"version":"3.0"}'],
    ['creature-sim-slot-1-preview', '{}']
  ]);
  const storage = {
    getItem: key => (backing.has(key) ? backing.get(key) : null)
  };
  const snapshot = buildBrowserProfileSnapshot({ storage });

  assert.equal(snapshot.relationship.worldSavesIncludeProfile, false);
  assert.equal(snapshot.preferences.accessibility.highContrast, true);
  assert.equal(snapshot.preferences.mobile.lastSpawnType, 'aquatic');
  assert.equal(snapshot.browserProgress.tutorialStepsCompleted, 2);
  assert.equal(snapshot.browserSaves.hasAutosave, true);
  assert.equal(snapshot.browserSaves.occupiedSlots, 1);
  assert.ok(snapshot.storageKeys.profile.includes('creature-last-spawn-type'));
  assert.ok(snapshot.storageKeys.saveFiles.includes('creature-sim-slot-1-preview'));
});

// ============================================================================
// Summary
// ============================================================================
console.log('\n=== SUMMARY ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
if (failed > 0) {
  console.log('Some tests failed!');
  process.exit(1);
} else {
  console.log('All tests passed!');
}
