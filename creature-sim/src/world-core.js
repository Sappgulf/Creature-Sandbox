/**
 * World Core - Main World class with subsystem delegation
 * This is the clean, refactored version of the World class
 */
import { SpatialGrid } from './spatial-grid.js';
import { ScalarField } from './world-scalar-field.js';
import { WorldEnvironment } from './world-environment.js';
import { WorldEcosystem } from './world-ecosystem.js';
import { WorldCreatureManager } from './world-creature-manager.js';
import { WorldCombat } from './world-combat.js';
import { WorldDisaster } from './world-disaster.js';
import { CreatureEcosystemSystem } from './creature-ecosystem.js';
import { WorldEvents } from './world-events.js';
import { BiomeGenerator } from './perlin-noise.js';
import { SandboxProps } from './sandbox-props.js';
import { clamp, dist2, rand, mulberry32, setWorldSeed } from './utils.js';
import { eventSystem, GameEvents } from './event-system.js';
import { CreatureAgentTuning } from './creature-agent-constants.js';
import { getDebugFlags } from './debug-flags.js';

/**
 * @typedef {Object} WorldCreature
 * @property {number} id - Creature id
 * @property {number} x - x position
 * @property {number} y - y position
 * @property {boolean} alive - Alive flag
 * @property {number} energy - Energy
 * @property {number} health - Health
 * @property {number} maxHealth - Max health
 * @property {CreatureGenes} [genes] - Genes
 * @property {string} [sex] - Sex
 * @property {number} [parentId] - Parent id
 * @property {boolean} [predator] - Convenience flag
 * @property {boolean} [isGrabbed] - Whether grabbed
 * @property {Object} [externalImpulse] - External impulse
 * @property {Object} [ecosystem] - Per-creature ecosystem state
 * @property {Object} [needs] - Needs subsystem
 * @property {Object} [goal] - Goal subsystem
 * @property {Object} [memory] - Memory subsystem
 * @property {Object} [migration] - Migration state
 * @property {Object} [homeAnchor] - Home anchor
 * @property {Object} [currentBiome] - Current biome
 * @property {number} [age] - Age in seconds
 * @property {number} [ageStage] - Age stage
 * @property {number} [lifeStage] - Life stage
 * @property {Object} [statuses] - Active statuses
 * @property {Function} [applyImpulse] - Apply impulse
 * @property {Function} [reactToCollision] - React to collision
 * @property {Function} [setMood] - Show mood icon
 * @property {Function} [update] - Per-frame update
 * @property {Function} [_triggerReaction] - Internal reaction trigger
 * @property {Function} [logEvent] - Append log entry
 * @property {Function} [rememberLocation] - Remember a memory location
 * @property {Function} [getAnyCreatureById] - Lookup by id
 * @property {Function} [export] - Serialize for save
 */

/**
 * @typedef {Object} WorldFood
 * @property {number} x
 * @property {number} y
 * @property {number} energy
 * @property {number} [bites]
 * @property {number} [biteEnergy]
 * @property {string} [type]
 * @property {number} [scentRadius]
 * @property {number} [t]
 */

/**
 * @typedef {Object} WorldCorpse
 * @property {number} x
 * @property {number} y
 * @property {number} energy
 * @property {number} [age]
 * @property {boolean} [isPredator]
 * @property {number} decayTimer
 */

/**
 * @typedef {Object} WorldNest
 * @property {string} id
 * @property {number} x
 * @property {number} y
 * @property {number} radius
 * @property {number} capacity
 * @property {number} comfort
 * @property {number} comfortEffective
 * @property {number} occupancy
 * @property {boolean} overcrowded
 * @property {number} createdAt
 * @property {?number} createdBy
 * @property {number} regionId
 * @property {number} lastOvercrowdedAt
 */

/**
 * @typedef {Object} WorldRegion
 * @property {number} id
 * @property {number} col
 * @property {number} row
 * @property {number} x
 * @property {number} y
 * @property {number} size
 * @property {{x1: number, y1: number, x2: number, y2: number}} bounds
 * @property {number} population
 * @property {number} stressAvg
 * @property {number} pressure
 * @property {number} comfort
 * @property {number} foodRatio
 * @property {number} [foodStock]
 * @property {number} [foodMax]
 * @property {number} nestCount
 * @property {number} nestComfort
 * @property {number} lastDepletedAt
 * @property {number} lastThrivingAt
 */

/**
 * @typedef {Object} WorldChaos
 * @property {number} level - 0..1
 * @property {number} gravity - Gravity magnitude
 * @property {number} bounceBoost - Bounce multiplier
 * @property {number} wobbleBoost - Wobble multiplier
 * @property {number} reactionBoost - Reaction multiplier
 */

/**
 * @typedef {Object} WorldSnapshot
 * @property {number} width
 * @property {number} height
 * @property {number} time
 * @property {WorldCreature[]} creatures
 * @property {WorldFood[]} food
 * @property {WorldCorpse[]} corpses
 * @property {any[]} restZones
 * @property {WorldNest[]} nests
 * @property {Object} environment
 * @property {Object} ecosystem
 * @property {Object} disaster
 */

// Field-journal flower palette: cream, pale yellow, soft coral, faded lilac.
// Four species-like bands instead of the full hue wheel, so ground cover reads
// as a meadow rather than confetti.
const FLOWER_HUE_BANDS = [48, 62, 12, 288];

export class World {
  /**
   * Creates a new World of the given dimensions. The constructor wires up
   * spatial grids, environment/ecosystem/combat/disaster subsystems, and
   * initial biome data. Width and height are immutable for the lifetime of
   * the world; use `reset()` to re-init.
   * @param {number} width - World width in pixels
   * @param {number} height - World height in pixels
   */
  constructor(width, height, options = {}) {
    this.width = width;
    this.height = height;
    this.t = 0; // Simulation time
    // Explicit capability flag (see SimulationProxy.isWorker). The main-thread
    // world is false so renderer/loop tuning can branch without duck-typing.
    this.isWorker = false;

    // Additive seeded RNG: no behavior change unless a seed is provided.
    // Reads options.seed / options.sessionSeed / options.meta.sessionSeed so
    // save metadata can drive determinism in a future slice; otherwise the
    // fields stay unset and every draw falls back to Math.random() as before.
    // Named `worldSeed` (not `seed`) to avoid shadowing the seed() method below.
    const worldSeed = options?.seed ?? options?.sessionSeed ?? options?.meta?.sessionSeed ?? null;
    this.worldSeed = worldSeed;
    this.rng = worldSeed !== null && worldSeed !== undefined ? mulberry32(worldSeed) : null;
    if (worldSeed !== null && worldSeed !== undefined) setWorldSeed(worldSeed);
    // Deterministic ID counter reserved for future use. Creature IDs are still
    // owned by creatureManager._nextId and Date.now()-based IDs / memory
    // timestamps are OUT OF SCOPE for this slice — do not wire this up yet.
    this._nextId = 1;

    // Core spatial systems
    this.pheromone = new ScalarField(width, height, 20, 0.992, 0.18);
    this.temperature = new ScalarField(width, height, 40, 1.0, 0.0);
    this.scalarFieldStepInterval = 1;
    this._scalarFieldStepCounter = 0;

    // Entity collections
    this.creatures = [];
    this.food = [];
    this.corpses = [];
    this.restZones = [];
    this.nests = [];
    this.decorations = []; // Environmental decorations (trees, rocks, flowers)
    this.craters = []; // Meteor impact marks (rendered as scorch decals)
    this.recentlyDead = []; // Ring buffer for resurrection god power (cap 20)

    // Spatial grids for performance
    this.foodGrid = new SpatialGrid(36);
    this.corpseGrid = new SpatialGrid(40);
    this.restGrid = new SpatialGrid(120, width, height);
    this.nestGrid = new SpatialGrid(140, width, height);
    this.foodGridDirty = true;
    this.corpseGridDirty = true;
    this.restGridDirty = true;
    this.nestGridDirty = true;

    // External system attachments
    this.lineageTracker = null;
    this.particles = null;
    this.heatmaps = null;
    this.audio = null;

    // Initialize subsystems
    this.environment = new WorldEnvironment(this);
    this.ecosystem = new WorldEcosystem(this);
    this.creatureManager = new WorldCreatureManager(this);
    this.combat = new WorldCombat(this);
    this.disaster = new WorldDisaster(this);
    this.creatureEcosystem = new CreatureEcosystemSystem(this);
    this.sandbox = new SandboxProps(this);
    this.events = new WorldEvents(this);

    // World settings
    this.maxFood = Math.floor((width * height) / 180);
    this.gridDirty = false;

    // Biome system (rng-backed; identical to Math.random() when no seed is set)
    this.biomeGenerator = new BiomeGenerator(this.rng ? this.rng() : Math.random());
    this.biomeMap = this.biomeGenerator.generateBiomeMap(width, height, 50);
    this.biomeCache = new Map();

    // Visual FX helpers
    this.screenShake = 0;
    this.temperatureModifier = 1.0;
    this.bumpCheckTimer = 0;
    this.bumpIndex = 0;
    this.crowdCheckTimer = 0;
    this._bumpNearby = [];
    this._crowdNearby = [];
    this.lastPointerWorld = { x: width * 0.5, y: height * 0.5 };
    this.regionUpdateTimer = 0;
    this.nestUpdateTimer = 0;
    this.nestId = 1;
    this._initRegions();
    this._migrationSettleCooldowns = new Map();
    this.chaos = {
      level: 0.5,
      gravity: 0,
      bounceBoost: 1,
      wobbleBoost: 1,
      reactionBoost: 1
    };
    this.chaosBaseLevel = 0.5;
    this.chaosNudge = {
      timer: 0,
      intensity: 0,
      duration: 0
    };
    this._applyChaosLevel(this.chaosBaseLevel);
    this.eventModifiers = {
      foodGrowth: 1,
      activity: 1,
      stress: 1,
      migration: 1
    };

    // Auto-balance settings (used by gameplay-modes.js)
    this.autoBalanceSettings = {
      enabled: true,
      minPopulation: 36,
      targetPredatorRatio: 0.24,
      maxPredators: 16,
      targetFoodFraction: 0.5,
      minFoodAbsolute: 180
    };

    // Disaster settings
    this.randomDisasters = true;
    this.disasterCooldown = 180;
    this.disasterIntensity = 1.0;

    if (import.meta.env?.DEV) console.debug('🌍 World core initialized with subsystems');
  }

  _sanitizeSpawnPoint(x, y) {
    const safeX = Number.isFinite(x) ? x : this.width * 0.5;
    const safeY = Number.isFinite(y) ? y : this.height * 0.5;
    return {
      x: clamp(safeX, 0, this.width),
      y: clamp(safeY, 0, this.height)
    };
  }

  _recordSpawnDebug({ source, type, x, y, creature }) {
    const debugFlags = getDebugFlags();
    if (!debugFlags.spawnDebug) return;
    const previousVersion = this._debugSpawn?.version || 0;
    this._debugSpawn = {
      version: previousVersion + 1,
      source,
      type,
      x,
      y,
      creatureId: creature?.id ?? null,
      worldCount: this.creatures?.length || 0,
      time: this.t
    };
  }

  // Main simulation step
  // STABILITY: Added defensive guards
  /**
   * Run one simulation tick. Updates environment, ecosystems, creatures, food,
   * corpses, regions, nests, and the chaos nudge.
   * @param {number} dt - Frame delta in seconds
   * @returns {void}
   */
  step(dt) {
    // STABILITY: Validate dt
    if (typeof dt !== 'number' || !isFinite(dt) || dt < 0) {
      dt = 1 / 60; // Fallback to 60fps timestep
    }

    this.t += dt;

    // Update environmental systems (with guards)
    try {
      this.environment?.update(dt);
      this.events?.update(dt);
      this.ecosystem?.update(dt);
      this.creatureEcosystem?.update(dt);
      this.updateChaosNudge(dt);
      this.disaster?.update(dt);
      this.sandbox?.update(dt);

      // Update scalar fields
      this.stepScalarFields();

      // Update creatures
      this.updateCreatures(dt);

      // Soft bump interactions (throttled for performance)
      this.bumpCheckTimer += dt;
      if (this.bumpCheckTimer >= 0.2) {
        this.bumpCheckTimer = 0;
        this.applyCreatureBumps();
      }

      this.crowdCheckTimer += dt;
      if (this.crowdCheckTimer >= 0.6) {
        this.crowdCheckTimer = 0;
        this.applyCrowdJitter();
      }

      this.nestUpdateTimer += dt;
      if (this.nestUpdateTimer >= 0.7) {
        this.nestUpdateTimer = 0;
        this.updateNests();
      }

      this.regionUpdateTimer += dt;
      if (this.regionUpdateTimer >= CreatureAgentTuning.TERRITORY.UPDATE_INTERVAL) {
        this.regionUpdateTimer = 0;
        this.updateRegions();
      }

      // Update corpse system
      this.updateCorpses(dt);

      // Update food growth
      this.updateFood(dt);
    } catch (error) {
      console.error('World step error:', error);
      // Attempt to continue - individual creature errors shouldn't crash world
    }
  }

  stepScalarFields() {
    const interval = Math.max(1, Math.floor(Number(this.scalarFieldStepInterval) || 1));
    if (interval > 1) {
      this._scalarFieldStepCounter = (this._scalarFieldStepCounter + 1) % interval;
      if (this._scalarFieldStepCounter !== 0) return;
    }

    this.pheromone?.step();
    this.temperature?.step();
  }

  // Update all creatures
  // STABILITY: Added per-creature error handling
  updateCreatures(dt) {
    for (let i = this.creatures.length - 1; i >= 0; i--) {
      const creature = this.creatures[i];

      // STABILITY: Skip invalid creatures
      if (!creature) {
        this.creatures.splice(i, 1);
        continue;
      }

      if (!creature.alive) {
        if (!creature._deathEmitted) {
          creature._deathEmitted = true;
          this._trackRecentDeath(creature);
          try {
            eventSystem.emit(GameEvents.CREATURE_DIED, {
              creature,
              worldTime: this.t,
              cause: creature.deathCause || 'unknown',
              attackerId: creature.killedBy || null
            });
          } catch (e) {
            console.warn('Failed to emit creature died event:', e);
          }
        }
        // Remove dead creatures after a delay
        if (creature.deathTime && this.t - creature.deathTime > 5) {
          this.creatures.splice(i, 1);
          this.creatureManager?.creatureGrid?.remove(creature);
        }
        continue;
      }

      // Update creature logic with error isolation
      try {
        creature.update(dt, this);
      } catch (error) {
        // STABILITY: Log error but don't crash - mark creature as dead to remove it
        console.warn(`Creature ${creature.id} update error:`, error);
        creature.alive = false;
        creature.deathTime = this.t;
      }

      // Handle creature death
      if (!creature.alive) {
        creature.deathTime = this.t;
        if (!creature._deathEmitted) {
          creature._deathEmitted = true;
          this._trackRecentDeath(creature);
          try {
            eventSystem.emit(GameEvents.CREATURE_DIED, {
              creature,
              worldTime: this.t,
              cause: creature.deathCause || 'unknown',
              attackerId: creature.killedBy || null
            });
          } catch (e) {
            console.warn('Failed to emit creature died event:', e);
          }
        }
      }
    }

    // Update spatial grid
    if (this.creatureManager) {
      this.creatureManager.gridDirty = true;
      this.creatureManager.ensureSpatial();
    }
  }

  _trackRecentDeath(creature) {
    if (!creature) return;
    if (!Array.isArray(this.recentlyDead)) this.recentlyDead = [];
    if (!this.recentlyDead.includes(creature)) this.recentlyDead.push(creature);
    if (this.recentlyDead.length > 20) this.recentlyDead.splice(0, this.recentlyDead.length - 20);
  }

  applyCreatureBumps() {
    const creatures = this.creatures;
    if (!creatures || creatures.length < 2) return;

    const maxSamples = Math.min(14, creatures.length);
    const bumpRadius = 22;
    const bumpRadiusSq = bumpRadius * bumpRadius;

    for (let i = 0; i < maxSamples; i++) {
      const idx = this.bumpIndex % creatures.length;
      this.bumpIndex += 1;
      const a = creatures[idx];
      if (!a || !a.alive || a.isGrabbed) continue;

      const nearby = this.creatureManager?.queryCreaturesFast?.(a.x, a.y, bumpRadius, this._bumpNearby) || creatures;
      for (let j = 0; j < nearby.length; j++) {
        const b = nearby[j];
        if (b === a) continue;
        if (!b || !b.alive || b.isGrabbed) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > bumpRadiusSq || distSq < 1) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const exaggerate = Math.random() < 0.25 ? 1.4 : 1;
        const force = 90 * exaggerate;
        a.applyImpulse?.(-nx * force, -ny * force, { decay: 7, cap: 220 });
        b.applyImpulse?.(nx * force, ny * force, { decay: 7, cap: 220 });
        a.reactToCollision?.(0.45);
        b.reactToCollision?.(0.45);
        eventSystem.emit(GameEvents.CREATURE_BUMPED, { aId: a.id, bId: b.id });
        break;
      }
    }
  }

  applyCrowdJitter() {
    const creatures = this.creatures;
    if (!creatures || creatures.length < 5) return;
    const samples = Math.min(6, creatures.length);
    for (let i = 0; i < samples; i++) {
      const idx = Math.floor(Math.random() * creatures.length);
      const creature = creatures[idx];
      if (!creature || !creature.alive || creature.isGrabbed) continue;
      const nearby =
        this.creatureManager?.queryCreaturesFast?.(creature.x, creature.y, 48, this._crowdNearby) ||
        this.creatureManager?.queryCreatures?.(creature.x, creature.y, 48) ||
        [];
      if (nearby.length < 4) continue;
      const angle = Math.random() * Math.PI * 2;
      const shove = 35 + Math.random() * 25;
      creature.applyImpulse?.(Math.cos(angle) * shove, Math.sin(angle) * shove, { decay: 8, cap: 180 });
      creature._triggerReaction?.('fall', 0.35, 0.2);
      creature.setMood?.('😵', 0.4);
    }
  }

  // Update food system
  updateFood(dt) {
    const growthRate = this.ecosystem.foodGrowthRate();

    // Patch-based food growth handled by ecosystem
    this.ecosystem.updateFoodPatches?.(dt);

    // Baseline food growth safety net
    const minReserve = this.ecosystem.minFoodReserve ?? Math.max(40, Math.round(this.maxFood * 0.2));
    if (this.food.length < minReserve && Math.random() < dt * growthRate * 0.4) {
      const x = Math.random() * this.width;
      const y = Math.random() * this.height;
      this.ecosystem.addFood(x, y);
    }

    // Update food timers
    for (const food of this.food) {
      food.t += dt;
    }

    if (this.foodGridDirty && this.foodGrid?.buildIndex) {
      // SpatialGrid.remove() is a no-op (the grid expects a full rebuild), so
      // re-indexing without clearing kept every eaten item forever. Foragers
      // then walked to and "ate" ghost food for 0 energy until they starved.
      this.foodGrid.clear();
      for (const f of this.food) this.foodGrid.add(f);
      this.foodGrid.buildIndex();
      this.foodGridDirty = false;
    }
  }

  // Update corpse system
  updateCorpses(dt) {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const corpse = this.corpses[i];
      corpse.decayTimer -= dt;
      const duration = corpse.decayDuration > 0 ? corpse.decayDuration : 30;
      corpse.decay = Math.min(1, Math.max(0, 1 - corpse.decayTimer / duration));

      if (corpse.decayTimer <= 0) {
        this.corpses.splice(i, 1);
        this.corpseGrid?.remove(corpse);
        this.corpseGridDirty = true;
      }
    }

    if (this.corpseGridDirty && this.corpseGrid?.buildIndex) {
      this.corpseGrid.buildIndex();
      this.corpseGridDirty = false;
    }
  }

  // Seed initial world state with diverse creature types
  /**
   * Reset and seed the world with a diverse starter ecosystem (clusters of
   * herbivores, scattered omnivores, aquatic scavengers, predators, food patches).
   * @param {number} [nHerb=60] - Target total land creatures (split 65% pure herbivore / 35% omnivore)
   * @param {number} [nPred=6] - Predator count
   * @param {number} [nFood=180] - Food item count
   * @returns {void}
   */
  seed(nHerb = 60, nPred = 6, nFood = 180) {
    // Check for campaign pending config before resetting
    const campaignConfig = this.pendingCampaignConfig || null;

    const nextWidth = campaignConfig?.width ?? this.width;
    const nextHeight = campaignConfig?.height ?? this.height;

    // Clear existing state, applying level/world dimensions before subsystem reinitialization.
    this.reset(nextWidth, nextHeight);

    // Apply campaign config if available
    if (campaignConfig) {
      if (campaignConfig.seasonSpeed != null && this.environment) {
        this.environment.seasonSpeed = campaignConfig.seasonSpeed;
      }
      if (campaignConfig.startSeason && this.environment) {
        this.environment.currentSeason = campaignConfig.startSeason;
      }
      if (campaignConfig.disastersEnabled === false) {
        this.disaster.disasterCooldown = Infinity;
      }
      if (campaignConfig.triggerDisease) {
        setTimeout(
          () => {
            this.disaster.triggerDisaster('plague', {
              intensity: 1.0,
              duration: campaignConfig.triggerDisease.delay || 15,
              manual: true
            });
          },
          (campaignConfig.triggerDisease.delay || 15) * 1000
        );
      }
      if (campaignConfig.waterBiomeBoost) {
        this.biomeGenerator.waterBoost = 1.5;
      }
    }

    // Use campaign creature counts if available
    const initialCreatures = campaignConfig?.initialCreatures ?? nHerb;
    const initialPredators = campaignConfig?.initialPredators ?? nPred;
    const initialFood = campaignConfig?.initialFood ?? nFood;
    const initialAquatic = campaignConfig?.initialAquaticCreatures ?? Math.max(1, Math.floor(initialCreatures * 0.12));
    // spawnFlying and spawnBurrowing are fully implemented — dedicated genes,
    // traits.creatureType, size and metabolism profiles, and matching biome
    // energy rules in creature.js — but seeding only ever called spawnAquatic,
    // so neither type appeared in a world unless a player spawned one by hand.
    // The default flying/burrowing genes sit around 0.08, nowhere near the 0.4
    // behaviour or 0.6 metric thresholds, so they could not emerge by drift
    // either.
    // No max(1, ...) here on purpose: a small campaign level asking for five
    // creatures should not be forced to spend three of them on variants.
    const initialFlying = campaignConfig?.initialFlyingCreatures ?? Math.floor(initialCreatures * 0.06);
    const initialBurrowing = campaignConfig?.initialBurrowingCreatures ?? Math.floor(initialCreatures * 0.06);
    const remainingLand = Math.max(0, initialCreatures - initialAquatic - initialFlying - initialBurrowing);
    const nOmnivoresFinal = Math.floor(remainingLand * 0.35);
    const nPureHerbivoresFinal = Math.max(0, remainingLand - nOmnivoresFinal);

    // Spawn pure herbivores in clusters (natural herding)
    const herbivoreClusterCount = Math.max(3, Math.floor(nPureHerbivoresFinal / 12));
    // Herds start on a meadow so the opening is fed. A random spot left the
    // typical creature ~420 units from any food patch at t=0, and the herd
    // spent its first minutes starving before it found grazing.
    const meadows = this.ecosystem?.foodPatches || [];
    for (let cluster = 0; cluster < herbivoreClusterCount; cluster++) {
      const meadow = meadows.length ? meadows[Math.floor(Math.random() * meadows.length)] : null;
      const clusterX = meadow
        ? clamp(meadow.x + (Math.random() - 0.5) * meadow.radius, 50, this.width - 50)
        : Math.random() * this.width;
      const clusterY = meadow
        ? clamp(meadow.y + (Math.random() - 0.5) * meadow.radius, 50, this.height - 50)
        : Math.random() * this.height;
      const clusterSize = Math.floor(nPureHerbivoresFinal / herbivoreClusterCount);

      for (let i = 0; i < clusterSize; i++) {
        const offsetX = (Math.random() - 0.5) * 200;
        const offsetY = (Math.random() - 0.5) * 200;
        const x = clamp(clusterX + offsetX, 50, this.width - 50);
        const y = clamp(clusterY + offsetY, 50, this.height - 50);
        this.creatureManager.spawnManual(x, y, false); // Herbivore
      }
    }

    // Spawn omnivores scattered (more solitary)
    for (let i = 0; i < nOmnivoresFinal; i++) {
      const x = Math.random() * this.width;
      const y = Math.random() * this.height;
      this.creatureManager.spawnOmnivore(x, y);
    }

    // Spawn aquatic scavengers near wetland/water-biased regions.
    for (let i = 0; i < initialAquatic; i++) {
      const spot = this.findBiomeSpot('wetland', 8);
      const x = clamp(spot.x + rand(-80, 80), 30, this.width - 30);
      const y = clamp(spot.y + rand(-80, 80), 30, this.height - 30);
      this.creatureManager.spawnAquatic(x, y);
    }

    // Spawn fliers over open ground where their sight range pays off.
    for (let i = 0; i < initialFlying; i++) {
      const spot = this.findBiomeSpot('meadow', 8);
      const x = clamp(spot.x + rand(-90, 90), 30, this.width - 30);
      const y = clamp(spot.y + rand(-90, 90), 30, this.height - 30);
      this.creatureManager.spawnFlying(x, y);
    }

    // Spawn burrowers on high ground, where creature.js gives them their
    // underground metabolism bonus.
    for (let i = 0; i < initialBurrowing; i++) {
      const spot = this.findBiomeSpot('mountain', 8);
      const x = clamp(spot.x + rand(-90, 90), 30, this.width - 30);
      const y = clamp(spot.y + rand(-90, 90), 30, this.height - 30);
      this.creatureManager.spawnBurrowing(x, y);
    }

    // Spawn predators strategically (not too close to start)
    for (let i = 0; i < initialPredators; i++) {
      const x = Math.random() * this.width;
      const y = Math.random() * this.height;
      this.creatureManager.spawnManual(x, y, true); // Predator
    }

    // Spawn food in patches (more realistic distribution)
    const foodPatchCount = Math.max(8, Math.floor(initialFood / 25));
    for (let patch = 0; patch < foodPatchCount; patch++) {
      const patchX = Math.random() * this.width;
      const patchY = Math.random() * this.height;
      const patchSize = Math.floor(initialFood / foodPatchCount);

      for (let i = 0; i < patchSize; i++) {
        const offsetX = (Math.random() - 0.5) * 120;
        const offsetY = (Math.random() - 0.5) * 120;
        const x = clamp(patchX + offsetX, 0, this.width);
        const y = clamp(patchY + offsetY, 0, this.height);
        this.ecosystem.addFood(x, y);
      }
    }

    // Starter creatures used to share age 0, so the whole opening cohort hit
    // the ELDER_FADE_END cutoff within seconds of each other near t=300 and the
    // field fell off a cliff (measured: 31 → 16 creatures between t=270 and
    // t=300, with the predators gone). Spread the ages across the adult range
    // so old-age deaths arrive gradually.
    const starterMaxAge = CreatureAgentTuning.LIFE_STAGE.ADULT_END;
    for (const creature of this.creatures) {
      creature.age = rand(0, starterMaxAge);
    }

    console.debug(
      `🌱 Seeded diverse world: ${nPureHerbivoresFinal} herbivores, ${nOmnivoresFinal} omnivores, ${initialAquatic} aquatic, ${initialFlying} flying, ${initialBurrowing} burrowing, ${initialPredators} predators, ${initialFood} food`
    );

    // Clear campaign config so it doesn't persist across resets
    this.pendingCampaignConfig = null;

    // Generate environmental decorations
    this.generateDecorations();
  }

  // Generate environmental decorations based on biomes
  generateDecorations() {
    this.decorations = [];
    // Decorations per pixel. Clusters now sit on the meadows, which put ~23%
    // more decorations in the opening view (169 → 207 mean over five fresh
    // worlds, measured). Density is trimmed by the same ratio so the opening
    // draw budget stays where it was; see the 2026-10-14 CHANGELOG entry.
    const decorDensity = 0.00025;
    const decorCount = Math.floor(this.width * this.height * decorDensity);

    const decorTypes = {
      forest: [
        { type: 'tree', sprite: 0, sizeRange: [40, 80] }, // oak
        { type: 'tree', sprite: 1, sizeRange: [50, 90] }, // pine
        { type: 'rock', sprite: 0, sizeRange: [20, 35] },
        { type: 'flower', sprite: 0, sizeRange: [15, 25] }, // tulip
        { type: 'flower', sprite: 3, sizeRange: [15, 25] }, // daisy
        { type: 'grass', sprite: 6, sizeRange: [20, 35] }
      ],
      meadow: [
        { type: 'flower', sprite: 0, sizeRange: [15, 25] },
        { type: 'flower', sprite: 1, sizeRange: [20, 30] }, // sunflower
        { type: 'flower', sprite: 3, sizeRange: [15, 25] },
        { type: 'flower', sprite: 4, sizeRange: [18, 28] }, // lavender
        { type: 'grass', sprite: 6, sizeRange: [25, 40] },
        { type: 'grass', sprite: 7, sizeRange: [20, 35] }
      ],
      grassland: [
        { type: 'grass', sprite: 6, sizeRange: [20, 35] },
        { type: 'grass', sprite: 7, sizeRange: [15, 30] },
        { type: 'flower', sprite: 5, sizeRange: [12, 20] } // wildflower
      ],
      swamp: [
        { type: 'rock', sprite: 4, sizeRange: [15, 25] }, // mossy rock
        { type: 'flower', sprite: 4, sizeRange: [18, 28] }, // lavender
        { type: 'grass', sprite: 6, sizeRange: [30, 50] }
      ],
      desert: [
        { type: 'rock', sprite: 2, sizeRange: [20, 35] },
        { type: 'rock', sprite: 3, sizeRange: [25, 45] } // flat rock
      ],
      tundra: [
        { type: 'rock', sprite: 0, sizeRange: [25, 40] },
        { type: 'rock', sprite: 7, sizeRange: [30, 50] } // standing stone
      ],
      mountain: [
        { type: 'rock', sprite: 0, sizeRange: [30, 50] },
        { type: 'rock', sprite: 7, sizeRange: [35, 55] },
        { type: 'tree', sprite: 4, sizeRange: [40, 70] } // winter pine
      ],
      jungle: [
        { type: 'tree', sprite: 0, sizeRange: [50, 90] }, // oak
        { type: 'tree', sprite: 5, sizeRange: [45, 80] }, // cherry blossom
        { type: 'flower', sprite: 2, sizeRange: [15, 25] }, // blue flower
        { type: 'flower', sprite: 4, sizeRange: [18, 28] },
        { type: 'rock', sprite: 4, sizeRange: [15, 25] }
      ],
      savanna: [
        { type: 'tree', sprite: 0, sizeRange: [45, 75] },
        { type: 'tree', sprite: 2, sizeRange: [40, 70] }, // autumn tree
        { type: 'grass', sprite: 6, sizeRange: [25, 45] },
        { type: 'rock', sprite: 2, sizeRange: [20, 35] }
      ],
      water: [], // no decorations in water
      wetland: [
        { type: 'rock', sprite: 4, sizeRange: [15, 25] },
        { type: 'grass', sprite: 6, sizeRange: [30, 50] },
        { type: 'flower', sprite: 4, sizeRange: [18, 28] }
      ]
    };

    const defaultTypes = [
      { type: 'grass', sprite: 7, sizeRange: [15, 30] },
      { type: 'flower', sprite: 5, sizeRange: [12, 20] },
      { type: 'rock', sprite: 1, sizeRange: [15, 25] }
    ];

    // Ground cover used to be scattered by uniform random over the whole map,
    // which reads as evenly-tiled wallpaper rather than terrain — no thickets,
    // no clearings, nowhere for the eye to rest. Draw most of it around a set
    // of drift centres with falloff and leave the rest scattered, so the field
    // grows dense stands and open ground the player can actually navigate by.
    // The drift centres sit on the food meadows when they exist, so grass,
    // flowers and food share the same clearings and the field reads as habitat.
    // Seeding runs after the ecosystem has laid out its meadows; without them
    // the centres fall back to random points.
    const meadows = this.ecosystem?.foodPatches || [];
    const patchCount = Math.max(6, Math.round((this.width * this.height) / 260000));
    const patches = [];
    for (let i = 0; i < patchCount; i++) {
      const meadow = meadows.length ? meadows[i % meadows.length] : null;
      patches.push({
        x: meadow ? meadow.x : Math.random() * this.width,
        y: meadow ? meadow.y : Math.random() * this.height,
        radius: 260 + Math.random() * 420
      });
    }
    const CLUSTERED_SHARE = 0.78;

    // Trees are the only decoration big enough to occlude one another. Left
    // unchecked inside a patch they stack into an unreadable mass of
    // overlapping canopies, so keep them a canopy-width apart and demote the
    // rejects to ground cover — a stand of distinct trees, not a green blob.
    const TREE_CELL = 90;
    const treeCells = new Set();
    const treeCellKey = (x, y) => `${(x / TREE_CELL) | 0}:${(y / TREE_CELL) | 0}`;
    const treeCrowded = (x, y) => {
      const cx = (x / TREE_CELL) | 0;
      const cy = (y / TREE_CELL) | 0;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (treeCells.has(`${cx + dx}:${cy + dy}`)) return true;
        }
      }
      return false;
    };

    for (let i = 0; i < decorCount; i++) {
      let x;
      let y;
      if (patches.length && Math.random() < CLUSTERED_SHARE) {
        const patch = patches[(Math.random() * patches.length) | 0];
        // sqrt keeps the draw area-uniform inside the disc instead of
        // bunching everything at the exact centre.
        const dist = Math.sqrt(Math.random()) * patch.radius;
        const angle = Math.random() * Math.PI * 2;
        x = clamp(patch.x + Math.cos(angle) * dist, 0, this.width);
        y = clamp(patch.y + Math.sin(angle) * dist, 0, this.height);
      } else {
        x = Math.random() * this.width;
        y = Math.random() * this.height;
      }
      const biome = this.getBiomeAt(x, y);
      const biomeType = biome?.type || 'grassland';

      const possibleDecors = decorTypes[biomeType] || defaultTypes;
      if (possibleDecors.length === 0) continue;

      let decorTemplate = possibleDecors[Math.floor(Math.random() * possibleDecors.length)];
      if (decorTemplate.type === 'tree') {
        if (treeCrowded(x, y)) {
          const ground = possibleDecors.filter(d => d.type !== 'tree');
          if (!ground.length) continue;
          decorTemplate = ground[Math.floor(Math.random() * ground.length)];
        } else {
          treeCells.add(treeCellKey(x, y));
        }
      }
      const size =
        decorTemplate.sizeRange[0] + Math.random() * (decorTemplate.sizeRange[1] - decorTemplate.sizeRange[0]);
      let hue;
      switch (decorTemplate.type) {
        case 'rock':
          hue = 20 + Math.random() * 30; // browns and grays
          break;
        case 'flower':
          // A meadow holds a handful of species, not 360 of them. Full-spectrum
          // random hues scattered rainbow confetti across the field and fought
          // the palette; these are four muted bands a naturalist would actually
          // log — cream, pale yellow, soft coral, faded lilac.
          hue = FLOWER_HUE_BANDS[(Math.random() * FLOWER_HUE_BANDS.length) | 0] + Math.random() * 14 - 7;
          break;
        case 'tree':
          hue = 80 + Math.random() * 50; // greens
          break;
        case 'grass':
          hue = 70 + Math.random() * 40; // yellowish greens
          break;
        default:
          hue = 80 + Math.random() * 40; // natural green-ish
      }

      this.decorations.push({
        x,
        y,
        type: decorTemplate.type,
        sprite: decorTemplate.sprite,
        size,
        // Round hue: the sprite tint cache keys on the exact color string, and
        // the draw path looked the frame up with the raw float while the async
        // request rounded it, so every decoration missed its authored sprite
        // and fell back to the procedural tally-mark glyph.
        hue: Math.round(hue),
        flipX: Math.random() < 0.5,
        rotation: decorTemplate.type === 'grass' || decorTemplate.type === 'flower' ? (Math.random() - 0.5) * 0.5 : 0,
        season: 0 // 0=none, 1=spring, 2=summer, 3=autumn, 4=winter
      });
    }

    if (import.meta.env?.DEV) console.debug(`🌿 Generated ${this.decorations.length} environmental decorations`);
  }

  // Reset world to empty state
  /**
   * Reset the world to an empty state, optionally resizing. Re-initializes
   * spatial grids, biome map, and all subsystems.
   * @param {number} [width=this.width] - New width
   * @param {number} [height=this.height] - New height
   * @returns {void}
   */
  reset(width = this.width, height = this.height) {
    const nextWidth = Number.isFinite(width) && width > 0 ? width : this.width;
    const nextHeight = Number.isFinite(height) && height > 0 ? height : this.height;
    const dimensionsChanged = nextWidth !== this.width || nextHeight !== this.height;

    if (dimensionsChanged) {
      this.width = nextWidth;
      this.height = nextHeight;
      this.pheromone = new ScalarField(this.width, this.height, 20, 0.992, 0.18);
      this.temperature = new ScalarField(this.width, this.height, 40, 1.0, 0.0);
      this.foodGrid = new SpatialGrid(36, this.width, this.height);
      this.corpseGrid = new SpatialGrid(40, this.width, this.height);
      this.restGrid = new SpatialGrid(120, this.width, this.height);
      this.nestGrid = new SpatialGrid(140, this.width, this.height);
      this.maxFood = Math.floor((this.width * this.height) / 180);
      this.biomeMap = this.biomeGenerator.generateBiomeMap(this.width, this.height, 50);
      this.biomeCache = new Map();
    }

    this.creatures = [];
    this.food = [];
    this.corpses = [];
    this.restZones = [];
    this.nests = [];
    this.decorations = [];
    this.craters = [];
    this.recentlyDead = [];
    this.t = 0;
    this._scalarFieldStepCounter = 0;

    // Reset subsystems
    this.environment.initialize();
    this.ecosystem.initialize();
    this.creatureManager.initialize();
    if (this.lineageTracker) {
      this.lineageTracker.reset?.();
      this.creatureManager.attachLineageTracker(this.lineageTracker);
    }
    this.combat.initialize();
    this.disaster.initialize();
    this.sandbox?.clear();
    this.chaosNudge = { timer: 0, intensity: 0, duration: 0 };
    this._applyChaosLevel(this.chaosBaseLevel);
    this.events?.resetModifiers();
    if (this.events) {
      this.events.activeEvent = null;
      this.events.cooldown = 30;
    }

    // Clear scalar fields
    this.pheromone.grid.fill(0);
    this.temperature.grid.fill(0.5);

    // Clear spatial grids
    this.creatureManager.creatureGrid.clear();
    this.foodGrid.clear();
    this.corpseGrid?.clear();
    this.nestGrid?.clear();
    this.foodGridDirty = true;
    this.corpseGridDirty = true;
    this.nestGridDirty = true;
    this.nestId = 1;
    this._initRegions();
    this._migrationSettleCooldowns?.clear();

    if (import.meta.env?.DEV) console.debug('🔄 World reset to initial state');
  }

  // Attach external systems
  /**
   * Attach a lineage tracker to receive world events.
   * @param {import('./lineage-tracker.js').LineageTracker} tracker
   * @returns {void}
   */
  attachLineageTracker(tracker) {
    this.lineageTracker = tracker;
    this.creatureManager.attachLineageTracker(tracker);
  }

  /**
   * Attach a particle system for hit/visual effects.
   * @param {import('./particle-system.js').ParticleSystem} particles
   * @returns {void}
   */
  attachParticleSystem(particles) {
    this.particles = particles;
  }

  /**
   * Attach a heatmap visualization system.
   * @param {import('./heatmap-system.js').HeatmapSystem} heatmaps
   * @returns {void}
   */
  attachHeatmapSystem(heatmaps) {
    this.heatmaps = heatmaps;
  }

  /**
   * Attach the audio system for SFX hooks.
   * @param {import('./audio-system.js').AudioSystem} audio
   * @returns {void}
   */
  attachAudioSystem(audio) {
    this.audio = audio;
  }

  /**
   * Attach the notification/toast system.
   * @param {import('./notification-system.js').NotificationSystem} notifications
   * @returns {void}
   */
  attachNotificationSystem(notifications) {
    this.notificationSystem = notifications;
  }

  /**
   * @param {Object} proceduralSounds - Deprecated alias for AudioSystem generators
   * @returns {void}
   */
  attachProceduralSounds(proceduralSounds) {
    this.proceduralSounds = proceduralSounds;
  }

  /**
   * @param {import('./unlockable-achievements.js').UnlockableAchievements} unlockableAchievements
   * @returns {void}
   */
  attachUnlockableAchievements(unlockableAchievements) {
    this.unlockableAchievements = unlockableAchievements;
  }

  /**
   * @param {import('./family-bonds.js').FamilyBondsSystem} familyBonds
   * @returns {void}
   */
  attachFamilyBonds(familyBonds) {
    this.familyBonds = familyBonds;
  }

  /**
   * @param {import('./memory-learning.js').MemoryLearningSystem} memoryLearning
   * @returns {void}
   */
  attachMemoryLearning(memoryLearning) {
    this.memoryLearning = memoryLearning;
  }

  /**
   * Set the baseline chaos level (0..1). Higher values add gravity, wobble,
   * bounce, and reaction boosts.
   * @param {number} [level=0.5] - Chaos level
   * @returns {void}
   */
  setChaosLevel(level = 0.5) {
    const safeLevel = clamp(level, 0, 1);
    this.chaosBaseLevel = safeLevel;
    this._applyChaosLevel(this.chaosBaseLevel + (this.chaosNudge?.intensity || 0));
  }

  _applyChaosLevel(level = 0.5) {
    const safeLevel = clamp(level, 0, 1);
    this.chaos.level = safeLevel;
    const offset = safeLevel - 0.5;
    // No vertical "gravity" in a top-down world. It used to push every
    // creature toward the top edge each frame whenever chaos != 0.5, which
    // overpowered walking and herded the whole population into one clump.
    this.chaos.gravity = 0;
    this.chaos.bounceBoost = clamp(1 + offset * 0.6, 0.7, 1.35);
    this.chaos.wobbleBoost = clamp(1 + offset * 0.8, 0.6, 1.5);
    this.chaos.reactionBoost = clamp(1 + offset * 0.7, 0.65, 1.4);
  }

  /**
   * Tick the chaos nudge timer, fading the nudge back to baseline.
   * @param {number} dt - Frame delta in seconds
   * @returns {void}
   */
  updateChaosNudge(dt) {
    if (!this.chaosNudge || this.chaosNudge.timer <= 0) return;
    this.chaosNudge.timer = Math.max(0, this.chaosNudge.timer - dt);
    const fade = this.chaosNudge.duration > 0 ? this.chaosNudge.timer / this.chaosNudge.duration : 0;
    this._applyChaosLevel(this.chaosBaseLevel + this.chaosNudge.intensity * fade);
    if (this.chaosNudge.timer <= 0) {
      this.chaosNudge.intensity = 0;
      this._applyChaosLevel(this.chaosBaseLevel);
    }
  }

  /**
   * Schedule a temporary chaos surge (e.g. disasters, god powers).
   * @param {number} [intensity=0.25] - Nudge intensity (0..0.6)
   * @param {number} [duration=6] - Duration in seconds (2..12)
   * @returns {void}
   */
  triggerChaosNudge(intensity = 0.25, duration = 6) {
    const safeIntensity = clamp(intensity, 0.05, 0.6);
    const safeDuration = clamp(duration, 2, 12);
    this.chaosNudge = {
      intensity: safeIntensity,
      duration: safeDuration,
      timer: safeDuration
    };
    this._applyChaosLevel(this.chaosBaseLevel + safeIntensity);
  }

  // Query methods
  /**
   * Get a live creature by id, or null if not found / dead.
   * @param {number} id
   * @returns {?WorldCreature}
   */
  getCreatureById(id) {
    return this.creatureManager.getCreatureById(id);
  }

  /**
   * Get any creature (alive or recently dead) by id.
   * @param {number} id
   * @returns {?WorldCreature}
   */
  getAnyCreatureById(id) {
    return this.creatureManager.getAnyCreatureById(id);
  }

  /**
   * Register a creature with the world and assign it a new id.
   * @param {WorldCreature} creature
   * @param {?number} [parentId=null]
   * @returns {?WorldCreature}
   */
  addCreature(creature, parentId = null) {
    return this.creatureManager.addCreature(creature, parentId);
  }

  /**
   * Clone a creature (used for save/load deduplication etc).
   * @param {WorldCreature} creature
   * @returns {WorldCreature}
   */
  cloneCreature(creature) {
    return this.creatureManager.cloneCreature(creature);
  }

  /**
   * Spawn a child creature from one or two parents.
   * @param {WorldCreature} parent1
   * @param {?WorldCreature} [parent2=null]
   * @returns {?WorldCreature}
   */
  spawnChild(parent1, parent2 = null) {
    return this.creatureManager.spawnChild(parent1, parent2);
  }

  /**
   * Manually spawn a herbivore or predator at the given location.
   * @param {number} x
   * @param {number} y
   * @param {boolean} [predator=false]
   * @returns {?WorldCreature}
   */
  spawnManual(x, y, predator = false) {
    const debugFlags = getDebugFlags();
    const sanitized = this._sanitizeSpawnPoint(x, y);
    if (debugFlags.spawnDebug) {
      console.debug('[Spawn][world] manual:start', {
        predator,
        x: Number(sanitized.x.toFixed(2)),
        y: Number(sanitized.y.toFixed(2))
      });
    }
    const creature = this.creatureManager.spawnManual(sanitized.x, sanitized.y, predator);
    if (debugFlags.spawnDebug) {
      console.debug('[Spawn][world] manual:end', {
        id: creature?.id ?? null,
        worldCount: this.creatures.length
      });
    }
    this._recordSpawnDebug({
      source: 'manual',
      type: predator ? 'predator' : 'herbivore',
      x: sanitized.x,
      y: sanitized.y,
      creature
    });
    return creature;
  }

  /**
   * Manually spawn a creature with explicit gene overrides.
   * @param {number} x
   * @param {number} y
   * @param {Object} genes
   * @returns {?WorldCreature}
   */
  spawnManualWithGenes(x, y, genes, edited = false) {
    if (edited && this.creatures.length >= CreatureAgentTuning.MATING.POPULATION_HARD_CAP) return null;
    const debugFlags = getDebugFlags();
    const sanitized = this._sanitizeSpawnPoint(x, y);
    if (debugFlags.spawnDebug) {
      console.debug('[Spawn][world] genes:start', {
        x: Number(sanitized.x.toFixed(2)),
        y: Number(sanitized.y.toFixed(2)),
        hasGenes: Boolean(genes)
      });
    }
    const creature = this.creatureManager.spawnManualWithGenes(sanitized.x, sanitized.y, genes, edited);
    if (debugFlags.spawnDebug) {
      console.debug('[Spawn][world] genes:end', {
        id: creature?.id ?? null,
        worldCount: this.creatures.length
      });
    }
    this._recordSpawnDebug({ source: 'genes', type: 'custom', x: sanitized.x, y: sanitized.y, creature });
    return creature;
  }

  /**
   * Spawn a creature of a specific type at the given coordinates.
   * Supports herbivores, predators, omnivores, and aquatic while clamping to world bounds.
   */
  spawnCreatureType(type = 'herbivore', x = this.width * 0.5, y = this.height * 0.5) {
    const debugFlags = getDebugFlags();
    const sanitized = this._sanitizeSpawnPoint(x, y);
    if (debugFlags.spawnDebug) {
      console.debug('[Spawn][world] type:start', {
        type,
        x: Number(sanitized.x.toFixed(2)),
        y: Number(sanitized.y.toFixed(2))
      });
    }

    switch (type) {
      case 'predator':
        const predator = this.creatureManager.spawnManual(sanitized.x, sanitized.y, true);
        if (debugFlags.spawnDebug) {
          console.debug('[Spawn][world] type:end', { id: predator?.id ?? null, worldCount: this.creatures.length });
        }
        this._recordSpawnDebug({ source: 'type', type, x: sanitized.x, y: sanitized.y, creature: predator });
        return predator;
      case 'omnivore':
        const omnivore = this.creatureManager.spawnOmnivore(sanitized.x, sanitized.y);
        if (debugFlags.spawnDebug) {
          console.debug('[Spawn][world] type:end', { id: omnivore?.id ?? null, worldCount: this.creatures.length });
        }
        this._recordSpawnDebug({ source: 'type', type, x: sanitized.x, y: sanitized.y, creature: omnivore });
        return omnivore;
      case 'aquatic':
        const aquatic = this.creatureManager.spawnAquatic(sanitized.x, sanitized.y);
        if (debugFlags.spawnDebug) {
          console.debug('[Spawn][world] type:end', { id: aquatic?.id ?? null, worldCount: this.creatures.length });
        }
        this._recordSpawnDebug({ source: 'type', type, x: sanitized.x, y: sanitized.y, creature: aquatic });
        return aquatic;
      case 'flying':
        const flying = this.creatureManager.spawnFlying(sanitized.x, sanitized.y);
        if (debugFlags.spawnDebug) {
          console.debug('[Spawn][world] type:end', { id: flying?.id ?? null, worldCount: this.creatures.length });
        }
        this._recordSpawnDebug({ source: 'type', type, x: sanitized.x, y: sanitized.y, creature: flying });
        return flying;
      case 'burrowing':
        const burrowing = this.creatureManager.spawnBurrowing(sanitized.x, sanitized.y);
        if (debugFlags.spawnDebug) {
          console.debug('[Spawn][world] type:end', { id: burrowing?.id ?? null, worldCount: this.creatures.length });
        }
        this._recordSpawnDebug({ source: 'type', type, x: sanitized.x, y: sanitized.y, creature: burrowing });
        return burrowing;
      case 'herbivore':
      default:
        const herbivore = this.creatureManager.spawnManual(sanitized.x, sanitized.y, false);
        if (debugFlags.spawnDebug) {
          console.debug('[Spawn][world] type:end', { id: herbivore?.id ?? null, worldCount: this.creatures.length });
        }
        this._recordSpawnDebug({
          source: 'type',
          type: 'herbivore',
          x: sanitized.x,
          y: sanitized.y,
          creature: herbivore
        });
        return herbivore;
    }
  }

  /**
   * Query creatures within a radius of (x, y) using the spatial grid.
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   * @returns {WorldCreature[]}
   */
  queryCreatures(x, y, radius) {
    return this.creatureManager.queryCreatures(x, y, radius);
  }

  getActiveEvents() {
    return this.events?.activeEvent ? [this.events.activeEvent] : [];
  }

  // Food helpers (proxy to ecosystem)
  /**
   * Add a food item at the given world position.
   * @param {number} x
   * @param {number} y
   * @param {number} [r=1.5] - Radius/energy
   * @param {?string} [type=null] - Food type tag
   * @returns {WorldFood}
   */
  addFood(x, y, r = 1.5, type = null) {
    const food = this.ecosystem.addFood(x, y, r, type);
    const patches = this.ecosystem?.foodPatches;
    if (food && Array.isArray(patches)) {
      for (let i = 0; i < patches.length; i++) {
        const patch = patches[i];
        if (!patch) continue;
        const dx = (patch.x ?? 0) - x;
        const dy = (patch.y ?? 0) - y;
        const radius = patch.radius || 120;
        if (dx * dx + dy * dy <= radius * radius) {
          patch.pressure = Math.min(1, (patch.pressure || 0) + 0.08);
          patch.stock = Math.min(patch.maxStock || patch.stock || 0, (patch.stock || 0) + 4);
        }
      }
    }
    return food;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   * @returns {WorldFood[]}
   */
  nearbyFood(x, y, radius) {
    return this.ecosystem.nearbyFood(x, y, radius);
  }

  /**
   * Try to consume a food item at the given position.
   * @param {number} x
   * @param {number} y
   * @param {number} [reach=8]
   * @param {number} [biteSize=1]
   * @returns {?{food: WorldFood, energy: number}}
   */
  tryEatFoodAt(x, y, reach = 8, biteSize = 1) {
    return this.ecosystem.tryEatFoodAt(x, y, reach, biteSize);
  }

  // Combat helpers (proxy to combat subsystem)
  /**
   * @param {WorldCreature} predator
   * @param {number} [radius=120]
   * @returns {?WorldCreature}
   */
  findPrey(predator, radius = 120) {
    return this.combat.findPrey(predator, radius);
  }

  /**
   * Attempt to perform a predation action for a predator this frame.
   * @param {WorldCreature} predator
   * @returns {?{victim: WorldCreature, damage: number, killed: boolean}}
   */
  tryPredation(predator) {
    return this.combat.tryPredation(predator);
  }

  /**
   * Register a broadcast predator signal at the given world location.
   * @param {number} x
   * @param {number} y
   * @param {number} [strength=1]
   * @param {number} [ttl=5]
   * @param {?number} [sourceId=null]
   * @returns {void}
   */
  registerPredatorSignal(x, y, strength = 1, ttl = 5, sourceId = null) {
    return this.combat.registerPredatorSignal(x, y, strength, ttl, sourceId);
  }

  /**
   * Sample the strongest nearby predator signal.
   * @param {number} x
   * @param {number} y
   * @param {number} [radius=140]
   * @param {?number} [excludeSource=null]
   * @returns {?{x: number, y: number, strength: number}}
   */
  samplePredatorSignal(x, y, radius = 140, excludeSource = null) {
    return this.combat.samplePredatorSignal(x, y, radius, excludeSource);
  }

  /**
   * Drop a pheromone marker at the given world position.
   * @param {number} x
   * @param {number} y
   * @param {number} [val=1.0]
   * @returns {void}
   */
  dropPheromone(x, y, val = 1.0) {
    return this.combat.dropPheromone(x, y, val);
  }

  // Corpse helpers (lightweight fallback until a dedicated system is added)
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   * @returns {?WorldCorpse}
   */
  findNearbyCorpse(x, y, radius) {
    const source = this.corpseGrid?.nearby ? this.corpseGrid.nearby(x, y, radius) : this.corpses;
    if (!source || source.length === 0) return null;

    let best = null;
    let bestD2 = radius * radius;
    for (const corpse of source) {
      if (!corpse || (corpse.energy !== undefined && corpse.energy < 0.5)) continue;
      const d2 = dist2(corpse.x, corpse.y, x, y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = corpse;
      }
    }
    return best;
  }

  /**
   * Let a scavenger consume a corpse, removing it from the world if depleted.
   * @param {WorldCreature} scavenger
   * @param {WorldCorpse} corpse
   * @returns {false | {energy: number, corpse: WorldCorpse}}
   */
  tryEatCorpse(scavenger, corpse) {
    if (!corpse || (corpse.energy !== undefined && corpse.energy < 0.5)) return false;

    const eatAmount = Math.min(corpse.energy ?? 0, 8);
    if (eatAmount <= 0) return false;

    if (corpse.energy !== undefined) {
      corpse.energy -= eatAmount;
    }
    scavenger.energy += eatAmount;

    if (this.audio && this.audio.ctx && scavenger) {
      try {
        this.audio.playCreatureSound(scavenger, 'eat', this.camera);
      } catch {
        // Non-critical
      }
    }

    if (scavenger.stats) scavenger.stats.food++;
    scavenger.logEvent?.('Scavenged corpse', this.t);
    scavenger.rememberLocation?.(corpse.x, corpse.y, 'food', 0.7, this.t);

    if (corpse.energy !== undefined && corpse.energy < 0.5) {
      const idx = this.corpses.indexOf(corpse);
      if (idx >= 0) {
        this.corpses.splice(idx, 1);
        this.corpseGrid?.remove?.(corpse);
        this.corpseGridDirty = true;
      }
    }

    return { energy: eatAmount, corpse };
  }

  _initRegions() {
    const size = CreatureAgentTuning.TERRITORY.REGION_SIZE;
    this.regionSize = size;
    this.regionCols = Math.max(1, Math.ceil(this.width / size));
    this.regionRows = Math.max(1, Math.ceil(this.height / size));
    this.regions = new Array(this.regionCols * this.regionRows);

    for (let row = 0; row < this.regionRows; row++) {
      for (let col = 0; col < this.regionCols; col++) {
        const id = row * this.regionCols + col;
        const x1 = col * size;
        const y1 = row * size;
        const x2 = Math.min(this.width, x1 + size);
        const y2 = Math.min(this.height, y1 + size);
        this.regions[id] = {
          id,
          col,
          row,
          x: x1 + (x2 - x1) * 0.5,
          y: y1 + (y2 - y1) * 0.5,
          size,
          bounds: { x1, y1, x2, y2 },
          population: 0,
          stressAvg: 0,
          pressure: 0,
          comfort: 1,
          foodRatio: 0.5,
          nestCount: 0,
          nestComfort: 0,
          lastDepletedAt: -Infinity,
          lastThrivingAt: -Infinity
        };
      }
    }
  }

  /**
   * Compute the region id for a world position.
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  getRegionId(x, y) {
    const size = this.regionSize || CreatureAgentTuning.TERRITORY.REGION_SIZE;
    const col = clamp(Math.floor(x / size), 0, this.regionCols - 1);
    const row = clamp(Math.floor(y / size), 0, this.regionRows - 1);
    return row * this.regionCols + col;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {?WorldRegion}
   */
  getRegionAt(x, y) {
    if (!this.regions) return null;
    const id = this.getRegionId(x, y);
    return this.regions[id] || null;
  }

  /**
   * @param {number} id
   * @returns {?WorldRegion}
   */
  getRegionById(id) {
    if (!this.regions) return null;
    return this.regions[id] || null;
  }

  updateRegions() {
    if (!this.regions?.length) return;
    const regions = this.regions;
    const now = this.t ?? 0;
    const pressureStart = CreatureAgentTuning.TERRITORY.PRESSURE_START;
    const pressureRange = CreatureAgentTuning.TERRITORY.PRESSURE_RANGE;
    const pressureMax = CreatureAgentTuning.TERRITORY.PRESSURE_MAX;

    for (const region of regions) {
      region.population = 0;
      region.stressAvg = 0;
      region.pressure = 0;
      region.comfort = 1;
      region.foodRatio = 0.5;
      region.foodStock = 0;
      region.foodMax = 0;
      region.nestCount = 0;
      region.nestComfort = 0;
    }

    for (const creature of this.creatures) {
      if (!creature || !creature.alive) continue;
      const regionId = this.getRegionId(creature.x, creature.y);
      const region = regions[regionId];
      if (!region) continue;
      region.population += 1;
      region.stressAvg += creature.needs?.stress ?? 0;
    }

    const patches = this.ecosystem?.foodPatches || [];
    for (const patch of patches) {
      if (!patch) continue;
      const regionId = this.getRegionId(patch.x, patch.y);
      const region = regions[regionId];
      if (!region) continue;
      region.foodStock += patch.stock ?? 0;
      region.foodMax += patch.maxStock ?? 0;
    }

    for (const nest of this.nests) {
      if (!nest) continue;
      nest.regionId = this.getRegionId(nest.x, nest.y);
      const region = regions[nest.regionId];
      if (!region) continue;
      region.nestCount += 1;
      region.nestComfort += nest.comfortEffective ?? nest.comfort ?? CreatureAgentTuning.NESTS.COMFORT;
    }

    for (const region of regions) {
      const pop = region.population;
      region.stressAvg = pop > 0 ? region.stressAvg / pop : 0;
      const pressure = clamp((pop - pressureStart) / pressureRange, 0, 1);
      region.pressure = pressure * pressureMax;
      region.comfort = clamp(1 - region.pressure * CreatureAgentTuning.TERRITORY.COMFORT_DROP, 0.5, 1);
      region.foodRatio = region.foodMax > 0 ? clamp(region.foodStock / region.foodMax, 0, 1) : 0.5;
      region.nestComfort = region.nestCount > 0 ? region.nestComfort / region.nestCount : 0;

      if (region.foodRatio <= CreatureAgentTuning.TERRITORY.FOOD_DEPLETION_THRESHOLD) {
        if (now - (region.lastDepletedAt ?? -Infinity) > CreatureAgentTuning.TERRITORY.EVENT_COOLDOWN) {
          region.lastDepletedAt = now;
          eventSystem.emit(GameEvents.WORLD_REGION_DEPLETED, {
            regionId: region.id,
            x: region.x,
            y: region.y,
            worldTime: now
          });
        }
      }
      if (region.foodRatio >= CreatureAgentTuning.TERRITORY.FOOD_THRIVE_THRESHOLD) {
        if (now - (region.lastThrivingAt ?? -Infinity) > CreatureAgentTuning.TERRITORY.EVENT_COOLDOWN) {
          region.lastThrivingAt = now;
          eventSystem.emit(GameEvents.WORLD_REGION_THRIVING, {
            regionId: region.id,
            x: region.x,
            y: region.y,
            worldTime: now
          });
        }
      }
    }
  }

  /**
   * Create a new nest at the given position.
   * @param {number} x
   * @param {number} y
   * @param {Object} [options] - Nest options (radius, capacity, comfort, createdBy)
   * @returns {?WorldNest}
   */
  addNest(x, y, options = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const nest = {
      id: options.id ?? `nest-${this.nestId++}`,
      x: clamp(x, 0, this.width),
      y: clamp(y, 0, this.height),
      radius: options.radius ?? CreatureAgentTuning.NESTS.RADIUS,
      capacity: options.capacity ?? CreatureAgentTuning.NESTS.CAPACITY,
      comfort: options.comfort ?? CreatureAgentTuning.NESTS.COMFORT,
      comfortEffective: options.comfort ?? CreatureAgentTuning.NESTS.COMFORT,
      occupancy: 0,
      overcrowded: false,
      createdAt: this.t ?? 0,
      createdBy: options.createdBy ?? null,
      regionId: this.getRegionId(x, y),
      lastOvercrowdedAt: -Infinity
    };

    this.nests.push(nest);
    this.nestGridDirty = true;
    eventSystem.emit(GameEvents.NEST_ESTABLISHED, {
      nest,
      x: nest.x,
      y: nest.y,
      worldTime: this.t ?? 0
    });
    return nest;
  }

  /**
   * @param {string} id
   * @returns {?WorldNest}
   */
  getNestById(id) {
    if (!id) return null;
    return this.nests.find(nest => nest.id === id) || null;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} [radius=CreatureAgentTuning.NESTS.DETECT_RADIUS]
   * @returns {?WorldNest}
   */
  getNearestNest(x, y, radius = CreatureAgentTuning.NESTS.DETECT_RADIUS) {
    const source = this.nestGrid?.nearby ? this.nestGrid.nearby(x, y, radius) : this.nests;
    if (!source || source.length === 0) return null;

    let best = null;
    let bestD2 = radius * radius;
    for (const nest of source) {
      if (!nest) continue;
      const d2 = dist2(x, y, nest.x, nest.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = nest;
      }
    }
    return best;
  }

  updateNests() {
    if (!this.nests?.length) return;
    const manager = this.creatureManager;
    const now = this.t ?? 0;
    const overcrowdCooldown = CreatureAgentTuning.TERRITORY.EVENT_COOLDOWN;

    for (const nest of this.nests) {
      if (!nest) continue;
      const crowd = manager?.queryCreaturesFast
        ? manager.queryCreaturesFast(nest.x, nest.y, nest.radius)
        : manager?.queryCreatures?.(nest.x, nest.y, nest.radius) || [];
      const occupancy = crowd.filter(c => c?.alive).length;
      nest.occupancy = occupancy;
      const over = occupancy - nest.capacity;
      const overcrowded = over > 0;
      nest.overcrowded = overcrowded;
      const crowdRatio = overcrowded ? over / Math.max(1, nest.capacity) : 0;
      nest.comfortEffective = clamp(
        nest.comfort * (1 - crowdRatio * CreatureAgentTuning.NESTS.OVERCROWD_PENALTY),
        0.2,
        1
      );

      if (overcrowded && now - (nest.lastOvercrowdedAt ?? -Infinity) > overcrowdCooldown) {
        nest.lastOvercrowdedAt = now;
        eventSystem.emit(GameEvents.NEST_OVERCROWDED, {
          nest,
          x: nest.x,
          y: nest.y,
          count: occupancy,
          worldTime: now
        });
      }
    }
  }

  /**
   * Emit a "migration settled" event for a creature that has finished migrating.
   * @param {WorldCreature} creature
   * @param {?WorldRegion} [region]
   * @returns {void}
   */
  registerMigrationSettled(creature, region) {
    const now = this.t ?? 0;
    const regionId = region?.id ?? this.getRegionId(creature.x, creature.y);
    const last = this._migrationSettleCooldowns.get(regionId) ?? -Infinity;
    if (now - last < CreatureAgentTuning.TERRITORY.EVENT_COOLDOWN) return;
    this._migrationSettleCooldowns.set(regionId, now);
    eventSystem.emit(GameEvents.WORLD_MIGRATION_SETTLED, {
      regionId,
      x: creature.x,
      y: creature.y,
      worldTime: now
    });
  }

  // Biome helpers
  /**
   * Get the biome descriptor at the given world position (cached).
   * @param {number} x
   * @param {number} y
   * @returns {?{type: string, moisture?: number, depth?: number, elevation?: number, movementSpeed?: number, aquaticSpeed?: number}}
   */
  getBiomeAt(x, y) {
    const cacheKey = `${Math.floor(x / 50)},${Math.floor(y / 50)}`;
    if (this.biomeCache.has(cacheKey)) {
      return this.biomeCache.get(cacheKey);
    }
    const biome = this.biomeGenerator.getBiomeAt(x, y, this.width, this.height);
    this.biomeCache.set(cacheKey, biome);
    return biome;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {number} Numeric biome index (forest=0, grassland=1, desert=2, mountain=3, wetland=4, meadow=5)
   */
  getBiomeIndexAt(x, y) {
    const biome = this.getBiomeAt(x, y);
    const typeMap = { forest: 0, grassland: 1, desert: 2, mountain: 3, wetland: 4, meadow: 5 };
    return typeMap[biome?.type] ?? 1;
  }

  /**
   * Probe the world for a random point inside the requested biome type.
   * @param {string} targetType - Biome type name (e.g. 'wetland')
   * @param {number} [attempts=12] - Number of probes
   * @returns {{x: number, y: number}}
   */
  findBiomeSpot(targetType, attempts = 12) {
    let fallback = null;
    for (let i = 0; i < attempts; i++) {
      const x = rand(0, this.width);
      const y = rand(0, this.height);
      const biome = this.getBiomeAt(x, y);
      if (!biome) continue;
      if (biome.type === targetType) {
        return { x, y };
      }
      if (!fallback || (biome.moisture ?? 0) > fallback.score) {
        fallback = { x, y, score: biome.moisture ?? 0 };
      }
    }
    if (fallback) {
      return { x: fallback.x, y: fallback.y };
    }
    return { x: this.width * 0.5, y: this.height * 0.5 };
  }

  // Environment helpers
  /**
   * @param {number} x
   * @param {number} y
   * @returns {number} Temperature energy penalty at this position
   */
  tempPenaltyAt(x, y) {
    return this.environment.tempPenaltyAt(x, y);
  }

  /**
   * @param {string} kind - Modifier name (e.g. 'foodGrowth', 'activity')
   * @returns {number}
   */
  getSeasonModifier(kind) {
    return this.environment.getSeasonModifier(kind);
  }

  /**
   * @returns {Object}
   */
  getSeasonInfo() {
    return this.environment.getSeasonInfo();
  }

  /**
   * @returns {Object} Current weather state descriptor
   */
  getWeatherState() {
    return this.environment.getWeatherState();
  }

  get timeOfDay() {
    return this.environment.timeOfDay;
  }

  get dayLength() {
    return this.environment.dayLength;
  }

  set dayLength(value) {
    if (this.environment) {
      this.environment.dayLength = value;
    }
  }

  get dayNightEnabled() {
    return this.environment.dayNightEnabled;
  }

  set dayNightEnabled(value) {
    if (this.environment) {
      this.environment.dayNightEnabled = value;
    }
  }

  get dayNightState() {
    return this.environment.getDayNightState();
  }

  get moodState() {
    return this.environment.getMoodState();
  }

  get seasonPhase() {
    return this.environment.seasonPhase;
  }

  get seasonSpeed() {
    return this.environment.seasonSpeed;
  }

  set seasonSpeed(value) {
    if (this.environment) {
      this.environment.seasonSpeed = value;
    }
  }

  get currentSeason() {
    return this.environment.currentSeason;
  }

  get foodGrowthMultiplier() {
    return this.ecosystem.foodGrowthMultiplier;
  }

  set foodGrowthMultiplier(value) {
    if (this.ecosystem) {
      this.ecosystem.foodGrowthMultiplier = value;
    }
  }

  /**
   * Add a calm/rest zone where creatures are encouraged to rest.
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   * @param {number} duration
   * @param {number} strength
   * @returns {void}
   */
  addCalmZone(x, y, radius, duration, strength) {
    return this.environment.addCalmZone(x, y, radius, duration, strength);
  }

  /**
   * Add a persistent rest zone (distinct from the temporary god-power calm
   * zone aura -- backed by restZones/restGrid, used for scenario setup and
   * the designated resting-area gameplay mechanic).
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   * @returns {{id: string, x: number, y: number, radius: number}}
   */
  addRestZone(x, y, radius = 120) {
    const zone = { id: `rest-${this.restZones.length}-${Math.round(x)}-${Math.round(y)}`, x, y, radius };
    this.restZones.push(zone);
    this.restGridDirty = true;
    return zone;
  }

  // Disaster helpers
  /**
   * Trigger a world disaster (drought, fire, plague, etc.).
   * @param {string} type - Disaster id
   * @param {Object} [options] - Disaster options
   * @returns {void}
   */
  triggerDisaster(type, options = {}) {
    return this.disaster.triggerDisaster(type, options);
  }

  /**
   * @returns {?Object}
   */
  getActiveDisaster() {
    return this.disaster.getActiveDisaster();
  }

  /**
   * @returns {Object[]}
   */
  getPendingDisasters() {
    return this.disaster.getPendingDisasters();
  }

  getPendingDisastersVersion() {
    return this.disaster.pendingDisasters?.length ?? 0;
  }

  cancelDisaster() {
    return this.disaster.cancelDisaster();
  }

  cancelPendingDisaster(id) {
    return this.disaster.cancelPendingDisaster(id);
  }

  clearPendingDisasters() {
    this.disaster.clearPendingDisasters();
    return true;
  }

  // Family tree helpers
  get childrenOf() {
    return this.creatureManager.childrenOf;
  }

  get registry() {
    return this.creatureManager.registry;
  }

  /**
   * Get the descendant creature ids of a root id (depth-first).
   * @param {number} rootId
   * @returns {number[]}
   */
  descendantsOf(rootId) {
    return this.creatureManager.descendantsOf(rootId);
  }

  /**
   * @param {number} rootId
   * @param {number} [maxDepth=6]
   * @returns {Object}
   */
  buildLineageOverview(rootId, maxDepth = 6) {
    return this.creatureManager.buildLineageOverview(rootId, maxDepth);
  }

  /**
   * Rebuild spatial grids (corpses, rest zones, nests) when their dirty flag is set.
   * @returns {void}
   */
  ensureSpatial() {
    this.creatureManager.ensureSpatial();
    if (this.gridDirty && this.corpseGrid) {
      this.corpseGrid.clear();
      for (const corpse of this.corpses) {
        this.corpseGrid.add(corpse);
      }
      this.corpseGrid.buildIndex?.();
      this.gridDirty = false;
    }
    if (this.restGridDirty && this.restGrid) {
      this.restGrid.clear();
      for (const zone of this.restZones) {
        this.restGrid.add(zone);
      }
      this.restGrid.buildIndex?.();
      this.restGridDirty = false;
    }
    if (this.nestGridDirty && this.nestGrid) {
      this.nestGrid.clear();
      for (const nest of this.nests) {
        this.nestGrid.add(nest);
      }
      this.nestGrid.buildIndex?.();
      this.nestGridDirty = false;
    }
  }

  // Get ecosystem statistics
  /**
   * @returns {{time: number, creatures: Object, food: number, corpses: number, environment: Object, ecosystem: Object, disaster: Object}}
   */
  getStats() {
    return {
      time: this.t,
      creatures: this.creatureManager.getPopulationStats(),
      food: this.food.length,
      corpses: this.corpses.length,
      environment: this.environment.getWeatherState(),
      ecosystem: this.ecosystem.getStats(),
      disaster: this.disaster.getStats()
    };
  }

  // Serialization support
  /**
   * Export a serializable snapshot of the world for save/load.
   * @returns {WorldSnapshot}
   */
  exportState() {
    return {
      width: this.width,
      height: this.height,
      time: this.t,
      creatures: this.creatures.map(c => (c.export ? c.export() : null)).filter(Boolean),
      food: this.food,
      corpses: this.corpses,
      restZones: this.restZones,
      nests: this.nests,
      environment: this.environment.exportState ? this.environment.exportState() : {},
      ecosystem: this.ecosystem.exportState ? this.ecosystem.exportState() : {},
      disaster: this.disaster.exportState ? this.disaster.exportState() : {}
    };
  }

  /**
   * Restore world state from a snapshot produced by `exportState()`.
   * @param {?WorldSnapshot} snapshot
   * @returns {void}
   */
  importState(snapshot) {
    if (!snapshot) return;

    this.width = snapshot.width;
    this.height = snapshot.height;
    this.t = snapshot.time || 0;

    // Import entities
    this.creatures = snapshot.creatures || [];
    this.food = snapshot.food || [];
    this.corpses = snapshot.corpses || [];
    this.restZones = snapshot.restZones || this.restZones || [];
    this.nests = snapshot.nests || [];
    let maxNestId = 0;
    for (const nest of this.nests) {
      if (!nest?.id) continue;
      const match = String(nest.id).match(/nest-(\d+)/);
      if (match) {
        maxNestId = Math.max(maxNestId, Number(match[1]));
      }
    }
    this.nestId = Math.max(this.nestId, maxNestId + 1);

    // Rebuild spatial indices
    this.creatureManager.creatureGrid.clear();
    for (const c of this.creatures) {
      if (c.alive) {
        this.creatureManager.creatureGrid.add(c);
      }
    }

    this.foodGrid.clear();
    for (const f of this.food) {
      this.foodGrid.add(f);
    }
    this.foodGrid.buildIndex?.();
    this.foodGridDirty = false;

    this.restGrid?.clear();
    for (const zone of this.restZones) {
      this.restGrid?.add(zone);
    }
    this.restGrid?.buildIndex?.();
    this.restGridDirty = false;

    this.nestGrid?.clear();
    for (const nest of this.nests) {
      this.nestGrid?.add(nest);
    }
    this.nestGrid?.buildIndex?.();
    this.nestGridDirty = false;

    // Import subsystem states
    if (this.environment.importState) {
      this.environment.importState(snapshot.environment);
    }
    if (this.ecosystem.importState) {
      this.ecosystem.importState(snapshot.ecosystem);
    }
    if (this.disaster.importState) {
      this.disaster.importState(snapshot.disaster);
    }

    // Rebuild family links
    this.creatureManager.rebuildFamilyLinks();

    if (import.meta.env?.DEV) console.debug('📦 World state imported');
  }
}
