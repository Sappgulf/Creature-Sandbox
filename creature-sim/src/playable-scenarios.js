import { gameState } from './game-state.js';
import { eventSystem, GameEvents } from './event-system.js';
import { clamp } from './utils.js';
import { collectGameplayMetrics } from './gameplay-objectives.js';
import { buildScenarioResult } from './upgrade-data.js';

export const GUIDED_EXPEDITION_STEPS = ['observe', 'influence', 'discover', 'preserve'];

export function formatExpeditionTime(seconds) {
  const whole = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

function randAround(center, radius) {
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.sqrt(Math.random()) * radius;
  return {
    x: center.x + Math.cos(angle) * dist,
    y: center.y + Math.sin(angle) * dist
  };
}

function foodPerCreature(metrics) {
  return metrics.alive > 0 ? metrics.food / metrics.alive : 0;
}

// tuning.foodRate multiplies meadow regrowth. Meadows now scale with map area
// (FOOD_PATCHES.AREA_PER_PATCH: 18 → 45 on the default world), so every value
// below was scaled by 18/45 (0.4) to keep each scenario's absolute food supply.
// Meadow placement also brings food closer to the herd, which helps every run.
export const PLAYABLE_SCENARIOS = [
  {
    id: 'first_ecosystem',
    artFrame: 0,
    icon: '🌱',
    name: 'Herd Rescue',
    fantasy: 'Read a fragile herd, make one careful nudge, and keep its recovery alive.',
    objective: 'Keep 25 creatures alive with average stress under 60 for 2 minutes.',
    targetSeconds: 120,
    minAlive: 25,
    maxStress: 60,
    // A rescue has to need rescuing: it opens in a shortage with auto-balance
    // off, so the player's feeding decides it. foodRate is 0.15 because meadows
    // now scale with the map (FOOD_PATCHES.AREA_PER_PATCH); the 0.5 it used to
    // carry on 18 meadows supplied ~2.5x too much. Measured at 2 minutes, three
    // runs each (main-thread headless, one 12-food paint click per 10s near the
    // herd for the assisted runs): idle 20–24 alive (objective 25), assisted
    // 25–30 alive with average stress 0–27 (objective: stress under 60).
    setup: { herbivore: 24, omnivore: 4, predator: 2, food: 90, props: ['spring'] },
    tuning: { mode: 'balanced', foodRate: 0.15, disasters: false, autoBalance: false },
    guidedLoop: true,
    steps: [
      'Observe · Inspect the herd before acting',
      'Influence · Paint food near the herd',
      'Discover · Pin one family line',
      'Preserve · Finish the rescue with 25+ animals and low stress'
    ]
  },
  {
    id: 'peaceful_garden',
    artFrame: 1,
    icon: '🌿',
    name: 'Peaceful Garden',
    fantasy: 'Grow a stable, low-stress population without letting food run thin.',
    objective: 'Reach 45 living creatures while keeping food above 140.',
    targetSeconds: 240,
    minAlive: 45,
    minFood: 140,
    setup: { herbivore: 36, omnivore: 8, predator: 3, aquatic: 4, food: 260, props: ['bounce', 'calm'] },
    tuning: { mode: 'chill', foodRate: 0.54, disasters: false },
    steps: ['Paint food into empty pockets', 'Keep predators below pressure level', 'Let babies reach adulthood']
  },
  {
    id: 'predator_pressure',
    artFrame: 2,
    icon: '🦁',
    name: 'Predator Pressure',
    fantasy: 'Keep the ecosystem alive while predators hunt enough to matter.',
    objective: 'Survive 3 minutes with 5+ predators and 30+ total creatures.',
    targetSeconds: 180,
    minAlive: 30,
    minPredators: 5,
    setup: { herbivore: 42, omnivore: 6, predator: 7, food: 220, props: ['fan'] },
    tuning: { mode: 'frontier', foodRate: 0.4, disasters: true },
    steps: ['Feed prey clusters', 'Calm panicked areas', 'Remove predators only if the herd collapses']
  },
  {
    id: 'winter_survival',
    artFrame: 3,
    icon: '❄️',
    name: 'Winter Survival',
    fantasy: 'Food grows slowly. Help the population make it through scarcity.',
    objective: 'Keep 32 creatures alive for 4 minutes with limited food.',
    targetSeconds: 240,
    minAlive: 32,
    setup: { herbivore: 38, omnivore: 6, predator: 4, food: 130, props: ['calm'] },
    tuning: { mode: 'balanced', foodRate: 0.25, disasters: false, season: 'winter' },
    steps: [
      'Paint food sparingly near hungry groups',
      'Use calm zones to save energy',
      'Avoid spawning too many predators'
    ]
  },
  {
    id: 'tiny_island',
    artFrame: 4,
    icon: '🏝️',
    name: 'Tiny Island',
    fantasy: 'A dense pocket of life needs stress management more than raw population.',
    objective: 'Keep 20 creatures alive and average stress under 55 for 3 minutes.',
    targetSeconds: 180,
    minAlive: 20,
    maxStress: 55,
    setup: { herbivore: 22, omnivore: 4, predator: 3, food: 115, props: ['conveyor', 'spring'], radius: 280 },
    tuning: { mode: 'balanced', foodRate: 0.36, disasters: false },
    steps: ['Use calm zones when crowded', 'Open space with food trails', 'Keep predator pressure modest']
  },
  {
    id: 'mutation_lab',
    artFrame: 5,
    icon: '🧬',
    name: 'Mutation Lab',
    fantasy: 'Protect variant creatures long enough to see their roles emerge.',
    objective: 'Keep aquatic, flying, and burrowing variants alive for 3 minutes.',
    targetSeconds: 180,
    minAlive: 24,
    minVariants: 3,
    setup: { herbivore: 18, omnivore: 4, predator: 3, aquatic: 5, flying: 4, burrowing: 4, food: 210 },
    tuning: { mode: 'chill', foodRate: 0.48, disasters: false },
    steps: ['Select variants to read their needs', 'Feed across biomes', 'Avoid crowding one region']
  },
  {
    id: 'prop_playground',
    artFrame: 6,
    icon: '🧩',
    name: 'Prop Playground',
    fantasy: 'Turn the sim into a toybox without wiping out the herd.',
    objective: 'Place 4 props while keeping 28 creatures alive for 2 minutes.',
    targetSeconds: 120,
    minAlive: 28,
    minProps: 4,
    setup: {
      herbivore: 32,
      omnivore: 5,
      predator: 2,
      food: 240,
      props: ['bounce', 'spring', 'fan', 'conveyor', 'launch']
    },
    tuning: { mode: 'chill', foodRate: 0.52, disasters: false },
    steps: ['Place props at the edge of herds', 'Use gentle throws', 'Calm stressed creatures after chaos']
  },
  {
    id: 'lineage_guardian',
    artFrame: 0,
    icon: '🧬',
    name: 'Lineage Guardian',
    fantasy: 'Protect one family line long enough for a fourth generation to emerge.',
    objective: 'Reach generation 4 while keeping 26+ creatures alive.',
    // An actual fourth generation remains the limiting condition. Do not
    // make a successful lineage idle until an unrelated ten-minute clock.
    targetSeconds: 180,
    minAlive: 26,
    minGeneration: 4,
    setup: { herbivore: 30, omnivore: 8, predator: 3, food: 250, props: ['calm', 'spring'] },
    tuning: { mode: 'balanced', foodRate: 0.48, disasters: false },
    steps: ['Pin a founder', 'Feed their descendants', 'Avoid predator pressure near nests']
  },
  {
    id: 'season_cycle',
    artFrame: 3,
    icon: '🍂',
    name: 'Four Season Chain',
    fantasy: 'Guide a herd through changing resource pressure.',
    objective: 'Survive 4 minutes with stable food and stress.',
    targetSeconds: 240,
    minAlive: 34,
    minFood: 120,
    maxStress: 60,
    setup: { herbivore: 40, omnivore: 6, predator: 4, food: 210, props: ['calm'] },
    tuning: { mode: 'balanced', foodRate: 0.38, disasters: true },
    steps: ['Build food buffer in spring', 'Calm crowded summer clusters', 'Protect elders in winter']
  },
  {
    id: 'tool_mastery',
    artFrame: 6,
    icon: '🛠️',
    name: 'Tool Mastery',
    fantasy: 'Learn each intervention without drowning the world in UI.',
    objective: 'Use props and calm zones while keeping 25+ creatures alive.',
    targetSeconds: 150,
    minAlive: 25,
    minProps: 5,
    setup: { herbivore: 28, omnivore: 5, predator: 2, food: 210, props: ['bounce', 'fan', 'gravity', 'spring'] },
    tuning: { mode: 'chill', foodRate: 0.5, disasters: false },
    steps: ['Place a bounce pad', 'Place a fan', 'Drop a calm zone near stress']
  },
  {
    id: 'mutation_showcase',
    artFrame: 5,
    icon: '✨',
    name: 'Mutation Showcase',
    fantasy: 'Inspect unusual variants in a controlled lab setup.',
    objective: 'Keep all 3 variant roles alive for 3 minutes.',
    targetSeconds: 180,
    minAlive: 24,
    minVariants: 3,
    setup: { herbivore: 14, omnivore: 4, predator: 2, aquatic: 6, flying: 6, burrowing: 6, food: 240, props: ['calm'] },
    tuning: { mode: 'chill', foodRate: 0.52, disasters: false },
    steps: [
      'Follow each variant type',
      'Use the inspector to compare traits',
      'Save the seed if the mix is interesting'
    ]
  },
  {
    id: 'drought_rescue',
    artFrame: 3,
    icon: '☀️',
    name: 'Drought Rescue',
    fantasy: 'Food regrows slowly and stress rises if you overreact.',
    objective: 'Keep 30 creatures alive with 90+ food and stress under 58.',
    targetSeconds: 210,
    minAlive: 30,
    minFood: 90,
    maxStress: 58,
    // Predators 4 -> 2 (2026-10-18): the baseline lost 24-44 creatures to combat per run
    // while predators rose to 6-7. Now assisted runs pass 3 of 3 (was 1 of 3) and idle 1 of 3 (was 0 of 3).
    setup: { herbivore: 34, omnivore: 6, predator: 2, food: 115, props: ['calm', 'fan'] },
    // Auto-balance topped food back up and cancelled the drought, so the run
    // completed with no input. Off: idle now fails; placing food near the
    // herd completed it at 214s with 64 alive.
    tuning: { mode: 'balanced', foodRate: 0.22, disasters: true, season: 'summer', autoBalance: false },
    steps: ['Paint small food trails', 'Calm crowded pockets', 'Keep predators away from starving groups']
  },
  {
    id: 'apex_balance',
    artFrame: 2,
    icon: '👑',
    name: 'Apex Balance',
    fantasy: 'Maintain a serious hunter population without letting prey crash.',
    objective: 'Survive with 8+ predators, 36+ total creatures, and a food buffer.',
    targetSeconds: 210,
    minAlive: 36,
    minPredators: 8,
    minFood: 110,
    setup: { herbivore: 50, omnivore: 8, predator: 9, food: 230, props: ['conveyor', 'calm'] },
    tuning: { mode: 'frontier', foodRate: 0.41, disasters: true },
    steps: ['Feed prey clusters first', 'Follow hunters on the edge', 'Remove pressure only if births stop']
  },
  {
    id: 'variant_crossing',
    artFrame: 5,
    icon: '🌈',
    name: 'Variant Crossing',
    fantasy: 'Guide mixed movement types through a crowded crossing.',
    objective: 'Keep all three variant roles alive while stress stays under 60.',
    targetSeconds: 240,
    minAlive: 30,
    minVariants: 3,
    maxStress: 60,
    setup: {
      herbivore: 20,
      omnivore: 5,
      predator: 3,
      aquatic: 6,
      flying: 6,
      burrowing: 6,
      food: 245,
      props: ['slope', 'fan', 'spring', 'calm']
    },
    tuning: { mode: 'chill', foodRate: 0.47, disasters: false },
    steps: ['Follow one of each variant', 'Open food corridors', 'Calm the crossing before stress spikes']
  },
  {
    id: 'stress_sanctuary',
    artFrame: 1,
    icon: '🛟',
    name: 'Stress Sanctuary',
    fantasy: 'Turn a tense crowd into a calmer refuge without losing population.',
    objective: 'Keep 28 creatures alive, stress under 48, and food above 135.',
    targetSeconds: 210,
    minAlive: 28,
    minFood: 135,
    maxStress: 48,
    setup: {
      herbivore: 68,
      omnivore: 10,
      predator: 0,
      food: 480,
      props: ['calm', 'spring', 'fan', 'calm'],
      radius: 780
    },
    tuning: { mode: 'chill', foodRate: 0.58, disasters: false, autoBalance: false, season: 'spring' },
    steps: [
      'Calm the densest herd first',
      'Paint food outside crowded pockets',
      'Watch stress before spawning more life'
    ]
  },
  {
    id: 'scavenger_bridge',
    artFrame: 4,
    icon: '🌉',
    name: 'Scavenger Bridge',
    fantasy: 'Keep omnivores useful while prey and predators cross the same corridor.',
    objective: 'Survive with 38+ creatures, 4+ predators, and a food buffer.',
    targetSeconds: 225,
    minAlive: 38,
    minPredators: 4,
    minFood: 125,
    setup: {
      herbivore: 92,
      omnivore: 20,
      predator: 20,
      food: 540,
      props: ['conveyor', 'calm', 'bounce', 'calm'],
      radius: 820
    },
    tuning: { mode: 'frontier', foodRate: 0.57, disasters: false, autoBalance: false, season: 'autumn' },
    steps: ['Feed the bridge exits', 'Follow scavengers after hunts', 'Use calm zones if the corridor panics']
  },
  {
    id: 'nursery_watch',
    artFrame: 6,
    icon: '🍼',
    name: 'Nursery Watch',
    fantasy: 'A baby boom is fragile: keep the youngest alive while hunters circle.',
    objective: 'Keep 26 creatures alive with 6+ babies through 2 generations.',
    // Babies are a live count of creatures under 30 s old, so eight at once was rare: the
    // baseline (8 at 180 s) passed 0 of 6 probe runs. Six at 300 s passed 11 of 12 across two batches.
    targetSeconds: 300,
    minAlive: 26,
    minBabies: 6,
    minGeneration: 2,
    setup: { herbivore: 32, omnivore: 6, predator: 3, food: 265, props: ['calm', 'spring'] },
    tuning: { mode: 'balanced', foodRate: 0.51, disasters: false, season: 'spring' },
    steps: ['Feed the nursery cluster', 'Keep breeding pairs calm', 'Leave hunters room at the edge']
  },
  {
    id: 'storm_chasers',
    artFrame: 4,
    icon: '⛈️',
    name: 'Storm Chasers',
    fantasy: 'Disaster fronts roll through; keep the herd fed and moving.',
    objective: 'Survive the storm season with 34+ creatures, 4+ predators, and food in reserve.',
    targetSeconds: 210,
    minAlive: 34,
    minPredators: 4,
    minFood: 110,
    maxStress: 66,
    setup: { herbivore: 48, omnivore: 8, predator: 7, food: 265, props: ['calm', 'fan', 'conveyor'] },
    tuning: { mode: 'frontier', foodRate: 0.38, disasters: true, season: 'autumn' },
    steps: ['Stock food between storms', 'Calm panicked herds', 'Follow the healthiest group']
  }
];

const PLAYABLE_VARIANT_ROLE_COUNT = 3;
// Worker-mode runs queue their setup spawns and read them back from the world
// mirror a few frames later. Until this much run time has passed, an empty
// mirror says nothing about the ecosystem, so it cannot fail the run.
const RUN_START_GRACE_SECONDS = 1.5;

export function validatePlayableScenarioDefinitions(scenarios = PLAYABLE_SCENARIOS) {
  return scenarios.flatMap(scenario => {
    const issues = [];
    if (!scenario?.id) issues.push('missing scenario id');
    if (Number(scenario?.minVariants || 0) > PLAYABLE_VARIANT_ROLE_COUNT) {
      issues.push(
        `minVariants ${scenario.minVariants} exceeds the ${PLAYABLE_VARIANT_ROLE_COUNT} defined variant roles`
      );
    }
    if (Number(scenario?.targetSeconds || 0) <= 0) issues.push('targetSeconds must be positive');
    return issues.length ? [{ id: scenario?.id || '(unknown)', issues }] : [];
  });
}

/**
 * Shared source of truth for a scenario's win-condition objectives. Used both
 * for the live session-goal cards (PlayableScenarios._scenarioGoals) and for
 * ScenarioRegistry.getObjectives so the two never drift apart again. Every
 * requirement that _evaluateRun ANDs together must produce a card here, or a
 * run can fail/succeed for a reason the player never saw.
 */
export function buildScenarioObjectives(scenario) {
  const goals = [
    {
      id: `${scenario.id}_survive`,
      type: 'survival_time',
      icon: '⏳',
      target: scenario.targetSeconds,
      description: `Run for ${formatExpeditionTime(scenario.targetSeconds)}`
    },
    {
      id: `${scenario.id}_population`,
      type: 'population',
      icon: '🐾',
      target: scenario.minAlive || 20,
      description: `Keep ${scenario.minAlive || 20}+ creatures alive`
    }
  ];

  if (scenario.minPredators) {
    goals.push({
      id: `${scenario.id}_predators`,
      type: 'predator_count',
      icon: '🦁',
      target: scenario.minPredators,
      description: `Keep ${scenario.minPredators}+ predators alive`
    });
  }
  if (scenario.minFood) {
    goals.push({
      id: `${scenario.id}_food`,
      type: 'food_available',
      icon: '🌿',
      target: scenario.minFood,
      description: `Keep ${scenario.minFood}+ food available`
    });
  }
  if (scenario.minVariants) {
    goals.push({
      id: `${scenario.id}_variants`,
      type: 'variant_alive',
      icon: '🧬',
      target: scenario.minVariants,
      description: `Keep ${scenario.minVariants} variant roles alive`
    });
  }
  if (scenario.minBabies) {
    goals.push({
      id: `${scenario.id}_babies`,
      type: 'baby_count',
      icon: '🍼',
      target: scenario.minBabies,
      description: `Keep ${scenario.minBabies}+ babies alive`
    });
  }
  if (scenario.minProps) {
    goals.push({
      id: `${scenario.id}_props`,
      type: 'prop_places',
      icon: '🧩',
      target: scenario.minProps,
      description: `Place ${scenario.minProps}+ sandbox props`
    });
  }
  if (scenario.minGeneration) {
    goals.push({
      id: `${scenario.id}_generation`,
      type: 'lineage_generation',
      icon: '🌳',
      target: scenario.minGeneration,
      description: `Reach generation ${scenario.minGeneration}`
    });
  }
  if (scenario.maxStress) {
    goals.push({
      id: `${scenario.id}_stress`,
      type: 'stress_cap',
      icon: '🌤️',
      target: scenario.maxStress,
      description: `Keep average stress under ${scenario.maxStress}`
    });
  }

  return goals;
}

// Actual scenario thresholds drive both completion and the player-facing list.
export function buildExpeditionRequirements(scenario, metrics, elapsed) {
  const fields = {
    survival_time: ['Time', 'elapsed'],
    population: ['Alive', 'alive'],
    predator_count: ['Predators', 'predators'],
    food_available: ['Food', 'food'],
    variant_alive: ['Variant roles', 'variants'],
    baby_count: ['Babies', 'babies'],
    prop_places: ['Props placed', 'propPlacements'],
    lineage_generation: ['Generation', 'maxGeneration'],
    stress_cap: ['Stress', 'averageStress']
  };
  const hints = {
    survival_time: 'Habitat goals are met. Keep watching until the simulation clock reaches its target.',
    population: 'Introduce grazers with Spawn near a fresh food patch, then watch their survival.',
    predator_count: 'Spawn a predator away from the center of the herd; keep prey fed.',
    food_available: 'Use Food to paint in the habitat, especially beside hungry animals.',
    variant_alive: 'Open Spawn for aquatic, flying and burrowing animals. Keep these roles alive.',
    baby_count: 'Feed breeding pairs and give young animals a quiet refuge. Babies must be born naturally.',
    prop_places: 'Open Station Index → Sandbox Props, then place props on open ground.',
    lineage_generation:
      'Follow a family and keep it fed and calm. Descendants must mature and reproduce; manual spawns are not generations.',
    stress_cap: 'Place a refuge beside the stressed herd, or use a calm zone. Give animals time to settle.'
  };
  return buildScenarioObjectives(scenario).map(goal => {
    const [label, key] = fields[goal.type];
    const actual = key === 'elapsed' ? elapsed : Number(metrics[key] || 0),
      cap = goal.type === 'stress_cap';
    const value =
      key === 'elapsed'
        ? `${formatExpeditionTime(actual)} / ${formatExpeditionTime(goal.target)}`
        : cap
          ? `${Math.ceil(actual * 10) / 10} / max ${goal.target}`
          : `${actual} / ${goal.target}`;
    return {
      id: goal.id,
      label,
      value,
      hint: hints[goal.type],
      met: cap ? actual <= goal.target : actual >= goal.target
    };
  });
}

export class PlayableScenarios {
  constructor({
    world,
    camera,
    gameplayModes = null,
    sessionGoals = null,
    notifications = null,
    audio = null,
    moments = null,
    autoDirector = null,
    upgradeController = null
  } = {}) {
    this.world = world;
    this.camera = camera;
    this.gameplayModes = gameplayModes;
    this.sessionGoals = sessionGoals;
    this.notifications = notifications;
    this.audio = audio;
    this.moments = moments;
    this.autoDirector = autoDirector;
    this.upgradeController = upgradeController;
    this.activeRun = null;
    this.lastFailure = null;
    this.sandboxModeId = null;
    this.lastSnapshot = this._emptySnapshot();
    this._updateTimer = 0;
    this.progress = this._loadProgress();
  }

  getScenarios() {
    return PLAYABLE_SCENARIOS.map(scenario => ({
      ...scenario,
      progress: this.progress[scenario.id] || { completions: 0, bestSeconds: null }
    }));
  }

  getActiveScenario() {
    return this.activeRun?.scenario || null;
  }

  startScenario(id, { announce = true } = {}) {
    const scenario = PLAYABLE_SCENARIOS.find(item => item.id === id) || PLAYABLE_SCENARIOS[0];
    if (!this.world) return null;

    this.lastFailure = null;
    if (!this.sandboxModeId) this.sandboxModeId = this.gameplayModes?.getActiveMode?.()?.id ?? null;
    this.moments?.resetHabitat?.();
    this._resetWorldForScenario(scenario);
    this._applyTuning(scenario);

    const now = this.world.t ?? 0;
    this.activeRun = {
      id: scenario.id,
      scenario,
      startedAt: now,
      completed: false,
      failed: false,
      state: 'running',
      guidedSteps: [],
      elapsed: 0,
      progress: 0
    };

    gameState.sessionMetaVisible = true;
    gameState.clearSelection();
    // AutoDirector.canDirect() checks autoDirectorEnabled; scenario runs keep
    // the authored cinematic camera without forcing the Watch Mode UI. A short
    // grace keeps the authored opening framing stable before cinematics begin.
    gameState.autoDirectorEnabled = true;
    this.autoDirector?.setGrace?.(3000);
    // Story mode uses slower, more cinematic pans on dramatic events; scenario
    // runs are the authored place for that language.
    if (this.autoDirector) this.autoDirector.storyMode = true;

    if (this.sessionGoals) {
      this.sessionGoals.setGoals?.(this._scenarioGoals(scenario), { announce: false });
    }

    if (this.camera) {
      this.camera.x = this.world.width * 0.5;
      this.camera.y = this.world.height * 0.5;
      this.camera.targetX = this.camera.x;
      this.camera.targetY = this.camera.y;
      // 0.8 keeps food above the sprite threshold (0.75) so scenario openings
      // show authored assets instead of flat fallback circles.
      const compact = Number(this.camera.viewportWidth) > 0 && this.camera.viewportWidth <= 520;
      this.camera.zoom = Math.max(
        this.camera.minZoom || 0.1,
        Math.min(compact ? 0.87 : 1.15, this.camera.maxZoom || 3)
      );
      this.camera.targetZoom = this.camera.zoom;
    }

    this.lastSnapshot = this._buildSnapshot();
    if (announce) {
      this.notifications?.show?.(`${scenario.icon} ${scenario.name}: ${scenario.objective}`, 'info', 3600);
      this.audio?.playUISound?.('success');
    }
    this.moments?.logMoment?.({
      type: `scenario_${scenario.id}`,
      icon: scenario.icon,
      text: `${scenario.name} started`,
      x: this.world.width * 0.5,
      y: this.world.height * 0.5,
      worldTime: this.world.t
    });
    eventSystem.emit(GameEvents.SCENARIO_STARTED, { id: scenario.id, name: scenario.name });
    this._emitUpdate();
    return this.getSnapshot();
  }

  recordGuidedStep(step) {
    const run = this.activeRun;
    if (!run?.scenario.guidedLoop || run.state !== 'running' || !GUIDED_EXPEDITION_STEPS.includes(step)) return;
    if (!run.guidedSteps.includes(step)) {
      run.guidedSteps.push(step);
      this.lastSnapshot = { ...this.lastSnapshot, guidedSteps: [...run.guidedSteps] };
    }
  }

  update(dt = 0) {
    // A result is a receipt; the habitat can continue without rewriting it.
    if (this.activeRun?.completed) return;
    this._updateTimer += dt;
    if (this._updateTimer < 0.35) return;
    this._updateTimer = 0;

    if (gameState.selectedId != null) this.recordGuidedStep('observe');
    if (gameState.lineageRootId != null) this.recordGuidedStep('discover');
    this.lastSnapshot = this._buildSnapshot();
    this._evaluateRun();
    this._emitUpdate();
  }

  getSnapshot() {
    return this.lastSnapshot || this._emptySnapshot();
  }

  serialize() {
    return {
      progress: this.progress,
      failure: this.lastFailure,
      sandboxModeId: this.sandboxModeId,
      activeRun: this.activeRun
        ? {
            id: this.activeRun.id,
            startedAt: Number(this.activeRun.startedAt ?? 0),
            elapsed: Number(this.activeRun.elapsed ?? 0),
            progress: Number(this.activeRun.progress ?? 0),
            completed: !!this.activeRun.completed,
            failed: !!this.activeRun.failed,
            state: this.activeRun.state || 'running',
            guidedSteps: this.activeRun.guidedSteps,
            scenario: {
              id: this.activeRun.scenario?.id,
              name: this.activeRun.scenario?.name,
              objective: this.activeRun.scenario?.objective,
              icon: this.activeRun.scenario?.icon
            }
          }
        : null,
      lastSnapshot: this.lastSnapshot
    };
  }

  restore(data, { announce = false } = {}) {
    if (!data || typeof data !== 'object') return false;
    if (data.progress && typeof data.progress === 'object') {
      this.progress = { ...this.progress, ...data.progress };
      this._saveProgress();
    }

    const savedRun = data.activeRun;
    const scenario = savedRun?.id ? PLAYABLE_SCENARIOS.find(item => item.id === savedRun.id) : null;
    const failure = data.failure;
    this.lastFailure =
      !savedRun?.id &&
      failure?.state === 'failed' &&
      failure.metrics &&
      typeof failure.reason === 'string' &&
      PLAYABLE_SCENARIOS.some(s => s.id === failure.scenario?.id)
        ? failure
        : null;
    if (!scenario) {
      this.activeRun = null;
      this.sandboxModeId = null;
      gameState.autoDirectorEnabled = false;
      if (this.autoDirector) this.autoDirector.storyMode = false;
      this.lastSnapshot = this._buildSnapshot();
      this._emitUpdate();
      return !savedRun?.id;
    }

    const worldTime = Number(this.world?.t ?? 0);
    const elapsed = Math.max(0, Number(savedRun.elapsed ?? 0));
    const startedAt = Number.isFinite(Number(savedRun.startedAt))
      ? Number(savedRun.startedAt)
      : Math.max(0, worldTime - elapsed);

    const savedMode = this.gameplayModes?.getModes?.().find(mode => mode.id === data.sandboxModeId);
    this.sandboxModeId = savedMode?.id ?? this.sandboxModeId ?? this.gameplayModes?.getActiveMode?.()?.id ?? null;
    // Season, phase and weather came from the save, not the opening preset.
    this._applyTuning(scenario, { setStartingSeason: false });
    this.activeRun = {
      id: scenario.id,
      scenario,
      startedAt,
      completed: !!savedRun.completed,
      failed: !!savedRun.failed,
      state: savedRun.state || 'running',
      guidedSteps: GUIDED_EXPEDITION_STEPS.filter(
        step =>
          (Array.isArray(savedRun.guidedSteps) && savedRun.guidedSteps.includes(step)) ||
          (step === 'preserve' && savedRun.completed && scenario.guidedLoop)
      ),
      elapsed,
      progress: Number(savedRun.progress ?? 0)
    };

    gameState.sessionMetaVisible = true;
    gameState.autoDirectorEnabled = true;
    this.autoDirector?.setGrace?.(2000);
    if (this.autoDirector) this.autoDirector.storyMode = true;

    if (this.sessionGoals) {
      this.sessionGoals.setGoals?.(this._scenarioGoals(scenario), { announce: false });
    }

    this.lastSnapshot = data.lastSnapshot?.active
      ? {
          ...data.lastSnapshot,
          scenario: { ...data.lastSnapshot.scenario, ...this._scenarioSummary(scenario) },
          failure: null,
          guidedSteps: [...this.activeRun.guidedSteps]
        }
      : this._buildSnapshot();
    if (savedRun.completed && !this.lastSnapshot.result) {
      // Older saves may have stored live measurements taken after the win.
      const finish = data.progress?.[scenario.id]?.lastResult || this.progress[scenario.id]?.lastResult;
      if (finish) {
        this.lastSnapshot.elapsed = finish.seconds;
        this.lastSnapshot.metrics = {
          ...this.lastSnapshot.metrics,
          alive: finish.alive,
          food: finish.food,
          averageStress: finish.stress,
          foodPerCreature: foodPerCreature(finish)
        };
        this.lastSnapshot.result = finish;
      }
    }
    this.lastSnapshot.requirements = buildExpeditionRequirements(
      scenario,
      this.lastSnapshot.metrics || {},
      this.lastSnapshot.elapsed || 0
    );
    if (announce) {
      this.notifications?.show?.(`${scenario.icon} ${scenario.name} restored`, 'info', 2200);
    }
    this._emitUpdate();
    return true;
  }

  _resetWorldForScenario(scenario) {
    this.world.reset?.();
    if (Array.isArray(this.world.food)) this.world.food.length = 0;
    if (Array.isArray(this.world.corpses)) this.world.corpses.length = 0;
    this.world.sandbox?.clear?.();
    // Scenario prop goals must count the player's placements, not the props
    // the scenario itself authored. Clear the running session counters before
    // this run's goals are installed.
    this.sessionGoals?.resetForNewSession?.({ refreshGoals: false });
    // Stale death/combat particles from the previous world would otherwise
    // drift through the freshly authored scenario for several seconds.
    this.world.particles?.clear?.();

    const center = { x: this.world.width * 0.5, y: this.world.height * 0.5 };
    const radius = scenario.setup.radius || 520;
    const spawnTypes = ['herbivore', 'omnivore', 'predator', 'aquatic', 'flying', 'burrowing'];
    for (const type of spawnTypes) {
      const count = scenario.setup[type] || 0;
      for (let i = 0; i < count; i++) {
        const pos = randAround(center, radius);
        this.world.spawnCreatureType?.(type, pos.x, pos.y);
      }
    }

    for (let i = 0; i < (scenario.setup.food || 0); i++) {
      const pos = randAround(center, radius * 1.15);
      this.world.addFood?.(pos.x, pos.y);
    }

    const props = scenario.setup.props || [];
    // Authored setup props must not increment the player's placement counters,
    // or "Place 4 props" would start already complete.
    const sessionGoals = this.sessionGoals;
    if (sessionGoals) sessionGoals._suppressCounters = true;
    try {
      props.forEach((type, index) => {
        if (type === 'calm') {
          // Use the proper mutator instead of assigning restZones directly --
          // in worker mode `world` is a SimulationProxy where restZones is a
          // read-only getter (mirrors the worker's snapshot), so a direct
          // assignment throws and crashes every scenario with a 'calm' prop.
          this.world.addRestZone?.(center.x + (index - 0.5) * 160, center.y + 180, 145);
          return;
        }
        const pos = randAround(center, radius * 0.55);
        this.world.sandbox?.addProp?.(type, pos.x, pos.y);
      });
    } finally {
      if (sessionGoals) sessionGoals._suppressCounters = false;
    }

    this.world.ensureSpatial?.();
  }

  _applyTuning(scenario, { setStartingSeason = true } = {}) {
    const tuning = scenario.tuning || {};
    if (tuning.mode && this.gameplayModes) {
      this.gameplayModes.applyMode(tuning.mode, { announce: false });
    }
    if (this.world.environment && Number.isFinite(tuning.foodRate)) {
      this.world.environment.foodRateMultiplier = tuning.foodRate;
    }
    if (typeof tuning.disasters === 'boolean') {
      this.world.randomDisasters = tuning.disasters;
    }
    if (typeof tuning.autoBalance === 'boolean' && this.world.autoBalanceSettings) {
      this.world.autoBalanceSettings.enabled = tuning.autoBalance;
    }
    if (setStartingSeason && tuning.season) {
      // Worker mode: apply via the worker command so the real environment
      // changes. The old gate on environment.seasonCycle was never present on
      // the proxy snapshot, so scenario start-seasons silently did nothing.
      if (typeof this.world.setSeason === 'function') {
        this.world.setSeason(tuning.season);
      } else if (this.world.environment) {
        const seasonOrder = ['spring', 'summer', 'autumn', 'winter'];
        const idx = seasonOrder.indexOf(tuning.season);
        if (idx >= 0) {
          this.world.environment.currentSeason = tuning.season;
          this.world.environment.seasonIndex = idx;
          const config = this.world.environment.seasonConfigs?.[tuning.season];
          if (config) {
            this.world.environment.applySeasonConfig?.(config, { announce: false });
          }
        }
      }
    }
  }

  _restoreSandboxMode() {
    const mode = this.sandboxModeId || this.gameplayModes?.getActiveMode?.()?.id;
    this.sandboxModeId = null;
    if (mode) this.gameplayModes?.applyMode?.(mode, { announce: false });
  }

  _scenarioGoals(scenario) {
    return buildScenarioObjectives(scenario).map(goal => ({ ...goal, progress: 0, completed: false }));
  }

  _collectMetrics() {
    // Session counters live on SessionGoals; without forwarding them the
    // scenario objective cards always read 0 (e.g. "Place 4 props").
    const sessionGoals = this.sessionGoals;
    return collectGameplayMetrics(this.world, {
      founderId: gameState.lineageRootId,
      manualSpawns: sessionGoals?.manualSpawns,
      creatureThrows: sessionGoals?.creatureThrows,
      propTriggers: sessionGoals?.propTriggers,
      propPlacements: sessionGoals?.propPlacements,
      godActions: sessionGoals?.godActions
    });
  }

  /**
   * Scenario elapsed time, resilient to the worker's async reset: the reset
   * lands a few frames after startScenario(), so the first snapshots can still
   * carry the previous session's world clock. If world time ever moves behind
   * startedAt, treat the new clock as authoritative and rebase.
   */
  _elapsedSeconds() {
    if (!this.activeRun) return 0;
    const worldTime = Number(this.world?.t ?? 0);
    if (!Number.isFinite(this.activeRun.startedAt) || worldTime < this.activeRun.startedAt) {
      this.activeRun.startedAt = 0;
    }
    return Math.max(0, worldTime - this.activeRun.startedAt);
  }

  _evaluateRun() {
    if (!this.activeRun || this.activeRun.completed || this.activeRun.failed) return;
    const snapshot = this.lastSnapshot;
    const scenario = this.activeRun.scenario;
    const metrics = snapshot.metrics;
    const elapsed = this._elapsedSeconds();
    const timeProgress = clamp(elapsed / Math.max(1, scenario.targetSeconds), 0, 1);
    const populationProgress = clamp(metrics.alive / Math.max(1, scenario.minAlive || 1), 0, 1);
    const foodProgress = scenario.minFood ? clamp(metrics.food / scenario.minFood, 0, 1) : 1;
    const predatorProgress = scenario.minPredators ? clamp(metrics.predators / scenario.minPredators, 0, 1) : 1;
    const stressProgress = scenario.maxStress
      ? clamp(1 - Math.max(0, metrics.averageStress - scenario.maxStress) / 60, 0, 1)
      : 1;
    const variantProgress = scenario.minVariants ? clamp(metrics.variants / scenario.minVariants, 0, 1) : 1;
    const babyProgress = scenario.minBabies ? clamp(metrics.babies / scenario.minBabies, 0, 1) : 1;
    const propProgress = scenario.minProps ? clamp(metrics.propPlacements / scenario.minProps, 0, 1) : 1;
    const generationProgress = scenario.minGeneration ? clamp(metrics.maxGeneration / scenario.minGeneration, 0, 1) : 1;
    const progress = Math.min(
      timeProgress,
      populationProgress,
      foodProgress,
      predatorProgress,
      stressProgress,
      variantProgress,
      babyProgress,
      propProgress,
      generationProgress
    );

    this.activeRun.elapsed = elapsed;
    this.activeRun.progress = progress;
    snapshot.progress = Math.round(progress * 100);

    const collapseThreshold = Math.max(6, Math.floor((scenario.minAlive || 20) * 0.35));
    if (metrics.alive <= 0 && elapsed >= RUN_START_GRACE_SECONDS) {
      this._failRun('No living creatures remained.');
      return;
    }
    if (!scenario.guidedLoop && elapsed > 20 && metrics.alive < collapseThreshold) {
      this._failRun(`Only ${metrics.alive} creatures remained; this expedition collapses below ${collapseThreshold}.`);
      return;
    }
    const complete = snapshot.requirements.every(r => r.met);
    if (complete) {
      this._completeRun();
    }
  }

  _scenarioSummary(scenario) {
    return {
      id: scenario.id,
      icon: scenario.icon,
      name: scenario.name,
      fantasy: scenario.fantasy,
      minAlive: scenario.minAlive,
      minFood: scenario.minFood || null,
      maxStress: scenario.maxStress || null,
      objective: scenario.objective,
      steps: scenario.steps || [],
      guidedLoop: !!scenario.guidedLoop
    };
  }

  clearFailure() {
    if (!this.lastFailure) return;
    this.lastFailure = null;
    this.lastSnapshot = { ...this.lastSnapshot, failure: null };
    this._emitUpdate();
  }

  _buildSnapshot() {
    const scenario = this.activeRun?.scenario || PLAYABLE_SCENARIOS[0];
    const metrics = this._collectMetrics();
    metrics.foodPerCreature = Number(foodPerCreature(metrics).toFixed(2));
    const elapsed = this._elapsedSeconds();
    const risk =
      this.activeRun?.state === 'complete'
        ? {
            level: 'stable',
            headline: 'Expedition complete',
            why: 'The recorded result is final.',
            nextAction: 'Keep watching or choose another expedition.'
          }
        : this._risk(metrics, scenario);
    const progress = this.activeRun ? Math.round((this.activeRun.progress || 0) * 100) : 0;

    return {
      active: !!this.activeRun,
      state: this.activeRun?.state || 'idle',
      scenario: this.activeRun ? this._scenarioSummary(scenario) : null,
      failure: this.lastFailure,
      requirements: this.activeRun ? buildExpeditionRequirements(scenario, metrics, elapsed) : [],
      elapsed,
      targetSeconds: scenario.targetSeconds || 0,
      progress,
      guidedSteps: [...(this.activeRun?.guidedSteps || [])],
      metrics,
      director: risk
    };
  }

  _risk(metrics, scenario) {
    if (metrics.alive <= 0) {
      return {
        level: 'critical',
        headline: 'No living creatures remain',
        why: 'The run is over because the population collapsed.',
        nextAction: 'Start a new scenario.'
      };
    }
    // Food per creature is global: a meadow across the map keeps it high while
    // the herd starves. A large starving share is the honest signal here.
    if (metrics.foodPerCreature < 2.2 || metrics.averageHunger > 68 || metrics.hungryShare > 0.4) {
      return {
        level: 'high',
        headline: 'Food pressure is rising',
        why: 'Hungry creatures cluster around scarce food and burn energy faster.',
        nextAction: 'Paint food near the largest herd, then watch if hunger drops.'
      };
    }
    if (metrics.predators > Math.max(2, metrics.herbivores * 0.34)) {
      return {
        level: 'high',
        headline: 'Predators are over pressure',
        why: 'Too many hunters can scatter prey, raise stress, and stop births.',
        nextAction: 'Spawn herbivores or remove one predator if the herd keeps shrinking.'
      };
    }
    if (scenario.minPredators && metrics.predators < scenario.minPredators) {
      return {
        level: 'medium',
        headline: 'Predator count is below the objective',
        why: 'This scenario needs a real predator-prey balance, not only grazers.',
        nextAction: 'Spawn a predator near the edge of the herd and keep food available.'
      };
    }
    if (scenario.minBabies && metrics.babies < scenario.minBabies) {
      return {
        level: 'medium',
        headline: 'The nursery is thinning',
        why: 'Babies are the run timer: without new births the next generation never lands.',
        nextAction: 'Keep breeding pairs fed and calm, and push predators away from the nursery.'
      };
    }
    if (metrics.averageStress > (scenario.maxStress || 58)) {
      return {
        level: 'medium',
        headline: 'Stress is limiting recovery',
        why: 'Crowding, danger, or chaos makes creatures rest less efficiently.',
        nextAction: 'Place a calm zone beside the stressed group.'
      };
    }
    if (metrics.alive < (scenario.minAlive || 20)) {
      return {
        level: 'medium',
        headline: 'Population is below the objective',
        why: 'The run needs more stable adults before it can be considered safe.',
        nextAction: 'Spawn herbivores and keep them fed until births start.'
      };
    }
    return {
      level: 'stable',
      headline: 'Ecosystem is on track',
      why: 'Food, stress, and predator pressure are within the playable target range.',
      nextAction: 'Stay in Watch Mode and react to the next major event.'
    };
  }

  _completeRun() {
    this.recordGuidedStep('preserve');
    this.activeRun.completed = true;
    this.activeRun.state = 'complete';
    this.activeRun.progress = 1;
    const id = this.activeRun.id;
    const seconds = Math.round(this.activeRun.elapsed);
    this.lastSnapshot = this._buildSnapshot();
    const result = this._buildResultSummary(this.lastSnapshot);
    this.lastSnapshot.result = result;
    const existing = this.progress[id] || { completions: 0, bestSeconds: null };
    const history = Array.isArray(existing.history) ? existing.history : [];
    this.progress[id] = {
      completions: existing.completions + 1,
      bestSeconds: existing.bestSeconds == null ? seconds : Math.min(existing.bestSeconds, seconds),
      bestScore: Math.max(Number(existing.bestScore || 0), result.score),
      lastResult: result,
      history: [result, ...history].slice(0, 5)
    };
    this._saveProgress();
    this.notifications?.show?.(
      `🏆 ${this.activeRun.scenario.name} preserved. Save the seed or keep watching.`,
      'achievement',
      4200
    );
    this.audio?.playUISound?.('success');
    try {
      localStorage.setItem('creature-sim-first-expedition-done', '1');
    } catch {
      /* ignore */
    }
    this.upgradeController?.setPanelVisible?.(true, { focusResult: true });
    this.upgradeController?.renderPanel?.();
    this._emitUpdate();
  }

  _buildResultSummary(snapshot = this.lastSnapshot) {
    const scenario = this.activeRun?.scenario || snapshot?.scenario || {};
    const metrics = snapshot?.metrics || {};
    const { score, medal } = buildScenarioResult(snapshot);

    return {
      id: `${scenario.id || 'scenario'}-${Date.now()}`,
      scenarioId: scenario.id || snapshot?.scenario?.id || 'unknown',
      scenarioName: scenario.name || snapshot?.scenario?.name || 'Scenario',
      icon: scenario.icon || snapshot?.scenario?.icon || '🎯',
      completedAt: new Date().toISOString(),
      seconds: Math.round(this.activeRun?.elapsed ?? snapshot?.elapsed ?? 0),
      score,
      medal,
      alive: Number(metrics.alive || 0),
      food: Number(metrics.food || 0),
      stress: Number((metrics.averageStress || 0).toFixed?.(1) ?? metrics.averageStress ?? 0)
    };
  }

  _failRun(reason) {
    this.activeRun.failed = true;
    this.activeRun.state = 'failed';
    const ended = this._buildSnapshot();
    this.lastFailure = {
      ...ended,
      active: false,
      failure: null,
      reason,
      director: {
        level: 'critical',
        headline: 'Expedition ended',
        why: reason,
        nextAction: 'Keep observing or retry in a fresh habitat.'
      }
    };
    this.lastSnapshot = { ...ended, failure: this.lastFailure };
    this.notifications?.show?.(`Scenario failed: ${reason}`, 'error', 4200);
    this._emitUpdate();

    // Stop advertising the dead run on the objective rail and put the sandbox
    // back on open-ended starter goals. Previously the failed scenario stayed
    // "active" with a frozen progress bar until another scenario was started.
    this.activeRun = null;
    this._restoreSandboxMode();
    gameState.autoDirectorEnabled = false;
    if (this.autoDirector) this.autoDirector.storyMode = false;
    this.sessionGoals?.resetForNewSession?.({ refreshGoals: true });
    this.lastSnapshot = this._buildSnapshot();
    this._emitUpdate();
  }

  /**
   * Leave the active run without failure or reward. Returns false when no run
   * is active. Restores starter goals so the sandbox stays playable.
   */
  leaveRun({ silent = false } = {}) {
    if (!this.activeRun) return false;
    const scenario = this.activeRun.scenario;
    this.activeRun.state = 'abandoned';
    this.activeRun = null;
    this._restoreSandboxMode();
    gameState.autoDirectorEnabled = false;
    if (this.autoDirector) this.autoDirector.storyMode = false;
    this.sessionGoals?.resetForNewSession?.({ refreshGoals: true });
    if (!silent) {
      this.notifications?.show?.(`Left ${scenario?.name || 'scenario'} run`, 'info', 2000);
    }
    this.lastSnapshot = this._buildSnapshot();
    this._emitUpdate();
    return true;
  }

  _emitUpdate() {
    eventSystem.emit('playable:updated', this.getSnapshot());
  }

  _emptySnapshot() {
    return {
      active: false,
      state: 'idle',
      scenario: null,
      failure: null,
      requirements: [],
      elapsed: 0,
      targetSeconds: 0,
      progress: 0,
      metrics: {
        alive: 0,
        predators: 0,
        herbivores: 0,
        food: 0,
        props: 0,
        variants: 0,
        averageStress: 0,
        averageHunger: 0,
        averageEnergy: 0,
        foodPerCreature: 0
      },
      director: {
        level: 'stable',
        headline: 'Choose a scenario',
        why: 'Scenario objectives turn the sandbox into a playable run.',
        nextAction: 'Pick a scenario and press Start.'
      }
    };
  }

  _loadProgress() {
    try {
      return JSON.parse(localStorage.getItem('creature-sim-playable-progress') || '{}');
    } catch {
      return {};
    }
  }

  _saveProgress() {
    try {
      localStorage.setItem('creature-sim-playable-progress', JSON.stringify(this.progress));
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
  }
}

export default PlayableScenarios;
