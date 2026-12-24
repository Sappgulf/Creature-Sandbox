/**
 * Game Loop - Main game loop and timing management
 * Handles the core simulation loop with proper timing and performance monitoring
 * Now integrated with all subsystems for complete feature restoration
 *
 * PERFORMANCE: Static imports instead of dynamic to avoid per-frame import() latency
 */
import { gameState } from './game-state.js';
import { domCache } from './dom-cache.js';
import { performanceProfiler, updatePerformanceMonitor, profile } from './performance-profiler.js';
import { renderResolution } from './render-resolution.js';
import { openingHold } from './opening-hold.js';
import { escapeHtml } from './safe-html.js';
import { renderIcon } from './icon-glyphs.js';
import { eventSystem, GameEvents } from './event-system.js';
import { configManager } from './config-manager.js';
import { poolManager } from './object-pool.js';
import { getEnhancedAnalyticsModule } from './enhanced-analytics-loader.js';
import { VisualEffects } from './render/index.js';
import { ghostTrails } from './ecosystem-ghosts.js';
import { lifetimeStats } from './lifetime-stats.js';
import { RendererConfig } from './renderer-config.js';
import { geneValue } from './creature-genetics-helpers.js';
import { getBadges } from './creature-render.js';
import { isReducedMotion } from './accessibility-prefs.js';
// STATIC UI IMPORTS - avoids dynamic import() latency in hot path
import {
  renderStats,
  renderSelectedInfo,
  renderInspector,
  renderAnalyticsCharts,
  renderInteractionHint
} from './ui.js';

// Local helper to validate notification subsystem shape without depending on cross-module export availability
function isNotificationSystem(candidate) {
  return (
    !!candidate &&
    typeof candidate.show === 'function' &&
    typeof candidate.update === 'function' &&
    typeof candidate.draw === 'function'
  );
}

export class GameLoop {
  constructor(world, camera, renderer, analytics, uiController, subsystems = {}) {
    this.world = world;
    this.camera = camera;
    this.renderer = renderer;
    this.analytics = analytics;
    this.uiController = uiController;

    // Store all subsystems for proper integration
    this.subsystems = subsystems;
    this.tutorial = subsystems.tutorial;
    this.achievements = subsystems.achievements;
    this.audio = subsystems.audio;
    this.particles = subsystems.particles;
    this.notifications = isNotificationSystem(subsystems.notifications) ? subsystems.notifications : null;
    this.heatmaps = subsystems.heatmaps;
    this.lineageTracker = subsystems.lineageTracker;
    this.miniGraphs = subsystems.miniGraphs;
    this.debugConsole = subsystems.debugConsole;
    this.saveSystem = subsystems.saveSystem;
    this.geneEditor = subsystems.geneEditor;
    this.ecoHealth = subsystems.ecoHealth;
    this.gameplayModes = subsystems.gameplayModes;
    this.sessionGoals = subsystems.sessionGoals;
    this.playableScenarios = subsystems.playableScenarios;
    this.devTools = subsystems.devTools || {};

    // New advanced systems
    this.proceduralSounds = subsystems.proceduralSounds;
    this.unlockableAchievements = subsystems.unlockableAchievements;
    this.familyBonds = subsystems.familyBonds;
    this.memoryLearning = subsystems.memoryLearning;
    this.upgradeController = subsystems.upgradeController;
    this.challengeSystem = subsystems.challengeSystem;
    this.gameDirector = subsystems.gameDirector;
    this.objectiveSystem = subsystems.objectiveSystem;
    this.progressionSystem = subsystems.progressionSystem;
    this.storyDirector = subsystems.storyDirector;
    this.godToolSystem = subsystems.godToolSystem;
    this.seasonalEvents = subsystems.seasonalEvents;
    this.advancedAI = subsystems.advancedAI;
    this.godPowers = subsystems.godPowers;
    this.tools = subsystems.tools;
    this.replaySystem = subsystems.replaySystem;
    this.insightsEngine = subsystems.insightsEngine;

    this.lastNow = performance.now();
    this.fixedDt = configManager.get('performance', 'fixedTimeStep', 1 / 60);
    this.MAX_STEPS = configManager.get('performance', 'maxFrameSkip', 6);

    this.frameCount = 0;
    this.statsUpdateCounter = 0;
    this.chartUpdateCounter = 0;

    // Performance tracking
    this.lastAnalyticsUpdate = 0;
    this.lastUIUpdate = 0;
    this.lastDashboardUpdate = 0;
    this.lastEcoHealthUpdate = 0;
    this.lastTimingLog = 0;
    this.timingLogInterval = Number(this.devTools.timingLogInterval || 5000) || 5000;
    this.curiosityState = {
      lastPromptAt: 0,
      nextPromptAt: 6,
      throwCount: 0,
      propCount: 0,
      tinyWinTypes: new Set(),
      lastThrowToastAt: 0,
      lastMilestoneToastAt: 0,
      lastThreatToastAt: 0,
      firstBirthToastShown: false
    };

    // Adaptive simulation fidelity (reduces AI load when FPS drops)
    this.simulationFidelity = 1; // 1 = full, 0.5 = half-rate, 0.25 = quarter
    this._lastFidelityUpdate = 0;

    // Weather particle emission timer
    this._weatherParticleTimer = 0;
    this._weatherParticleInterval = 0.25; // Emit weather particles every 0.25 seconds

    // Visual effects system
    this.visualEffects = new VisualEffects();
    // God powers and other subsystems emit effects through `world.visualEffects`;
    // keep it pointing at the loop's instance so those effects actually render.
    if (this.world && !this.world.visualEffects) {
      this.world.visualEffects = this.visualEffects;
    }

    // Track pause state for UI sync
    this._lastPausedState = false;
    this._uiCache = new Map();
    this._statsUiSignature = '';
    this._selectedInfoSignature = '';
    this._inspectorSignature = '';
    this._interactionHintSignature = '';

    // Reusable event objects to reduce allocations
    this.worldUpdateEvent = {
      time: 0,
      creatureCount: 0,
      foodCount: 0,
      context: { analytics: null, lineageTracker: null }
    };
    this.godModeTimeScale = 1;

    // Reusable render options object to reduce per-frame allocations
    this.renderOptions = {
      selectedId: null,
      pinnedId: null,
      lineageRootId: null,
      worldTime: 0,
      lineageTracker: null,
      world: null,
      travelPreview: null,
      cameraTravel: null,
      cameraMoving: false,
      viewportWidth: 0,
      viewportHeight: 0,
      useBatchRendering: false,
      particleSystem: null,
      heatmaps: null,
      showGoalDebug: false,
      showMemoryDebug: false,
      showLifeStageDebug: false,
      godModeActive: false,
      godModeTool: null,
      godModePointer: null
    };

    this.boundLoop = this.loop.bind(this);

    // PERFORMANCE: Skip frames when tab is hidden
    this._isVisible = !document.hidden;
    document.addEventListener('visibilitychange', () => {
      this._isVisible = !document.hidden;
    });

    // STABILITY: Watchdog to detect if game loop stops
    this._lastLoopTime = 0;
    this._watchdogInterval = null;
    this._watchdogMisses = 0;

    // Wall-clock frame pacing. This is the single source of truth for
    // adaptive resolution/fidelity; it never depends on the profiler being
    // enabled and never substitutes a healthy default for missing samples.
    this._fpsAccum = 0;
    this._fpsFrames = 0;
    this._measuredFps = 0;

    // Profiling report controls
    this.profileReportEnabled = !!configManager.get('performance', 'profiling.enabled', false);
    this.profileReportInterval = Number(configManager.get('performance', 'profiling.sampleRate', 1000)) || 1000;
    this.profileReportIncludeScopes = !!configManager.get('performance', 'profiling.includeScopes', false);
    this.lastPerfReport = 0;
    performanceProfiler.setEnabled(this.profileReportEnabled);

    configManager.onChange('performance', () => {
      this.profileReportEnabled = !!configManager.get('performance', 'profiling.enabled', false);
      this.profileReportInterval = Number(configManager.get('performance', 'profiling.sampleRate', 1000)) || 1000;
      this.profileReportIncludeScopes = !!configManager.get('performance', 'profiling.includeScopes', false);
      performanceProfiler.setEnabled(this.profileReportEnabled);
    });

    // Initialize enhanced systems
    this.initializeEnhancedSystems();
  }

  hasNotifications() {
    return !!this.notifications;
  }

  syncParticleBudget() {
    if (!this.particles) return;
    const quality =
      this.renderer?.performance?.getCurrentQuality?.() || this.renderer?.performance?.currentQuality || 'medium';
    let maxParticles = RendererConfig.QUALITY_PRESETS[quality]?.maxParticles;

    // Item 9: More aggressive particle budget in explicit main-thread fallback
    if (!this.world?.isWorker && maxParticles) {
      maxParticles = Math.floor(maxParticles * 0.65);
    }

    // Accessibility: the reduced-motion preference halves the budget. The old
    // performance.setReducedParticleMode() path mutated the legacy
    // renderer.particles array and never touched this real ParticleSystem.
    if (isReducedMotion() && Number.isFinite(maxParticles)) {
      maxParticles = Math.max(4, Math.floor(maxParticles * 0.5));
    }

    if (quality === this._lastSyncedParticleQuality && this.particles.maxParticles === maxParticles) return;
    if (Number.isFinite(maxParticles) && maxParticles > 0) {
      this.particles.maxParticles = maxParticles;
      this._lastSyncedParticleQuality = quality;
    }
  }

  /**
   * Initialize enhanced systems integration
   */
  initializeEnhancedSystems() {
    // Connect event system to subsystems
    this.setupEventListeners();

    // Warm up object pools (all six — vectors/arrays/particles plus the
    // status/memories/relationships pools that were left cold).
    poolManager.warm({
      vectors: 100,
      arrays: 50,
      particles: 200,
      statusEffects: 50,
      memories: 50,
      relationships: 50
    });

    console.debug('🔗 Enhanced systems integrated into game loop');
  }

  /**
   * Setup event listeners for subsystem communication
   */
  setupEventListeners() {
    const resolveEventPoint = (data, fallbackCreature = null) => {
      const creature =
        data?.creature || data?.prey || data?.attacker || data?.nest || data?.region || fallbackCreature || null;
      const x = Number.isFinite(data?.x)
        ? data.x
        : Number.isFinite(creature?.x)
          ? creature.x
          : Number.isFinite(this.camera?.x)
            ? this.camera.x
            : Number.isFinite(this.world?.width)
              ? this.world.width * 0.5
              : 0;
      const y = Number.isFinite(data?.y)
        ? data.y
        : Number.isFinite(creature?.y)
          ? creature.y
          : Number.isFinite(this.camera?.y)
            ? this.camera.y
            : Number.isFinite(this.world?.height)
              ? this.world.height * 0.5
              : 0;
      return { x, y, creature };
    };

    const emitParticleEffect = (type, data, options = {}, fallbackCreature = null) => {
      if (!this.particles) return null;
      const point = resolveEventPoint(data, fallbackCreature);
      this.particles.emit(point.x, point.y, type, options);
      return point;
    };

    // World events
    eventSystem.on(GameEvents.WORLD_UPDATE, () => {
      if (!this.ecoHealth) return;
      // WORLD_UPDATE fires every 30 frames; handing `update()` its default dt
      // made the health model advance at ~1/30th speed, so the panel looked
      // frozen for the first half minute. Advance it by the elapsed sim time.
      const now = Number(this.world?.t);
      const previous = Number(this._lastEcoHealthTime);
      const elapsed = Number.isFinite(now) && Number.isFinite(previous) ? now - previous : this.fixedDt * 30;
      this._lastEcoHealthTime = Number.isFinite(now) ? now : previous;
      this.ecoHealth.update(this.world, Math.max(0.016, elapsed));
    });

    // Creature events
    eventSystem.on(GameEvents.CREATURE_BORN, data => {
      if (this.lineageTracker) this.lineageTracker.onCreatureBorn(data.creature, this.world);
      if (this.audio) this.audio.playCreatureSound(data.creature, 'birth', this.camera);
      if (this.visualEffects && data.creature) {
        this.visualEffects.createBirthEffect(data.creature.x, data.creature.y, data.creature.genes?.hue ?? 0);
      }
      if (this.heatmaps && data.creature) {
        this.heatmaps.recordBirth(data.creature.x, data.creature.y);
      }
      if (this.particles && data.creature) {
        const diet = data.creature.genes?.diet ?? (data.creature.genes?.predator ? 1.0 : 0.0);
        this.particles.emit(data.creature.x, data.creature.y, 'birth', { diet });
      }
      lifetimeStats.increment('totalCreaturesBorn');
      lifetimeStats.updateMax('highestPopulation', this.world?.creatures?.length || 0);
      if (this.hasNotifications() && !this.curiosityState.firstBirthToastShown) {
        const born = Number(lifetimeStats.data?.totalCreaturesBorn ?? 0);
        if (born <= 1) {
          this.notifications.show('First new life in this world', 'success', 2400);
        }
        this.curiosityState.firstBirthToastShown = true;
      }
    });

    eventSystem.on(GameEvents.CREATURE_DIED, data => {
      if (this.lineageTracker) this.lineageTracker.onCreatureDied(data.creature);
      if (this.audio) this.audio.playCreatureSound(data.creature, 'death', this.camera);
      if (this.visualEffects && data.creature) {
        this.visualEffects.createDeathEffect(
          data.creature.x,
          data.creature.y,
          data.creature.genes?.hue ?? 0,
          data.creature.genes?.predator
        );
      }
      if (this.particles && data.creature) {
        const diet = data.creature.genes?.diet ?? (data.creature.genes?.predator ? 1.0 : 0.0);
        const name = data.creature.name || data.creature.id || 'Unknown';
        this.particles.emit(data.creature.x, data.creature.y, 'death', { diet, name });
      }
      // Record ghost trail
      ghostTrails.recordDeath(data.creature?.x || 0, data.creature?.y || 0, data.creature);
      if (this.heatmaps && data.creature) {
        this.heatmaps.recordDeath(data.creature.x, data.creature.y);
      }
      lifetimeStats.increment('totalCreaturesDied');
      const age = data.creature?.age || 0;
      if (age > lifetimeStats.data.oldestCreature.age) {
        lifetimeStats.updateRecord('oldestCreature', { name: data.creature?.name || 'Unknown', age });
      }
      lifetimeStats.updateMax('longestCreatureLived', age);
      const now = performance.now();
      const diedName = data.creature?.name;
      const diedElder = data.creature?.ageStage === 'elder' || (data.creature?.age || 0) > 180;
      if (
        this.hasNotifications() &&
        (diedName || diedElder) &&
        now - (this.curiosityState.lastMilestoneToastAt || 0) > 25000
      ) {
        this.notifications.show(diedName ? `${diedName} has died` : 'An elder has died', 'info', 2600);
        this.curiosityState.lastMilestoneToastAt = now;
      }
    });

    eventSystem.on(GameEvents.CREATURE_EAT, data => {
      const point = emitParticleEffect('eat', data, {
        color: data?.source === 'corpse' ? '#f59e0b' : '#88ff88'
      });
      if (point && data?.hungry) {
        this.particles?.triggerShake?.(0.7);
      }
      lifetimeStats.increment('totalFoodEaten');
    });

    eventSystem.on(GameEvents.CREATURE_BOND, data => {
      if (this.audio && data?.creature) {
        this.audio.playCreatureSound(data.creature, 'mating', this.camera);
      }
      if (this.visualEffects && data?.creature) {
        this.visualEffects.createMatingEffect(data.creature.x, data.creature.y);
      }
      emitParticleEffect('bond', data, { color: '#ff9ad5' });
      lifetimeStats.increment('totalMatings');
    });

    eventSystem.on(GameEvents.CREATURE_PANIC, data => {
      if (this.audio && data?.creature) {
        this.audio.playCreatureSound(data.creature, 'play', this.camera);
      }
      emitParticleEffect('panic', data, { color: '#ffb347' });
      this.particles?.triggerShake?.(2.4);
    });

    eventSystem.on(GameEvents.CREATURE_KILLED, data => {
      if (this.audio && data?.attacker) {
        this.audio.playCreatureSound(data.attacker, 'attack', this.camera);
      }
      if (this.visualEffects && data?.prey) {
        this.visualEffects.createHitEffect(
          data.prey.x,
          data.prey.y,
          Math.max(6, Number(data?.damage || data?.prey?.size || 0) * 1.5)
        );
      }
      const point = emitParticleEffect(
        'combat',
        data,
        {
          damage: Math.max(6, Number(data?.damage || data?.prey?.size || 0) * 1.5),
          isKill: true
        },
        data?.prey || data?.attacker || null
      );
      if (point) {
        this.particles?.triggerShake?.(1.6);
      }
      lifetimeStats.increment('totalPredatorKills');
      const attacker = data?.attacker;
      const kills = attacker?.stats?.kills || 0;
      if (kills > lifetimeStats.data.mostSuccessfulPredator.kills) {
        lifetimeStats.updateRecord('mostSuccessfulPredator', { name: attacker?.name || 'Unknown', kills });
      }
    });

    eventSystem.on(GameEvents.WORLD_MIGRATION_START, data => {
      const point = emitParticleEffect('migration', data, { color: '#9ad9ff' });
      if (point) {
        this.particles?.triggerShake?.(Math.min(3.0, 1 + (Number(data?.count) || 0) * 0.12));
      }
    });

    eventSystem.on(GameEvents.WORLD_MIGRATION_SETTLED, data => {
      emitParticleEffect('nest', data, { color: '#7FDB6A' });
    });

    eventSystem.on(GameEvents.NEST_ESTABLISHED, data => {
      emitParticleEffect('nest', data, { color: '#7FDB6A' });
      this.particles?.triggerShake?.(0.6);
    });

    eventSystem.on(GameEvents.NEST_OVERCROWDED, data => {
      emitParticleEffect('scarcity', data, { color: '#f59e0b' });
      this.particles?.triggerShake?.(1.1);
    });

    eventSystem.on(GameEvents.WORLD_REGION_DEPLETED, data => {
      emitParticleEffect('region-depleted', data, { color: '#9ca3af' });
      this.particles?.triggerShake?.(1.0);
    });

    eventSystem.on(GameEvents.WORLD_REGION_THRIVING, data => {
      emitParticleEffect('region-thriving', data, { color: '#34d399' });
    });

    // Achievement events
    eventSystem.on(GameEvents.ACHIEVEMENT_UNLOCKED, data => {
      const uiHandlesNotifications = this.uiController && typeof this.uiController.hasNotifications === 'function';
      const uiHasAudio = !!this.uiController?.audio;

      if (!uiHandlesNotifications && this.hasNotifications()) {
        this.notifications.show(`Achievement: ${data.name}`, 'achievement');
      }
      if (!uiHasAudio && this.audio) {
        this.audio.playSound('achievement');
      }
    });

    eventSystem.on(GameEvents.CREATURE_THROWN, data => {
      this.curiosityState.throwCount += 1;
      const speed = Number(data?.speed ?? 0);
      const now = performance.now();
      if (this.hasNotifications() && speed > 160 && now - this.curiosityState.lastThrowToastAt > 8000) {
        this.notifications.show('Nice throw!', 'success', 2200);
        this.curiosityState.lastThrowToastAt = now;
      }
    });

    eventSystem.on(GameEvents.SANDBOX_PROP_TRIGGERED, data => {
      this.curiosityState.propCount += 1;
      const type = data?.type;
      if (!type || !this.hasNotifications()) return;
      if (this.curiosityState.tinyWinTypes.has(type)) return;
      const labelMap = {
        spring: 'Spring boost!',
        bounce: 'Bouncy!',
        spinner: 'Spin cycle!',
        seesaw: 'See-saw chaos!',
        conveyor: 'Conveyor cruise!',
        slope: 'Speed slope!',
        fan: 'Wind ride!',
        sticky: 'Sticky giggle!',
        gravity: 'Gravity pull!',
        launch: 'Lift off!',
        button: 'Snack time!'
      };
      const message = labelMap[type];
      if (message) {
        this.notifications.show(message, 'success', 2000);
        this.curiosityState.tinyWinTypes.add(type);
      }
    });

    // God power tap feedback in every runtime mode. GOD_MODE_ACTION already
    // carries finite x/y for each tap; unknown tools are ignored inside the
    // effect so brushed tools never double up with their own previews.
    eventSystem.on(GameEvents.GOD_MODE_ACTION, data => {
      const x = Number(data?.x);
      const y = Number(data?.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      this.visualEffects?.createGodPowerEffect?.(data?.action, x, y);
    });
  }

  /**
   * Start the game loop
   */
  start() {
    console.debug('🎮 Starting game loop');
    this._lastLoopTime = performance.now();
    requestAnimationFrame(this.boundLoop);

    // STABILITY: Watchdog timer to detect and recover from stalled game loop
    // Checks every 2 seconds if the loop is still running
    if (this._watchdogInterval) {
      clearInterval(this._watchdogInterval);
    }
    this._watchdogInterval = setInterval(() => {
      // The loop intentionally parks itself (a single pending rAF, no work)
      // while the tab is hidden, since rAF is throttled/paused by the browser
      // anyway. Treat that as healthy instead of "stalled" — otherwise every
      // 2s tick while backgrounded schedules another redundant rAF chain that
      // all fire at once when the tab becomes visible again.
      if (!this._isVisible) {
        this._lastLoopTime = performance.now();
        this._watchdogMisses = 0;
        return;
      }

      const now = performance.now();
      const elapsed = now - this._lastLoopTime;

      // If more than 3 seconds have passed since last loop, something is wrong
      if (elapsed > 3000 && gameState.isReady()) {
        this._watchdogMisses += 1;
        if (this._watchdogMisses >= 2) {
          console.warn('⚠️ Game loop watchdog: Loop appears stalled, attempting restart...');
        } else {
          console.debug('Game loop watchdog recovered a delayed frame.');
        }
        this._lastLoopTime = now;
        requestAnimationFrame(this.boundLoop);
      } else {
        this._watchdogMisses = 0;
      }
    }, 2000);
  }

  /**
   * Stop the game loop (for cleanup)
   */
  stop() {
    if (this._watchdogInterval) {
      clearInterval(this._watchdogInterval);
      this._watchdogInterval = null;
    }
    console.debug('🛑 Game loop stopped');
  }

  /**
   * Main game loop
   * STABILITY: Added defensive guards to prevent crashes
   */
  loop(now) {
    this._watchdogMisses = 0;
    // PERFORMANCE: Skip frames when tab is hidden
    if (!this._isVisible) {
      requestAnimationFrame(this.boundLoop);
      return;
    }

    // STABILITY: Update watchdog timestamp
    this._lastLoopTime = now || performance.now();

    // Don't run if game hasn't started
    if (!gameState.isReady()) {
      requestAnimationFrame(this.boundLoop);
      return;
    }

    // Lifetime stats: start session on first frame
    if (!this._lifetimeStatsStarted) {
      this._lifetimeStatsStarted = true;
      lifetimeStats.startSession();
    }

    // STABILITY: Wrap entire loop in try-catch to prevent complete game freeze
    try {
      // Performance profiling
      performanceProfiler.beginFrame();
      this.profileStart('game-loop');

      // STABILITY: Validate timestamp
      if (typeof now !== 'number' || !isFinite(now)) {
        now = performance.now();
      }

      const rawDt = (now - this.lastNow) / 1000;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      this.lastNow = now;

      // Wall-clock FPS over a rolling ~0.5s window. Clamp the sample so a
      // return-from-hidden or programmatic advanceTime frame cannot spike it.
      this._fpsAccum += Math.min(Math.max(rawDt, 0), 0.5);
      this._fpsFrames++;
      if (this._fpsAccum >= 0.5) {
        this._measuredFps = this._fpsFrames / this._fpsAccum;
        this._fpsAccum = 0;
        this._fpsFrames = 0;
      }

      // Calculate time scale (pause/speed controls)
      const targetGodScale = gameState.godModeActive ? gameState.godModeTimeScale : 1;
      const blend = Math.min(1, dt * 3);
      this.godModeTimeScale += (targetGodScale - this.godModeTimeScale) * blend;
      // The opening hold keeps the staged first frame intact until the player
      // engages. Rendering carries on; only the simulation clock stops.
      gameState.timeScale =
        gameState.paused || openingHold.isHolding() ? 0 : gameState.fastForward * this.godModeTimeScale;
      gameState.accumulator += dt * gameState.timeScale;

      // Run physics steps
      let steps = 0;
      while (gameState.accumulator >= this.fixedDt && steps < this.MAX_STEPS) {
        this.step(this.fixedDt);
        gameState.accumulator -= this.fixedDt;
        steps++;
      }

      // Prevent accumulator from getting too large
      if (steps === this.MAX_STEPS) {
        gameState.accumulator = 0;
      }

      // Update camera
      this.profileStart('camera-update');
      this.camera.update(dt);
      this.profileEnd();

      // Render frame
      this.profileStart('render');
      this.render(dt);
      this.profileEnd();

      // Update UI (throttled)
      this.profileStart('ui-update');
      this.updateUI(dt);
      this.profileEnd();

      // Update subsystems
      this.profileStart('subsystem-update');
      this.updateSubsystems(dt);
      this.profileEnd();

      // Per-frame updates for systems that want wall-clock cadence
      try {
        const frameUpdate = this._frameUpdatePayload || (this._frameUpdatePayload = {});
        frameUpdate.dt = dt;
        frameUpdate.now = now;
        frameUpdate.worldTime = this.world.t;
        frameUpdate.timeScale = gameState.timeScale;
        eventSystem.emit(GameEvents.FRAME_UPDATE, frameUpdate, { throwOnError: false });
      } catch {
        // Ignore frame update listener failures to keep loop alive
      }

      this.profileEnd();

      // Performance profiling end frame
      performanceProfiler.endFrame();

      // Update performance monitor
      updatePerformanceMonitor();

      // Lifetime stats: accumulate play time
      if (!this._lastPlayTimeUpdate || performance.now() - this._lastPlayTimeUpdate > 1000) {
        this._lastPlayTimeUpdate = performance.now();
        lifetimeStats.addPlayTime(1);
      }

      // Adaptive simulation fidelity: throttle non-critical systems when FPS drops
      const avgFps = this._measuredFps || 60;
      // Resolution is the first thing we trade away under load, before we
      // start skipping simulation work the player can actually see.
      renderResolution.notifyFps(avgFps);
      if (performance.now() - this._lastFidelityUpdate > 2000) {
        this._lastFidelityUpdate = performance.now();
        if (avgFps < 25) this.simulationFidelity = 0.25;
        else if (avgFps < 40) this.simulationFidelity = 0.5;
        else this.simulationFidelity = 1;
      }

      if (this.devTools.timingLogs) {
        const logNow = performance.now();
        if (logNow - this.lastTimingLog >= this.timingLogInterval) {
          this.lastTimingLog = logNow;
          console.debug('⏱️ Loop timings', performanceProfiler.getScopeStats());
        }
      }

      // Optional performance report logging
      if (this.profileReportEnabled) {
        const reportNow = performance.now();
        if (reportNow - this.lastPerfReport >= this.profileReportInterval) {
          this.lastPerfReport = reportNow;
          this.logPerformanceSnapshot();
        }
      }
    } catch (error) {
      // STABILITY: Log error but don't crash - attempt recovery
      console.error('Game loop error:', error);
      // Reset accumulator to prevent spiral of death
      gameState.accumulator = 0;
    }

    // Continue loop (always, even on error)
    requestAnimationFrame(this.boundLoop);
  }

  /**
   * Safe profile start helper
   */
  profileStart(name) {
    if (typeof profile !== 'undefined' && profile.start) {
      profile.start(name);
    }
  }

  /**
   * Safe profile end helper
   */
  profileEnd() {
    if (typeof profile !== 'undefined' && profile.end) {
      profile.end();
    }
  }

  logPerformanceSnapshot() {
    const stats = performanceProfiler.getStats();
    const avg = stats.averages;
    const current = stats.current;
    const summary = [
      `fps=${avg.fps.toFixed(1)}`,
      `frame=${avg.frameTime.toFixed(2)}ms`,
      `mem=${avg.memoryMB.toFixed(1)}MB`,
      `draws=${current.drawCalls}`,
      `creatures=${current.creaturesRendered}`
    ].join(' ');
    console.debug(`[Perf] ${summary}`);

    if (this.profileReportIncludeScopes) {
      const scopes = performanceProfiler.getScopeStats();
      const topScopes = Object.entries(scopes)
        .sort((a, b) => b[1].avgDuration - a[1].avgDuration)
        .slice(0, 3)
        .map(([name, data]) => `${name}:${data.avgDuration.toFixed(2)}ms`)
        .join(' ');
      if (topScopes) {
        console.debug(`[PerfScopes] ${topScopes}`);
      }
    }
  }

  /**
   * Single physics step
   */
  step(dt) {
    this.profileStart('world-step');

    // Update world
    this.world.step(dt);

    this.profileEnd();

    // Emit weather particles based on weather state (throttled)
    this._emitWeatherParticles(dt);

    // Update camera follow logic
    this.profileStart('camera-follow');
    this.updateCameraFollow();
    this.profileEnd();

    // Update analytics (throttled)
    // Item 9: Even more aggressive throttling in main-thread fallback
    const analyticsInterval = !this.world?.isWorker ? 12 : 5;
    if (this.analytics?.update && this.frameCount % analyticsInterval === 0) {
      this.profileStart('analytics');
      this.analytics.update(this.world, dt * analyticsInterval);

      // Update enhanced analytics
      const enhancedAnalytics = getEnhancedAnalyticsModule();
      enhancedAnalytics?.advancedStatsCalculator?.update?.(this.world.creatures, this.world.food, this.world);
      this.profileEnd();
    }

    // Emit world update event (reuse object to reduce allocations)
    if (this.frameCount % 30 === 0) {
      // Every 0.5 seconds
      this.worldUpdateEvent.time = this.world.t;
      this.worldUpdateEvent.creatureCount = this.world.creatures.length;
      this.worldUpdateEvent.foodCount = this.world.food.length;
      this.worldUpdateEvent.world = this.world;
      this.worldUpdateEvent.context.analytics = this.analytics;
      this.worldUpdateEvent.context.lineageTracker = this.lineageTracker;
      eventSystem.emit(GameEvents.WORLD_UPDATE, this.worldUpdateEvent);
    }

    // Update tutorial system
    if (this.tutorial?.update && this.tutorial?.isActive) {
      this.tutorial.update(dt, this.world);
    }

    // Update achievement system
    // Achievements are now event-driven via WORLD_UPDATE / kill / god action events.

    // Update new advanced systems (respect simulation fidelity)
    const fidelity = this.simulationFidelity;
    if (this.seasonalEvents?.update && this._fidelityDue(fidelity, this.frameCount, 2)) {
      this.seasonalEvents.update(this.world, dt);
    }

    if (this.familyBonds?.update && this._fidelityDue(fidelity, this.frameCount, 2)) {
      this.familyBonds.update(this.world, dt);
    }

    if (this.memoryLearning?.update && this._fidelityDue(fidelity, this.frameCount, 2)) {
      this.memoryLearning.update(this.world, dt);
    }

    if (this.challengeSystem?.update && this._fidelityDue(fidelity, this.frameCount, 4)) {
      this.challengeSystem.update(this.world, dt);
    }

    if (this.unlockableAchievements?.update && this._fidelityDue(fidelity, this.frameCount, 4)) {
      this.unlockableAchievements.update(this.world, {
        analytics: this.analytics,
        sessionGoals: this.sessionGoals,
        achievements: this.achievements
      });
    }
  }

  /**
   * Herd drift: creatures roam, and an untouched camera used to be left on an
   * empty field while the herd walked out of frame. When the view has been
   * nearly empty for a couple of seconds, ease toward the nearest group. Only
   * runs while the player has not taken camera control (canAutoMove).
   */
  _updateHerdDrift() {
    const now = performance.now();
    const drift = this._herdDrift || (this._herdDrift = { emptySince: 0, nextCheck: 0, target: null });
    if (now >= drift.nextCheck) {
      drift.nextCheck = now + 500;
      const creatures = this.world?.creatures;
      if (!creatures?.length) return;
      const cam = this.camera;
      const halfW = (cam.viewportWidth || window.innerWidth) / (2 * cam.zoom);
      const halfH = (cam.viewportHeight || window.innerHeight) / (2 * cam.zoom);
      let visible = 0;
      let nearest = null;
      let nearestD2 = Infinity;
      for (const c of creatures) {
        if (!c || c.alive === false) continue;
        const dx = c.x - cam.x;
        const dy = c.y - cam.y;
        if (Math.abs(dx) < halfW && Math.abs(dy) < halfH) visible++;
        const d2 = dx * dx + dy * dy;
        if (d2 < nearestD2) {
          nearestD2 = d2;
          nearest = c;
        }
      }
      if (visible >= 3 || !nearest) {
        drift.emptySince = 0;
        drift.target = null;
      } else {
        if (!drift.emptySince) drift.emptySince = now;
        if (now - drift.emptySince > 2000) {
          let sx = 0;
          let sy = 0;
          let n = 0;
          for (const c of creatures) {
            if (!c || c.alive === false) continue;
            if ((c.x - nearest.x) ** 2 + (c.y - nearest.y) ** 2 > 260 * 260) continue;
            sx += c.x;
            sy += c.y;
            n++;
          }
          drift.target = { x: sx / n, y: sy / n };
        }
      }
    }
    if (drift.target) {
      this.camera.targetX += (drift.target.x - this.camera.targetX) * 0.04;
      this.camera.targetY += (drift.target.y - this.camera.targetY) * 0.04;
      if ((drift.target.x - this.camera.targetX) ** 2 + (drift.target.y - this.camera.targetY) ** 2 < 400) {
        drift.target = null;
        drift.emptySince = 0;
      }
    }
  }

  /**
   * Handle camera follow mode
   */
  updateCameraFollow() {
    // Don't update follow if user has taken manual control
    if (this.camera.canAutoMove && !this.camera.canAutoMove()) {
      return;
    }

    if (this.camera.followMode !== 'free' && !this.camera.followTarget && gameState.selectedId) {
      this.camera.followTarget = gameState.selectedId;
    }

    if (this.camera.followMode === 'free') {
      this._updateHerdDrift();
      return;
    }

    if (this.camera.followMode !== 'free' && this.camera.followTarget) {
      const target = this.world.getAnyCreatureById(this.camera.followTarget);
      if (target && target.alive) {
        // Smooth follow toward target to reduce camera snap/jitter.
        const smoothing = Math.min(0.45, Math.max(0.04, this.camera.followSmoothing || 0.12));
        this.camera.targetX += (target.x - this.camera.targetX) * smoothing;
        this.camera.targetY += (target.y - this.camera.targetY) * smoothing;

        // Ease toward a readable creature-focus zoom. Speed still pulls out a
        // little so fast hunters don't fill the frame, but we never sit below
        // ~1.15x while following — the Field Guide silhouette needs to read.
        if (this.camera.followZoomAdjust) {
          const speed = Math.min(2, Math.max(0.55, Number(target.genes?.speed) || 1));
          const readable = 1.25;
          const speedZoom = 1 / speed;
          const desiredZoom = Math.min(
            this.camera.maxZoom,
            Math.max(this.camera.minZoom, Math.max(readable, speedZoom * 0.85 + readable * 0.15))
          );
          this.camera.targetZoom += (desiredZoom - this.camera.targetZoom) * Math.min(0.18, smoothing * 0.65);
        }
      } else {
        // Target died or lost, return to free mode
        this.camera.followMode = 'free';
        this.camera.followTarget = null;
      }
    }
  }

  /**
   * Render the current frame
   */
  render(dt) {
    const canvas = domCache.get('canvas');

    // DEBUG: Log creature count on first few renders
    if (!this._debugRenderCount) this._debugRenderCount = 0;
    if (this._debugRenderCount < 3) {
      console.debug(
        `🎬 Render #${this._debugRenderCount}: ${this.world.creatures?.length || 0} creatures, canvas: ${canvas?.width}x${canvas?.height}`
      );
      this._debugRenderCount++;
    }

    // Clear canvas
    this.renderer.clear(canvas.width, canvas.height);

    // Get camera state for rendering
    const cameraTravelState = typeof this.camera.getTravelState === 'function' ? this.camera.getTravelState() : null;

    // Update reusable render options (reduces per-frame allocations)
    const opts = this.renderOptions;
    opts.selectedId = gameState.selectedId;
    opts.pinnedId = gameState.pinnedId;
    opts.lineageRootId = gameState.lineageRootId;
    opts.selectionPulseUntil = gameState.selectionPulseUntil;
    opts.hoveredId = gameState.hoveredId;
    opts.worldTime = this.world.t;
    opts.fieldSite = gameState.fieldSite;
    opts.lineageTracker = this.world.lineageTracker;
    opts.world = this.world;
    opts.travelPreview = gameState.travelPreview;
    opts.cameraTravel = cameraTravelState;
    opts.cameraMoving = this.camera.isMoving;
    // CSS pixels, not the backing store. The 2D context already carries a
    // `scale(pixelRatio)` transform, so everything the renderer draws is in
    // CSS space — and it centres the world on `viewportWidth / 2`. Passing
    // `canvas.width` (device pixels) offsets the entire world by half the
    // pixel ratio and inflates the frustum-culling rect by the same factor.
    // This was masked while the backing store was a *sub-1* fraction of the
    // CSS box, where canvas.width happened to land near the CSS width.
    opts.viewportWidth = this.camera.viewportWidth || canvas.width;
    opts.viewportHeight = this.camera.viewportHeight || canvas.height;
    opts.useBatchRendering = false;
    opts.particleSystem = this.particles;
    opts.heatmaps = this.heatmaps;
    opts.showGoalDebug = gameState.showGoalDebug || gameState.showObserverDebug;
    opts.showMemoryDebug = gameState.showObserverDebug;
    opts.showLifeStageDebug = gameState.showObserverDebug;
    opts.godModeActive = gameState.godModeActive;
    opts.godModeTool = gameState.godModeTool;
    opts.godModePointer = gameState.lastPointerWorld;
    opts.toolBrushSize = this.tools?.brushSize || 0;
    // Lets the minimap lift itself above the bottom HUD bank.
    opts.hudBottomHeight = gameState.hudBottomHeight || 0;
    // Effect positions are stored in world coordinates, so the renderer must
    // draw them inside the camera transform; updating here keeps them in sync
    // with the frame about to be painted.
    if (this.visualEffects?.update) {
      this.visualEffects.update(dt);
      opts.visualEffects = this.visualEffects;
    }

    this.renderer.drawWorld(this.world, opts);

    // Cached: this runs on every rendered frame.
    const objectiveRail = typeof document !== 'undefined' ? domCache.get('objectiveRail') : null;
    const objectiveRailVisible =
      !!objectiveRail &&
      objectiveRail.textContent.trim().length > 0 &&
      !document.body.classList.contains('home-active');

    // Draw challenge system UI overlay only when the DOM rail is unavailable or debug goals are enabled.
    const shouldDrawChallengeOverlay =
      !!this.challengeSystem?.draw && (!objectiveRailVisible || gameState.showGoalDebug || gameState.showObserverDebug);
    gameState.challengeOverlayVisible = shouldDrawChallengeOverlay;
    if (shouldDrawChallengeOverlay) {
      const ctx = this.renderer.ctx;
      const layoutWidth = this.camera.viewportWidth || canvas.width;
      const layoutHeight = this.camera.viewportHeight || canvas.height;
      const compactLayout = layoutWidth <= 520;
      const bottomChrome = gameState.hudBottomHeight || (compactLayout ? 118 : 84);
      const challengeY = compactLayout ? Math.max(118, layoutHeight - bottomChrome - 104) : 112;
      this.challengeSystem.draw(ctx, 12, challengeY, {
        // Same convention as the notification overlay: device pixels for the
        // viewport, CSS pixels for layout.
        viewportWidth: canvas.width,
        viewportHeight: canvas.height,
        layoutWidth,
        layoutHeight
      });
    }

    // Draw visual effects (damage numbers, starbursts, hearts) — these are
    // rendered inside `Renderer.drawWorld` under the camera transform.

    const drawEstimate =
      (this.renderer.renderedCount || 0) + (this.world.food?.length || 0) + (this.world.corpses?.length || 0);
    performanceProfiler.updateRenderMetrics(
      drawEstimate,
      this.renderer.renderedCount || 0,
      this.particles?.particles?.length || 0
    );

    // Update FPS calculation from the wall-clock window (never from a single
    // clamped dt, which can spike to thousands of FPS on programmatic frames).
    gameState.fps = this._measuredFps || gameState.fps || 60;

    // Render heatmaps (if active)
    if (this.world.heatmaps?.activeType) {
      this.renderHeatmaps();
    }

    // Render overlays (mini-graphs, notifications, enhanced analytics)
    this.renderOverlays(dt);

    // DEBUG OVERLAY - toggled with 'D' key (set gameState.showDebugOverlay = true)
    if (gameState.showDebugOverlay) {
      this.renderDebugOverlay(canvas);
    }
  }

  /**
   * Render debug overlay showing creature counts, camera state, and render stats
   */
  renderDebugOverlay(canvas) {
    const ctx = canvas.getContext('2d');
    const cam = this.camera;
    const bounds = this.renderer._viewBounds;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform for screen-space drawing
    ctx.font = '12px monospace';
    ctx.textBaseline = 'top';

    // Semi-transparent background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(8, 8, 320, 160);

    const perfStats = this.renderer.performance?.stats || {};
    const totalObjs = perfStats.totalObjects || 0;
    const totalRendered = perfStats.rendered || 0;
    const totalCulled = perfStats.culled || 0;
    const cullPct = totalObjs > 0 ? ((totalCulled / totalObjs) * 100).toFixed(0) : 0;

    ctx.fillStyle = '#0f0';
    let y = 14;
    const line = text => {
      ctx.fillText(text, 14, y);
      y += 14;
    };

    line(`Grid Cull: ${cullPct}% | ${totalRendered} rendered / ${totalObjs} total`);
    line(
      `Creatures: ${this.world.creatures?.length || 0} (R:${this.renderer.renderedCount || 0} C:${this.renderer.culledCount || 0})`
    );
    line(`Food: ${this.world.food?.length || 0} | Corpses: ${this.world.corpses?.length || 0}`);
    line(`Camera: (${cam.x.toFixed(0)}, ${cam.y.toFixed(0)}) zoom=${cam.zoom.toFixed(2)}`);
    line(
      `ViewBounds: (${bounds?.x1?.toFixed(0) || '?'}, ${bounds?.y1?.toFixed(0) || '?'}) to (${bounds?.x2?.toFixed(0) || '?'}, ${bounds?.y2?.toFixed(0) || '?'})`
    );
    line(`Canvas: ${canvas.width}x${canvas.height}`);
    line(`World: ${this.world.width}x${this.world.height}`);
    line(`FPS: ${gameState.fps.toFixed(1)} | gameStarted: ${gameState.gameStarted}`);

    ctx.restore();
  }

  /**
   * Render heatmaps
   */
  renderHeatmaps() {
    const ctx = this.renderer.ctx;
    const canvas = ctx.canvas;
    // Same unit mismatch as the main world transform: the context is already
    // scaled by the pixel ratio, so centring must use CSS dimensions.
    const viewWidth = this.camera.viewportWidth || canvas.width;
    const viewHeight = this.camera.viewportHeight || canvas.height;
    ctx.save();
    ctx.translate(viewWidth / 2, viewHeight / 2);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);
    this.world.heatmaps.draw(ctx, this.camera);
    ctx.restore();
  }

  /**
   * Render UI overlays
   */
  renderOverlays(_dt) {
    const ctx = this.renderer.ctx;
    const hudBottomEl = domCache.get('hudBottom');

    // Calculate bottom offset for mini-graphs
    const now = performance.now();
    if (!Number.isFinite(gameState.hudBottomHeight)) {
      gameState.hudBottomHeight = 0;
    }
    if (hudBottomEl && (now - gameState.hudBottomMeasuredAt > 200 || gameState.hudBottomHeight <= 0)) {
      // Reserve everything from the highest bottom-docked element down. On
      // mobile the stats pill and control strip are positioned independently
      // of #hud-bottom-left, so its height alone let the minimap overlap them.
      const viewportH = window.innerHeight || 0;
      let measuredHeight = hudBottomEl.getBoundingClientRect().height;
      for (const id of ['stats', 'control-strip']) {
        const el = document.getElementById(id);
        if (!el || el.offsetParent === null) continue;
        const rect = el.getBoundingClientRect();
        if (rect.height > 0 && rect.top > viewportH * 0.5) {
          measuredHeight = Math.max(measuredHeight, viewportH - rect.top);
        }
      }
      gameState.hudBottomHeight = Number.isFinite(measuredHeight) ? measuredHeight : 0;
      gameState.hudBottomMeasuredAt = now;
    }
    const hudBottomHeight = gameState.hudBottomHeight || 0;

    // Render mini-graphs
    if (this.miniGraphs) {
      this.miniGraphs.draw(ctx, {
        viewportWidth: this.camera.viewportWidth,
        viewportHeight: this.camera.viewportHeight,
        cameraMoving: this.camera.isMoving,
        bottomOffset: hudBottomHeight
      });
    }

    // Render notifications
    if (this.hasNotifications()) {
      // Cached: this runs on every frame that has a toast on screen.
      const objectiveRail = typeof document !== 'undefined' ? domCache.get('objectiveRail') : null;
      const objectiveRailVisible =
        !!objectiveRail &&
        objectiveRail.textContent.trim().length > 0 &&
        !document.body.classList.contains('home-active');
      // Device pixels here on purpose: NotificationSystem.draw resets to the
      // identity transform and derives its own pixelRatio from
      // viewportWidth / layoutWidth to size text in device space.
      this.notifications.draw(ctx, ctx.canvas.width, ctx.canvas.height, {
        layoutWidth: this.camera.viewportWidth,
        layoutHeight: this.camera.viewportHeight,
        objectiveRailVisible,
        bottomChrome: hudBottomHeight
      });
    }

    // Renderer.drawWorld already draws the world-attached particle system under
    // the camera transform; only draw a separate overlay particle system here.
    if (this.particles && this.particles !== this.world?.particles) {
      this.particles.draw(ctx, this.camera);
    }

    // Update enhanced analytics dashboard (throttled)
    const enhancedAnalytics = getEnhancedAnalyticsModule();
    const analyticsDashboard = enhancedAnalytics?.analyticsDashboard;
    const advancedStatsCalculator = enhancedAnalytics?.advancedStatsCalculator;
    if (analyticsDashboard?.isVisible) {
      const now = performance.now();
      if (now - this.lastDashboardUpdate > 250) {
        const fps = this._measuredFps;
        analyticsDashboard.update(advancedStatsCalculator?.stats || null, this.world, {
          current: { fps: Number.isFinite(fps) && fps > 0 ? fps : null }
        });
        this.lastDashboardUpdate = now;
      }
    }
  }

  getCachedElement(key, resolver) {
    if (this._uiCache.has(key)) {
      const cached = this._uiCache.get(key);
      if (cached && document.contains(cached)) {
        return cached;
      }
    }

    const element = resolver();
    if (element) {
      this._uiCache.set(key, element);
    }
    return element;
  }

  /**
   * Returns true when a throttled subsystem should run for the given frame.
   * Fidelity 1 = every frame, 0.5 = every other frame, 0.25 = every fourth.
   * The old `fidelity >= x || frame % n === 0` form was always true, so no
   * subsystem was ever actually throttled when the device was struggling.
   */
  _fidelityDue(fidelity, frame, divisor = 2) {
    if (fidelity >= 1) return true;
    const step = divisor >= 4 && fidelity < 0.5 ? 4 : 2;
    return frame % step === 0;
  }

  /**
   * Update all subsystems
   * @param {number} dt - Delta time
   */
  updateSubsystems(dt) {
    // Achievement system is event-driven; no per-frame update needed.
    const fidelity = this.simulationFidelity;
    // Parity gates must advance with every updateSubsystems call, not with
    // rendered rAF frames. `frameCount` can stick on one parity when the loop
    // is driven synchronously (advanceTime smoke stepping) or when rAF is
    // starved, which silently froze scenario/goal snapshots under throttling.
    this._subsystemFrame = ((this._subsystemFrame || 0) + 1) >>> 0;
    const frame = this._subsystemFrame;
    // A large single step (synthetic advance) must never be swallowed by a
    // parity gate: otherwise low-fidelity sessions can starve the UI systems
    // of their accumulated dt indefinitely.
    const coarseStep = dt >= 0.25;

    // Update audio system (skip every other frame when FPS is struggling)
    if (this.audio && (this._fidelityDue(fidelity, frame, 2) || coarseStep)) {
      this.audio.update(dt, this.world);
    }

    // Update particles
    if (this.particles) {
      this.syncParticleBudget();
      this.particles.update(dt);
    }

    // Update notifications
    if (this.hasNotifications()) {
      this.notifications.update(dt);
    }

    // Periodic replay snapshots and insight generation feed their panels.
    if (this.replaySystem?.update) {
      this.replaySystem.update(this.world, dt);
    }
    if (this.insightsEngine?.update) {
      this.insightsEngine.update(this.world, dt);
    }

    // Update heatmaps (apply decay) — expensive at scale, drop first under load
    if (this.heatmaps && fidelity >= 0.5) {
      this.heatmaps.update(dt);
    }

    // Activity/energy maps have no per-event source, so sample the population
    // at 1Hz while one of them is active.
    if (this.heatmaps && (this.heatmaps.activeType === 'activity' || this.heatmaps.activeType === 'energy')) {
      this._heatmapSampleTimer = (this._heatmapSampleTimer || 0) + dt;
      if (this._heatmapSampleTimer >= 1) {
        this._heatmapSampleTimer = 0;
        const wantEnergy = this.heatmaps.activeType === 'energy';
        const list = this.world?.creatures || [];
        for (const c of list) {
          if (!c || c.alive === false || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
          if (wantEnergy) {
            this.heatmaps.recordEnergy(c.x, c.y, Number(c.energy) || 0);
          } else {
            const speed = Math.hypot(Number(c.vx) || 0, Number(c.vy) || 0);
            if (speed > 1) this.heatmaps.recordActivity(c.x, c.y, Math.min(speed / 40, 0.5));
          }
        }
      }
    }

    // Sample the mini-graph overlay (it self-throttles to 1Hz). Without this
    // the panels drew empty: population/traits/diversity never got a second
    // data point and the energy histogram stayed all-zero.
    if (this.miniGraphs && (this._fidelityDue(fidelity, frame, 2) || coarseStep)) {
      this.miniGraphs.update(this.world, dt);
    }

    // Update session goals tracking
    // Authored expedition progress has its own evaluator. Do not regenerate
    // procedural sandbox micro-goals or celebrate them over an expedition.
    if (
      this.sessionGoals &&
      !this.playableScenarios?.activeRun &&
      (this._fidelityDue(fidelity, frame, 2) || coarseStep)
    ) {
      this.sessionGoals.update(this.world, dt);
    }

    if (this.playableScenarios && (this._fidelityDue(fidelity, frame, 2) || coarseStep)) {
      this.playableScenarios.update(dt);
    }

    if (this.upgradeController && (this._fidelityDue(fidelity, frame, 4) || coarseStep)) {
      this.upgradeController.update(dt);
    }

    if (this.gameDirector && (this._fidelityDue(fidelity, frame, 4) || coarseStep)) {
      this.gameDirector.update(dt);
    }

    // Throttled milestone checks (every 2s)
    if (this.hasNotifications()) {
      this._milestoneTimer = (this._milestoneTimer || 0) + dt;
      if (this._milestoneTimer >= 2) {
        this.notifications.checkMilestones(this.world);
        this._milestoneTimer = 0;
      }
    }

    // Update eco-health
    if (this.ecoHealth) {
      this.lastEcoHealthUpdate += dt;
      if (this.lastEcoHealthUpdate >= 0.5) {
        // Pass the real elapsed time: without it update() assumed 0.016s per
        // call, so the panel sat at "0 · Good · Analyzing…" for ~30 seconds.
        this.ecoHealth.update(this.world, this.lastEcoHealthUpdate);
        this.lastEcoHealthUpdate = 0;
      }
    }

    // Update gene editor
    if (this.geneEditor && this.geneEditor.isActive) {
      this.geneEditor.update(dt);
    }

    // Update debug console
    if (this.debugConsole && this.debugConsole.isActive) {
      this.debugConsole.update(dt);
    }

    // Update save system (auto-save)
    if (this.saveSystem) {
      this.saveSystem.autoSave(this.world, this.camera, this.analytics, this.lineageTracker, dt);
    }
  }

  /**
   * Update UI elements (throttled)
   */
  updateUI(_dt) {
    this.frameCount++;
    this.statsUpdateCounter++;
    this.chartUpdateCounter++;

    // STABILITY: Ensure pause button state is always synchronized
    // This catches any edge cases where pause state changes without UI update
    if (gameState.paused !== this._lastPausedState) {
      this._lastPausedState = gameState.paused;
      if (this.uiController?.updatePauseButton) {
        this.uiController.updatePauseButton();
      }
    }

    // Update stats UI every 5 frames (~12Hz)
    if (this.statsUpdateCounter >= 5) {
      this.updateStatsUI();
      this.statsUpdateCounter = 0;
    }

    // Update charts every 30 frames (~0.5Hz)
    if (this.chartUpdateCounter >= 30) {
      this.updateCharts();
      this.updateAdvancedAnalytics();
      this.updateEcoHealthUI();
      this.updateScenarioStatus();
      this.chartUpdateCounter = 0;
    }

    // Update performance metrics every 10 frames
    if (this.frameCount % 10 === 0) {
      this.uiController.updatePerformanceMetrics(
        this.renderer.renderedCount,
        this.renderer.culledCount,
        (this.renderer.renderedCount || 0) + (this.world.food?.length || 0)
      );

      const devFpsEl = domCache.get('devFps');
      if (devFpsEl && this.devTools?.fpsOverlay) {
        const stats = performanceProfiler.getStats();
        devFpsEl.textContent = `FPS ${stats.current.fps.toFixed(0)} · ${stats.current.frameTime.toFixed(1)}ms`;
      }
    }
  }

  /**
   * Nearest live predator threatening the focused creature, if any.
   * Throttled to 2Hz and O(n) over a single radius scan — cheap enough to
   * run for one creature per UI tick in both runtimes (proxy snapshots
   * carry predator genes + positions). Returns {id, name} or null.
   */
  _threatToSelected(focusCreature) {
    const now = performance.now();
    const cached = this._threatCache;
    if (cached && now - cached.at < 500 && cached.id === focusCreature?.id) return cached.result;
    let result = null;
    // `world.t` is the simulation clock on both World and SimulationProxy;
    // the old `world.time`/`world.simTime` never existed, so this gate was
    // permanently 0 and threat detection could never fire.
    const worldTime = Number(this.world?.t ?? this.world?.time ?? this.world?.simTime ?? 0);
    // Opener herds sit inside 230px of a predator on frame 0 — that is habitat
    // pressure, not a hunt. Wait for the sim to settle, then require a real
    // hunt goal or a locked prey id inside a tighter radius.
    if (
      worldTime >= 8 &&
      focusCreature?.alive &&
      !focusCreature.genes?.predator &&
      Number.isFinite(focusCreature.x) &&
      Number.isFinite(focusCreature.y)
    ) {
      const list = this.world.creatures || [];
      const R2 = 140 * 140;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (!c || c.id === focusCreature.id || c.alive === false) continue;
        if (!c.genes?.predator) continue;
        const dx = c.x - focusCreature.x;
        const dy = c.y - focusCreature.y;
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) continue;
        if (dx * dx + dy * dy > R2) continue;
        const goal = String(c.goal?.current || c.currentGoal || c.state || '').toLowerCase();
        const hunting =
          goal.includes('hunt') ||
          c.targetId === focusCreature.id ||
          c.preyId === focusCreature.id ||
          c.huntTargetId === focusCreature.id;
        if (!hunting) continue;
        result = { id: c.id, name: c.name || null };
        break;
      }
    }
    this._threatCache = { at: now, id: focusCreature?.id ?? null, result };
    return result;
  }

  /**
   * Update stats UI
   * OPTIMIZED: Uses static imports instead of dynamic import() to avoid latency spikes
   */
  updateStatsUI() {
    const statsEl = domCache.get('stats');
    const selectedInfoEl = domCache.get('selectedInfo');
    const interactionHintEl = domCache.get('interactionHint');
    const focusId = gameState.pinnedId ?? gameState.selectedId ?? null;
    const focusCreature = focusId ? this.world.getAnyCreatureById(focusId) : null;
    const threat = this._threatToSelected(focusCreature);
    if (threat && focusCreature && this._lastThreatId !== focusCreature.id) {
      const nowThreat = performance.now();
      if (this.hasNotifications?.() && nowThreat - (this.curiosityState.lastThreatToastAt || 0) > 30000) {
        const label = focusCreature.name || `Creature #${focusCreature.id}`;
        this.notifications.show(`${label} is being hunted!`, 'warning', 2600);
        this.curiosityState.lastThreatToastAt = nowThreat;
      }
      this._lastThreatId = focusCreature.id;
    } else if (!threat) {
      this._lastThreatId = null;
    }
    const statsSignature = [
      this.world.creatures.length,
      this.world.food.length,
      Math.round(gameState.fps || 0),
      gameState.fastForward,
      gameState.paused ? 1 : 0,
      this.uiController?.tools?.mode || '',
      Math.round(this.uiController?.tools?.brushSize || 0),
      this.renderer.enableVision ? 1 : 0,
      this.renderer.enableClustering ? 1 : 0,
      gameState.godModeActive ? 1 : 0,
      gameState.godModeTool || '',
      Math.round(this.world.timeOfDay || 0)
    ].join('|');
    const selectedSignature = focusCreature
      ? [
          focusCreature.id,
          focusCreature.alive ? 1 : 0,
          threat ? threat.id : '',
          focusCreature.lifeStage || '',
          focusCreature.age?.toFixed?.(1) ?? 0,
          focusCreature.energy?.toFixed?.(1) ?? 0,
          focusCreature.needs?.hunger?.toFixed?.(0) ?? 0,
          focusCreature.needs?.stress?.toFixed?.(0) ?? 0,
          focusCreature.goal?.current || focusCreature.currentGoal || '',
          focusCreature.health?.toFixed?.(0) ?? 0,
          focusCreature.maxHealth?.toFixed?.(0) ?? 0,
          focusCreature.x?.toFixed?.(1) ?? 0,
          focusCreature.y?.toFixed?.(1) ?? 0,
          focusCreature.currentBiomeType || this.world.getBiomeAt?.(focusCreature.x, focusCreature.y)?.type || '',
          focusCreature.memory?.focus?.tag || '',
          focusCreature.memory?.locations?.length || 0,
          focusCreature.memory?.locations?.[0]?.strength?.toFixed?.(2) ?? '',
          gameState.showQuirks ? 1 : 0,
          (focusCreature.quirks || []).join(','),
          gameState.inspectorVisible ? 'inspector' : 'field'
        ].join('|')
      : `none|${gameState.showQuirks ? 1 : 0}|${gameState.inspectorVisible ? 'inspector' : 'field'}`;
    if (statsEl && statsSignature !== this._statsUiSignature) {
      renderStats(statsEl, this.world, gameState.fps, {
        fastForward: gameState.fastForward,
        paused: gameState.paused,
        tool: this.uiController?.tools?.mode,
        brushSize: this.uiController?.tools?.brushSize,
        visionEnabled: this.renderer.enableVision,
        clusteringEnabled: this.renderer.enableClustering,
        timeOfDay: this.world.timeOfDay,
        godModeActive: gameState.godModeActive,
        godModeTool: gameState.godModeTool
      });
      this._statsUiSignature = statsSignature;
    }

    if (selectedInfoEl && selectedSignature !== this._selectedInfoSignature) {
      const rendered = renderSelectedInfo(selectedInfoEl, focusCreature, {
        world: this.world,
        lineageTracker: this.world.lineageTracker,
        inspectorOpen: gameState.inspectorVisible,
        threat: threat ? threat.id : null,
        onDismiss: () => this.dismissSelectedCreature()
      });
      if (rendered !== false) this._selectedInfoSignature = selectedSignature;
    }

    const inspectorSignature = [
      gameState.inspectorVisible ? 1 : 0,
      gameState.pinnedId ?? '',
      gameState.lineageRootId ?? '',
      selectedSignature,
      this.lineageTracker?.events?.length ?? 0
    ].join('|');
    if (gameState.inspectorVisible && inspectorSignature !== this._inspectorSignature) {
      this.renderInspectorPanel(focusCreature);
      this._inspectorSignature = inspectorSignature;
    }

    if (interactionHintEl) {
      this.updateCuriosityPrompt();
      const refreshedHintSignature = [
        this.uiController?.tools?.mode || '',
        gameState.godModeActive ? gameState.godModeTool : '',
        gameState.selectedPropType || '',
        focusId ? 1 : 0,
        gameState.curiosityPrompt?.id || '',
        gameState.curiosityPrompt?.message || '',
        gameState.curiosityPrompt?.durationMs || 4500,
        Math.floor(performance.now() / 500)
      ].join('|');
      if (refreshedHintSignature !== this._interactionHintSignature) {
        renderInteractionHint(interactionHintEl, {
          tool: this.uiController?.tools?.mode,
          propType: gameState.selectedPropType,
          hasSelection: !!focusId,
          godMode: gameState.godModeActive,
          godTool: gameState.godModeTool,
          customMessage: gameState.curiosityPrompt?.message || null,
          customId: gameState.curiosityPrompt?.id || null,
          hintDurationMs: gameState.curiosityPrompt?.durationMs || 4500
        });
        this._interactionHintSignature = refreshedHintSignature;
      }
    }

    if (this.uiController?.updateWatchModeUI) {
      this.uiController.updateWatchModeUI();
    }
  }

  dismissSelectedCreature() {
    gameState.clearSelection();
    gameState.selectionPulseUntil = null;
    gameState.watchModeFollow = false;
    this.camera.followMode = 'free';
    this.camera.followTarget = null;
    this.uiController?.setInspectorVisibility?.(false, false);
    // Close immediately; do not wait for the next throttled HUD tick.
    const selectedInfo = domCache.get('selectedInfo');
    if (selectedInfo) renderSelectedInfo(selectedInfo, null);
    this._selectedInfoSignature = '';
    this._inspectorSignature = '';
  }

  renderInspectorPanel(focusCreature) {
    const focusId = focusCreature?.id ?? null;
    const lineageRootId = gameState.lineageRootId ?? null;
    const rootId =
      lineageRootId ||
      (focusCreature && this.lineageTracker?.getRoot
        ? this.lineageTracker.getRoot(this.world, focusCreature.id)
        : null);
    const events = Array.isArray(this.lineageTracker?.events) ? this.lineageTracker.events : [];
    const activity =
      focusCreature && rootId
        ? events
            .filter(event => event.rootId === rootId || event.creatureId === focusCreature.id)
            .slice(0, 4)
            .map(event => ({
              time: Number(event.time ?? this.world?.t ?? 0),
              message: event.title || event.message || 'Activity recorded'
            }))
        : [];
    const ancestors =
      focusCreature && this.world?.getAncestors
        ? this.world
            .getAncestors(focusCreature.id, 8)
            .map(entry => entry.creature ?? entry)
            .filter(Boolean)
        : [];

    const inspectId = id => {
      const creature = this.world?.getAnyCreatureById?.(id);
      if (!creature) return;
      gameState.selectCreature(creature.id);
      this.playableScenarios?.recordGuidedStep('observe');
      gameState.setInspectorVisible(true);
      this.camera?.focusOn?.(creature.x, creature.y);
      this.uiController?.updateInspectorVisibility?.();
      this._selectedInfoSignature = '';
      this._inspectorSignature = '';
    };

    renderInspector(
      {
        creature: focusCreature,
        stats: focusCreature?.stats ?? null,
        world: this.world,
        badges: focusCreature ? getBadges(focusCreature) : [],
        activity,
        pinned: !!(focusId && gameState.pinnedId === focusId),
        isRoot: !!(focusId && lineageRootId === focusId),
        lineageRootId,
        lineage: this.buildInspectorLineage(lineageRootId),
        ancestors,
        lineageStories: this.lineageTracker?.getStories?.() ?? [],
        lineageLeaders: this.buildLineageLeaders()
      },
      {
        onMinimize: () => document.getElementById('inspector')?.classList.toggle('minimized'),
        onTogglePin: () => {
          gameState.togglePin();
          this._inspectorSignature = '';
        },
        onSetRoot: () => {
          if (!focusId) return;
          gameState.setLineageRoot(focusId);
          this._inspectorSignature = '';
        },
        onSetRootId: id => {
          gameState.setLineageRoot(id);
          this._inspectorSignature = '';
        },
        onInspectId: inspectId,
        onFocusParent: inspectId
      }
    );
  }

  buildInspectorLineage(rootId) {
    if (!rootId || !this.world?.buildLineageOverview) return null;
    const overview = this.world.buildLineageOverview(rootId, 4);
    const levels = new Map();

    for (const entry of overview?.descendants ?? []) {
      const depth = entry.depth ?? 0;
      if (!levels.has(depth)) {
        levels.set(depth, { depth, alive: 0, total: 0, sample: [] });
      }
      const level = levels.get(depth);
      level.total += 1;
      if (entry.alive) level.alive += 1;
      if (level.sample.length < 4) level.sample.push(entry.creature?.id ?? null);
    }

    return {
      totalDesc: overview?.totalDescendants ?? 0,
      aliveDesc: overview?.livingDescendants ?? 0,
      levels: [...levels.values()].sort((a, b) => a.depth - b.depth)
    };
  }

  buildLineageLeaders() {
    if (!this.world?.creatures?.length || !this.lineageTracker?.getRoot) return [];
    const counts = new Map();
    for (const creature of this.world.creatures) {
      const rootId = this.lineageTracker.getRoot(this.world, creature.id);
      const entry = counts.get(rootId) || { rootId, alive: 0, total: 0 };
      entry.total += 1;
      if (creature.alive !== false) entry.alive += 1;
      counts.set(rootId, entry);
    }

    return [...counts.values()]
      .sort((a, b) => b.alive - a.alive || b.total - a.total)
      .slice(0, 4)
      .map(entry => ({
        ...entry,
        name: this.lineageTracker.ensureName?.(entry.rootId) || `#${entry.rootId}`,
        peak: entry.total,
        delta: 0
      }));
  }

  updateCuriosityPrompt() {
    const worldTime = this.world?.t ?? 0;
    const activePrompt = gameState.curiosityPrompt;
    if (activePrompt && activePrompt.expiresAt && worldTime > activePrompt.expiresAt) {
      gameState.curiosityPrompt = null;
    }
    if (gameState.curiosityPrompt || worldTime < this.curiosityState.nextPromptAt) return;

    const prompts = [
      {
        id: 'drop-high',
        message: 'Try dropping one from high up.',
        condition: () => this.curiosityState.throwCount === 0 && worldTime > 8
      },
      {
        id: 'stack-three',
        message: 'Can you stack three?',
        condition: () => (this.world?.creatures?.length ?? 0) >= 3 && worldTime > 18
      },
      {
        id: 'try-props',
        message: 'Try a spring pad or wind fan.',
        condition: () => this.curiosityState.propCount === 0 && worldTime > 12
      }
    ];

    for (const prompt of prompts) {
      if (gameState.curiosityPromptHistory.has(prompt.id)) continue;
      if (gameState.curiosityPromptDismissed.has(prompt.id)) continue;
      if (!prompt.condition()) continue;
      gameState.curiosityPrompt = {
        id: prompt.id,
        message: prompt.message,
        durationMs: 6500,
        expiresAt: worldTime + 8
      };
      gameState.curiosityPromptHistory.add(prompt.id);
      this.curiosityState.lastPromptAt = worldTime;
      this.curiosityState.nextPromptAt = worldTime + 18;
      break;
    }
  }

  /**
   * Lazily resolve the analytics chart canvases into a context map.
   * `world.chartCtx` never existed, so every chart silently no-op'd.
   */
  getChartContexts() {
    if (this._chartContexts) return this._chartContexts;
    const ids = {
      pop: 'chart-pop',
      speed: 'chart-speed',
      metabolism: 'chart-metabolism',
      variance: 'chart-variance',
      ratio: 'chart-ratio',
      predators: 'chart-predators',
      health: 'chart-health'
    };
    const map = {};
    for (const [key, id] of Object.entries(ids)) {
      const canvas = document.getElementById(id);
      map[key] = canvas ? canvas.getContext('2d') : null;
    }
    this._chartContexts = map;
    return map;
  }

  /**
   * Update analytics charts
   * OPTIMIZED: Uses static import instead of dynamic import()
   */
  updateCharts() {
    if (!gameState.inspectorVisible) return;

    // Check if Evolution Analytics section is visible (the element is
    // `#analytics-panel` inside `#inspector`; the old `#inspector-panel`
    // selector never matched).
    const analyticsSection = this.getCachedElement('analyticsSection', () =>
      document.getElementById('analytics-panel')
    );
    if (!analyticsSection || analyticsSection.offsetParent === null) return;

    const data = this.analytics.getData();
    if (data.version === gameState.analyticsVersion) return;

    gameState.analyticsVersion = data.version;
    renderAnalyticsCharts(this.getChartContexts(), data);
  }

  /**
   * Update advanced analytics (expensive, so very throttled)
   */
  updateAdvancedAnalytics() {
    const now = performance.now();

    if (now - (this.lastAdvancedAnalyticsUpdate || 0) < 5000) {
      return;
    }
    this.lastAdvancedAnalyticsUpdate = now;

    // Update phylogeny if panel is visible. Gate on the inspector/analytics
    // section itself — `#phylogeny-list` has no `.panel-body` ancestor, so the
    // previous check was always false and the list stayed on "Computing...".
    const phylogenyList = this.getCachedElement('phylogeny-list', () => document.getElementById('phylogeny-list'));
    if (phylogenyList && this.analytics) {
      const analyticsSection = this.getCachedElement('analyticsSection', () =>
        document.getElementById('analytics-panel')
      );
      const isVisible = !!gameState.inspectorVisible && !!analyticsSection && analyticsSection.offsetParent !== null;

      if (isVisible) {
        const phylogeny = this.analytics.buildPhylogeny(this.world);
        if (phylogeny && phylogeny.length > 0) {
          let html = '<div class="phylogeny-roots">';
          for (const root of phylogeny.slice(0, 5)) {
            html += `<div class="phylogeny-item">
              <span class="phylogeny-name">${escapeHtml(root.name)}</span>
              <span class="phylogeny-stats">${root.alive}/${root.total} (${root.depth} gen)</span>
            </div>`;
          }
          html += '</div>';
          phylogenyList.innerHTML = html;
        } else {
          phylogenyList.innerHTML = '<span class="muted tiny">No lineage data yet</span>';
        }
      } else {
        phylogenyList.innerHTML = '<span class="muted tiny loading-text">Computing...</span>';
      }
    }

    // Update species groups
    const speciesList = this.getCachedElement('species-list', () => document.getElementById('species-list'));
    if (speciesList && this.analytics.speciesGroups) {
      if (this.analytics.speciesGroups.length > 0) {
        let html = '<div class="species-groups">';
        for (let i = 0; i < Math.min(5, this.analytics.speciesGroups.length); i++) {
          const group = this.analytics.speciesGroups[i];
          const diet = geneValue(group.avgGenes, 'diet', 0);
          const icon = diet > 0.7 ? '🦁' : diet > 0.3 ? '🦡' : '🦌';
          html += `<div class="species-item">
            <span class="species-icon">${renderIcon(icon, { className: 'species-glyph' })}</span>
            <span class="species-size">${group.members} individuals</span>
          </div>`;
        }
        html += '</div>';
        speciesList.innerHTML = html;
      } else {
        speciesList.innerHTML = '<span class="muted tiny loading-text">Analyzing genetic diversity...</span>';
      }
    }
  }

  /**
   * Update ecosystem health UI
   */
  updateEcoHealthUI() {
    // `world.ecoHealth` is never assigned; the instance lives on the loop.
    const ecoHealth = this.ecoHealth || this.world.ecoHealth;
    if (!ecoHealth?.visible) return;

    const metrics = ecoHealth.metrics;
    const status = ecoHealth.getHealthStatus();
    const recommendations = ecoHealth.getRecommendations(this.world);

    // Update overall score
    const overallScore = this.getCachedElement('health-overall-score', () =>
      document.getElementById('health-overall-score')
    );
    if (overallScore) overallScore.textContent = Math.round(metrics.overall);

    const statusIcon = this.getCachedElement('health-status-icon', () => document.getElementById('health-status-icon'));
    if (statusIcon) {
      statusIcon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${status.symbol}"/></svg>`;
      statusIcon.style.color = status.color;
    }

    const statusLabel = this.getCachedElement('health-status-label', () =>
      document.getElementById('health-status-label')
    );
    if (statusLabel) statusLabel.textContent = status.label;

    const scoreCircle = this.getCachedElement('health-score-circle', () =>
      document.querySelector('.health-score-circle')
    );
    if (scoreCircle) {
      scoreCircle.style.background = `linear-gradient(135deg, ${status.color} 0%, ${status.color}CC 100%)`;
    }

    // Update metric bars
    const biodiversityValue = this.getCachedElement('health-biodiversity-value', () =>
      document.getElementById('health-biodiversity-value')
    );
    if (biodiversityValue) biodiversityValue.textContent = Math.round(metrics.biodiversity);

    const biodiversityFill = this.getCachedElement('health-biodiversity-fill', () =>
      document.getElementById('health-biodiversity-fill')
    );
    if (biodiversityFill) biodiversityFill.style.width = `${metrics.biodiversity}%`;

    const stabilityValue = this.getCachedElement('health-stability-value', () =>
      document.getElementById('health-stability-value')
    );
    if (stabilityValue) stabilityValue.textContent = Math.round(metrics.stability);

    const stabilityFill = this.getCachedElement('health-stability-fill', () =>
      document.getElementById('health-stability-fill')
    );
    if (stabilityFill) stabilityFill.style.width = `${metrics.stability}%`;

    const sustainabilityValue = this.getCachedElement('health-sustainability-value', () =>
      document.getElementById('health-sustainability-value')
    );
    if (sustainabilityValue) sustainabilityValue.textContent = Math.round(metrics.sustainability);

    const sustainabilityFill = this.getCachedElement('health-sustainability-fill', () =>
      document.getElementById('health-sustainability-fill')
    );
    if (sustainabilityFill) sustainabilityFill.style.width = `${metrics.sustainability}%`;

    // Update recommendations
    const recList = this.getCachedElement('health-recommendations-list', () =>
      document.getElementById('health-recommendations-list')
    );
    if (recList) {
      recList.innerHTML = recommendations.map(r => `<div>${escapeHtml(r)}</div>`).join('');
    }
  }

  /**
   * Update scenario status
   */
  updateScenarioStatus() {
    const scenarioStatus = this.getCachedElement('scenario-status', () => document.getElementById('scenario-status'));
    if (!scenarioStatus) return;

    const pending = typeof this.world.getPendingDisasters === 'function' ? this.world.getPendingDisasters() : [];
    const active = this.world.getActiveDisaster();

    if (active) {
      const remaining = Math.max(0, active.timeRemaining ?? 0);
      const mode = active.manual ? 'scenario' : 'random';
      const intensity = (active.intensity ?? 1).toFixed(1);
      scenarioStatus.textContent = `${active.name} (${mode}) · ${remaining.toFixed(1)}s left · ${intensity}× intensity`;
    } else {
      if (pending.length) {
        const next = pending[0];
        scenarioStatus.textContent = `Next: ${next.name} in ${next.startsIn.toFixed(1)}s`;
      } else {
        scenarioStatus.textContent = 'No active disaster.';
      }
    }

    // Update queue display
    const version =
      typeof this.world.getPendingDisastersVersion === 'function' ? this.world.getPendingDisastersVersion() : 0;
    const now = performance.now();
    const shouldRefresh = gameState.scenarioPanelVisible && now - gameState.lastScenarioQueueRender > 250;

    if (version !== gameState.scenarioQueueVersion || shouldRefresh) {
      this.renderScenarioQueue(pending);
      gameState.scenarioQueueVersion = version;
      gameState.lastScenarioQueueRender = now;
    }
  }

  /**
   * Render scenario queue
   */
  renderScenarioQueue(pending = null) {
    const scenarioQueueList = this.getCachedElement('scenario-queue', () => document.getElementById('scenario-queue'));
    if (!scenarioQueueList) return;

    const items =
      pending ?? (typeof this.world.getPendingDisasters === 'function' ? this.world.getPendingDisasters() : []);

    if (!items.length) {
      scenarioQueueList.innerHTML = '<div class="scenario-queue-empty muted">No queued scenarios.</div>';
      return;
    }

    const html = items
      .map(item => {
        const durationLabel = item.duration ? `${Math.round(item.duration)}s` : '—';
        const intensityLabel = (item.intensity ?? 1).toFixed(1);
        const waitLabel = item.waitForClear ? 'wait' : 'overlap';
        return `
        <div class="scenario-queue-item">
          <div class="scenario-queue-item-header">
            <span class="scenario-queue-name">${escapeHtml(item.name)}</span>
            <span class="scenario-queue-start">${item.startsIn.toFixed(1)}s</span>
          </div>
          <div class="scenario-queue-meta">
            <span>dur ${durationLabel}</span>
            <span>int ${intensityLabel}×</span>
            <span>${waitLabel}</span>
          </div>
          <button class="scenario-queue-remove" data-queue-id="${escapeHtml(item.id)}" title="Remove">✕</button>
        </div>
      `;
      })
      .join('');
    scenarioQueueList.innerHTML = html;
  }

  /**
   * Perform a single step (for debugging)
   */
  stepOnce() {
    gameState.paused = true;
    this.step(this.fixedDt);
  }

  /**
   * Emit weather particles based on current weather state
   * Particles are emitted in camera viewport area for visual effect
   */
  _emitWeatherParticles(dt) {
    if (!this.particles || !this.world?.environment) return;
    // Reduced motion: weather is decorative, so skip emitting it entirely.
    if (isReducedMotion()) return;
    // Mobile disables the weather overlay (renderer-features); emitting the
    // particles anyway still cost update/draw time on phones.
    if (this.renderer?.isMobile) return;

    const env = this.world.environment;
    const weatherType = env.weatherType;
    const intensity = env.weatherIntensity;

    if (!weatherType || intensity <= 0.05) return;

    this._weatherParticleTimer += dt;
    if (this._weatherParticleTimer < this._weatherParticleInterval) return;
    this._weatherParticleTimer = 0;

    const cam = this.camera;
    const viewW = cam.viewportWidth || 800;
    const viewH = cam.viewportHeight || 600;
    const centerX = cam.x;
    const centerY = cam.y;

    const halfW = viewW / (2 * cam.zoom);
    const halfH = viewH / (2 * cam.zoom);

    const emitX = centerX + (Math.random() - 0.5) * halfW * 0.8;
    const emitY = centerY + (Math.random() - 0.5) * halfH * 0.8;

    if (weatherType === 'rain' || weatherType === 'storm') {
      const particleIntensity = intensity * (weatherType === 'storm' ? 1.3 : 1.0);
      this.particles.emit(emitX, emitY, 'weather_rain', { intensity: particleIntensity });
      if (weatherType === 'storm' && intensity > 0.4) {
        this.particles.emitStormDebris(emitX, emitY, intensity);
      }
      // Weather audio
      if (this.audio && Math.random() < 0.05) {
        this.audio.playWeatherSound('rain', intensity);
      }
    } else if (weatherType === 'snow') {
      this.particles.emit(emitX, emitY, 'weather_snow', { intensity });
      if (this.audio && Math.random() < 0.03) {
        this.audio.playWeatherSound('snow', intensity);
      }
    } else if (weatherType === 'wind') {
      this.particles.emit(emitX, emitY, 'weather_wind', { intensity });
      if (this.audio && Math.random() < 0.04) {
        this.audio.playWeatherSound('wind', intensity);
      }
    } else if (weatherType === 'aurora') {
      // Aurora is handled via screen effect in renderer, not particles
    }
  }

  // Legacy hooks retained for smoke/debug callers; canvas undo/redo lives in ToolController.
  undoGodMode() {
    return this.tools?.undo?.() ?? false;
  }

  redoGodMode() {
    return this.tools?.redo?.() ?? false;
  }
}
