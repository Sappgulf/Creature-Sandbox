import { geneValue } from './creature-genetics-helpers.js';
import { intervention } from './field-biology.js';
import { mulberry32, setWorldSeed } from './utils.js';
export function observeFuture(data, { World, Creature, saveSystem, eventSystem, makeGenes, BiomeGenerator }) {
  const { state, version, tuning } = data.snapshot;
  let elapsed = 0;
  Math.random = mulberry32(data.seed + '/ambient');
  Date.now = () => 1700000000000 + Math.round(elapsed * 1000);
  setWorldSeed(data.seed);
  const world = new World(state.width, state.height, { seed: data.seed });
  saveSystem.deserialize({ world: state, version }, World, Creature, null, makeGenes, BiomeGenerator, world);
  if (Number.isFinite(tuning.foodRate)) world.environment.foodRateMultiplier = tuning.foodRate;
  Object.assign(world.autoBalanceSettings, tuning.autoBalance);
  if (typeof tuning.randomDisasters === 'boolean') world.randomDisasters = tuning.randomDisasters;
  const initial = world.creatures.filter(c => c.alive !== false).length;
  let offspring = 0,
    losses = 0;
  eventSystem.on('creature:born', () => offspring++);
  eventSystem.on('creature:died', () => losses++);
  const beforeFood = world.food.length,
    beforeRefuge = world.environment.calmZones.length;
  if (data.treatment === 'winter') {
    const env = world.environment;
    env.currentSeason = 'winter';
    env.seasonIndex = env.seasonCycle.indexOf('winter');
    env.seasonTime = 0;
    env.seasonPhase = 0;
    env.applySeasonConfig(env.seasonConfigs.winter, { announce: false });
  } else intervention(world, data.target, data.treatment);
  const startingSeason = world.environment.currentSeason;
  const foodAdded = world.food.length - beforeFood,
    refugesAdded = world.environment.calmZones.length - beforeRefuge;
  const duration = data.duration === 180 ? 180 : 45;
  for (let i = 0; i < duration * 30; i++) {
    world.step(1 / 30);
    elapsed = (i + 1) / 30;
  }
  const living = world.creatures.filter(c => c.alive !== false);
  const averageTrait = key =>
    living.length ? (living.reduce((sum, c) => sum + geneValue(c.genes, key), 0) / living.length).toFixed(2) : '—';
  self.postMessage({
    type: 'FIELD_RESULT',
    data: {
      initial,
      foodAdded,
      refugesAdded,
      startingSeason,
      population: living.length,
      offspring,
      losses,
      food: world.food.length,
      stress: Math.round(living.reduce((n, c) => n + (c.needs?.stress || 0), 0) / Math.max(1, living.length)),
      meanSpeed: averageTrait('speed'),
      meanSense: averageTrait('sense'),
      seconds: elapsed
    }
  });
}
