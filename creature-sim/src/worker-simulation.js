/**
 * Simulation Worker - Enhanced version with binary state transfer
 */

if (import.meta.env?.DEV) console.debug('👷 Worker: Simulation script loaded');

self.onerror = function (message, source, lineno, colno, error) {
  console.error(message, error);
  self.postMessage({
    type: 'ERROR',
    data: { message, stack: error?.stack }
  });
};

import { World } from './world-core.js';
import { Creature } from './creature.js';
import { makeGenes } from './genetics.js';
import { BiomeGenerator } from './perlin-noise.js';
import { SaveSystem } from './save-system.js';
import { getCurrentSaveVersion } from './save-migration.js';
import { packCreature, createCreatureBuffer, compactCreature } from './simulation-state.js';
import { eventSystem } from './event-system.js';
import { fillSnapshotPool } from './snapshot-pool.js';
import { godPowers } from './god-powers.js';
import { setWorldSeed } from './utils.js';
import { noteHungryVisit, WATCH_SECONDS } from './field-watch.js';
import { fieldSnapshot } from './field-biology.js';

const saveSystem = new SaveSystem();

let world = null;
const _lastTime = performance.now();
let isPaused = false;
let mealWatch = null;
let timeScale = 1.0;

// Reused per-tick snapshot buffers. sendSnapshot() runs every tick, and the
// naive `.map()` allocated a brand-new array plus one new object per food
// item and per corpse every single frame. postMessage's structured clone
// still copies the data at call time either way, but reusing these objects
// across ticks (rather than allocating fresh ones) removes that GC churn.
// Safe because postMessage clones synchronously before this function is
// called again, so mutating the pooled objects on the next tick can never
// race with an in-flight clone.
let _foodSnapshotPool = [];
let _corpseSnapshotPool = [];

// Internal event bridging
const BRIDGE_EVENTS = [
  'creature:born',
  'creature:died',
  // Kills were not bridged, so in the default worker runtime a successful
  // hunt produced no hit flash, particles or sound on the main thread.
  'creature:killed',
  'creature:spawn',
  'creature:thrown',
  'god:action',
  'sandbox:prop_placed',
  'sandbox:prop_triggered',
  'world:disaster_start',
  'ui:notification',
  'achievement:unlocked'
];

function sanitizeBridgePayload(payload) {
  if (!payload || typeof payload !== 'object') return payload ?? null;
  const output = Array.isArray(payload) ? [] : {};
  for (const [key, value] of Object.entries(payload)) {
    if (typeof value === 'function') continue;
    if (
      key === 'creature' ||
      key === 'parent' ||
      key === 'child' ||
      key === 'attacker' ||
      key === 'target' ||
      key === 'prey' ||
      key === 'victim'
    ) {
      output[key] = compactCreature(value);
      continue;
    }
    if (value == null || ['string', 'number', 'boolean'].includes(typeof value)) {
      output[key] = value;
      continue;
    }
    if (Array.isArray(value)) {
      output[key] = value
        .slice(0, 16)
        .map(item => (typeof item === 'object' ? compactCreature(item) : item))
        .filter(item => typeof item !== 'function');
      continue;
    }
    try {
      output[key] = structuredClone(value);
    } catch {
      output[key] = compactCreature(value);
    }
  }
  return output;
}

self.onmessage = function (e) {
  try {
    const { type, data } = e.data;
    // console.debug('👷 Worker received:', type);

    switch (type) {
      case 'FIELD_WATCH': {
        mealWatch =
          data?.kind === 'food' && Number.isFinite(data.x + data.y + data.time)
            ? { ...data, feeders: new Set() }
            : null;
        if (data?.ack != null) self.postMessage({ type: 'FIELD_WATCH_READY', data: { ack: data.ack } });
        break;
      }
      case 'FIELD_CAPTURE':
        if (world) self.postMessage({ type: 'FIELD_CAPTURED', data: fieldSnapshot(world, saveSystem) });
        break;
      case 'FIELD_FUTURE':
        // A forecast only runs in a fresh, disposable worker, never in the live worker.
        if (world) throw new Error('Forecast needs an isolated worker.');
        import('./field-future.js')
          .then(m => m.observeFuture(data, { World, Creature, saveSystem, eventSystem, makeGenes, BiomeGenerator }))
          .catch(e => self.postMessage({ type: 'ERROR', data: { message: e.message } }));
        break;
      case 'INIT':
        mealWatch = null;
        if (data?.seed != null) setWorldSeed(data.seed);
        world = new World(data.width, data.height, { seed: data?.seed });
        eventSystem.on('creature:eat', p => {
          const w = mealWatch,
            c = p?.creature;
          if (!w || !c || !p.hungry) return;
          if (world.t > w.time + WATCH_SECONDS) {
            mealWatch = null;
            return;
          }
          if (!noteHungryVisit(w, c, world.t)) return;
          self.postMessage({
            type: 'EVENT',
            eventType: 'field:meal',
            data: { creature: { id: c.id, x: c.x, y: c.y }, hungry: true, token: w.token, worldTime: world.t }
          });
        });
        // Bridge events back to main thread
        BRIDGE_EVENTS.forEach(evType => {
          eventSystem.on(evType, payload => {
            self.postMessage({ type: 'EVENT', eventType: evType, data: sanitizeBridgePayload(payload) });
          });
        });
        self.postMessage({ type: 'READY' });
        break;

      case 'SEED':
        if (world) {
          world.seed(data.nHerb, data.nPred, data.nFood);
          sendDecorations();
          sendSnapshot();
        }
        break;

      case 'SPAWN_MANUAL':
        if (world) {
          world.spawnManual(data.x, data.y, data.predator);
          eventSystem.emit('creature:spawn', { x: data.x, y: data.y });
          sendSnapshot();
        }
        break;

      case 'SPAWN_GENES':
        if (world) {
          const creature = world.spawnManualWithGenes(data.x, data.y, data.genes, data.edited);
          if (creature) eventSystem.emit('creature:spawn', { x: data.x, y: data.y, creatureId: creature.id });
          sendSnapshot();
        }
        break;

      case 'SPAWN_TYPE':
        if (world) {
          if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) {
            console.warn('dropping invalid SPAWN_TYPE', data);
            break;
          }
          world.spawnCreatureType(typeof data.type === 'string' ? data.type : 'herbivore', data.x, data.y);
          eventSystem.emit('creature:spawn', { type: data.type, x: data.x, y: data.y });
          sendSnapshot();
        }
        break;

      case 'KILL_CREATURE':
        if (world) {
          const c = world.getCreatureById(data.id);
          if (c) {
            c.alive = false;
            world.creatureManager.removeCreature(c);
            sendSnapshot();
          }
        }
        break;

      case 'ADD_FOOD':
        if (world) {
          if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) {
            console.warn('dropping invalid ADD_FOOD', data);
            break;
          }
          world.addFood(data.x, data.y, data.r, data.type);
          sendSnapshot();
        }
        break;

      case 'REMOVE_FOOD':
        if (world) {
          // Find food by ID (or approximate location if ID not shared?)
          // world.food is array.
          // Snapshot sends {id, ...}.
          // We assume data.id is passed.
          const f = world.food.find(item => item.id === data.id);
          if (f) {
            const idx = world.food.indexOf(f);
            if (idx !== -1) {
              world.food.splice(idx, 1);
              world.foodGrid.remove(f);
              sendSnapshot();
            }
          }
        }
        break;

      case 'REMOVE_FOOD_AT': {
        // Worker food does not carry stable ids, so god/brush food undo finds
        // the nearest item to the recorded coordinates instead.
        if (world && Number.isFinite(data?.x) && Number.isFinite(data?.y)) {
          const radius = Number.isFinite(data.radius) ? data.radius : 8;
          let bestIndex = -1;
          let bestDistSq = radius * radius;
          for (let i = 0; i < world.food.length; i++) {
            const f = world.food[i];
            const dx = (f.x ?? 0) - data.x;
            const dy = (f.y ?? 0) - data.y;
            const distSq = dx * dx + dy * dy;
            if (distSq <= bestDistSq) {
              bestDistSq = distSq;
              bestIndex = i;
            }
          }
          if (bestIndex >= 0) {
            const [removed] = world.food.splice(bestIndex, 1);
            if (removed) world.foodGrid?.remove?.(removed);
            world.foodGridDirty = true;
            sendSnapshot();
          }
        }
        break;
      }

      case 'TRIGGER_DISASTER':
        if (world) {
          world.triggerDisaster(data.type, data.options);
          sendSnapshot();
        }
        break;

      case 'CANCEL_DISASTER':
        if (world) {
          world.cancelDisaster?.();
          sendSnapshot();
        }
        break;

      case 'CANCEL_PENDING_DISASTER':
        if (world) {
          world.cancelPendingDisaster?.(data.id);
          sendSnapshot();
        }
        break;

      case 'CLEAR_PENDING_DISASTERS':
        if (world) {
          world.clearPendingDisasters?.();
          sendSnapshot();
        }
        break;

      case 'ADD_CALM_ZONE':
        if (world) {
          world.addCalmZone(data.x, data.y, data.radius, data.duration, data.strength);
          sendSnapshot();
        }
        break;

      case 'ADD_REST_ZONE':
        if (world) {
          world.addRestZone(data.x, data.y, data.radius);
          sendSnapshot();
        }
        break;

      case 'TRIGGER_CHAOS_NUDGE':
        if (world) {
          world.triggerChaosNudge(data.intensity, data.duration);
          world.environment?.triggerWindBurst?.(data.intensity, data.duration);
          sendSnapshot();
        }
        break;

      case 'GOD_POWER': {
        // Worker parity for the bless/curse/attract/repel tools: the proxy
        // forwards via SimulationProxy.applyGodPower. World carries no
        // godPowers field of its own, so lazily attach the singleton (same
        // instance the main-thread path uses) rather than failing silently.
        if (world) {
          const { tool, x, y } = data || {};
          const validTools = ['bless', 'curse', 'attract', 'repel'];
          if (!validTools.includes(tool) || !Number.isFinite(x) || !Number.isFinite(y)) {
            console.warn('Invalid GOD_POWER', { tool, x, y });
            break;
          }
          if (!world.godPowers) world.godPowers = godPowers;
          world.godPowers.usePower(tool, x, y, world);
          eventSystem.emit('god:action', { action: tool, x, y });
          sendSnapshot();
        }
        break;
      }

      case 'ADD_PROP': {
        // Mirror GOD_POWER: validate at the boundary so a malformed payload
        // warns instead of throwing inside the handler or corrupting state.
        // Type list comes from the live sandbox (owns SANDBOX_PROP_TYPES),
        // keeping this file free of new imports for the bundle budget.
        if (world?.sandbox) {
          const { type, x, y, options } = data || {};
          const knownTypes = world.sandbox.getTypes ? world.sandbox.getTypes() : null;
          const known = typeof type === 'string' && (knownTypes ? knownTypes.some(t => t && t.id === type) : true);
          const radius = options?.radius;
          if (
            !known ||
            !Number.isFinite(x) ||
            !Number.isFinite(y) ||
            (radius !== undefined && !Number.isFinite(radius))
          ) {
            console.warn('dropping invalid ADD_PROP', { type, x, y, radius });
            break;
          }
          world.sandbox.addProp(type, x, y, options || {});
          eventSystem.emit('sandbox:prop_placed', { prop: { type, x, y, ...(options || {}) } });
          sendSnapshot();
        }
        break;
      }

      case 'REMOVE_PROP': {
        if (world?.sandbox) {
          const { id, x, y, radius } = data || {};
          if (id != null) {
            world.sandbox.removePropById(id);
            sendSnapshot();
          } else if (Number.isFinite(x) && Number.isFinite(y)) {
            world.sandbox.removeNearestProp(x, y, Number.isFinite(radius) ? radius : 48);
            sendSnapshot();
          } else {
            console.warn('dropping invalid REMOVE_PROP', data);
          }
        }
        break;
      }

      case 'CLEAR_PROPS':
        world?.sandbox?.clear?.();
        sendSnapshot();
        break;

      case 'RESTORE_PROPS':
        world?.sandbox?.restore?.(data?.props || []);
        sendSnapshot();
        break;

      case 'GRAB_CREATURE':
      case 'MOVE_GRAB': {
        const creature = world?.getCreatureById?.(data?.id);
        if (creature) {
          creature.isGrabbed = true;
          creature.grabTarget = { x: data.x, y: data.y };
          if (Number.isFinite(data.x)) creature.x = data.x;
          if (Number.isFinite(data.y)) creature.y = data.y;
          creature.vx = 0;
          creature.vy = 0;
        }
        break;
      }

      case 'THROW_CREATURE': {
        const creature = world?.getCreatureById?.(data?.id);
        if (creature) {
          creature.isGrabbed = false;
          creature.grabTarget = { x: creature.x, y: creature.y };
          creature.applyImpulse?.(Number(data.vx) || 0, Number(data.vy) || 0, { decay: 5.4, cap: 320 });
          eventSystem.emit('creature:thrown', { creatureId: data?.id ?? null });
          sendSnapshot();
        }
        break;
      }

      case 'PAUSE':
        isPaused = data.paused;
        break;

      case 'SET_TIME_SCALE':
        timeScale = data.scale;
        break;

      case 'IMPORT_STATE':
        if (world && data?.saveWorld) {
          // A differently sized save constructs and returns a new habitat.
          world = saveSystem.deserialize(
            { version: data.version || getCurrentSaveVersion(), world: data.saveWorld },
            World,
            Creature,
            null,
            makeGenes,
            BiomeGenerator,
            world
          ).world;
          // A loaded save rebuilds the world's biome layout, so its decorations
          // are new too.
          sendDecorations();
          sendSnapshot();
        }
        break;

      case 'RESET':
        if (world) {
          world.reset();
          sendDecorations();
          sendSnapshot();
        }
        break;

      case 'REQUEST_WORLD_EXTRAS':
        // Fields save-system.js's serialize() needs that aren't part of the
        // regular per-tick STATE_UPDATE snapshot — SimulationProxy has no
        // way to answer world.nests/restZones/sandbox/childrenOf/_nextId
        // without this round trip, which previously meant every worker-mode
        // save silently dropped them (and reset creature IDs on load).
        if (world) {
          const childrenOfMap = world.childrenOf instanceof Map ? world.childrenOf : new Map();
          self.postMessage({
            type: 'WORLD_EXTRAS',
            data: {
              _nextId: world.creatureManager?._nextId ?? world._nextId ?? 1,
              biomeSeed: world.biomeGenerator ? world.biomeGenerator.seed : null,
              chaosBaseLevel: world.chaosBaseLevel ?? 0.5,
              restZones: (world.restZones || []).map(z => ({ id: z.id, x: z.x, y: z.y, radius: z.radius })),
              nests: (world.nests || []).map(n => ({
                id: n.id,
                x: n.x,
                y: n.y,
                radius: n.radius,
                capacity: n.capacity,
                comfort: n.comfort,
                createdAt: n.createdAt ?? 0,
                createdBy: n.createdBy ?? null
              })),
              sandboxProps: world.sandbox?.serialize?.() ?? [],
              foodPatches: world.ecosystem.foodPatches,
              childrenOf: Array.from(childrenOfMap.entries()).map(([parentId, childIds]) => ({
                parentId,
                childIds: Array.from(childIds)
              })),
              // Save-fidelity fields that serialize() needs but the per-tick
              // binary snapshot drops (maxHealth, full genes, and detailed
              // food and environment). Sent on demand (save only) so the hot per-tick
              // path keeps its layout; SimulationProxy merges these back into
              // the snapshot before serialize reads it.
              creatureExtras: (world.creatures || []).map(c => ({
                id: c.id,
                maxHealth: c.maxHealth ?? null,
                genes: { ...(c.genes || {}) },
                personality: c.personality
                  ? {
                      packInstinct: c.personality.packInstinct ?? null,
                      ambushDelay: c.personality.ambushDelay ?? null,
                      aggression: c.personality.aggression ?? null,
                      ambushTimer: c.personality.ambushTimer ?? null,
                      huntCooldown: c.personality.huntCooldown ?? null,
                      lastSignalAt: c.personality.lastSignalAt ?? null,
                      currentTargetId: c.personality.currentTargetId ?? null,
                      attackCooldown: c.personality.attackCooldown ?? null,
                      idleTempo: c.personality.idleTempo ?? null,
                      idleSway: c.personality.idleSway ?? null,
                      reactivity: c.personality.reactivity ?? null,
                      playfulness: c.personality.playfulness ?? null
                    }
                  : null,
                temperament: c.temperament
                  ? {
                      boldness: c.temperament.boldness ?? null,
                      sociability: c.temperament.sociability ?? null,
                      calmness: c.temperament.calmness ?? null,
                      curiosity: c.temperament.curiosity ?? null
                    }
                  : null,
                quirks: Array.isArray(c.quirks) ? c.quirks.filter(q => typeof q === 'string').slice(0, 4) : [],
                stats: c.stats ? { ...c.stats } : null,
                traits: c.traits
                  ? {
                      bounce: c.traits.bounce ?? null,
                      temperament: c.traits.temperament ?? null,
                      dietRole: c.traits.dietRole ?? null
                    }
                  : null,
                needs: c.needs
                  ? {
                      hunger: c.needs.hunger ?? null,
                      energy: c.needs.energy ?? null,
                      socialDrive: c.needs.socialDrive ?? null,
                      stress: c.needs.stress ?? null,
                      lastEatAt: c.needs.lastEatAt ?? null
                    }
                  : null,
                goal: c.goal
                  ? {
                      current: c.goal.current ?? null,
                      lastChange: c.goal.lastChange ?? null,
                      cooldown: c.goal.cooldown ?? null,
                      mateCooldown: c.goal.mateCooldown ?? null
                    }
                  : null,
                ecosystem: c.ecosystem
                  ? {
                      stress: c.ecosystem.stress ?? null,
                      energy: c.ecosystem.energy ?? null,
                      curiosity: c.ecosystem.curiosity ?? null,
                      stability: c.ecosystem.stability ?? null,
                      state: typeof c.ecosystem.state === 'string' ? c.ecosystem.state : null
                    }
                  : null,
                emotions: c.emotions ? { ...c.emotions } : null,
                memory: c.memory
                  ? {
                      capacity: c.memory.capacity ?? null,
                      // Cap at 4 locs for saves (in-RAM keeps 8): bounds the
                      // structuredClone on large populations.
                      locations: Array.isArray(c.memory.locations)
                        ? c.memory.locations.slice(0, 4).map(mem => ({
                            id: mem.id ?? null,
                            x: mem.x ?? null,
                            y: mem.y ?? null,
                            tag: typeof mem.tag === 'string' ? mem.tag : (mem.type ?? null),
                            type: typeof mem.type === 'string' ? mem.type : (mem.tag ?? null),
                            strength: mem.strength ?? null,
                            timestamp: mem.timestamp ?? null
                          }))
                        : []
                    }
                  : null,
                deathTime: c.deathTime ?? null,
                deathCause: typeof c.deathCause === 'string' ? c.deathCause : (c.deathCause ?? null),
                killedBy: c.killedBy ?? null
              })),
              foodFull: (world.food || []).map(f => ({
                x: f.x,
                y: f.y,
                energy: f.energy ?? null,
                bites: f.bites ?? null,
                biteEnergy: f.biteEnergy ?? null,
                type: f.type ?? null,
                scentRadius: f.scentRadius ?? null,
                sourceId: f.sourceId ?? null,
                sourceTag: f.sourceTag ?? null,
                origin: f.origin ?? null
              })),
              corpsesFull: (world.corpses || []).map(c => ({
                x: c.x,
                y: c.y,
                energy: c.energy ?? null,
                age: c.age ?? null,
                isPredator: c.isPredator ?? false
              })),
              environmentFull: world.environment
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
              disasterPending: Array.isArray(world.disaster?.pendingDisasters)
                ? world.disaster.pendingDisasters.map(item => ({ ...item }))
                : []
            }
          });
        }
        break;

      case 'SET_PROP':
        if (world) {
          setDeepProp(world, data.path, data.value);
        }
        break;

      case 'SET_SEASON': {
        const env = world?.environment;
        const season = data?.season;
        const idx = Array.isArray(env?.seasonCycle) ? env.seasonCycle.indexOf(season) : -1;
        if (env && idx >= 0) {
          env.currentSeason = season;
          env.seasonIndex = idx;
          env.seasonTime = 0;
          env.seasonPhase = 0;
          const config = env.seasonConfigs?.[season];
          if (config) env.applySeasonConfig?.(config, { announce: false });
          sendSnapshot();
        }
        break;
      }

      case 'STEP_AND_SYNC':
        step(data.dt);
        break;
      default:
        console.warn('Worker:', type);
        break;
    }
  } catch (err) {
    console.error(err);
    self.postMessage({ type: 'ERROR', data: { message: err.message, stack: err.stack } });
  }
};

function step(dt) {
  if (!world) return;

  if (!isPaused) {
    const scaledDt = dt * timeScale;
    world.step(scaledDt);
  }

  scheduleSnapshot();
}

// Snapshot coalescing. The main thread can issue up to 6 STEP_AND_SYNC
// messages in a single rAF frame; posting a full snapshot (creature buffer +
// structured-cloned food/corpses/props) for each one wasted ~5/6 of the clone
// work because only the newest state is ever rendered. Post immediately when
// the throttle window has elapsed, otherwise schedule one trailing post.
const SNAPSHOT_MIN_INTERVAL_MS = 10;
let _lastSnapshotAt = 0;
let _snapshotTimer = null;

function scheduleSnapshot() {
  const now = performance.now();
  const elapsed = now - _lastSnapshotAt;
  if (elapsed >= SNAPSHOT_MIN_INTERVAL_MS) {
    _lastSnapshotAt = now;
    sendSnapshot();
    return;
  }
  if (_snapshotTimer !== null) return;
  _snapshotTimer = setTimeout(
    () => {
      _snapshotTimer = null;
      _lastSnapshotAt = performance.now();
      sendSnapshot();
    },
    Math.max(0, SNAPSHOT_MIN_INTERVAL_MS - elapsed)
  );
}

function compactFoodPatches(world) {
  // The live World always initializes this array, even for a barren map.
  const patches = world.ecosystem.foodPatches;
  const out = [];
  // Meadows now scale with the map (45 on the default world), so the cap must
  // cover every patch or the main thread paints only the first 24 meadows.
  const max = Math.min(patches.length, 96);
  for (let i = 0; i < max; i++) {
    const p = patches[i];
    if (!p) continue;
    out.push({
      x: p.x,
      y: p.y,
      radius: p.radius,
      fertility: p.fertility,
      stock: p.stock,
      maxStock: p.maxStock,
      pressure: p.pressure
    });
  }
  return out;
}

function compactRegions(world) {
  const regions = world?.regions;
  if (!Array.isArray(regions) || !regions.length) return [];
  const out = [];
  for (let i = 0; i < regions.length; i++) {
    const r = regions[i];
    if (!r) continue;
    out.push({
      id: r.id,
      x: r.x,
      y: r.y,
      size: r.size,
      pressure: r.pressure,
      stressAvg: r.stressAvg,
      foodRatio: r.foodRatio,
      population: r.population
    });
  }
  return out;
}

function sendDecorations() {
  if (!world) return;
  const decorations = (world.decorations || []).map(d => ({
    x: d.x,
    y: d.y,
    type: d.type,
    sprite: d.sprite,
    size: d.size,
    hue: d.hue
  }));
  self.postMessage({ type: 'DECORATIONS', data: { decorations, width: world.width, height: world.height } });
}

function sendSnapshot() {
  if (!world) return;

  const count = world.creatures.length;
  // We use a Float32Array for high performance transfer
  const buffer = createCreatureBuffer(count);

  for (let i = 0; i < count; i++) {
    packCreature(world.creatures[i], buffer, i);
  }

  // Also send food and corpse data (as regular POJOs for now, fewer items).
  // These reuse pooled objects across ticks — see fillSnapshotPool above.
  _foodSnapshotPool = fillSnapshotPool(_foodSnapshotPool, world.food, (entry, f) => {
    entry.id = f.id;
    entry.x = f.x;
    entry.y = f.y;
    entry.type = f.type;
    entry.r = f.size || 1.5;
  });
  _corpseSnapshotPool = fillSnapshotPool(_corpseSnapshotPool, world.corpses, (entry, c) => {
    entry.x = c.x;
    entry.y = c.y;
    entry.age = c.age;
  });

  const snapshot = {
    type: 'STATE_UPDATE',
    biomeSeed: world.biomeGenerator?.seed,
    t: world.t,
    count: count,
    creatureBuffer: buffer, // This will be "Transferred"
    food: _foodSnapshotPool,
    corpses: _corpseSnapshotPool,
    sandboxProps: world.sandbox?.serialize?.() ?? [],
    foodPatches: compactFoodPatches(world),
    regions: compactRegions(world),
    environment: {
      dayLight: world.environment.dayLight,
      dayPhase: world.environment.dayPhase,
      currentSeason: world.environment.currentSeason,
      seasonPhase: world.environment.seasonPhase,
      weatherIntensity: world.environment.weatherIntensity,
      weatherType: world.environment.weatherType,
      moodState: world.environment.moodState,
      timeOfDay: world.environment.timeOfDay,
      calmZones: (world.environment?.calmZones || []).slice(0, 12).map(z => ({
        x: z.x,
        y: z.y,
        radius: z.radius,
        t: z.t,
        strength: z.strength
      })),
      // Scenario/sandbox rest zones are long-lived safe areas; the renderer
      // draws them alongside god-mode calm zones.
      restZones: (world.restZones || []).slice(0, 12).map(z => ({
        x: z.x,
        y: z.y,
        radius: z.radius
      }))
    },
    activeDisaster: world.getActiveDisaster ? world.getActiveDisaster() : null,
    pendingDisasters: world.getPendingDisasters ? world.getPendingDisasters().map(item => ({ ...item })) : []
  };

  // Transfer the buffer to avoid copying memory
  self.postMessage(snapshot, [buffer.buffer]);
}

/**
 * Helper to set deep properties like 'autoBalanceSettings.enabled'
 */
function setDeepProp(obj, path, value) {
  const parts = path.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!current[parts[i]]) current[parts[i]] = {};
    current = current[parts[i]];
  }
  current[parts[parts.length - 1]] = value;
}
