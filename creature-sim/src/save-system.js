// Save/Load system for world state persistence
// Handles serialization, compression, and file I/O

/** @typedef {import('./types.js').SaveData} SaveData */

/**
 * @typedef {Object} SaveMetadata
 * @property {?number} slotNumber
 * @property {string} [sessionSeed]
 * @property {number} [playTime]
 * @property {number} [saveCount]
 * @property {boolean} [isAutoSave]
 * @property {boolean} [isManualSave]
 * @property {string} [saveName]
 * @property {string} [source]
 * @property {boolean} [highContrast]
 * @property {boolean} [reducedMotion]
 * @property {number} [chaosLevel]
 * @property {number} [populationSize]
 * @property {number} [timeElapsed]
 * @property {number} [generationsElapsed]
 * @property {Object} [playable]
 * @property {Object} [moments]
 * @property {Object} [preview]
 */

/**
 * @typedef {Object} SaveCamera
 * @property {number} x
 * @property {number} y
 * @property {number} zoom
 * @property {string} [followMode]
 * @property {?number} [followTarget]
 * @property {number} [viewportWidth]
 * @property {number} [viewportHeight]
 */

/**
 * @typedef {Object} SaveWorld
 * @property {number} width
 * @property {number} height
 * @property {number} t
 * @property {?number} _nextId
 * @property {number} [chaosLevel]
 * @property {number} [timeOfDay]
 * @property {number} [dayLength]
 * @property {Object} [environment]
 * @property {Array<Object>} [creatures]
 * @property {Array<Object>} [food]
 * @property {Array<Object>} [foodPatches]
 * @property {Array<Object>} [restZones]
 * @property {Array<Object>} [nests]
 * @property {Array<Object>} [corpses]
 * @property {Array<Object>} [sandboxProps]
 * @property {Array<{parentId: number, childIds: number[]}>} [childrenOf]
 * @property {number} [biomeSeed]
 * @property {?Object} [activeDisaster]
 * @property {Object} [disaster]
 * @property {Object} [events]
 * @property {number} [seasonPhase]
 */

/**
 * @typedef {Object} SaveData
 * @property {string} version
 * @property {number} timestamp
 * @property {string} savedAt
 * @property {Object} meta
 * @property {Object} settings
 * @property {SaveWorld} world
 * @property {SaveCamera} [camera]
 * @property {?Object} [analytics]
 * @property {Array<[number, string]>} [lineageNames]
 * @property {SaveMetadata} [metadata]
 */

import { CreatureTuning } from './creature-tuning.js';
import { createEcosystemState } from './creature-ecosystem.js';
import { CreatureAgentTuning } from './creature-agent-constants.js';
import { CreatureConfig } from './creature-config.js';
import { clamp, rand } from './utils.js';
import { migrateSaveData } from './save-migration.js';
import { eventSystem } from './event-system.js';

const COMPRESSED_MARKER = 'C2:';
const COMPRESSION_SUPPORTED = typeof CompressionStream !== 'undefined';

/**
 * Gzip + base64 encode a JSON string with a version marker.
 * @param {string} jsonString
 * @returns {Promise<string>}
 */
async function compressJson(jsonString) {
  if (!COMPRESSION_SUPPORTED) {
    return jsonString;
  }
  const encoder = new TextEncoder();
  const inputData = encoder.encode(jsonString);
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  writer.write(inputData);
  writer.close();
  const outputBuffer = await new Response(cs.readable).arrayBuffer();
  const bytes = new Uint8Array(outputBuffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  const base64 = btoa(binary);
  return COMPRESSED_MARKER + base64;
}

/**
 * Reverse of compressJson: decode the version marker + base64 + gzip.
 * @param {string} compressedString
 * @returns {Promise<?string>} Original JSON string, or null if it does not look compressed
 */
async function decompressJson(compressedString) {
  if (!COMPRESSED_MARKER || !compressedString.startsWith(COMPRESSED_MARKER)) {
    return null;
  }
  if (!COMPRESSION_SUPPORTED) {
    return null;
  }
  const base64 = compressedString.slice(COMPRESSED_MARKER.length);
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const cs = new DecompressionStream('gzip');
  const writer = cs.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const decoder = new TextDecoder();
  const decompressedBuffer = await new Response(cs.readable).arrayBuffer();
  return decoder.decode(decompressedBuffer);
}

export class SaveSystem {
  /**
   * Create a new SaveSystem. Auto-save is enabled by default with a 60s
   * interval, and three rotating auto-save slots are used.
   */
  constructor() {
    this.autoSaveEnabled = true;
    this.autoSaveInterval = 60;
    this.lastAutoSave = 0;
    this.saveSlots = 3;
    this._autoSaveScheduled = false;
    this.compressionEnabled = true;
    this._autoSaveSlotIndex = 0; // Rotating slot for auto-save
    this._autoSaveSlotCount = 3; // 3 rotating auto-save slots
    this.metadataProvider = null;
  }

  /**
   * Register a callback that returns runtime metadata to be embedded into every save.
   * @param {?() => Object} provider
   * @returns {void}
   */
  setMetadataProvider(provider) {
    this.metadataProvider = typeof provider === 'function' ? provider : null;
  }

  _collectRuntimeMetadata() {
    if (!this.metadataProvider) return {};
    try {
      return this.metadataProvider() || {};
    } catch (error) {
      console.warn('Failed to collect save metadata:', error);
      return {};
    }
  }

  /**
   * Serialize world state to JSON
   * @param {import('./world-core.js').World} world - Active world
   * @param {import('./camera.js').Camera} camera - Camera
   * @param {?import('./analytics.js').AnalyticsTracker} analytics - Analytics tracker
   * @param {?import('./lineage-tracker.js').LineageTracker} lineageTracker - Lineage tracker
   * @param {Object} [additionalData] - Extra metadata to merge into `metadata`/`settings`
   * @returns {SaveData}
   */
  serialize(world, camera, analytics, lineageTracker, additionalData = {}) {
    const runtimeMetadata = this._collectRuntimeMetadata();
    const extra = {
      ...runtimeMetadata,
      ...additionalData
    };
    const childrenOfMap =
      world.childrenOf instanceof Map
        ? world.childrenOf
        : world.creatureManager?.childrenOf instanceof Map
          ? world.creatureManager.childrenOf
          : new Map();

    const saveData = {
      version: '3.0',
      timestamp: Date.now(),
      savedAt: new Date().toISOString(),
      meta: {
        slotIndex: extra.slotNumber || 0,
        sessionSeed: extra.sessionSeed || Math.floor(Math.random() * 1e9).toString(36),
        playTime: extra.playTime || 0,
        saveCount: (extra.saveCount || 0) + 1
      },
      settings: {
        highContrast: extra.highContrast || false,
        reducedMotion: extra.reducedMotion || false,
        chaosLevel: extra.chaosLevel || 0.5
      },

      // World state
      world: {
        width: world.width,
        height: world.height,
        t: world.t,
        seasonPhase: world.seasonPhase,
        _nextId: world.creatureManager?._nextId ?? world._nextId,
        chaosLevel: world.chaosBaseLevel ?? world.chaos?.level ?? 0.5,

        // Time system
        timeOfDay: world.timeOfDay ?? 12,
        dayLength: world.dayLength ?? 120,
        environment: world.environment
          ? {
              timeOfDay: world.environment.timeOfDay,
              dayLength: world.environment.dayLength,
              dayNightEnabled: world.environment.dayNightEnabled,
              seasonTime: world.environment.seasonTime,
              seasonDuration: world.environment.seasonDuration,
              currentSeason: world.environment.currentSeason,
              seasonIndex: world.environment.seasonIndex,
              seasonPhase: world.environment.seasonPhase,
              seasonSpeed: world.environment.seasonSpeed,
              weatherIntensity: world.environment.weatherIntensity,
              weatherType: world.environment.weatherType,
              weatherTransitionTime: world.environment.weatherTransitionTime,
              weatherTargetIntensity: world.environment.weatherTargetIntensity,
              diseaseTimer: world.environment.diseaseTimer,
              moodType: world.environment.moodType,
              moodIntensity: world.environment.moodIntensity,
              moodTimer: world.environment.moodTimer,
              moodDuration: world.environment.moodDuration,
              windAngle: world.environment.windAngle
            }
          : null,

        // Creatures
        creatures: world.creatures.map(c => ({
          id: c.id,
          parentId: c.parentId,
          x: c.x,
          y: c.y,
          vx: c.vx,
          vy: c.vy,
          dir: c.dir,
          energy: c.energy,
          age: c.age,
          ageStage: c.ageStage ?? null,
          lifeStage: c.lifeStage ?? null,
          health: c.health,
          maxHealth: c.maxHealth,
          alive: c.alive,
          deathTime: c.deathTime ?? null,
          deathCause: c.deathCause ?? null,
          killedBy: c.killedBy ?? null,
          genes: { ...c.genes },
          personality: c.personality ? { ...c.personality } : null,
          temperament: c.temperament ? { ...c.temperament } : null,
          quirks: Array.isArray(c.quirks) ? [...c.quirks] : [],
          stats: { ...c.stats },
          traits: c.traits ? { ...c.traits } : null,
          needs: c.needs ? { ...c.needs } : null,
          homeNestId: c.homeNestId ?? null,
          homeRegionId: c.homeRegionId ?? null,
          territoryAffinity: c.territoryAffinity ?? null,
          goal: c.goal
            ? {
                current: c.goal.current,
                lastChange: c.goal.lastChange,
                cooldown: c.goal.cooldown,
                mateCooldown: c.goal.mateCooldown
              }
            : null,
          ecosystem: c.ecosystem ? { ...c.ecosystem } : null,
          // Advanced features
          emotions: c.emotions ? { ...c.emotions } : null,
          intelligence: c.intelligence
            ? {
                level: c.intelligence.level,
                experiencePoints: c.intelligence.experiencePoints
              }
            : null,
          sexuality: c.sexuality
            ? {
                lastMated: c.sexuality.lastMated,
                attractiveness: c.sexuality.attractiveness
              }
            : null,
          migration: c.migration
            ? {
                lastMigration: c.migration.lastMigration,
                targetRegionId: c.migration.targetRegionId,
                target: c.migration.target ? { ...c.migration.target } : null,
                settled: c.migration.settled,
                active: c.migration.active,
                cooldownUntil: c.migration.cooldownUntil,
                recentUntil: c.migration.recentUntil
              }
            : null,
          memory: c.memory
            ? {
                capacity: c.memory.capacity,
                locations: Array.isArray(c.memory.locations)
                  ? c.memory.locations.map(mem => ({
                      id: mem.id ?? null,
                      x: mem.x,
                      y: mem.y,
                      tag: mem.tag ?? mem.type ?? null,
                      type: mem.type ?? mem.tag ?? null,
                      strength: mem.strength,
                      timestamp: mem.timestamp
                    }))
                  : []
              }
            : null
        })),

        // Food
        food: world.food.map(f => ({
          x: f.x,
          y: f.y,
          r: f.r,
          size: f.size,
          color: f.color,
          energy: f.energy,
          bites: f.bites,
          biteEnergy: f.biteEnergy,
          type: f.type,
          scentRadius: f.scentRadius,
          sourceId: f.sourceId ?? null,
          sourceTag: f.sourceTag ?? null,
          origin: f.origin ?? null
        })),
        foodPatches: world.ecosystem?.foodPatches
          ? world.ecosystem.foodPatches.map(patch => ({
              id: patch.id,
              x: patch.x,
              y: patch.y,
              radius: patch.radius,
              fertility: patch.fertility,
              maxStock: patch.maxStock,
              stock: patch.stock,
              pressure: patch.pressure,
              depletedTimer: patch.depletedTimer,
              spawnCooldown: patch.spawnCooldown,
              tag: patch.tag ?? null
            }))
          : [],
        restZones: world.restZones
          ? world.restZones.map(z => ({
              id: z.id,
              x: z.x,
              y: z.y,
              radius: z.radius
            }))
          : [],
        nests: world.nests
          ? world.nests.map(nest => ({
              id: nest.id,
              x: nest.x,
              y: nest.y,
              radius: nest.radius,
              capacity: nest.capacity,
              comfort: nest.comfort,
              createdAt: nest.createdAt ?? 0,
              createdBy: nest.createdBy ?? null
            }))
          : [],

        // Corpses
        corpses: world.corpses
          ? world.corpses.map(c => ({
              x: c.x,
              y: c.y,
              energy: c.energy,
              age: c.age,
              isPredator: c.isPredator
            }))
          : [],

        // Sandbox props
        sandboxProps: world.sandbox?.serialize?.() ?? [],

        // Lineage tracking
        childrenOf: Array.from(childrenOfMap.entries()).map(([parentId, childIds]) => ({
          parentId,
          childIds: Array.from(childIds)
        })),

        // Biome seed (for reproducibility)
        biomeSeed: world.biomeGenerator ? world.biomeGenerator.seed : Math.random(),

        // Disasters
        activeDisaster: world.disaster?.activeDisaster ?? null,
        disasterDuration: world.disaster?.activeDisaster?.duration ?? 0,
        disasterIntensity: world.disaster?.activeDisaster?.intensity ?? 1,
        disaster: world.disaster
          ? {
              active: world.disaster.activeDisaster ?? null,
              pending: Array.isArray(world.disaster.pendingDisasters)
                ? world.disaster.pendingDisasters.map(item => ({ ...item }))
                : [],
              cooldown: world.disaster.disasterCooldown ?? 0
            }
          : null,
        events: world.events
          ? {
              active: world.events.activeEvent ? { ...world.events.activeEvent } : null,
              cooldown: world.events.cooldown ?? 0,
              modifiers: { ...(world.eventModifiers || {}) }
            }
          : null
      },

      // Camera state
      camera: {
        x: camera.x,
        y: camera.y,
        zoom: camera.zoom,
        followMode: camera.followMode || 'free',
        followTarget: camera.followTarget || null,
        viewportWidth: camera.viewportWidth || 1200,
        viewportHeight: camera.viewportHeight || 800
      },

      // Analytics (condensed)
      analytics: analytics
        ? {
            dataPoints: analytics.data ? analytics.data.slice(-300) : [], // Last 300 points
            totalGenerations: analytics.totalGenerations || 0
          }
        : null,

      // Lineage names
      lineageNames: lineageTracker ? Array.from(lineageTracker.names.entries()) : [],

      // Additional metadata
      metadata: {
        populationSize: world.creatures.length,
        timeElapsed: world.t,
        generationsElapsed: Math.floor(world.t / 30), // Rough estimate
        ...extra
      }
    };

    return saveData;
  }

  /**
   * Deserialize JSON to world state
   * Supports migration from older save versions
   * @param {SaveData} saveData
   * @param {Function} World - World class constructor
   * @param {Function} Creature - Creature class constructor
   * @param {Function} Camera - Camera class constructor
   * @param {Function} makeGenes - Helper to build a default gene set
   * @param {Function} BiomeGenerator - BiomeGenerator class constructor
   * @param {?import('./world-core.js').World} [existingWorld=null] - Reuse this world if dimensions match
   * @returns {{world: import('./world-core.js').World, camera: ?import('./camera.js').Camera, lineageNames: Map<number, string>, metadata: Object, analytics: ?Object}}
   */
  deserialize(saveData, World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld = null) {
    if (!saveData) {
      throw new Error('Save file is empty or corrupted');
    }

    // Handle version migration (new declarative system first, then legacy fallback)
    const version = String(saveData.version || '1.0');
    const legacySupported = /^1\./.test(version) || ['2.0', '2.1', '2.2', '2.3', '2.4'].includes(version);
    const currentSupported = ['2.5', '3.0'].includes(version);

    let migratedData;
    if (!legacySupported && !currentSupported) {
      // Never launder a future/unknown version forward: parsing partial state
      // looks like data loss to the player.
      const unsupported = new Error(
        `This save was made with a newer version of the game (v${version}) and cannot be loaded.`
      );
      unsupported.code = 'UNSUPPORTED_SAVE_VERSION';
      throw unsupported;
    }

    if (legacySupported) {
      // Prefer the legacy migrator for pre-2.5 saves: it carries the
      // per-version defaults (needs, goals, memory, food bites, territory)
      // that the declarative 2.x step does not cover.
      migratedData = this._migrateSaveData(saveData, version);
      // Normalize truly flat payloads (`creatures` at the root) so deserialize
      // can read them from `world`.
      if (!migratedData.world) migratedData.world = {};
      if (!Array.isArray(migratedData.world.creatures) && Array.isArray(migratedData.creatures)) {
        migratedData.world.creatures = migratedData.creatures;
      }
      for (const key of ['food', 'corpses', 'props', 'decorations']) {
        if (!Array.isArray(migratedData.world[key]) && Array.isArray(migratedData[key])) {
          migratedData.world[key] = migratedData[key];
        }
      }
      const normalized = migrateSaveData(migratedData);
      migratedData = normalized.data;
    } else {
      try {
        const migrationResult = migrateSaveData(saveData);
        if (migrationResult.unsupported) {
          throw new Error(`No migration path from ${version}`);
        }
        migratedData = migrationResult.data;
        if (migrationResult.migrated) {
          console.debug(`[SaveSystem] Migrated save via pipeline: ${migrationResult.path.join(', ')}`);
        }
      } catch {
        migratedData = this._migrateSaveData(saveData, version);
      }
    }

    const data = migratedData.world;
    const toNumber = (value, fallback) => {
      if (value == null) return fallback;
      const num = Number(value);
      return Number.isFinite(num) ? num : fallback;
    };
    const clamp01 = (value, fallback = 0.5) => {
      const num = Number(value);
      if (!Number.isFinite(num)) return fallback;
      return Math.min(1, Math.max(0, num));
    };
    const restoreTemperament = t => ({
      boldness: clamp01(t?.boldness, Math.random()),
      sociability: clamp01(t?.sociability, Math.random()),
      calmness: clamp01(t?.calmness, Math.random()),
      curiosity: clamp01(t?.curiosity, Math.random())
    });
    const restorePersonality = (personalityData, fallback) => {
      if (!fallback) return fallback;
      if (!personalityData || typeof personalityData !== 'object') {
        return fallback;
      }

      return {
        ...fallback,
        packInstinct: clamp01(personalityData.packInstinct, fallback.packInstinct),
        ambushDelay: Math.max(0, toNumber(personalityData.ambushDelay, fallback.ambushDelay)),
        aggression: Math.min(2.2, Math.max(0.4, toNumber(personalityData.aggression, fallback.aggression))),
        ambushTimer: Math.max(0, toNumber(personalityData.ambushTimer, fallback.ambushTimer)),
        huntCooldown: Math.max(0, toNumber(personalityData.huntCooldown, fallback.huntCooldown)),
        lastSignalAt: toNumber(personalityData.lastSignalAt, fallback.lastSignalAt),
        currentTargetId: personalityData.currentTargetId ?? fallback.currentTargetId,
        attackCooldown: Math.max(0, toNumber(personalityData.attackCooldown, fallback.attackCooldown)),
        idleTempo: Math.min(2.5, Math.max(0.2, toNumber(personalityData.idleTempo, fallback.idleTempo))),
        idleSway: Math.min(2.5, Math.max(0.2, toNumber(personalityData.idleSway, fallback.idleSway))),
        reactivity: Math.min(2.0, Math.max(0.1, toNumber(personalityData.reactivity, fallback.reactivity))),
        playfulness: Math.min(2.0, Math.max(0.05, toNumber(personalityData.playfulness, fallback.playfulness)))
      };
    };

    // Create new world
    const canReuseWorld =
      !!existingWorld &&
      typeof existingWorld.reset === 'function' &&
      existingWorld.creatureManager &&
      existingWorld.registry &&
      existingWorld.width === data.width &&
      existingWorld.height === data.height;
    const world = canReuseWorld ? existingWorld : new World(data.width, data.height);
    world.width = data.width;
    world.height = data.height;
    world.reset();

    // Restore basic state
    world.t = toNumber(data.t, 0);
    const nextId = toNumber(data._nextId, 1);
    if (world.creatureManager) {
      world.creatureManager._nextId = nextId;
    } else {
      world._nextId = nextId;
    }
    if (world.environment) {
      const envData = data.environment && typeof data.environment === 'object' ? data.environment : null;
      const seasonPhaseValue = envData?.seasonPhase ?? data.seasonPhase;
      world.environment.seasonPhase = toNumber(seasonPhaseValue, world.environment.seasonPhase);
      world.environment.timeOfDay = toNumber(envData?.timeOfDay ?? data.timeOfDay, world.environment.timeOfDay);
      world.environment.dayLength = toNumber(envData?.dayLength ?? data.dayLength, world.environment.dayLength);
      if (envData?.dayNightEnabled !== undefined) {
        world.environment.dayNightEnabled = !!envData.dayNightEnabled;
      }
      world.environment.seasonTime = toNumber(envData?.seasonTime, world.environment.seasonTime);
      world.environment.seasonDuration = toNumber(envData?.seasonDuration, world.environment.seasonDuration);
      world.environment.seasonSpeed = toNumber(envData?.seasonSpeed, world.environment.seasonSpeed);
      if (envData?.seasonIndex != null) {
        world.environment.seasonIndex = toNumber(envData.seasonIndex, world.environment.seasonIndex);
      }
      if (envData?.currentSeason) {
        world.environment.currentSeason = envData.currentSeason;
        const derivedIndex = world.environment.seasonCycle?.indexOf(envData.currentSeason);
        if (derivedIndex >= 0) {
          world.environment.seasonIndex = derivedIndex;
        }
      }
      world.environment.weatherIntensity = toNumber(envData?.weatherIntensity, world.environment.weatherIntensity);
      if (envData?.weatherType !== undefined) {
        world.environment.weatherType = envData.weatherType;
      }
      world.environment.weatherTransitionTime = toNumber(
        envData?.weatherTransitionTime,
        world.environment.weatherTransitionTime
      );
      world.environment.weatherTargetIntensity = toNumber(
        envData?.weatherTargetIntensity,
        world.environment.weatherTargetIntensity
      );
      world.environment.diseaseTimer = toNumber(envData?.diseaseTimer, world.environment.diseaseTimer);
      if (envData?.moodType) {
        world.environment.moodType = envData.moodType;
      }
      world.environment.moodIntensity = toNumber(envData?.moodIntensity, world.environment.moodIntensity);
      world.environment.moodTimer = toNumber(envData?.moodTimer, world.environment.moodTimer);
      world.environment.moodDuration = toNumber(envData?.moodDuration, world.environment.moodDuration);
      world.environment.windAngle = toNumber(envData?.windAngle, world.environment.windAngle);
      world.environment.updateDayNightState?.();
      world.environment.updateAmbientMood?.(0);

      const seasonKey =
        world.environment.currentSeason || world.environment.seasonCycle?.[world.environment.seasonIndex];
      if (seasonKey && world.environment.seasonConfigs?.[seasonKey]) {
        world.environment.applySeasonConfig(world.environment.seasonConfigs[seasonKey], { announce: false });
      }
    }
    if (world.setChaosLevel) {
      world.setChaosLevel(toNumber(data.chaosLevel, world.chaos?.level ?? 0.5));
    }

    // Restore biome with same seed
    if (data.biomeSeed != null && BiomeGenerator) {
      world.biomeGenerator = new BiomeGenerator(data.biomeSeed);
      world.biomeMap = world.biomeGenerator.generateBiomeMap(data.width, data.height, 50);
    }

    // `reset()` above clears decorations. They are derived from the biome map
    // (not serialized), so without this every load left the field bare even
    // though the worker comment claimed they were rebuilt.
    if (typeof world.generateDecorations === 'function' && world.biomeMap) {
      world.generateDecorations();
    }

    if (world.sandbox?.restore) {
      world.sandbox.restore(data.sandboxProps || data.sandbox?.props || []);
    }
    if (world.ecosystem?.restoreFoodPatches) {
      world.ecosystem.restoreFoodPatches(data.foodPatches || []);
    }

    if (Array.isArray(data.nests) && data.nests.length > 0) {
      let maxNestId = 0;
      world.nests = data.nests.map(nest => {
        const restored = {
          id: nest.id ?? `nest-${maxNestId + 1}`,
          x: clamp(nest.x ?? rand(80, world.width - 80), 0, world.width),
          y: clamp(nest.y ?? rand(80, world.height - 80), 0, world.height),
          radius: clamp(nest.radius ?? CreatureAgentTuning.NESTS.RADIUS, 20, CreatureAgentTuning.NESTS.RADIUS * 2),
          capacity: clamp(
            nest.capacity ?? CreatureAgentTuning.NESTS.CAPACITY,
            1,
            CreatureAgentTuning.NESTS.CAPACITY * 2
          ),
          comfort: clamp(nest.comfort ?? CreatureAgentTuning.NESTS.COMFORT, 0.2, 1),
          comfortEffective: clamp(nest.comfort ?? CreatureAgentTuning.NESTS.COMFORT, 0.2, 1),
          occupancy: 0,
          overcrowded: false,
          createdAt: toNumber(nest.createdAt, world.t),
          createdBy: nest.createdBy ?? null,
          regionId: world.getRegionId?.(nest.x ?? 0, nest.y ?? 0) ?? null,
          lastOvercrowdedAt: -Infinity
        };
        const match = String(restored.id).match(/nest-(\d+)/);
        if (match) {
          maxNestId = Math.max(maxNestId, Number(match[1]));
        }
        return restored;
      });
      world.nestId = Math.max(world.nestId ?? 1, maxNestId + 1);
      world.nestGridDirty = true;
    } else {
      world.nests = [];
    }

    // Restore creatures
    world.creatures = [];
    world.registry.clear();
    const restoredCreatures = Array.isArray(data.creatures) ? data.creatures : [];
    if (!Array.isArray(data.creatures)) {
      console.warn('⚠️ Save contained no creature list; restoring an empty population');
    }
    for (const cData of restoredCreatures) {
      const creature = new Creature(cData.x, cData.y, cData.genes || makeGenes(), false);
      creature.id = cData.id;
      creature.parentId = cData.parentId || null;
      creature.vx = toNumber(cData.vx, 0);
      creature.vy = toNumber(cData.vy, 0);
      creature.dir = toNumber(cData.dir, 0);
      creature.energy = toNumber(cData.energy, 24);
      creature.age = toNumber(cData.age, CreatureAgentTuning.LIFE_STAGE.DEFAULT_AGE);
      creature._updateAgeStage?.();
      const baselineMaxHealth =
        (cData.genes?.predator ?? creature.genes?.predator)
          ? CreatureTuning.DEFAULT_MAX_HEALTH * 1.25
          : CreatureTuning.DEFAULT_MAX_HEALTH;
      creature.maxHealth = toNumber(cData.maxHealth, creature.maxHealth);
      creature.maxHealth = Math.max(creature.maxHealth, baselineMaxHealth);
      creature.health = toNumber(cData.health, creature.maxHealth);
      creature.health = Math.min(creature.health, creature.maxHealth);
      creature.alive = cData.alive ?? true;
      if (!creature.alive) {
        const deathTime = cData.deathTime;
        if (deathTime != null) {
          creature.deathTime = toNumber(deathTime, world.t);
        } else {
          creature.deathTime = world.t;
        }
        creature.deathCause = cData.deathCause ?? creature.deathCause;
        creature.killedBy = cData.killedBy ?? creature.killedBy ?? null;
        creature._deathEmitted = true;
      }
      creature.stats = cData.stats || { food: 0, kills: 0, births: 0, damageTaken: 0, damageDealt: 0 };
      if (cData.traits && creature.traits) {
        creature.traits.bounce = toNumber(cData.traits.bounce, creature.traits.bounce);
        creature.traits.temperament = toNumber(cData.traits.temperament, creature.traits.temperament);
        if (cData.traits.dietRole) {
          creature.traits.dietRole = cData.traits.dietRole;
        }
      }
      if (creature.needs) {
        const needsData = cData.needs || {};
        creature.needs.hunger = toNumber(
          needsData.hunger,
          creature.needs.hunger ?? CreatureAgentTuning.NEEDS.START.hunger
        );
        creature.needs.energy = toNumber(
          needsData.energy,
          creature.needs.energy ?? CreatureAgentTuning.NEEDS.START.energy
        );
        creature.needs.socialDrive = toNumber(
          needsData.socialDrive,
          creature.needs.socialDrive ?? CreatureAgentTuning.NEEDS.START.socialDrive
        );
        creature.needs.stress = toNumber(
          needsData.stress,
          creature.needs.stress ?? CreatureAgentTuning.NEEDS.START.stress
        );
        creature.needs.lastEatAt = toNumber(needsData.lastEatAt, creature.needs.lastEatAt ?? -Infinity);
      }
      if (creature.goal) {
        const goalData = cData.goal || {};
        creature.goal.current = goalData.current ?? creature.goal.current;
        creature.goal.lastChange = toNumber(goalData.lastChange, creature.goal.lastChange ?? 0);
        creature.goal.cooldown = toNumber(goalData.cooldown, creature.goal.cooldown ?? 0);
        creature.goal.mateCooldown = toNumber(goalData.mateCooldown, creature.goal.mateCooldown ?? 0);
      }
      creature.homeNestId = cData.homeNestId ?? creature.homeNestId ?? null;
      const derivedHomeRegion = world.getRegionId?.(creature.x, creature.y);
      creature.homeRegionId = cData.homeRegionId ?? derivedHomeRegion ?? creature.homeRegionId ?? null;
      creature.territoryAffinity = toNumber(cData.territoryAffinity, creature.territoryAffinity ?? 0.4);
      creature.temperament = restoreTemperament(cData.temperament || null);
      creature.personality = restorePersonality(cData.personality, creature.personality);
      creature.quirks = Array.isArray(cData.quirks) ? [...cData.quirks] : [];

      // Restore advanced features
      if (cData.emotions && creature.emotions) {
        Object.assign(creature.emotions, cData.emotions);
      }
      if (cData.intelligence && creature.intelligence) {
        creature.intelligence.level = cData.intelligence.level;
        creature.intelligence.experiencePoints = cData.intelligence.experiencePoints;
      }
      if (cData.sexuality && creature.sexuality) {
        creature.sexuality.lastMated = cData.sexuality.lastMated;
        creature.sexuality.attractiveness = cData.sexuality.attractiveness;
      }
      if (creature.migration) {
        const migrationData = cData.migration || {};
        creature.migration.lastMigration = toNumber(migrationData.lastMigration, creature.migration.lastMigration);
        creature.migration.targetRegionId = migrationData.targetRegionId ?? creature.migration.targetRegionId ?? null;
        creature.migration.target = migrationData.target
          ? {
              x: toNumber(migrationData.target.x, creature.x),
              y: toNumber(migrationData.target.y, creature.y)
            }
          : null;
        creature.migration.settled = migrationData.settled ?? creature.migration.settled ?? true;
        creature.migration.active = migrationData.active ?? creature.migration.active ?? false;
        creature.migration.cooldownUntil = toNumber(
          migrationData.cooldownUntil,
          creature.migration.cooldownUntil ?? -Infinity
        );
        creature.migration.recentUntil = toNumber(
          migrationData.recentUntil,
          creature.migration.recentUntil ?? -Infinity
        );
      }
      if (creature.ecosystem) {
        const ecoData = cData.ecosystem;
        if (ecoData) {
          creature.ecosystem.stress = toNumber(ecoData.stress, creature.ecosystem.stress);
          creature.ecosystem.energy = toNumber(ecoData.energy, creature.ecosystem.energy);
          creature.ecosystem.curiosity = toNumber(ecoData.curiosity, creature.ecosystem.curiosity);
          creature.ecosystem.stability = toNumber(ecoData.stability, creature.ecosystem.stability);
          creature.ecosystem.state = ecoData.state ?? creature.ecosystem.state;
        }
      }
      if (creature.memory) {
        const memoryData = cData.memory;
        creature.memory.locations = [];
        creature.memory.capacity = toNumber(memoryData?.capacity, creature.memory.capacity);
        if (memoryData?.locations && Array.isArray(memoryData.locations)) {
          for (const mem of memoryData.locations) {
            if (!mem) continue;
            creature.memory.locations.push({
              id: mem.id ?? null,
              x: toNumber(mem.x, creature.x),
              y: toNumber(mem.y, creature.y),
              tag: mem.tag ?? mem.type ?? null,
              type: mem.type ?? mem.tag ?? null,
              strength: toNumber(mem.strength, 0.4),
              timestamp: toNumber(mem.timestamp, world.t)
            });
          }
        }
        const ids = creature.memory.locations.map(mem => mem.id).filter(id => typeof id === 'number');
        creature.memory.nextId = ids.length ? Math.max(...ids) + 1 : 1;
      }

      world.creatures.push(creature);
      world.registry.set(creature.id, creature);
    }

    // Restore food
    world.food = (data.food || []).map(f => ({
      x: f.x,
      y: f.y,
      r: toNumber(f.r, undefined),
      size: toNumber(f.size, undefined),
      color: f.color ?? undefined,
      energy: toNumber(f.energy, 1.0),
      bites: toNumber(f.bites, Math.max(1, Math.round(toNumber(f.energy, 1.0) / CreatureAgentTuning.FOOD.BITE_ENERGY))),
      biteEnergy: toNumber(f.biteEnergy, CreatureAgentTuning.FOOD.BITE_ENERGY),
      type: f.type ?? 'grass',
      scentRadius: toNumber(f.scentRadius, CreatureAgentTuning.FOOD.SCENT_RADIUS),
      sourceId: f.sourceId ?? null,
      sourceTag: f.sourceTag ?? null,
      origin: f.origin ?? null,
      t: 0
    }));
    if (world.foodGrid) {
      world.foodGrid.clear();
      for (const food of world.food) {
        world.foodGrid.add(food);
      }
      world.foodGrid.buildIndex?.();
      world.foodGridDirty = false;
    }
    if (data.restZones && data.restZones.length > 0) {
      world.restZones = data.restZones.map(z => ({
        id: z.id ?? `rest-${Math.random().toString(36).slice(2, 7)}`,
        x: toNumber(z.x, 0),
        y: toNumber(z.y, 0),
        radius: toNumber(z.radius, CreatureAgentTuning.REST_ZONES.RADIUS)
      }));
    }
    if (world.restGrid) {
      world.restGrid.clear();
      for (const zone of world.restZones) {
        world.restGrid.add(zone);
      }
      world.restGrid.buildIndex?.();
      world.restGridDirty = false;
    }

    // Restore corpses
    world.corpses = (data.corpses || []).map(c => ({
      x: c.x,
      y: c.y,
      energy: toNumber(c.energy, 5),
      age: toNumber(c.age, 0),
      isPredator: c.isPredator ?? false
    }));

    // Restore lineage relationships
    world.childrenOf.clear();
    for (const entry of data.childrenOf || []) {
      world.childrenOf.set(entry.parentId, new Set(entry.childIds));
    }
    world.lineageTracker?.restoreParents?.(data.childrenOf);

    // Restore disasters
    if (world.disaster) {
      const disasterData = data.disaster && typeof data.disaster === 'object' ? data.disaster : null;
      if (disasterData) {
        world.disaster.activeDisaster =
          disasterData.active && typeof disasterData.active === 'object' ? disasterData.active : null;
        world.disaster.pendingDisasters = Array.isArray(disasterData.pending)
          ? disasterData.pending.map(item => ({ ...item }))
          : [];
        world.disaster.disasterCooldown = toNumber(disasterData.cooldown, world.disaster.disasterCooldown);
        world.disaster.pendingDisasters.sort((a, b) => (a.scheduledFor || 0) - (b.scheduledFor || 0));
      } else {
        const activeDisaster = data.activeDisaster;
        world.disaster.activeDisaster = activeDisaster && typeof activeDisaster === 'object' ? activeDisaster : null;
      }
    }

    // Restore world events
    if (world.events) {
      const eventData = data.events && typeof data.events === 'object' ? data.events : null;
      if (eventData?.active) {
        world.events.activeEvent = { ...eventData.active };
        world.eventModifiers = { ...(eventData.modifiers || world.eventModifiers) };
        world.events.cooldown = toNumber(eventData.cooldown, world.events.cooldown);
      } else {
        world.events.resetModifiers();
      }
    }

    // Mark spatial grid as dirty and force rebuild
    world.gridDirty = true;
    world.ensureSpatial(); // Immediately rebuild spatial grid for loaded creatures

    // Restore camera
    let camera = null;
    if (saveData.camera && Camera) {
      // Use actual viewport dimensions or reasonable defaults
      const viewportWidth =
        (typeof window !== 'undefined' && window.innerWidth) || saveData.camera.viewportWidth || 1200;
      const viewportHeight =
        (typeof window !== 'undefined' && window.innerHeight) || saveData.camera.viewportHeight || 800;

      camera = new Camera({
        x: saveData.camera.x,
        y: saveData.camera.y,
        zoom: saveData.camera.zoom,
        minZoom: 0.1,
        maxZoom: 3,
        worldWidth: world.width,
        worldHeight: world.height,
        viewportWidth,
        viewportHeight
      });
      camera.followMode = saveData.camera.followMode || 'free';
      camera.followTarget = saveData.camera.followTarget || null;
    }

    // Restore lineage names
    const lineageNames = new Map();
    if (saveData.lineageNames) {
      for (const [id, name] of saveData.lineageNames) {
        lineageNames.set(id, name);
      }
    }

    return {
      world,
      camera,
      lineageNames,
      metadata: saveData.metadata,
      analytics: saveData.analytics,
      saveWorld: data
    };
  }

  /**
   * Save to file (download). Triggers a browser download of a .crsim file.
   * @param {import('./world-core.js').World} world
   * @param {import('./camera.js').Camera} camera
   * @param {?import('./analytics.js').AnalyticsTracker} analytics
   * @param {?import('./lineage-tracker.js').LineageTracker} lineageTracker
   * @param {?string} [filename] - Override the file name
   * @returns {Promise<void>}
   */
  async saveToFile(world, camera, analytics, lineageTracker, filename = null) {
    if (typeof world.prepareForSave === 'function') {
      await world.prepareForSave();
    }
    const saveData = this.serialize(world, camera, analytics, lineageTracker, {
      saveName: filename || `save_${Date.now()}`
    });

    const json = JSON.stringify(saveData, null, 2);
    if (this.compressionEnabled && COMPRESSION_SUPPORTED) {
      const compressed = await compressJson(json);
      const encoder = new TextEncoder();
      const data = encoder.encode(compressed);
      const blob = new Blob([data], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (filename || `creature-sim-${Date.now()}`) + '.crsim';
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (filename || `creature-sim-${Date.now()}`) + '.crsim';
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  /**
   * Load from file (upload)
   * @param {File} file - File object from input[type=file]
   * @param {Function} World
   * @param {Function} Creature
   * @param {Function} Camera
   * @param {Function} makeGenes
   * @param {Function} BiomeGenerator
   * @param {?import('./world-core.js').World} [existingWorld]
   * @returns {Promise<{world: import('./world-core.js').World, camera: ?import('./camera.js').Camera, lineageNames: Map<number, string>, metadata: Object, analytics: ?Object}>}
   */
  async loadFromFile(file, World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld = null) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = async e => {
        try {
          let json = e.target.result;
          if (typeof json === 'string' && json.startsWith(COMPRESSED_MARKER)) {
            if (COMPRESSION_SUPPORTED) {
              json = await decompressJson(json);
            } else {
              throw new Error('Compressed save but decompression not supported');
            }
          }
          const saveData = JSON.parse(json);
          const result = this.deserialize(saveData, World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld);
          resolve(result);
        } catch (err) {
          console.error('Failed to load save file:', err);
          reject(err);
        }
      };

      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }

  /**
   * Auto-save to localStorage. Runs at most once per `autoSaveInterval` seconds
   * via `requestIdleCallback` (with `setTimeout` fallback).
   * @param {import('./world-core.js').World} world
   * @param {import('./camera.js').Camera} camera
   * @param {?import('./analytics.js').AnalyticsTracker} analytics
   * @param {?import('./lineage-tracker.js').LineageTracker} lineageTracker
   * @param {number} dt - Frame delta in seconds
   * @returns {Promise<void>}
   */
  async autoSave(world, camera, analytics, lineageTracker, dt) {
    if (!this.autoSaveEnabled) return;

    const delta = Number(dt);
    if (!Number.isFinite(delta) || delta <= 0) return;

    this.lastAutoSave += delta;
    if (this.lastAutoSave < this.autoSaveInterval) return;
    this.lastAutoSave = 0;
    if (this._autoSaveScheduled) return;
    this._autoSaveScheduled = true;

    const runSave = async () => {
      this._autoSaveScheduled = false;
      try {
        this._autoSaveSlotIndex = (this._autoSaveSlotIndex % this._autoSaveSlotCount) + 1;
        const slotKey = `creature-sim-autosave-${this._autoSaveSlotIndex}`;
        if (typeof world.prepareForSave === 'function') {
          await world.prepareForSave();
        }
        const saveData = this.serialize(world, camera, analytics, lineageTracker, {
          isAutoSave: true,
          slotNumber: this._autoSaveSlotIndex
        });
        const json = JSON.stringify(saveData);
        // Write the actual save data first — if this throws (e.g. quota
        // exceeded), the preview metadata below must not be touched, or it
        // would describe a save that was never actually persisted while the
        // previous (still-valid) save silently remains on disk.
        if (this.compressionEnabled && COMPRESSION_SUPPORTED) {
          const compressed = await compressJson(json);
          localStorage.setItem(slotKey, compressed);
          // Keep the legacy single autosave compressed too — writing it raw
          // doubled quota pressure and defeated compression entirely.
          localStorage.setItem('creature-sim-autosave', compressed);
        } else {
          localStorage.setItem(slotKey, json);
          // Also keep the legacy single autosave for backwards compatibility
          localStorage.setItem('creature-sim-autosave', json);
        }
        localStorage.setItem(
          'creature-sim-autosave-preview',
          JSON.stringify({
            timestamp: saveData.timestamp,
            savedAt: saveData.savedAt,
            metadata: saveData.metadata
          })
        );
      } catch (err) {
        console.warn('Auto-save failed:', err);
        // Surface the failure once per session instead of silently leaving
        // players to assume their progress is safe.
        if (!this._autoSaveFailureNotified) {
          this._autoSaveFailureNotified = true;
          eventSystem.emit('ui:toast', {
            message: '⚠️ Auto-save failed — storage may be full',
            type: 'error',
            duration: 4200
          });
        }
      }
    };

    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(runSave, { timeout: 2000 });
    } else {
      setTimeout(runSave, 0);
    }
  }

  /**
   * Load from localStorage
   * @param {Function} World
   * @param {Function} Creature
   * @param {Function} Camera
   * @param {Function} makeGenes
   * @param {Function} BiomeGenerator
   * @param {?import('./world-core.js').World} [existingWorld]
   * @returns {Promise<?{world: import('./world-core.js').World, camera: ?import('./camera.js').Camera, lineageNames: Map<number, string>, metadata: Object, analytics: ?Object}>}
   */
  async loadAutoSave(World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld = null) {
    try {
      const stored = localStorage.getItem('creature-sim-autosave');
      if (!stored) return null;

      let json = stored;
      if (stored.startsWith(COMPRESSED_MARKER)) {
        if (COMPRESSION_SUPPORTED) {
          json = await decompressJson(stored);
        } else {
          console.warn('Compressed save but decompression not supported');
          return null;
        }
      }
      const saveData = JSON.parse(json);
      const result = this.deserialize(saveData, World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld);
      return result;
    } catch (err) {
      console.error('Failed to load auto-save:', err);
      return null;
    }
  }

  /**
   * Check if auto-save exists
   * @returns {boolean}
   */
  hasAutoSave() {
    return !!localStorage.getItem('creature-sim-autosave');
  }

  /**
   * Clear auto-save
   * @returns {void}
   */
  clearAutoSave() {
    localStorage.removeItem('creature-sim-autosave');
    localStorage.removeItem('creature-sim-autosave-preview');
    // Rotating slots are written alongside the legacy key; removing only the
    // legacy key leaked up to three large compressed saves per New Sandbox.
    for (let slot = 1; slot <= this._autoSaveSlotCount; slot++) {
      localStorage.removeItem(`creature-sim-autosave-${slot}`);
      localStorage.removeItem(`creature-sim-autosave-${slot}-preview`);
    }
  }

  /**
   * Save to slot (localStorage)
   */
  async saveToSlot(slotNumber, world, camera, analytics, lineageTracker, name = '') {
    if (slotNumber < 1 || slotNumber > this.saveSlots) {
      throw new Error(`Invalid slot number: ${slotNumber}`);
    }

    if (typeof world.prepareForSave === 'function') {
      await world.prepareForSave();
    }
    const saveData = this.serialize(world, camera, analytics, lineageTracker, {
      slotNumber,
      saveName: name || `Save ${slotNumber}`,
      isManualSave: true
    });

    const json = JSON.stringify(saveData);
    // Write the payload first (mirroring autoSave): if this throws (e.g.
    // quota exceeded), the preview below must not describe a save that was
    // never actually persisted.
    if (this.compressionEnabled && COMPRESSION_SUPPORTED) {
      const compressed = await compressJson(json);
      localStorage.setItem(`creature-sim-slot-${slotNumber}`, compressed);
    } else {
      localStorage.setItem(`creature-sim-slot-${slotNumber}`, json);
    }
    localStorage.setItem(
      `creature-sim-slot-${slotNumber}-preview`,
      JSON.stringify({
        timestamp: saveData.timestamp,
        savedAt: saveData.savedAt,
        metadata: saveData.metadata
      })
    );
  }

  /**
   * Load from slot
   */
  async loadFromSlot(slotNumber, World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld = null) {
    if (slotNumber < 1 || slotNumber > this.saveSlots) {
      throw new Error(`Invalid slot number: ${slotNumber}`);
    }

    const stored = localStorage.getItem(`creature-sim-slot-${slotNumber}`);
    if (!stored) return null;

    let json = stored;
    if (stored.startsWith(COMPRESSED_MARKER)) {
      if (COMPRESSION_SUPPORTED) {
        json = await decompressJson(stored);
      } else {
        console.warn('Compressed save but decompression not supported');
        return null;
      }
    }
    try {
      const saveData = JSON.parse(json);
      const result = this.deserialize(saveData, World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld);
      return result;
    } catch (err) {
      // Payload is corrupt: drop the now-stale preview so slot listings
      // never advertise a save that cannot load, then surface the error.
      try {
        localStorage.removeItem(`creature-sim-slot-${slotNumber}-preview`);
      } catch {
        // Ignore storage errors while cleaning up; original error matters.
      }
      throw err;
    }
  }

  /**
   * Get all save slot info
   */
  getSaveSlots() {
    const slots = [];
    for (let i = 1; i <= this.saveSlots; i++) {
      let json = localStorage.getItem(`creature-sim-slot-${i}`);
      const previewJson = localStorage.getItem(`creature-sim-slot-${i}-preview`);
      if (json) {
        try {
          if (previewJson) {
            const data = JSON.parse(previewJson);
            slots.push({
              slot: i,
              name: data.metadata?.saveName || `Save ${i}`,
              timestamp: data.timestamp,
              savedAt: data.savedAt,
              population: data.metadata?.populationSize,
              timeElapsed: data.metadata?.timeElapsed,
              preview: data.metadata?.preview ?? null,
              playable: data.metadata?.playable ?? null,
              moments: data.metadata?.moments ?? null
            });
            continue;
          }
          if (json.startsWith(COMPRESSED_MARKER)) {
            // Sync preview can't decompress — async load is truth. Don't
            // report error for a valid compressed save with no preview.
            try {
              json = this._tryReadCompressedSync(json);
            } catch {
              slots.push({ slot: i, needsAsyncLoad: true });
              continue;
            }
          }
          const data = JSON.parse(json);
          slots.push({
            slot: i,
            name: data.metadata.saveName || `Save ${i}`,
            timestamp: data.timestamp,
            savedAt: data.savedAt,
            population: data.metadata.populationSize,
            timeElapsed: data.metadata.timeElapsed,
            preview: data.metadata.preview ?? null,
            playable: data.metadata.playable ?? null,
            moments: data.metadata.moments ?? null
          });
        } catch {
          slots.push({ slot: i, error: true });
        }
      } else {
        slots.push({ slot: i, empty: true });
      }
    }
    return slots;
  }

  getAutoSaveInfo() {
    const previewJson = localStorage.getItem('creature-sim-autosave-preview');
    let json = localStorage.getItem('creature-sim-autosave');
    if (!json) return null;
    try {
      if (previewJson) {
        const data = JSON.parse(previewJson);
        return {
          timestamp: data.timestamp,
          savedAt: data.savedAt,
          population: data.metadata?.populationSize ?? 0,
          timeElapsed: data.metadata?.timeElapsed ?? 0,
          preview: data.metadata?.preview ?? null,
          playable: data.metadata?.playable ?? null,
          moments: data.metadata?.moments ?? null,
          metadata: data.metadata ?? {}
        };
      }
      if (json.startsWith(COMPRESSED_MARKER)) {
        try {
          json = this._tryReadCompressedSync(json);
        } catch {
          // Valid compressed save without preview — async load is truth.
          return { needsAsyncLoad: true };
        }
      }
      const data = JSON.parse(json);
      return {
        timestamp: data.timestamp,
        savedAt: data.savedAt,
        population: data.metadata?.populationSize ?? 0,
        timeElapsed: data.metadata?.timeElapsed ?? 0,
        preview: data.metadata?.preview ?? null,
        playable: data.metadata?.playable ?? null,
        moments: data.metadata?.moments ?? null,
        metadata: data.metadata ?? {}
      };
    } catch {
      return null;
    }
  }

  _tryReadCompressedSync(stored) {
    if (!stored.startsWith(COMPRESSED_MARKER)) return stored;
    throw new Error('Compressed save preview requires async load');
  }

  /**
   * Migrate save data from older versions to current version
   * @private
   */
  _migrateSaveData(saveData, fromVersion) {
    const toNumber = (value, fallback) => {
      if (value == null) return fallback;
      const num = Number(value);
      return Number.isFinite(num) ? num : fallback;
    };
    // Current version - no migration needed
    if (fromVersion === '2.5') {
      return saveData;
    }

    // Clone to avoid mutating original
    const migrated = JSON.parse(JSON.stringify(saveData));

    const ensureMemoryDefaults = () => {
      if (migrated.world?.creatures) {
        for (const c of migrated.world.creatures) {
          if (c.age == null || !Number.isFinite(Number(c.age))) {
            c.age = CreatureAgentTuning.LIFE_STAGE.DEFAULT_AGE;
          }
          if (!c.memory) c.memory = { capacity: CreatureConfig.MEMORY.SLOTS_MIN, locations: [] };
        }
      }
    };
    const ensureTerritoryDefaults = () => {
      if (!migrated.world?.nests) migrated.world.nests = [];
      if (migrated.world?.creatures) {
        for (const c of migrated.world.creatures) {
          if (c.homeNestId === undefined) c.homeNestId = null;
          if (c.homeRegionId === undefined) c.homeRegionId = null;
          if (c.territoryAffinity === undefined) c.territoryAffinity = null;
          if (c.migration) {
            if (c.migration.targetRegionId === undefined) c.migration.targetRegionId = null;
            if (c.migration.target === undefined) c.migration.target = null;
            if (c.migration.active === undefined) c.migration.active = false;
            if (c.migration.cooldownUntil === undefined) c.migration.cooldownUntil = -Infinity;
            if (c.migration.recentUntil === undefined) c.migration.recentUntil = -Infinity;
          }
        }
      }
    };

    if (fromVersion === '2.4') {
      ensureTerritoryDefaults();
      migrated.version = '2.5';
      console.debug(`[SaveSystem] Migrated save from v${fromVersion} to v2.5`);
      return migrated;
    }

    if (fromVersion === '2.3') {
      if (!migrated.world?.foodPatches) migrated.world.foodPatches = [];
      ensureTerritoryDefaults();
      migrated.version = '2.5';
      console.debug(`[SaveSystem] Migrated save from v${fromVersion} to v2.5`);
      return migrated;
    }

    if (fromVersion === '2.2') {
      ensureMemoryDefaults();
      if (!migrated.world?.foodPatches) migrated.world.foodPatches = [];
      ensureTerritoryDefaults();
      migrated.version = '2.5';
      console.debug(`[SaveSystem] Migrated save from v${fromVersion} to v2.5`);
      return migrated;
    }

    if (fromVersion === '2.1') {
      if (migrated.world?.creatures) {
        for (const c of migrated.world.creatures) {
          if (!c.needs) c.needs = { ...CreatureAgentTuning.NEEDS.START };
          if (!c.goal) c.goal = { current: 'WANDER', lastChange: 0, cooldown: 0, mateCooldown: 0 };
        }
      }
      if (migrated.world?.food) {
        for (const food of migrated.world.food) {
          const energy = toNumber(food.energy, 1.0);
          food.bites = Math.max(1, Math.round(energy / CreatureAgentTuning.FOOD.BITE_ENERGY));
          food.biteEnergy = energy / food.bites;
          food.scentRadius = CreatureAgentTuning.FOOD.SCENT_RADIUS;
        }
      }
      if (!migrated.world?.restZones) migrated.world.restZones = [];
      ensureMemoryDefaults();
      if (!migrated.world?.foodPatches) migrated.world.foodPatches = [];
      ensureTerritoryDefaults();
      migrated.version = '2.5';
      console.debug(`[SaveSystem] Migrated save from v${fromVersion} to v2.5`);
      return migrated;
    }

    if (fromVersion === '2.0') {
      if (migrated.world?.creatures) {
        for (const c of migrated.world.creatures) {
          if (!c.ecosystem) c.ecosystem = createEcosystemState();
          if (!c.needs) c.needs = { ...CreatureAgentTuning.NEEDS.START };
          if (!c.goal) c.goal = { current: 'WANDER', lastChange: 0, cooldown: 0, mateCooldown: 0 };
        }
      }
      if (migrated.world?.food) {
        for (const food of migrated.world.food) {
          const energy = toNumber(food.energy, 1.0);
          food.bites = Math.max(1, Math.round(energy / CreatureAgentTuning.FOOD.BITE_ENERGY));
          food.biteEnergy = energy / food.bites;
          food.scentRadius = CreatureAgentTuning.FOOD.SCENT_RADIUS;
        }
      }
      if (!migrated.world?.restZones) migrated.world.restZones = [];
      ensureMemoryDefaults();
      if (!migrated.world?.foodPatches) migrated.world.foodPatches = [];
      ensureTerritoryDefaults();
      migrated.version = '2.5';
      console.debug(`[SaveSystem] Migrated save from v${fromVersion} to v2.5`);
      return migrated;
    }

    // Migration from 1.x to 2.x
    if (fromVersion.startsWith('1.')) {
      // Ensure world structure exists
      if (!migrated.world) {
        migrated.world = saveData;
      }

      // Add missing fields with defaults
      if (!migrated.world.timeOfDay) migrated.world.timeOfDay = 12;
      if (!migrated.world.dayLength) migrated.world.dayLength = 600;
      if (!migrated.world.corpses) migrated.world.corpses = [];
      if (!migrated.world.restZones) migrated.world.restZones = [];

      // Ensure creatures have new fields
      if (migrated.world.creatures) {
        for (const c of migrated.world.creatures) {
          if (!c.emotions) c.emotions = null;
          if (!c.intelligence) c.intelligence = null;
          if (!c.sexuality) c.sexuality = null;
          if (!c.migration) c.migration = null;
          if (!c.ecosystem) c.ecosystem = createEcosystemState();
          if (!c.needs) c.needs = { ...CreatureAgentTuning.NEEDS.START };
          if (!c.goal) c.goal = { current: 'WANDER', lastChange: 0, cooldown: 0, mateCooldown: 0 };
          if (!c.temperament) {
            // Deterministic fallback (hash of id) so the same save always
            // migrates to the same temperament instead of Math.random().
            const seedStr = String(c.id ?? `${c.x ?? 0},${c.y ?? 0}`);
            let h = 0;
            for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) | 0;
            const frac = n => (((Math.sin(h + n * 127.1) * 43758.5453) % 1) + 1) % 1;
            c.temperament = {
              boldness: frac(1),
              sociability: frac(2),
              calmness: frac(3),
              curiosity: frac(4)
            };
          }
          if (!Array.isArray(c.quirks)) {
            c.quirks = [];
          }
        }
      }

      if (migrated.world?.food) {
        for (const food of migrated.world.food) {
          const energy = toNumber(food.energy, 1.0);
          food.bites = Math.max(1, Math.round(energy / CreatureAgentTuning.FOOD.BITE_ENERGY));
          food.biteEnergy = energy / food.bites;
          food.scentRadius = CreatureAgentTuning.FOOD.SCENT_RADIUS;
        }
      }
      ensureMemoryDefaults();
      if (!migrated.world?.foodPatches) migrated.world.foodPatches = [];
      ensureTerritoryDefaults();
      migrated.version = '2.5';
      console.debug(`[SaveSystem] Migrated save from v${fromVersion} to v2.5`);
    }

    return migrated;
  }
}
