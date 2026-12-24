/**
 * Main Entry Point - Simplified initialization using modular architecture
 * This replaces the massive 2000+ line main.js with clean, focused modules
 */
import { World, Creature, makeGenes, BiomeGenerator } from './core/index.js';
import { Renderer, ParticleSystem, HeatmapSystem, MiniGraphs } from './render/index.js';
import { SimulationProxy } from './simulation-proxy.js';
import SimulationWorker from './worker-simulation.js?worker';
import { installFieldStation } from './field-station.js';
import './creature-features.js'; // Load feature extensions
import { renderIcon } from './icon-glyphs.js';
import { Camera } from './camera.js';
import { AnalyticsTracker } from './analytics.js';
import { LineageTracker } from './lineage-tracker.js';
import { SaveSystem } from './save-system.js';
import { NotificationSystem } from './notification-system.js';
import { EcosystemHealth } from './ecosystem-health.js';
import { AudioSystem } from './audio-system.js';
import { TutorialSystem } from './tutorial-system.js';
import { AchievementSystem } from './achievement-system.js';
import { GameplayModes } from './gameplay-modes.js';
import { SessionGoals } from './session-goals.js';
import { PlayableScenarios } from './playable-scenarios.js';
import { MobileSupport } from './mobile-support.js';
import { AutoDirector } from './auto-director.js';
import { MomentsSystem } from './moments-system.js';
import { ControlStripController } from './control-strip.js';
import { encodeSeed, getSeedFromUrl, setSeedInUrl } from './seed-utils.js';
import { touchOnboarding } from './touch-onboarding.js';
import {
  resolveReducedMotionPreference,
  setReducedMotion,
  isReducedMotion,
  REDUCED_MOTION_STORAGE_KEY
} from './accessibility-prefs.js';
import { buildAccessibilitySummary } from './accessibility-summary.js';
import { buildBrowserProfileSnapshot } from './player-profile.js';

// Import new modular systems (via barrels where available)
import { domCache, InputManager, UIController, GameLoop, ToolController } from './ui/index.js';
import { gameState } from './game-state.js';
import { errorHandler } from './error-handler.js';
import { eventSystem, GameEvents } from './event-system.js';
import { configManager } from './config-manager.js';
import { performanceProfiler, initializePerformanceMonitor } from './performance-profiler.js';
import { diseaseSystem } from './disease-system.js';
import { assetLoader } from './asset-loader.js';
import { prewarmCreatureSprites } from './creature-presentation.js';
import { setWorldSeed } from './utils.js';

// Import newly added systems
import { seasonalEventsSystem } from './seasonal-events.js';
import { advancedAI } from './advanced-predator-prey-ai.js';
import { godPowers } from './god-powers.js';
import { UnlockableAchievements } from './unlockable-achievements.js';
import { FamilyBondsSystem } from './family-bonds.js';
import { MemoryLearningSystem } from './memory-learning.js';
import { ChallengeSystem } from './challenge-system.js';
import { ReplaySystem } from './replay-system.js';
import { InsightsEngine } from './insights-engine.js';
import { setupDevExports } from './dev-exports.js';
import {
  getDevToolsConfig,
  createDevFpsOverlay,
  getRuntimeProfile,
  getStartupSeedForRuntime
} from './bootstrap-config.js';
import { renderResolution } from './render-resolution.js';
import { openingHold } from './opening-hold.js';
import {
  ensureScenarioEditor,
  ensureCampaignSystem,
  ensureGeneEditor,
  createDebugConsoleProxy,
  ensureUpgradeController,
  geneEditorInstance,
  campaignSystemInstance
} from './bootstrap-lazy-loaders.js';
// UpgradeController is lazy-loaded via ensureUpgradeController()
import {
  GameDirector,
  GodToolSystem,
  ObjectiveSystem,
  ProgressionSystem,
  ScenarioRegistry,
  StoryDirector
} from './game/index.js';
import { buildRuntimeSaveMetadata, formatSavePreview, restoreRuntimeSaveMetadata } from './runtime-save-metadata.js';

// Local helper to validate notification subsystem shape
function isNotificationSystem(candidate) {
  return (
    !!candidate &&
    typeof candidate.show === 'function' &&
    typeof candidate.update === 'function' &&
    typeof candidate.draw === 'function'
  );
}

import { getRuntimeModePreference, readStoredRuntimeMode, writeStoredRuntimeMode } from './bootstrap-runtime.js';

// Preload sprite assets
console.debug('🎨 Loading sprite assets...');
assetLoader
  .loadManifest('./assets/sprites/sprite-manifest.json', { optional: true })
  .then(manifest => {
    if (!manifest) {
      assetLoader.loadSVG('creature_herbivore', './assets/creature_herbivore.svg');
      assetLoader.loadSVG('creature_predator', './assets/creature_predator.svg');
      assetLoader.loadSVG('creature_omnivore', './assets/creature_omnivore.svg');
      assetLoader.loadSVG('creature_baby', './assets/creature_baby.svg');
      assetLoader.loadSVG('creature_elder', './assets/creature_elder.svg');
      assetLoader.loadSVG('creature_alpha', './assets/creature_alpha.svg');
      assetLoader.loadSVG('creature_aquatic', './assets/creature_aquatic.svg');
    }
    return assetLoader.loadAll();
  })
  .then(() => {
    console.debug('✅ Sprite assets loaded successfully');
    // Defer prewarming off the first paint; decoding ~100 tinted sheets during
    // startup creates avoidable long tasks.
    scheduleIdle(() => prewarmCreatureSprites());
  })
  .catch(error => {
    console.warn('⚠️ Some sprite assets failed to load, falling back to shapes:', error);
  });

function scheduleIdle(callback) {
  if (typeof callback !== 'function') return;
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(callback, { timeout: 2500 });
  } else {
    setTimeout(callback, 120);
  }
}

// Wait for DOM to be ready before initializing
export async function initializeApp() {
  console.debug('📄 DOM ready, initializing Creature Sandbox...');

  // Initialize DOM cache first (critical for performance)
  errorHandler.safeExecute(
    () => {
      domCache.initialize();
    },
    'DOM cache initialization',
    () => {
      errorHandler.criticalError(new Error('Failed to initialize DOM cache'), 'DOM cache initialization');
      return;
    }
  );

  const devTools = getDevToolsConfig();
  if (devTools.enabled) {
    document.body.classList.add('dev-tools');
  }

  // Restore accessibility preferences
  try {
    if (localStorage.getItem('creature-sim-high-contrast') === 'true') {
      document.body.classList.add('high-contrast');
    }
    if (resolveReducedMotionPreference()) {
      document.body.classList.add('reduced-motion');
    }
  } catch {
    // Ignore storage errors
  }

  const devFpsOverlay = createDevFpsOverlay(devTools.fpsOverlay);
  if (devFpsOverlay) {
    domCache.add('devFps', devFpsOverlay);
  }

  // Get core canvas element
  const canvas = errorHandler.safeExecute(
    () => {
      return domCache.get('canvas');
    },
    'Canvas element retrieval',
    null
  );

  if (!canvas) {
    errorHandler.criticalError(new Error('Canvas element not found'), 'Canvas initialization');
    throw new Error('Cannot continue without canvas element');
  }

  // Get canvas context
  const ctx = errorHandler.safeExecute(
    () => {
      return canvas.getContext('2d');
    },
    'Canvas context retrieval',
    null
  );

  if (!ctx) {
    errorHandler.criticalError(new Error('Failed to get canvas 2D context'), 'Canvas context initialization');
    throw new Error('Cannot continue without canvas context');
  }

  // Set initial canvas size
  // Camera is created later in bootstrap; this ref lets resize handling update
  // its viewport without touching the dev-only `window.camera` export.
  let cameraRef = null;
  function setCanvasSize() {
    errorHandler.safeExecute(() => {
      let rect = canvas.getBoundingClientRect();
      const runtimeProfile = getRuntimeProfile();
      // Re-read the ceiling every resize: moving a window between a laptop
      // panel and an external display changes devicePixelRatio underneath us.
      renderResolution.configure(runtimeProfile);
      const dpr = renderResolution.getScale();

      // Fallback if clientRect is zero or suspicious (e.g. before layout)
      if (rect.width < 100 || rect.height < 100) {
        rect = {
          width: window.innerWidth,
          height: window.innerHeight
        };
      }

      const width = Math.floor(rect.width * dpr);
      const height = Math.floor(rect.height * dpr);
      // Resize events can fire in bursts (URL bar, keyboard, orientation).
      // Reassigning canvas.width/height reallocates the backing store and
      // clears the frame, so skip identical geometry.
      const sizeSignature = `${width}x${height}@${dpr}`;
      if (sizeSignature === canvas._sizeSignature) return;
      canvas._sizeSignature = sizeSignature;

      // Ensure even dimensions to avoid subpixel artifacts
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform before scaling
      ctx.scale(dpr, dpr);

      // Keep the camera viewport in sync with the CSS box. Without this the
      // renderer keeps centring/culling against the pre-resize viewport after
      // window resizes and device rotations.
      if (cameraRef && typeof cameraRef.setViewport === 'function') {
        cameraRef.setViewport(rect.width, rect.height);
      }

      console.debug(
        `🖼️ Canvas: ${rect.width}x${rect.height} (${canvas.width}x${canvas.height} internal @ ${dpr.toFixed(2)}x render scale)`
      );
    }, 'Canvas resize');
  }

  errorHandler.safeExecute(() => {
    setCanvasSize();
    // The adaptive controller sheds resolution when a device cannot hold the
    // frame budget; rebuild the backing store whenever it moves a rung.
    renderResolution.onChange = () => requestAnimationFrame(setCanvasSize);
    // Handle window resize
    window.addEventListener('resize', () => {
      requestAnimationFrame(setCanvasSize);
    });
    // Double-check size after a short delay to catch layout shifts
    setTimeout(setCanvasSize, 100);
    setTimeout(setCanvasSize, 500);
  }, 'Canvas setup');

  // ============================================================================
  // CORE SYSTEMS INITIALIZATION
  // ============================================================================

  // Performance Settings
  // Worker simulation is the product default after candidate-ready smoke proof.
  // Main-thread mode remains available through ?worker=0 or a saved preference.
  const runtimeModePreference = getRuntimeModePreference();
  const USE_SIM_WORKER = runtimeModePreference.mode === 'worker';
  const startupProfile = getRuntimeProfile();
  const startupSeed = getStartupSeedForRuntime(startupProfile, USE_SIM_WORKER);

  // World and core entities
  const world = errorHandler.safeExecute(
    () => {
      if (USE_SIM_WORKER) {
        console.debug('🚀 Initializing Simulation Worker...');
        const sessionSeed = encodeSeed(startupSeed);
        const w = new SimulationProxy(SimulationWorker);
        w.init(4000, 2800, { seed: sessionSeed });
        w.seed(startupSeed.herbivores, startupSeed.predators, startupSeed.food);
        return w;
      } else {
        // Main-thread fallback path: more aggressive scalar field throttling
        // (recent smokes show ~3.4-3.5ms non-draw work even with interval=3).
        // Raising to 4 gives headroom while keeping pheromone/temperature responsive.
        const sessionSeed = encodeSeed(startupSeed);
        setWorldSeed(sessionSeed);
        const w = new World(4000, 2800, { seed: sessionSeed });
        w.scalarFieldStepInterval = 4;
        w.seed(startupSeed.herbivores, startupSeed.predators, startupSeed.food);
        return w;
      }
    },
    'World initialization',
    null
  );

  if (!world) {
    errorHandler.criticalError(new Error('Failed to create world'), 'World initialization');
    throw new Error('Cannot continue without world');
  }

  // Camera system
  const camera = errorHandler.safeExecute(
    () => {
      return new Camera({
        x: world.width * 0.5,
        y: world.height * 0.5,
        zoom: getRuntimeProfile().defaultZoom,
        minZoom: 0.1,
        maxZoom: 3,
        worldWidth: world.width,
        worldHeight: world.height,
        viewportWidth: canvas.getBoundingClientRect().width,
        viewportHeight: canvas.getBoundingClientRect().height
      });
    },
    'Camera initialization',
    null
  );

  if (!camera) {
    errorHandler.criticalError(new Error('Failed to create camera'), 'Camera initialization');
    throw new Error('Cannot continue without camera');
  }

  cameraRef = camera;
  // Re-sync immediately in case the canvas was already sized before the
  // camera existed (initial setCanvasSize runs earlier in bootstrap).
  errorHandler.safeExecute(() => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width >= 100 && rect.height >= 100) {
      camera.setViewport(rect.width, rect.height);
    }
  }, 'Camera viewport sync');

  // Renderer
  const renderer = errorHandler.safeExecute(
    () => {
      return new Renderer(ctx, camera);
    },
    'Renderer initialization',
    null
  );

  // Enable dedicated mobile/touch support (pinch, pan, taps)
  errorHandler.safeExecute(
    () => {
      return new MobileSupport(canvas, camera);
    },
    'Mobile support initialization',
    null
  );

  if (!renderer) {
    errorHandler.criticalError(new Error('Failed to create renderer'), 'Renderer initialization');
    throw new Error('Cannot continue without renderer');
  }

  // Input, profiler UI, and the minimap all reach the renderer through
  // `world.renderer`. Nothing was assigning it, so minimap click-to-travel and
  // the keyboard visualization toggles (V/C/T/M/B/G/N/A) silently did nothing.
  if (!world.renderer) {
    world.renderer = renderer;
  }

  if (!USE_SIM_WORKER) {
    renderer.performance?.setQualityOverride?.(startupProfile.mobile ? 'low' : 'medium');
  }

  console.debug('🎨 Ultra-optimized Canvas 2D renderer initialized');
  console.debug('💪 60 FPS guaranteed with up to 500+ creatures!');

  // Accessibility: reduced motion toggle (defaults to OS preference)
  errorHandler.safeExecute(() => {
    const initialReduced = resolveReducedMotionPreference();

    const applyReducedMotion = enabled => {
      setReducedMotion(enabled);
    };

    applyReducedMotion(initialReduced);

    const reducedMotionToggle = document.getElementById('toggle-reduced-motion');
    if (reducedMotionToggle) {
      reducedMotionToggle.checked = initialReduced;
      reducedMotionToggle.addEventListener('change', () => {
        applyReducedMotion(reducedMotionToggle.checked);
      });
      reducedMotionToggle.dataset.storageKey = REDUCED_MOTION_STORAGE_KEY;
    }

    // High-contrast toggle
    const highContrastToggle = document.getElementById('toggle-high-contrast');
    if (highContrastToggle) {
      const initialHighContrast = document.body.classList.contains('high-contrast');
      highContrastToggle.checked = initialHighContrast;
      highContrastToggle.addEventListener('change', () => {
        const enabled = highContrastToggle.checked;
        document.body.classList.toggle('high-contrast', enabled);
        try {
          localStorage.setItem('creature-sim-high-contrast', String(enabled));
        } catch {
          // Ignore
        }
      });
    }

    // Screen-reader summary toggle. When enabled, a compact ecosystem
    // narration is announced on a slow cadence and on demand.
    const a11ySummaryToggle = document.getElementById('toggle-a11y-summary');
    if (a11ySummaryToggle) {
      a11ySummaryToggle.checked = readA11ySummaryPreference();
      a11ySummaryToggle.addEventListener('change', () => {
        try {
          localStorage.setItem('creature-sim-a11y-summary', String(a11ySummaryToggle.checked));
        } catch {
          // Ignore
        }
        if (a11ySummaryToggle.checked) announceAccessibilitySummary(true);
      });
    }

    // Color-blind mode selector
    const colorblindSelect = document.getElementById('colorblind-select');
    if (colorblindSelect) {
      const storedMode = localStorage.getItem('creature-sim-colorblind') || '';
      colorblindSelect.value = storedMode;
      const applyColorblind = mode => {
        document.body.classList.remove('colorblind-protanopia', 'colorblind-deuteranopia', 'colorblind-tritanopia');
        if (mode) document.body.classList.add(`colorblind-${mode}`);
      };
      applyColorblind(storedMode);
      colorblindSelect.addEventListener('change', () => {
        const mode = colorblindSelect.value;
        applyColorblind(mode);
        try {
          localStorage.setItem('creature-sim-colorblind', mode);
        } catch {
          // Ignore
        }
      });
    }

    const workerRuntimeToggle = document.getElementById('toggle-worker-runtime');
    const runtimeModeNote = document.getElementById('runtime-mode-note');
    const syncRuntimeModeControl = () => {
      if (workerRuntimeToggle) {
        workerRuntimeToggle.checked = (readStoredRuntimeMode() || runtimeModePreference.mode) === 'worker';
      }
      if (runtimeModeNote) {
        const storedMode = readStoredRuntimeMode();
        const activeLabel = USE_SIM_WORKER ? 'Worker runtime is active' : 'Main-thread runtime is active';
        const nextLabel = storedMode ? `Next load preference: ${storedMode}.` : 'No saved runtime preference.';
        const queryLabel = runtimeModePreference.source === 'query' ? ' URL query overrides this load.' : '';
        runtimeModeNote.textContent = `${activeLabel}. ${nextLabel}${queryLabel}`;
      }
    };
    syncRuntimeModeControl();
    workerRuntimeToggle?.addEventListener('change', () => {
      const mode = workerRuntimeToggle.checked ? 'worker' : 'main';
      const stored = writeStoredRuntimeMode(mode);
      syncRuntimeModeControl();
      notifyUI(
        stored === 'worker'
          ? 'Worker runtime will be used on the next load.'
          : 'Main-thread runtime will be used on the next load.',
        'info',
        2400
      );
    });
  }, 'Reduced motion accessibility toggle');

  // Nameplates toggle
  errorHandler.safeExecute(() => {
    const nameplatesToggle = document.getElementById('toggle-nameplates');
    if (nameplatesToggle && renderer) {
      nameplatesToggle.checked = !!renderer.enableNameLabels;
      nameplatesToggle.addEventListener('change', () => {
        renderer.enableNameLabels = nameplatesToggle.checked;
      });
    }
  }, 'Nameplates toggle');

  // Feature toggles (observer overlays)
  errorHandler.safeExecute(() => {
    if (!renderer) return;
    const featureBindings = [
      { id: 'toggle-vision', feature: 'VISION', prop: 'enableVision' },
      { id: 'toggle-clustering', feature: 'CLUSTERING', prop: 'enableClustering' },
      { id: 'toggle-territories', feature: 'TERRITORIES', prop: 'enableTerritories' },
      { id: 'toggle-memory', feature: 'MEMORY', prop: 'enableMemory' },
      { id: 'toggle-social', feature: 'SOCIAL', prop: 'enableSocialBonds' },
      { id: 'toggle-migration', feature: 'MIGRATION', prop: 'enableMigration' },
      { id: 'toggle-nests', feature: 'NESTS', prop: 'enableNests' },
      // These toggles existed in the panel but had no listeners, so the
      // checkboxes were decorative.
      { id: 'toggle-emotions', feature: 'EMOTIONS', prop: 'enableEmotions' },
      { id: 'toggle-sensory', feature: 'SENSORY', prop: 'enableSensoryViz' },
      { id: 'toggle-intelligence', feature: 'INTELLIGENCE', prop: 'enableIntelligence' },
      { id: 'toggle-mating', feature: 'MATING', prop: 'enableMating' }
    ];
    for (const binding of featureBindings) {
      const toggle = document.getElementById(binding.id);
      if (!toggle) continue;
      toggle.checked = !!renderer[binding.prop];
      toggle.addEventListener('change', () => {
        renderer.setFeature?.(binding.feature, toggle.checked);
      });
    }

    // Features-panel "Reset" button: restore renderer defaults and resync the
    // checkboxes to match.
    eventSystem.on('creature:features-reset', () => {
      renderer.features?.resetToDefaults?.();
      for (const binding of featureBindings) {
        const toggle = document.getElementById(binding.id);
        if (toggle) toggle.checked = !!renderer[binding.prop];
      }
      const miniGraphToggle = document.getElementById('toggle-minigraphs');
      if (miniGraphs) {
        miniGraphs.enabled = false;
      }
      if (miniGraphToggle) miniGraphToggle.checked = false;
    });
  }, 'Feature toggles');

  // Tools system
  const tools = errorHandler.safeExecute(
    () => {
      return new ToolController(world, camera);
    },
    'Tools initialization',
    null
  );

  if (!tools) {
    console.warn('⚠️ Tools system failed to initialize, continuing without tools');
  }

  // ============================================================================
  // SUBSYSTEMS INITIALIZATION
  // ============================================================================

  // Analytics and tracking
  const analytics = errorHandler.safeExecute(
    () => {
      return new AnalyticsTracker({
        useWorker: configManager.get('performance', 'analyticsWorker', true)
      });
    },
    'Analytics initialization',
    null
  );

  const lineageTracker = errorHandler.safeExecute(
    () => {
      return new LineageTracker();
    },
    'Lineage tracker initialization',
    null
  );

  // Visual effects
  const miniGraphs = errorHandler.safeExecute(
    () => {
      return new MiniGraphs();
    },
    'Mini-graphs initialization',
    null
  );
  // The `L` shortcut resolves the instance through the world; without this
  // reference the hotkey silently toggled nothing (same shape as ecoHealth).
  if (miniGraphs && world) world.miniGraphs = miniGraphs;

  // Mini-graphs toggle (the L shortcut already existed; the checkbox did not)
  errorHandler.safeExecute(() => {
    const miniGraphToggle = document.getElementById('toggle-minigraphs');
    if (!miniGraphToggle) return;
    miniGraphToggle.checked = !!miniGraphs?.enabled;
    miniGraphToggle.addEventListener('change', () => {
      if (miniGraphs) {
        miniGraphs.enabled = miniGraphToggle.checked;
      }
    });
  }, 'Mini-graphs toggle');

  const particles = errorHandler.safeExecute(
    () => {
      return new ParticleSystem();
    },
    'Particle system initialization',
    null
  );

  let notifications = errorHandler.safeExecute(
    () => {
      return new NotificationSystem();
    },
    'Notification system initialization',
    null
  );

  // Ensure we always have a valid notification system (avoid serialized/plain objects)
  if (!isNotificationSystem(notifications)) {
    console.warn('⚠️ Notification system unavailable or invalid, creating fallback instance');
    notifications = errorHandler.safeExecute(() => new NotificationSystem(), 'Notification system fallback', null);
  }

  if (tools && notifications) {
    tools.onActionFeedback = (message, type) => notifications.show(message, type, 1800);
  }

  const heatmaps = errorHandler.safeExecute(
    () => {
      return new HeatmapSystem(world);
    },
    'Heatmap system initialization',
    null
  );

  // Heatmap radio controls (the grid was previously unreachable from the UI).
  errorHandler.safeExecute(() => {
    if (!heatmaps) return;
    const radios = document.querySelectorAll('input[name="heatmap"]');
    for (const radio of radios) {
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        const type = radio.value === 'off' ? null : radio.value;
        if (heatmaps.activeType !== type) {
          heatmaps.setType(type);
        }
      });
    }
  }, 'Heatmap controls');

  const moments = errorHandler.safeExecute(
    () => {
      return new MomentsSystem({ world, camera, notifications });
    },
    'Moments system initialization',
    null
  );

  const autoDirector = errorHandler.safeExecute(
    () => {
      return new AutoDirector({ world, camera });
    },
    'Auto-director initialization',
    null
  );

  // Replay + insights were shipped as panel shells with no owning system, so
  // their menus opened permanently empty views.
  const replaySystem = errorHandler.safeExecute(
    () => {
      return new ReplaySystem();
    },
    'Replay system initialization',
    null
  );

  const insightsEngine = errorHandler.safeExecute(
    () => {
      return new InsightsEngine();
    },
    'Insights engine initialization',
    null
  );

  // Game systems
  const saveSystem = errorHandler.safeExecute(
    () => {
      return new SaveSystem();
    },
    'Save system initialization',
    null
  );

  const geneEditor = {
    get isActive() {
      return !!geneEditorInstance?.isActive;
    },
    async ensure() {
      return ensureGeneEditor();
    },
    update(dt) {
      geneEditorInstance?.update?.(dt);
    },
    updateSpawnButton() {
      geneEditorInstance?.updateSpawnButton?.();
    },
    async spawnMultiple(targetWorld, x, y) {
      const editor = await ensureGeneEditor();
      return editor.spawnMultiple(targetWorld, x, y);
    }
  };

  errorHandler.safeExecute(() => {
    eventSystem.on('gene-editor:spawn', async ({ x, y }) => {
      try {
        const editor = await ensureGeneEditor();
        editor.spawnMultiple(world, x, y);
        gameState.setGeneEditorSpawnMode(false);
        editor.updateSpawnButton?.();
      } catch (error) {
        console.error('Gene editor spawn failed:', error);
        notifyUI('Gene editor failed to load.', 'error', 3000);
      }
    });
  }, 'Gene editor spawn binding');

  const ecoHealth = errorHandler.safeExecute(
    () => {
      return new EcosystemHealth();
    },
    'Ecosystem health initialization',
    null
  );

  const debugConsole = createDebugConsoleProxy(world, camera);

  const audio = errorHandler.safeExecute(
    () => {
      return new AudioSystem();
    },
    'Audio system initialization',
    null
  );

  // Keep the sound panel honest about browser autoplay state. A checkbox can
  // say "on" while an AudioContext is still suspended, which made the game
  // look muted even though all of the sound generators were running.
  const soundStatus = document.getElementById('sound-status');
  let soundStatusContext = null;
  const updateSoundStatus = () => {
    if (!soundStatus) return;
    if (!audio) {
      soundStatus.textContent = 'Audio unavailable in this browser';
      soundStatus.dataset.state = 'unavailable';
      return;
    }
    if (!audio.soundsEnabled) {
      soundStatus.textContent = 'Muted';
      soundStatus.dataset.state = 'muted';
      return;
    }
    if (audio.ctx?.state === 'running') {
      soundStatus.textContent = 'Audio ready';
      soundStatus.dataset.state = 'ready';
      return;
    }
    soundStatus.textContent = 'Tap once to wake audio';
    soundStatus.dataset.state = 'sleeping';
  };
  const watchAudioState = () => {
    const context = audio?.ctx;
    if (!context || context === soundStatusContext) return;
    context.addEventListener?.('statechange', updateSoundStatus);
    soundStatusContext = context;
  };
  updateSoundStatus();

  // Sound panel volume controls (must be after audio init)
  errorHandler.safeExecute(() => {
    if (!audio) return;
    const bindVolumeSlider = (id, category, displayId) => {
      const slider = document.getElementById(id);
      const display = displayId ? document.getElementById(displayId) : null;
      if (!slider) return;
      const initial = Math.round((audio.volumes[category] || 0) * 100);
      slider.value = initial;
      if (display) display.textContent = `${initial}%`;
      slider.addEventListener('input', () => {
        const val = Number(slider.value) / 100;
        audio.setCategoryVolume?.(category, val) ?? (audio.volumes[category] = val);
        if (display) display.textContent = `${slider.value}%`;
      });
    };
    // Master is not one of the `volumes` categories — it is its own property —
    // so binding it like the others read undefined, showed 0% however loud the
    // game actually was, and wrote to a category that does not exist.
    const bindMasterSlider = () => {
      const slider = document.getElementById('sound-master');
      const display = document.getElementById('sound-master-value');
      if (!slider) return;
      const initial = Math.round((audio.masterVolume ?? 0) * 100);
      slider.value = initial;
      if (display) display.textContent = `${initial}%`;
      slider.addEventListener('input', () => {
        audio.setMasterVolume?.(Number(slider.value) / 100);
        if (display) display.textContent = `${slider.value}%`;
      });
    };
    bindMasterSlider();
    bindVolumeSlider('sound-music', 'music', 'sound-music-value');
    bindVolumeSlider('sound-creatures', 'creatures', 'sound-creatures-value');
    bindVolumeSlider('sound-ambient', 'ambient', 'sound-ambient-value');
    bindVolumeSlider('sound-ui', 'ui', 'sound-ui-value');
    bindVolumeSlider('sound-effects', 'effects', 'sound-effects-value');

    const soundToggle = document.getElementById('toggle-sound-enabled');
    if (soundToggle) {
      soundToggle.checked = audio.soundsEnabled;
      soundToggle.addEventListener('change', () => {
        audio.toggleSounds(soundToggle.checked);
        updateSoundStatus();
      });
    }
    const musicToggle = document.getElementById('toggle-music-enabled');
    if (musicToggle) {
      musicToggle.checked = audio.musicEnabled;
      musicToggle.addEventListener('change', () => {
        audio.toggleMusic(musicToggle.checked);
        updateSoundStatus();
      });
    }
    updateSoundStatus();
  }, 'Sound panel controls');

  const gameplayModes = errorHandler.safeExecute(
    () => {
      return new GameplayModes(world, { notifications, audio });
    },
    'Gameplay modes initialization',
    null
  );

  const sessionGoals = errorHandler.safeExecute(
    () => {
      return new SessionGoals({ notifications, audio, world });
    },
    'Session goals initialization',
    null
  );

  const playableScenarios = errorHandler.safeExecute(
    () => {
      return new PlayableScenarios({
        world,
        camera,
        gameplayModes,
        sessionGoals,
        notifications,
        audio,
        moments,
        autoDirector
      });
    },
    'Playable scenarios initialization',
    null
  );

  const tutorial = errorHandler.safeExecute(
    () => {
      return new TutorialSystem();
    },
    'Tutorial system initialization',
    null
  );

  const achievements = errorHandler.safeExecute(
    () => {
      return new AchievementSystem();
    },
    'Achievement system initialization',
    null
  );

  // Initialize new advanced systems
  // ProceduralSounds is deprecated - its generators merged into AudioSystem
  const proceduralSounds = null;

  const unlockableAchievements = errorHandler.safeExecute(
    () => {
      return new UnlockableAchievements();
    },
    'Unlockable achievements initialization',
    null
  );

  const familyBonds = errorHandler.safeExecute(
    () => {
      return new FamilyBondsSystem();
    },
    'Family bonds system initialization',
    null
  );

  const memoryLearning = errorHandler.safeExecute(
    () => {
      return new MemoryLearningSystem();
    },
    'Memory learning system initialization',
    null
  );

  const challengeSystem = errorHandler.safeExecute(
    () => {
      return new ChallengeSystem({ sessionGoals, notifications, audio });
    },
    'Challenge system initialization',
    null
  );

  const scenarioRegistry = new ScenarioRegistry();
  const objectiveSystem = new ObjectiveSystem();
  const progressionSystem = new ProgressionSystem();
  const storyDirector = new StoryDirector({ world, moments, notifications });

  const notifyUI = (message, type = 'info', duration = 2200) => {
    eventSystem.emit(GameEvents.NOTIFICATION, { message, type, duration });
  };

  const setElementHidden = (element, hidden) => {
    if (!element) return;
    if (hidden) {
      const activeElement = document.activeElement;
      if (activeElement instanceof HTMLElement && element.contains(activeElement)) {
        activeElement.blur();
      }
    }
    element.classList.toggle('hidden', !!hidden);
    element.setAttribute('aria-hidden', hidden ? 'true' : 'false');
  };

  const setHomePageActive = active => {
    if (active) document.body.classList.remove('expedition-entry');
    document.body.classList.toggle('home-active', !!active);
  };

  let upgradeController = null;
  let godToolSystem = null;
  let gameDirector = null;
  let fieldStation = null;

  const getRuntimeSaveMetadata = () =>
    buildRuntimeSaveMetadata({
      world,
      camera,
      playableScenarios,
      sessionGoals,
      challengeSystem,
      moments,
      gameState,
      tools,
      upgradeController,
      gameDirector,
      fieldStation,
      canvas
    });

  saveSystem?.setMetadataProvider?.(getRuntimeSaveMetadata);

  const applyLoadedState = (loaded, source = 'save') => {
    if (!loaded) return false;

    // Worker proxies can only receive a save-format world (`saveWorld`) and
    // re-hydrate it inside the worker. The main-thread `World` was already
    // reconstructed in-place by `deserialize()`, so importing `saveWorld` into
    // it would overwrite real Creature instances with plain objects and reset
    // `t` to 0. Only take the `saveWorld` path for worker proxies.
    const activeIsWorker = world.isWorker === true;
    if (activeIsWorker && typeof world.importState === 'function' && loaded.saveWorld) {
      world.importState(loaded.saveWorld, loaded.metadata?.version || '2.0');
    } else if (loaded.world && loaded.world !== world) {
      if (typeof world.importState === 'function' && typeof loaded.world.exportState === 'function') {
        world.importState(loaded.world.exportState());
      } else {
        console.warn('⚠️ Loaded world is incompatible with active simulation mode');
        return false;
      }
    }

    if (loaded.camera) {
      Object.assign(camera, loaded.camera);
    }

    if (loaded.lineageNames && lineageTracker) {
      lineageTracker.names =
        loaded.lineageNames instanceof Map
          ? loaded.lineageNames
          : new Map(
              Array.isArray(loaded.lineageNames) ? loaded.lineageNames : Object.entries(loaded.lineageNames || {})
            );
    }
    restoreRuntimeSaveMetadata(loaded.metadata || {}, {
      playableScenarios,
      sessionGoals,
      challengeSystem,
      moments,
      gameState,
      uiController,
      upgradeController,
      gameDirector
    });
    fieldStation?.restore(loaded.metadata?.fieldJournal, loaded.saveWorld ?? world);
    if (tutorial) {
      tutorial.loadProgress();
    }
    if (audio) {
      audio.playUISound(source === 'autosave' ? 'success' : 'toggle');
    }
    return true;
  };

  const startTutorialIfNeeded = (delay = 1000) => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('smoke') || params.has('autostart') || params.has('autosandbox')) return;
    if (!tutorial || !tutorial.shouldShow?.()) return;
    window.setTimeout(() => {
      tutorial.start();
    }, delay);
  };

  // Attach systems to world (with error handling)
  errorHandler.safeExecute(() => {
    if (lineageTracker) world.attachLineageTracker(lineageTracker);
    if (particles) world.attachParticleSystem(particles);
    if (heatmaps) world.attachHeatmapSystem(heatmaps);
    if (audio) world.attachAudioSystem(audio);
    if (notifications) world.attachNotificationSystem(notifications);
    if (proceduralSounds) world.attachProceduralSounds(proceduralSounds);
    if (unlockableAchievements) world.attachUnlockableAchievements(unlockableAchievements);
    if (familyBonds) world.attachFamilyBonds(familyBonds);
    if (memoryLearning) world.attachMemoryLearning(memoryLearning);
  }, 'System attachment to world');

  // Ensure lineage names are set
  errorHandler.safeExecute(() => {
    if (lineageTracker) {
      world.creatures.forEach(c => lineageTracker.ensureName(lineageTracker.getRoot(world, c.id)));
    }
  }, 'Lineage name initialization');

  // ============================================================================
  // MODULAR SYSTEMS INITIALIZATION
  // ============================================================================

  // Input manager (handles all keyboard/mouse/touch input)
  const inputManager = errorHandler.safeExecute(
    () => {
      return new InputManager(canvas, camera, tools, world);
    },
    'Input manager initialization',
    null
  );

  if (!inputManager) {
    console.warn('⚠️ Input manager failed to initialize, controls may not work');
  } else {
    inputManager.tutorial = tutorial;
  }

  // UI controller (handles all UI state and DOM manipulation)
  const uiController = errorHandler.safeExecute(
    () => {
      return new UIController(world, camera, tools, {
        tutorial,
        achievements,
        audio,
        notifications,
        debugConsole,
        geneEditor,
        ecoHealth,
        gameplayModes,
        sessionGoals,
        playableScenarios,
        autoDirector,
        moments,
        // Inspector export buttons previously silently no-op'd because the
        // analytics subsystem was never handed to the controller.
        analytics,
        saveSystem,
        lineageTracker
      });
    },
    'UI controller initialization',
    null
  );

  if (!uiController) {
    console.warn('⚠️ UI controller failed to initialize, UI may not work');
  }

  if (inputManager && uiController) {
    inputManager.uiController = uiController;
  }

  if (uiController) {
    // Shared with the lazy Replay / Insights / Lineage Album panels.
    uiController.replaySystem = replaySystem;
    uiController.insightsEngine = insightsEngine;
    uiController.lineageTracker = lineageTracker;
  }

  godToolSystem = errorHandler.safeExecute(
    () => {
      return new GodToolSystem({ tools, uiController });
    },
    'God tool system initialization',
    null
  );

  // Control strip controller (new mobile-first bottom control bar)
  const controlStrip = errorHandler.safeExecute(
    () => {
      return new ControlStripController({
        world,
        camera,
        renderer,
        tools,
        uiController
      });
    },
    'Control strip initialization',
    null
  );

  if (controlStrip) {
    console.debug('🎮 Control strip initialized (new bottom UI)');
    let lastControlStripSync = 0;
    eventSystem.on(GameEvents.FRAME_UPDATE, data => {
      const now = Number(data?.now) || performance.now();
      if (now - lastControlStripSync < 150) return;
      lastControlStripSync = now;
      controlStrip.update();
    });
  }

  // Screen-reader narration cadence. The summary builder is a no-op unless the
  // player opted in, and identical summaries are never re-announced.
  {
    let lastA11ySummaryAt = 0;
    eventSystem.on(GameEvents.FRAME_UPDATE, data => {
      const now = Number(data?.now) || performance.now();
      if (now - lastA11ySummaryAt < 30000) return;
      lastA11ySummaryAt = now;
      announceAccessibilitySummary(false);
    });
  }

  if (!USE_SIM_WORKER) {
    renderer.performance?.setQualityOverride?.(startupProfile.mobile ? 'low' : 'medium');
  }

  try {
    upgradeController = await ensureUpgradeController({
      world,
      camera,
      playableScenarios,
      sessionGoals,
      notifications,
      audio,
      moments,
      renderer,
      canvas,
      tools,
      uiController
    });
  } catch (error) {
    errorHandler.handleError(error, 'Upgrade controller initialization', 'error');
    upgradeController = null;
  }
  if (playableScenarios && upgradeController) {
    playableScenarios.upgradeController = upgradeController;
  }

  gameDirector = errorHandler.safeExecute(
    () => {
      return new GameDirector({
        world,
        playableScenarios,
        sessionGoals,
        challengeSystem,
        achievements,
        unlockableAchievements,
        scenarioRegistry,
        objectiveSystem,
        progressionSystem,
        storyDirector,
        godToolSystem
      });
    },
    'Game director initialization',
    null
  );

  if (uiController) {
    uiController.gameDirector = gameDirector;
  }

  // Game loop (handles main simulation loop and rendering)
  const gameLoop = errorHandler.safeExecute(
    () => {
      return new GameLoop(world, camera, renderer, analytics, uiController, {
        tutorial,
        achievements,
        audio,
        particles,
        notifications,
        heatmaps,
        lineageTracker,
        miniGraphs,
        debugConsole,
        saveSystem,
        geneEditor,
        ecoHealth,
        gameplayModes,
        sessionGoals,
        playableScenarios,
        autoDirector,
        moments,
        devTools,
        // New advanced systems
        proceduralSounds,
        unlockableAchievements,
        familyBonds,
        memoryLearning,
        upgradeController,
        challengeSystem,
        gameDirector,
        objectiveSystem,
        progressionSystem,
        storyDirector,
        godToolSystem,
        seasonalEvents: seasonalEventsSystem,
        advancedAI,
        godPowers,
        tools,
        replaySystem,
        insightsEngine
      });
    },
    'Game loop initialization',
    null
  );

  if (!gameLoop) {
    errorHandler.criticalError(new Error('Failed to create game loop'), 'Game loop initialization');
    throw new Error('Cannot continue without game loop');
  }

  // Wire game loop back to input manager for god-mode undo and other loop-level actions
  if (inputManager) {
    inputManager.gameLoop = gameLoop;
  }
  // ...and to the UI controller so Single Step can advance one tick.
  if (uiController) {
    uiController.gameLoop = gameLoop;
  }

  // Save/load hotkeys (Ctrl/⌘ + S / O)
  const saveFileInput = document.createElement('input');
  saveFileInput.type = 'file';
  saveFileInput.accept = '.crsim,.json,application/json';
  saveFileInput.className = 'hidden';
  document.body.appendChild(saveFileInput);

  const handleSaveToFile = async () => {
    if (!saveSystem) return;
    try {
      await saveSystem.saveToFile(world, camera, analytics, lineageTracker);
      notifyUI('💾 Save file downloaded', 'success');
    } catch (err) {
      console.error('Save failed:', err);
      notifyUI('Save failed. Check console for details.', 'error', 3000);
    }
  };

  const handleLoadFromFile = async file => {
    if (!saveSystem || !file) return;
    try {
      const loaded = await saveSystem.loadFromFile(
        file,
        World,
        Creature,
        Camera,
        makeGenes,
        BiomeGenerator,
        typeof world.importState === 'function' ? world : null
      );
      if (!applyLoadedState(loaded, 'file')) {
        throw new Error('Invalid save file');
      }
      notifyUI('📂 Save loaded', 'success');
    } catch (err) {
      if (err?.code === 'UNSUPPORTED_SAVE_VERSION') {
        notifyUI(err.message, 'error', 4600);
        return;
      }
      console.error('Load failed:', err);
      notifyUI('Load failed. Verify the save file.', 'error', 3200);
    }
  };

  saveFileInput.addEventListener('change', async () => {
    const [file] = saveFileInput.files || [];
    if (!file) return;
    await handleLoadFromFile(file);
    saveFileInput.value = '';
  });

  // Route the overflow-menu Save/Load actions through the same canonical path
  // as Ctrl+S / Ctrl+O. The prototype versions built a throwaway SaveSystem and
  // dropped runtime metadata (scenario, goals, moments, diplomacy, etc.).
  if (uiController) {
    uiController.onSaveGame = handleSaveToFile;
    uiController.onLoadGame = () => saveFileInput.click();
    uiController.applyLoadedState = applyLoadedState;
  }

  // Surface UI feedback requested by input/tool systems (bookmarks, prop cycle).
  errorHandler.safeExecute(() => {
    eventSystem.on('ui:toast', payload => {
      const message = typeof payload === 'string' ? payload : payload?.message;
      if (!message) return;
      const type = (typeof payload === 'object' && payload?.type) || 'info';
      const duration = (typeof payload === 'object' && payload?.duration) || 1600;
      notifyUI(message, type, duration);
    });
  }, 'UI toast bridge');

  // Keep the god-mode Undo/Redo buttons in sync with the tool history.
  errorHandler.safeExecute(() => {
    eventSystem.on('tools:history-changed', () => {
      uiController?.updateGodModeUI?.();
    });
  }, 'Tool history bridge');

  window.addEventListener(
    'keydown',
    event => {
      const target = event.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!saveSystem) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === 's') {
          event.preventDefault();
          event.stopPropagation();
          handleSaveToFile();
        }
        if (key === 'o') {
          event.preventDefault();
          event.stopPropagation();
          saveFileInput.click();
        }
      }
    },
    { capture: true }
  );

  // ============================================================================
  // ENHANCED SYSTEMS INITIALIZATION
  // ============================================================================

  // Initialize performance monitor
  errorHandler.safeExecute(() => {
    initializePerformanceMonitor(document.body);
  }, 'Performance monitor initialization');

  // Connect scenario editor to UI (the old lookup targeted a nonexistent
  // `#scenario-editor-toggle`; the overflow menu now dispatches this event).
  errorHandler.safeExecute(() => {
    window.addEventListener('creature:toggle-scenario-editor', () => {
      ensureScenarioEditor()
        .then(editor => editor?.toggle?.())
        .catch(error => {
          console.error('Scenario editor failed to open:', error);
          uiController?.notifications?.show?.('Scenario editor failed to open', 'error', 2600);
        });
    });
  }, 'Scenario editor UI connection');

  // ============================================================================
  // CAMPAIGN SYSTEM INITIALIZATION
  // ============================================================================

  // Initialize campaign UI
  errorHandler.safeExecute(() => {
    const campaignBtn = document.getElementById('btn-campaign');
    const campaignPanel = document.getElementById('campaign-panel');
    const campaignCloseBtn = document.getElementById('btn-campaign-close');
    const campaignLevelsContainer = document.getElementById('campaign-levels');
    const campaignProgress = document.getElementById('campaign-progress');
    const campaignExitBtn = document.getElementById('btn-campaign-exit');

    // Render campaign levels
    async function renderCampaignLevels() {
      if (!campaignLevelsContainer) return;

      const campaignSystem = await ensureCampaignSystem();
      const levels = campaignSystem.getAllLevels();
      campaignLevelsContainer.innerHTML = levels
        .map(level => {
          const progress = level.progress;
          const isCompleted = progress?.completed;
          const stars = progress?.stars || 0;

          // The cards were plain divs with a click handler: mouse-only, absent
          // from the tab order, and announced as text rather than as controls.
          // Unlocked cards become real buttons; locked ones stay inert but say
          // so.
          const locked = !level.unlocked;
          const label =
            `${level.name}, ${level.subtitle}. ${level.description} ` +
            `Difficulty ${level.difficulty}. ${stars} of 3 stars.` +
            (locked ? ' Locked.' : '');

          return `
          <div class="campaign-level-card ${level.unlocked ? '' : 'locked'} ${isCompleted ? 'completed' : ''}"
               ${locked ? 'aria-disabled="true"' : 'role="button" tabindex="0"'}
               aria-label="${label.replace(/"/g, '&quot;')}"
               data-level-id="${level.id}">
            <div class="campaign-level-header">
              <span class="campaign-level-icon">${renderIcon(level.icon)}</span>
              <div class="campaign-level-title">
                <h3 class="campaign-level-name">${level.name}</h3>
                <p class="campaign-level-subtitle">${level.subtitle}</p>
              </div>
            </div>
            <p class="campaign-level-desc">${level.description}</p>
            <div class="campaign-level-footer">
              <span class="campaign-difficulty ${level.difficulty}">${level.difficulty}</span>
              <span class="campaign-stars">
                ${[1, 2, 3]
                  .map(
                    i =>
                      `<svg class="campaign-star ${i <= stars ? 'earned' : ''}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>`
                  )
                  .join('')}
              </span>
            </div>
          </div>
        `;
        })
        .join('');

      // Add click handlers for unlocked levels
      campaignLevelsContainer.querySelectorAll('.campaign-level-card:not(.locked)').forEach(card => {
        const activate = () => {
          const levelId = parseInt(card.dataset.levelId);
          void startCampaignLevel(levelId);
        };
        card.addEventListener('click', activate);
        card.addEventListener('keydown', event => {
          // Match native button behaviour for the role we just claimed.
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            activate();
          }
        });
      });
    }

    // Start a campaign level
    async function startCampaignLevel(levelId) {
      // Pause game and reset world for campaign
      gameState.setPaused(true);
      eventSystem.emit('game:paused', { reason: 'campaign-start' });

      // Get level config
      const campaignSystem = await ensureCampaignSystem();
      const level = campaignSystem.getLevel(levelId);
      if (!level) return;

      const config = level.worldConfig;
      world.pendingCampaignConfig = config;
      world.seed(config.initialCreatures ?? 10, config.initialPredators ?? 0, config.initialFood ?? 100);

      // Start campaign tracking
      const started = campaignSystem.startLevel(levelId, world, { applyWorldConfig: false });
      if (!started) return;

      // Update camera
      camera.x = world.width / 2;
      camera.y = world.height / 2;
      camera.zoom = 0.3;

      // Hide campaign panel, show progress HUD
      setElementHidden(campaignPanel, true);
      setElementHidden(campaignProgress, false);

      // Unpause
      gameState.setPaused(false);
      eventSystem.emit('game:resumed', { reason: 'campaign-start' });

      // Update progress display
      updateCampaignProgressUI();

      // Play sound
      if (audio) audio.playUISound('click');
    }

    // Update campaign progress UI
    function updateCampaignProgressUI() {
      const campaignSystem = campaignSystemInstance;
      if (!campaignSystem) return;
      const status = campaignSystem.getStatus();
      if (!status || !campaignProgress) return;

      const levelName = document.getElementById('campaign-level-name');
      const timer = document.getElementById('campaign-timer');
      const objective = document.getElementById('campaign-objective');
      const progressFill = document.getElementById('campaign-progress-fill');

      if (levelName) levelName.textContent = `${status.level.name}`;

      // Update timer
      if (timer) {
        const elapsed = (world.t || 0) - status.state.startTime;
        const mins = Math.floor(elapsed / 60);
        const secs = Math.floor(elapsed % 60);
        timer.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      }

      // Update objective
      if (objective && status.level.objectives?.primary) {
        objective.textContent = status.level.objectives.primary.description;
      }

      // Update progress bar based on objective type
      if (progressFill && status.level.objectives?.primary) {
        const obj = status.level.objectives.primary;
        let progress = 0;

        if (obj.type === 'population') {
          progress = Math.min(100, (world.creatures.filter(c => c.alive).length / obj.target) * 100);
        } else if (obj.type === 'survival_time') {
          const elapsed = (world.t || 0) - status.state.startTime;
          progress = Math.min(100, (elapsed / obj.target) * 100);
        } else if (obj.type === 'stable_population') {
          progress = Math.min(100, (status.stableTimer / obj.duration) * 100);
        }

        progressFill.style.width = `${progress}%`;
      }
    }

    // Open campaign panel
    if (campaignBtn) {
      campaignBtn.addEventListener('click', async () => {
        await renderCampaignLevels();
        setElementHidden(campaignPanel, false);
        if (audio) audio.playUISound('click');
      });
    }

    // Close campaign panel
    if (campaignCloseBtn) {
      campaignCloseBtn.addEventListener('click', () => {
        setElementHidden(campaignPanel, true);
      });
    }

    // Exit campaign
    if (campaignExitBtn) {
      campaignExitBtn.addEventListener('click', async () => {
        const campaignSystem = await ensureCampaignSystem();
        campaignSystem.exitCampaign();
        setElementHidden(campaignProgress, true);
        if (audio) audio.playUISound('click');
      });
    }

    // Update campaign during game loop
    eventSystem.on(GameEvents.FRAME_UPDATE, data => {
      const campaignSystem = campaignSystemInstance;
      if (!campaignSystem) return;
      if (campaignSystem.isActive) {
        const dt = Number(data?.dt) || 1 / 60;
        campaignSystem.update(dt, world);
        diseaseSystem.update(dt, world);
        updateCampaignProgressUI();

        // Check if level completed or failed
        if (!campaignSystem.isActive) {
          setElementHidden(campaignProgress, true);
        }
      }
    });

    console.debug('🏆 Campaign system initialized');
  }, 'Campaign system initialization');

  // ============================================================================
  // STARTUP LOGIC
  // ============================================================================

  const startupParams = new URLSearchParams(window.location.search);
  const shouldAutoStartSandbox =
    startupParams.has('autostart') || startupParams.has('autosandbox') || startupParams.has('smoke');

  if (shouldAutoStartSandbox) {
    installSmokeCanvasSnapshotGuard();
  }

  function installSmokeCanvasSnapshotGuard() {
    if (window.__creatureSmokeCanvasSnapshotGuardInstalled) return;
    if (typeof HTMLCanvasElement === 'undefined') return;
    const originalToDataUrl = HTMLCanvasElement.prototype.toDataURL;
    if (typeof originalToDataUrl !== 'function') return;

    window.__creatureSmokeCanvasSnapshotGuardInstalled = true;
    HTMLCanvasElement.prototype.toDataURL = function smokeSafeToDataURL(type, quality) {
      if (this.id !== 'view') {
        return originalToDataUrl.call(this, type, quality);
      }

      const maxCaptureWidth = 720;
      const scale = Math.min(1, maxCaptureWidth / Math.max(1, this.width || this.clientWidth || maxCaptureWidth));
      if (scale >= 1) {
        return originalToDataUrl.call(this, type, quality);
      }

      const preview = document.createElement('canvas');
      preview.width = Math.max(1, Math.round((this.width || this.clientWidth || maxCaptureWidth) * scale));
      preview.height = Math.max(1, Math.round((this.height || this.clientHeight || maxCaptureWidth) * scale));
      const previewCtx = preview.getContext('2d');
      if (!previewCtx) {
        return originalToDataUrl.call(this, type, quality);
      }
      previewCtx.drawImage(this, 0, 0, preview.width, preview.height);
      return originalToDataUrl.call(preview, type, quality);
    };
  }

  // Check for auto-save and show home page
  errorHandler.safeExecute(
    () => {
      if (shouldAutoStartSandbox) {
        const homePage = domCache.get('homePage') || document.getElementById('home-page');
        setElementHidden(homePage, true);
        setHomePageActive(false);
        startNewGame();
        return;
      }

      // Always show home page first (handles both new game and continue)
      showHomePage();
    },
    'Startup logic',
    () => startNewGame()
  );

  // Home page initialization
  function showHomePage() {
    setHomePageActive(true);

    const homePage = domCache.get('homePage') || document.getElementById('home-page');
    const homeBg = domCache.get('homeBg') || document.getElementById('home-bg');
    const continueBtn = domCache.get('continueBtn') || document.getElementById('btn-continue');
    const continueHint = domCache.get('continueHint') || document.getElementById('continue-hint');
    const newGameBtn = domCache.get('newGameBtn') || document.getElementById('btn-new-game');
    const guidedRunBtn = domCache.get('guidedRunBtn') || document.getElementById('btn-guided-run');

    // Show home page
    errorHandler.safeExecute(() => {
      setElementHidden(homePage, false);
      // Returning to the title should always start at the top of the menu.
      if (homePage) homePage.scrollTop = 0;

      // Show continue button if save exists
      if (saveSystem && saveSystem.hasAutoSave()) {
        setElementHidden(continueBtn, false);
        // Continue owns the primary slot for a returning player; the guided
        // run stays available but stops competing with it.
        if (guidedRunBtn) {
          guidedRunBtn.classList.remove('home-btn-primary');
          guidedRunBtn.classList.add('home-btn-secondary');
        }
        // Show save timestamp
        if (continueHint) {
          try {
            const saveInfo = saveSystem.getAutoSaveInfo?.();
            const previewText = saveInfo ? formatSavePreview(saveInfo.metadata || {}, saveInfo.timestamp) : '';
            if (previewText) {
              continueHint.textContent = previewText;
            } else if (saveInfo?.timestamp) {
              const date = new Date(saveInfo.timestamp);
              const timeStr =
                date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              continueHint.textContent = timeStr;
            }
          } catch {
            continueHint.textContent = '';
          }
        }
      }

      // Start background animation
      startHomeBackgroundAnimation(homeBg);
    }, 'Home page display');

    // Initialize audio on first user interaction
    const initAudioOnInteraction = () => {
      errorHandler.safeExecute(() => {
        if (!audio) return;
        audio.init();
        audio.resume?.();
        watchAudioState();
        updateSoundStatus();
      }, 'Audio initialization');
    };

    // Some browsers only unlock Web Audio from the earliest trusted gesture,
    // which may be a canvas touch or keyboard shortcut rather than a home
    // button. Cover both paths without keeping a permanent global listener.
    window.addEventListener('pointerdown', initAudioOnInteraction, { capture: true, once: true });
    window.addEventListener('keydown', initAudioOnInteraction, { capture: true, once: true });

    // Handle continue button
    errorHandler.safeExecute(() => {
      if (continueBtn) {
        continueBtn.addEventListener('click', async () => {
          try {
            initAudioOnInteraction();
            const loaded = await saveSystem.loadAutoSave(
              World,
              Creature,
              Camera,
              makeGenes,
              BiomeGenerator,
              typeof world.importState === 'function' ? world : null
            );
            if (loaded && applyLoadedState(loaded, 'autosave')) {
              console.debug('✅ Auto-save loaded successfully!');
              notifyUI('✅ Continue loaded', 'success');
              if (audio) audio.playUISound('success');
            } else {
              throw new Error('No valid auto-save was loaded');
            }
          } catch (err) {
            console.error('Failed to load auto-save:', err);
            notifyUI('Could not load this save. Try again or start a new sandbox.', 'error', 4000);
            if (audio) audio.playUISound('error');
            return;
          }

          errorHandler.safeExecute(() => {
            setElementHidden(homePage, true);
            setHomePageActive(false);
            gameState.startGame();
            if (playableScenarios.getActiveScenario() || playableScenarios.getSnapshot()?.failure) {
              document.body.classList.add('expedition-entry');
              tutorial?.suspend?.();
              uiController?.setSessionMetaVisible?.(false);
            } else {
              startTutorialIfNeeded();
            }
          }, 'Post-load setup');
        });
        continueBtn.disabled = false;
      }
    }, 'Continue button setup');

    // Handle new game button
    errorHandler.safeExecute(() => {
      console.debug('🔧 Setting up New Game button:', !!newGameBtn);
      if (newGameBtn) {
        newGameBtn.addEventListener('click', () => {
          console.debug('🆕 New Game button clicked!');
          errorHandler.safeExecute(() => {
            initAudioOnInteraction();
            if (audio) audio.playUISound('click');
            console.debug('🆕 Starting new game...');

            setElementHidden(homePage, true);
            setHomePageActive(false);
            startNewGame();
          }, 'New game setup');
        });
        newGameBtn.disabled = false;
      }
    }, 'New game button setup');

    // Handle guided run button. Herd Rescue is the expedition the product is
    // designed around — a two-minute, stress-aware run with three ordered
    // moves — but it was reachable only through the overflow menu, Modes &
    // Goals, the Playable Run card and a Start button. A first-time player
    // never met it and instead opened on a random session goal.
    errorHandler.safeExecute(() => {
      if (guidedRunBtn) {
        for (const launch of [guidedRunBtn, ...document.querySelectorAll('[data-field-route]')]) {
          launch.addEventListener('click', () => {
            errorHandler.safeExecute(() => {
              initAudioOnInteraction();
              if (audio) audio.playUISound('click');

              setElementHidden(homePage, true);
              setHomePageActive(false);
              startNewGame();
              // The expedition's own four-step loop is the onboarding here, so the
              // generic tutorial card must not stack on top of it.
              tutorial?.suspend?.();

              // startScenario reseeds the world from the scenario's own setup,
              // so it has to run after the new game exists.
              const route = launch.dataset.fieldRoute || 'first_ecosystem';
              document.body.classList.add('expedition-entry');
              const snapshot =
                gameDirector?.startScenario?.(route, { announce: false }) ||
                playableScenarios?.startScenario?.(route, { announce: false }) ||
                null;
              // Guided routes get moving sooner; the player can slow down or
              // pause at any point. The control strip honors battery saver.
              controlStrip?.setSpeed(2);
              uiController?.setSessionMetaVisible?.(false);
              uiController?.renderPlayableDirector?.(snapshot?.playable || snapshot);
            }, 'Guided run setup');
          });
          launch.disabled = false;
        }
      }
    }, 'Guided run button setup');

    // A cold production load can paint the routes before the simulation's async
    // bootstrap is ready. Never advertise an actionable button without its handler.
    const homeActions = homePage?.querySelector('.home-actions');
    if (homeActions && !homeActions.querySelector('button:disabled')) {
      homeActions.setAttribute('aria-busy', 'false');
      const readiness = document.getElementById('field-route-readiness');
      if (readiness) readiness.textContent = '01 — 03';
    }

    // Campaign is opened from the overflow menu now. The legacy hidden
    // #btn-campaign already registers a panel-open listener above; a second
    // listener here double-fired (and called startNewGame) if it was ever
    // revealed, so it was removed.
  }

  // Home page animated background
  function startHomeBackgroundAnimation(canvas) {
    if (!canvas) return;

    // Restarting the home page (e.g. after a failed Continue) must not stack
    // loops or leak resize listeners.
    canvas._homeBgCleanup?.();

    const ctx = canvas.getContext('2d');
    const particles = [];
    const stars = [];
    const nebulae = [];
    let animationId = null;

    // Resize canvas to fill screen
    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      if (isReducedMotion()) renderFrame();
    }
    resize();
    window.addEventListener('resize', resize);

    // === LAYER 1: Deep starfield (parallax background) ===
    const starCount = Math.min(120, Math.floor((canvas.width * canvas.height) / 12000));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 0.3 + Math.random() * 1.2,
        alpha: 0.3 + Math.random() * 0.6,
        twinkleSpeed: 0.5 + Math.random() * 2,
        twinkleOffset: Math.random() * Math.PI * 2,
        hue: 180 + Math.random() * 80
      });
    }

    // === LAYER 2: Nebula clouds (soft, large, slow-moving) ===
    const nebulaCount = 5;
    for (let i = 0; i < nebulaCount; i++) {
      nebulae.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 150 + Math.random() * 200,
        hue: i % 2 === 0 ? 195 : 270, // cyan or purple
        alpha: 0.06 + Math.random() * 0.08,
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.1
      });
    }

    // === LAYER 3: Floating creature-like particles (foreground) ===
    const numParticles = 25;
    for (let i = 0; i < numParticles; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: 8 + Math.random() * 20,
        speedX: (Math.random() - 0.5) * 0.5,
        speedY: (Math.random() - 0.5) * 0.5,
        hue: Math.random() * 360,
        alpha: 0.1 + Math.random() * 0.3,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.02 + Math.random() * 0.03
      });
    }

    function drawStar(star, time) {
      const twinkle = 0.5 + 0.5 * Math.sin(time * star.twinkleSpeed + star.twinkleOffset);
      ctx.fillStyle = `hsla(${star.hue}, 70%, 80%, ${star.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
      // Soft glow for larger stars
      if (star.r > 0.8) {
        ctx.fillStyle = `hsla(${star.hue}, 70%, 80%, ${star.alpha * twinkle * 0.3})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawNebula(nebula) {
      const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, `hsla(${nebula.hue}, 60%, 50%, ${nebula.alpha})`);
      gradient.addColorStop(0.5, `hsla(${nebula.hue}, 60%, 50%, ${nebula.alpha * 0.4})`);
      gradient.addColorStop(1, `hsla(${nebula.hue}, 60%, 50%, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(nebula.x, nebula.y, nebula.r, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawParticle(p) {
      const wobbleOffset = Math.sin(p.wobble) * 3;

      // Draw creature-like blob
      ctx.beginPath();
      ctx.ellipse(p.x + wobbleOffset, p.y, p.size, p.size * 0.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue}, 60%, 50%, ${p.alpha})`;
      ctx.fill();

      // Draw simple eyes
      const eyeSize = p.size * 0.15;
      const eyeOffset = p.size * 0.3;
      ctx.fillStyle = `rgba(255,255,255,${p.alpha * 1.5})`;
      ctx.beginPath();
      ctx.arc(p.x + eyeOffset + wobbleOffset, p.y - p.size * 0.2, eyeSize, 0, Math.PI * 2);
      ctx.arc(p.x + eyeOffset * 0.6 + wobbleOffset, p.y - p.size * 0.2, eyeSize, 0, Math.PI * 2);
      ctx.fill();
    }

    function renderFrame() {
      const time = performance.now() * 0.001;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw nebulae (behind everything)
      for (const n of nebulae) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -n.r) n.x = canvas.width + n.r;
        if (n.x > canvas.width + n.r) n.x = -n.r;
        if (n.y < -n.r) n.y = canvas.height + n.r;
        if (n.y > canvas.height + n.r) n.y = -n.r;
        drawNebula(n);
      }

      // Draw stars
      for (const star of stars) {
        drawStar(star, time);
      }

      // Draw floating creature particles
      for (const p of particles) {
        p.x += p.speedX;
        p.y += p.speedY;
        p.wobble += p.wobbleSpeed;

        if (p.x < -p.size) p.x = canvas.width + p.size;
        if (p.x > canvas.width + p.size) p.x = -p.size;
        if (p.y < -p.size) p.y = canvas.height + p.size;
        if (p.y > canvas.height + p.size) p.y = -p.size;

        drawParticle(p);
      }
    }

    function stopHomeBackground() {
      if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
      }
      window.removeEventListener('resize', resize);
      if (canvas._homeBgCleanup === stopHomeBackground) {
        canvas._homeBgCleanup = null;
      }
    }
    canvas._homeBgCleanup = stopHomeBackground;

    function animate() {
      renderFrame();

      // Check if home page still visible
      const homePage = domCache.get('homePage');
      if (homePage && !homePage.classList.contains('hidden')) {
        animationId = requestAnimationFrame(animate);
      } else {
        stopHomeBackground();
      }
    }

    // Reduced motion: render one static composition and skip the rAF loop.
    // The resize handler redraws the static frame when the viewport changes.
    if (isReducedMotion()) {
      renderFrame();
      return;
    }

    animate();
  }

  function applyReplayKickoff() {
    if (!world) return;
    const startX = world.width * 0.5;
    const startY = world.height * 0.5;
    const roll = Math.random();
    let label = 'Balanced opener';

    if (roll < 0.45) {
      label = 'Bloom opener';
      for (let i = 0; i < 2; i++) {
        const x = startX + (Math.random() - 0.5) * 520;
        const y = startY + (Math.random() - 0.5) * 420;
        const patch = world.ecosystem?.addFoodPatch?.(x, y, {
          radius: 90 + Math.random() * 40,
          fertility: 1.12,
          stock: 6
        });
        if (patch && world.ecosystem?.spawnFoodFromPatch) {
          for (let j = 0; j < 2; j++) {
            world.ecosystem.spawnFoodFromPatch(patch);
          }
        } else if (typeof world.addFood === 'function') {
          // 28 was a typo that spawned an ~84-world-unit food sprite; normal
          // food radii are 1.5-2.5.
          world.addFood(x, y, 2.2, 'grass');
        }
      }
    } else if (roll < 0.75) {
      label = 'Wildfront opener';
      const offsets = [
        [-180, -100, 'predator'],
        [190, -20, 'omnivore'],
        [-130, 150, 'herbivore']
      ];
      for (const [dx, dy, type] of offsets) {
        world.spawnCreatureType?.(type, startX + dx, startY + dy);
      }
      world.addCalmZone?.(startX, startY, 140, 16, 0.55);
    } else if (roll < 0.92) {
      label = 'Playful opener';
      const types = ['flying', 'burrowing', 'omnivore'];
      for (let i = 0; i < types.length; i++) {
        const theta = (Math.PI * 2 * i) / types.length;
        const radius = 160 + Math.random() * 45;
        const x = startX + Math.cos(theta) * radius;
        const y = startY + Math.sin(theta) * radius;
        world.spawnCreatureType?.(types[i], x, y);
      }
      world.triggerChaosNudge?.(0.08, 2.4);
    } else {
      label = 'Storm opener';
      world.triggerChaosNudge?.(0.16, 3.2);
      world.environment?.triggerWindBurst?.(0.18, 4.2);
      for (let i = 0; i < 1; i++) {
        world.spawnCreatureType?.(
          'aquatic',
          startX + (Math.random() - 0.5) * 420,
          startY + (Math.random() - 0.5) * 320
        );
      }
    }

    notifications?.show?.(`🎲 ${label}`, 'info', 2000);
  }

  function applyStarterGlade() {
    if (!world) return { x: world?.width * 0.5 || 0, y: world?.height * 0.5 || 0 };

    const x = world.width * 0.5;
    const y = world.height * 0.5;
    // The opening frame is the whole pitch, and seven creatures spread across a
    // desktop viewport read as an empty field — a phone viewport at the opening
    // zoom held three. This is a deliberately staged tableau: enough life to
    // show a working ecosystem, arranged as two loose herds with a predator
    // circling, rather than a uniform scatter.
    const starterCreatures = [
      // Near herd
      ['herbivore', -96, -44],
      ['herbivore', -46, 44],
      ['herbivore', -138, 20],
      ['herbivore', -70, -104],
      ['omnivore', 54, -18],
      // Far herd
      ['herbivore', 106, 58],
      ['herbivore', 168, 24],
      ['herbivore', 132, 118],
      ['omnivore', 196, -60],
      // Edges of the clearing
      ['aquatic', -120, 96],
      ['flying', 134, -98],
      ['burrowing', 4, 120],
      ['burrowing', -180, -70],
      ['predator', 232, 140]
    ];

    let spotlightCreature = null;
    for (const [type, dx, dy] of starterCreatures) {
      const jitterX = (Math.random() - 0.5) * 18;
      const jitterY = (Math.random() - 0.5) * 18;
      const creature = world.spawnCreatureType?.(type, x + dx + jitterX, y + dy + jitterY);
      if (creature && (type === 'omnivore' || !spotlightCreature)) {
        spotlightCreature = creature;
      }
    }

    const foodTypes = ['berries', 'grass', 'fruit', 'grass', 'berries', 'grass', 'fruit', 'berries', 'grass', 'grass'];
    for (let i = 0; i < foodTypes.length; i++) {
      const angle = (Math.PI * 2 * i) / foodTypes.length - Math.PI / 5;
      const radius = 74 + (i % 3) * 62;
      world.addFood?.(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 1.8, foodTypes[i]);
    }

    world.addCalmZone?.(x, y, 120, 24, 0.5);
    return { x, y, creatureId: spotlightCreature?.id ?? null };
  }

  // Start new game
  // Starting fresh must not delete the previous automatic checkpoint. The
  // next normal autosave will advance the rotating history.
  function startNewGame() {
    fieldStation?.reset();
    playableScenarios?.leaveRun?.({ silent: true });
    playableScenarios?.clearFailure?.();
    moments?.resetHabitat?.();
    // Clear stale session/UI state first: curiosity prompts, god/watch mode,
    // spawn mode, selection and debug flags used to leak across sessions and
    // permanently suppress events like the curiosity nudges.
    gameState.reset();
    // CRITICAL: Always set game state to ready FIRST
    // This ensures the game loop renders even if initialization has errors
    setHomePageActive(false);
    gameState.startGame();
    // reset() restores desktop defaults (inspector auto-open); on touch the
    // inspector must stay closed so it never covers the control strip.
    if (uiController) {
      uiController.mobileDefaultsApplied = false;
      uiController.applyMobileDefaults?.();
    }
    gameState.selectedId = null;
    gameState.paused = false;

    // Remaining initialization - errors here won't block gameplay
    errorHandler.safeExecute(() => {
      console.debug('🔄 Resetting world for new game...');

      // Check for shared seed in URL
      const urlSeed = getSeedFromUrl();
      const runtimeProfile = getRuntimeProfile();
      const nextSeed = urlSeed || getStartupSeedForRuntime(runtimeProfile, USE_SIM_WORKER);

      // Reset the world with fresh creatures
      if (world && world.seed) {
        world.seed(nextSeed.herbivores, nextSeed.predators, nextSeed.food);
      }
      // The reseed rebuilt the environment; put the active mode's food rate back.
      gameplayModes?.syncFoodRate?.();

      // Share seed in URL for easy linking
      setSeedInUrl(encodeSeed(nextSeed));

      applyReplayKickoff();
      const openingFocus = applyStarterGlade();
      // Freeze the simulation clock so the tableau above survives module load,
      // the worker handshake and the onboarding card long enough to be seen.
      // Releases on the player's first input, or after its own cap.
      openingHold.begin();
      // Seeded creatures and the starter glade are part of the opener, not
      // player actions. Reset action counters after the world is prepared so
      // action-based session goals start from a truthful baseline.
      const firstExpeditionDone = (() => {
        try {
          return localStorage.getItem('creature-sim-first-expedition-done') === '1';
        } catch {
          return true;
        }
      })();
      sessionGoals?.resetForNewSession?.({ refreshGoals: firstExpeditionDone });
      try {
        scheduleIdle(() => prewarmCreatureSprites());
      } catch {
        /* asset loader may not be ready in tests */
      }
      if (!runtimeProfile.mobile && openingFocus.creatureId != null) {
        gameState.selectCreature(openingFocus.creatureId);
        gameState.lineageRootId = openingFocus.creatureId;
      }

      // Reset camera to center
      if (camera) {
        const runtimeProfile = getRuntimeProfile();
        if (typeof camera.jumpTo === 'function') {
          camera.jumpTo(openingFocus.x, openingFocus.y, { zoom: runtimeProfile.openingZoom });
        } else {
          camera.focusOn(openingFocus.x, openingFocus.y);
          camera.setZoom(runtimeProfile.openingZoom || runtimeProfile.defaultZoom);
        }
        camera.clearUserOverride();
      }

      // Reset analytics
      if (analytics) {
        try {
          analytics.reset();
        } catch (error) {
          console.warn('⚠️ Analytics reset failed:', error);
        }
      }

      // Reset lineage tracker
      if (lineageTracker) {
        lineageTracker.reset();
      }

      upgradeController?.updateObjectiveRail?.();

      console.debug('✅ New game started successfully!');

      // Exactly one onboarding flow per session. These two used to run
      // unconditionally 800ms apart, so a phone player dismissed the eight-step
      // tutorial only to find a second three-step modal blurring the whole
      // screen behind it — two tutorials before seeing the game.
      //
      // On touch, gestures are the thing that has to be taught, so the
      // touch-first flow wins and the step tutorial stands down. Everywhere
      // else the step tutorial runs and no gesture card appears.
      if (touchOnboarding.shouldShow()) {
        setTimeout(() => touchOnboarding.show(), 800);
      } else {
        startTutorialIfNeeded();
      }
    }, 'New game initialization');
  }

  // Expose startNewGame globally for fallback usage
  window.startNewGame = startNewGame;

  const getFocusCreature = () => {
    const focusId = gameState.pinnedId ?? gameState.selectedId ?? null;
    return focusId ? (world.getAnyCreatureById?.(focusId) ?? null) : null;
  };

  const getViewportBounds = () => {
    const zoom = Math.max(camera.zoom, 0.0001);
    const halfWidth = (camera.viewportWidth || 0) / (2 * zoom);
    const halfHeight = (camera.viewportHeight || 0) / (2 * zoom);
    return {
      left: camera.x - halfWidth,
      right: camera.x + halfWidth,
      top: camera.y - halfHeight,
      bottom: camera.y + halfHeight
    };
  };

  const getVisibleCreatures = (limit = 12) => {
    const bounds = getViewportBounds();
    return (world.creatures || [])
      .filter(creature => creature?.alive !== false)
      .filter(
        creature =>
          creature.x >= bounds.left &&
          creature.x <= bounds.right &&
          creature.y >= bounds.top &&
          creature.y <= bounds.bottom
      )
      .slice(0, limit)
      .map(creature => ({
        id: creature.id,
        species: creature.species || creature.kind || creature.genes?.species || null,
        diet: creature.genes?.diet ?? (creature.genes?.predator ? 1 : 0),
        stage: creature.lifeStage || null,
        x: Number(creature.x?.toFixed?.(1) ?? creature.x ?? 0),
        y: Number(creature.y?.toFixed?.(1) ?? creature.y ?? 0),
        energy: Number(creature.energy?.toFixed?.(1) ?? 0),
        selected: creature.id === gameState.selectedId,
        pinned: creature.id === gameState.pinnedId
      }));
  };

  const getVisibleFood = (limit = 10) => {
    const bounds = getViewportBounds();
    return (world.food || [])
      .filter(
        food => food.x >= bounds.left && food.x <= bounds.right && food.y >= bounds.top && food.y <= bounds.bottom
      )
      .slice(0, limit)
      .map(food => ({
        x: Number(food.x?.toFixed?.(1) ?? 0),
        y: Number(food.y?.toFixed?.(1) ?? 0),
        radius: Number(food.radius?.toFixed?.(1) ?? 0),
        kind: food.kind || food.type || 'food'
      }));
  };

  /**
   * Build a plain-text summary of the live world for screen readers and
   * automation. Deliberately read-only: it never mutates simulation state.
   */
  function buildCurrentAccessibilitySummary(focusCreatureArg = undefined) {
    const creature = focusCreatureArg === undefined ? getFocusCreature() : focusCreatureArg;
    return buildAccessibilitySummary({
      world,
      gameState,
      camera,
      focusCreature: creature,
      focusPresentation: creature ? (upgradeController?.getCreaturePresentation?.(creature) ?? null) : null,
      playableSnapshot: playableScenarios?.getSnapshot?.() ?? null,
      directorSnapshot: gameDirector?.getSnapshot?.() ?? null,
      momentsSnapshot: { latest: moments?.moments?.[0] ?? null },
      profileSnapshot: getProfileSnapshot()
    });
  }

  // Profile snapshots JSON.parse several localStorage entries, so cache them
  // briefly. Text-state polling during startup measurements would otherwise
  // re-parse the same caches on every call.
  let _profileSnapshotCache = { at: -Infinity, value: null };
  function getProfileSnapshot() {
    const now = performance.now();
    if (_profileSnapshotCache.value === null || now - _profileSnapshotCache.at > 2000) {
      _profileSnapshotCache = { at: now, value: buildBrowserProfileSnapshot() };
    }
    return _profileSnapshotCache.value;
  }

  function readA11ySummaryPreference() {
    try {
      return localStorage.getItem('creature-sim-a11y-summary') === 'true';
    } catch {
      return false;
    }
  }

  let _lastA11ySummaryText = '';

  function announceAccessibilitySummary(force = false) {
    if (!force && !readA11ySummaryPreference()) return false;
    const summary = buildCurrentAccessibilitySummary();
    if (!summary?.text) return false;
    if (!force && summary.text === _lastA11ySummaryText) return false;
    _lastA11ySummaryText = summary.text;
    notifications?.announceNarrative?.(summary.text, 'info');
    return true;
  }

  const renderGameToText = () => {
    const focusCreature = getFocusCreature();
    const homePage = domCache.get('homePage') || document.getElementById('home-page');
    const tutorialOverlay = document.getElementById('tutorial-overlay');
    const objectiveRail = document.getElementById('objective-rail');
    const bounds = getViewportBounds();

    return JSON.stringify({
      coordinateSystem: 'World coordinates use a top-left origin with +x to the right and +y downward.',
      ui: {
        homeVisible: !!homePage && !homePage.classList.contains('hidden'),
        tutorialActive: !!tutorial?.isActive,
        tutorialVisible: !!tutorialOverlay && tutorialOverlay.style.display !== 'none',
        paused: !!gameState.paused,
        tool: tools?.mode ?? null,
        brushSize: Number(tools?.brushSize?.toFixed?.(0) ?? tools?.brushSize ?? 0),
        spawnType: gameState.selectedCreatureType ?? null,
        propType: tools?.propType ?? gameState.selectedPropType ?? null,
        speed: gameState.fastForward,
        watchMode: !!gameState.watchModeEnabled,
        godMode: !!gameState.godModeActive,
        godTool: gameState.godModeTool ?? null,
        mobileLayout: document.body.classList.contains('mobile-device'),
        focusMode: document.body.classList.contains('mobile-focus-mode'),
        objectiveRailVisible:
          !!objectiveRail &&
          objectiveRail.textContent.trim().length > 0 &&
          !document.body.classList.contains('home-active'),
        objectiveMode: upgradeController?.getRailModeChip?.()?.id || null,
        worldRhythm: upgradeController?.getWorldRhythmChip?.()?.label || null,
        challengeOverlayVisible: !!gameState.challengeOverlayVisible,
        miniGraphsVisible: !!miniGraphs?.enabled
      },
      camera: {
        x: Number(camera.x.toFixed(1)),
        y: Number(camera.y.toFixed(1)),
        zoom: Number(camera.zoom.toFixed(3)),
        viewportWidth: Number(camera.viewportWidth || 0),
        viewportHeight: Number(camera.viewportHeight || 0),
        bounds: {
          left: Number(bounds.left.toFixed(1)),
          right: Number(bounds.right.toFixed(1)),
          top: Number(bounds.top.toFixed(1)),
          bottom: Number(bounds.bottom.toFixed(1))
        }
      },
      summary: {
        totalCreatures: world.creatures?.length || 0,
        totalFood: world.food?.length || 0,
        totalProps: world.sandbox?.props?.length || 0,
        totalCorpses: world.corpses?.length || 0,
        worldTime: Number(world.t?.toFixed?.(2) ?? world.t ?? 0),
        fps: Number(gameState.fps?.toFixed?.(1) ?? 0)
      },
      selectedCreature: focusCreature
        ? {
            id: focusCreature.id,
            species: focusCreature.species || focusCreature.kind || focusCreature.genes?.species || null,
            stage: focusCreature.lifeStage || null,
            x: Number(focusCreature.x?.toFixed?.(1) ?? 0),
            y: Number(focusCreature.y?.toFixed?.(1) ?? 0),
            energy: Number(focusCreature.energy?.toFixed?.(1) ?? 0),
            age: Number(focusCreature.age?.toFixed?.(1) ?? 0),
            status: focusCreature.currentGoal || focusCreature.state || null,
            why:
              focusCreature.goal?.reason ||
              focusCreature.goal?.current ||
              focusCreature.currentGoal ||
              focusCreature.state ||
              null,
            presentation: upgradeController?.getCreaturePresentation?.(focusCreature) ?? null,
            memoryFocus: focusCreature.memory?.focus
              ? {
                  type: focusCreature.memory.focus.tag || focusCreature.memory.focus.entry?.type || 'memory',
                  recallUntil: Number(
                    focusCreature.memory.focus.recallUntil?.toFixed?.(2) ?? focusCreature.memory.focus.recallUntil ?? 0
                  )
                }
              : null,
            memories: Array.isArray(focusCreature.memory?.locations)
              ? focusCreature.memory.locations.slice(0, 5).map(memory => ({
                  type: memory.type || memory.tag || 'memory',
                  strength: Number(memory.strength?.toFixed?.(2) ?? memory.strength ?? 0),
                  x: Number(memory.x?.toFixed?.(1) ?? 0),
                  y: Number(memory.y?.toFixed?.(1) ?? 0),
                  age: Number(Math.max(0, (world.t ?? 0) - (memory.timestamp ?? world.t ?? 0)).toFixed(1))
                }))
              : []
          }
        : null,
      systems: {
        activeEvent: world.events?.activeEvent?.type ?? null,
        activeDisaster: world.disaster?.activeDisaster?.type ?? null,
        workerMode: USE_SIM_WORKER,
        runtimeModePreference: runtimeModePreference.mode,
        runtimeModeSource: runtimeModePreference.source,
        runtimeModeStored: readStoredRuntimeMode(),
        workerReady: USE_SIM_WORKER ? !!world.isReady : null,
        workerPendingMessages: USE_SIM_WORKER ? Number(world.queue?.length || 0) : null,
        registeredSprites: assetLoader.spriteSheets?.size ?? 0,
        legacySprites: assetLoader.assets?.size ?? 0,
        scalarFieldStepInterval: world.scalarFieldStepInterval ?? null,
        particles: world.particles?.particles?.length ?? notifications?.particles?.length ?? 0,
        props: world.sandbox?.props?.length || 0,
        calmZones: world.environment?.calmZones?.length ?? 0,
        chaosNudge: Number(world.chaosNudge?.timer?.toFixed?.(2) ?? world.chaosNudge?.timer ?? 0)
      },
      interactions: {
        throws: gameLoop?.curiosityState?.throwCount ?? 0,
        props: gameLoop?.curiosityState?.propCount ?? 0,
        tinyWins: gameLoop?.curiosityState?.tinyWinTypes?.size ?? 0
      },
      moments: {
        count: moments?.moments?.length ?? 0,
        summary: moments?.summary ?? null,
        latest: moments?.moments?.[0] ?? null
      },
      playable: playableScenarios?.getSnapshot?.() ?? null,
      director: gameDirector?.getSnapshot?.() ?? null,
      visibleCreatures: getVisibleCreatures(),
      visibleFood: getVisibleFood(),
      upgrades: upgradeController?.getSnapshot?.() ?? null,
      accessibilitySummary: buildCurrentAccessibilitySummary(focusCreature),
      profile: getProfileSnapshot()
    });
  };

  let advanceCallCount = 0;

  const advanceTime = (ms = 16) => {
    const requestedMs = Number(ms);
    const safeMs = Number.isFinite(requestedMs) ? Math.max(0, requestedMs) : 16;
    const fixedStepMs = Math.max(1, Math.round((gameLoop.fixedDt || 1 / 60) * 1000));
    const steps = Math.max(1, Math.round(safeMs / fixedStepMs));
    const previousPaused = gameState.paused;
    advanceCallCount += 1;

    gameState.paused = true;

    for (let index = 0; index < steps; index++) {
      gameLoop.step(gameLoop.fixedDt);
    }

    const renderDt = steps * gameLoop.fixedDt;
    camera.update(renderDt);
    gameLoop.render(renderDt);
    gameLoop.updateUI(renderDt);
    gameLoop.updateSubsystems(renderDt);

    try {
      eventSystem.emit(
        GameEvents.FRAME_UPDATE,
        {
          dt: renderDt,
          now: performance.now(),
          worldTime: world.t,
          timeScale: renderDt > 0 ? 1 : 0
        },
        { throwOnError: false }
      );
    } catch {
      // Keep the testing hook resilient.
    }

    gameLoop.lastNow = performance.now();
    gameState.accumulator = 0;
    gameState.paused = previousPaused;
    // Synthetic stepping is not a real frame-pacing sample: reset the
    // wall-clock FPS window so automated soaks do not depress adaptive
    // fidelity/resolution for the rest of the session.
    gameLoop._fpsAccum = 0;
    gameLoop._fpsFrames = 0;

    return {
      steps,
      simulatedMs: Math.round(renderDt * 1000),
      worldTime: Number(world.t?.toFixed?.(2) ?? world.t ?? 0),
      paused: gameState.paused
    };
  };

  if (shouldAutoStartSandbox) {
    window.__creatureSmokeAdvanceTime = advanceTime;
    window.__creatureSmokeReady = true;
  }

  let frameSampleState = null;

  const installDrawImageProbe = () => {
    const proto = window.CanvasRenderingContext2D?.prototype;
    if (!proto || typeof proto.drawImage !== 'function') return null;

    const original = proto.drawImage;
    const probe = {
      count: 0,
      timeMs: 0,
      maxMs: 0,
      byCanvas: {}
    };

    const getCanvasKey = context => {
      const source = context?.canvas;
      if (!source) return 'unknown';
      if (source.id) return source.id;
      if (source.className) return String(source.className);
      return `${Number(source.width) || 0}x${Number(source.height) || 0}`;
    };

    const patchedDrawImage = function patchedDrawImage(...args) {
      const started = performance.now();
      try {
        return original.apply(this, args);
      } finally {
        const elapsed = performance.now() - started;
        const key = getCanvasKey(this);
        const bucket = probe.byCanvas[key] || {
          count: 0,
          timeMs: 0,
          maxMs: 0
        };
        probe.count += 1;
        probe.timeMs += elapsed;
        probe.maxMs = Math.max(probe.maxMs, elapsed);
        bucket.count += 1;
        bucket.timeMs += elapsed;
        bucket.maxMs = Math.max(bucket.maxMs, elapsed);
        probe.byCanvas[key] = bucket;
      }
    };

    proto.drawImage = patchedDrawImage;
    return {
      probe,
      restore: () => {
        if (proto.drawImage === patchedDrawImage) proto.drawImage = original;
      }
    };
  };

  const summarizeDrawImageProbe = (probe, frames) => {
    if (!probe) return null;
    const safeFrames = Math.max(1, Number(frames) || 0);
    const byCanvas = Object.entries(probe.byCanvas || {})
      .map(([canvas, stats]) => ({
        canvas,
        count: Number(stats.count || 0),
        timeMs: Number((stats.timeMs || 0).toFixed(3)),
        avgMs: Number(((stats.timeMs || 0) / Math.max(1, stats.count || 0)).toFixed(4)),
        maxMs: Number((stats.maxMs || 0).toFixed(3))
      }))
      .sort((a, b) => b.timeMs - a.timeMs)
      .slice(0, 6);

    return {
      count: probe.count,
      perFrame: Number((probe.count / safeFrames).toFixed(2)),
      timeMs: Number(probe.timeMs.toFixed(3)),
      avgMs: Number((probe.timeMs / Math.max(1, probe.count)).toFixed(4)),
      maxMs: Number(probe.maxMs.toFixed(3)),
      byCanvas
    };
  };

  const readProfilerScopeRows = () => {
    const scopeMap = performanceProfiler?.scopes;
    if (!scopeMap || typeof scopeMap.forEach !== 'function') return [];

    const totals = new Map();
    const addScope = scope => {
      if (!scope || !scope.name) return;
      const duration = Number(scope.duration);
      if (Number.isFinite(duration)) {
        const bucket = totals.get(scope.name) || {
          name: scope.name,
          count: 0,
          totalMs: 0,
          maxMs: 0
        };
        bucket.count += 1;
        bucket.totalMs += duration;
        bucket.maxMs = Math.max(bucket.maxMs, duration);
        totals.set(scope.name, bucket);
      }
      if (Array.isArray(scope.children)) {
        scope.children.forEach(addScope);
      }
    };

    scopeMap.forEach(scopes => {
      if (Array.isArray(scopes)) scopes.forEach(addScope);
    });

    return Array.from(totals.values())
      .map(row => ({
        name: row.name,
        count: row.count,
        totalMs: Number(row.totalMs.toFixed(3)),
        avgMs: Number((row.totalMs / Math.max(1, row.count)).toFixed(4)),
        maxMs: Number(row.maxMs.toFixed(3))
      }))
      .sort((a, b) => b.totalMs - a.totalMs);
  };

  const summarizeMainThreadProfile = (sample, intervals, drawImageSummary, durationMs) => {
    const scopeRows = readProfilerScopeRows();
    const rootScope = scopeRows.find(row => row.name === 'game-loop') || null;
    const profiledTotalMs = rootScope?.totalMs || 0;
    const drawImageMs = Number(drawImageSummary?.timeMs || 0);
    const frames = Math.max(1, intervals.length);
    const topScopes = scopeRows.filter(row => row.name !== 'game-loop').slice(0, 8);

    return {
      sampleMs: durationMs,
      frames: intervals.length,
      profilerWasEnabled: !!sample.previousProfilerEnabled,
      rootScopeMs: Number(profiledTotalMs.toFixed(3)),
      drawImageMs: Number(drawImageMs.toFixed(3)),
      profiledNonDrawImageMs: Number(Math.max(0, profiledTotalMs - drawImageMs).toFixed(3)),
      profiledNonDrawImagePerFrameMs: Number((Math.max(0, profiledTotalMs - drawImageMs) / frames).toFixed(4)),
      topScopes: topScopes.length > 0 ? topScopes : scopeRows.slice(0, 8)
    };
  };

  const getSmokeRect = element => {
    if (!element || element.classList?.contains('hidden')) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      left: Number(rect.left.toFixed(1)),
      right: Number(rect.right.toFixed(1)),
      top: Number(rect.top.toFixed(1)),
      bottom: Number(rect.bottom.toFixed(1)),
      width: Number(rect.width.toFixed(1)),
      height: Number(rect.height.toFixed(1))
    };
  };

  const rectsOverlap = (a, b) => {
    if (!a || !b) return false;
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  };

  if (shouldAutoStartSandbox || devTools.enabled) {
    window.__creatureSmoke = {
      startFramePacingSample: () => {
        frameSampleState?.unsubscribe?.();
        frameSampleState?.drawImageProbe?.restore?.();
        if (frameSampleState && !frameSampleState.previousProfilerEnabled) {
          performanceProfiler?.setEnabled?.(false);
        }
        const previousProfilerEnabled = !!performanceProfiler?.isEnabled;
        performanceProfiler?.setEnabled?.(true);
        performanceProfiler?.reset?.();
        const startedAt = performance.now();
        const startPerf = renderer?.performance?.getStats?.() ?? {};
        const startQuality =
          renderer?.performance?.getCurrentQuality?.() || renderer?.performance?.currentQuality || null;
        frameSampleState = {
          startedAt,
          previousProfilerEnabled,
          lastNow: null,
          intervals: [],
          longFrames: 0,
          qualityStart: startQuality,
          qualityEnd: startQuality,
          qualityShifts: [],
          renderedStart: Number(startPerf.rendered || 0),
          renderedEnd: Number(startPerf.rendered || 0),
          longTasks: [],
          longTaskObserver: null,
          drawImageProbe: null,
          unsubscribe: null
        };
        frameSampleState.drawImageProbe = installDrawImageProbe();
        try {
          if (typeof PerformanceObserver === 'function') {
            frameSampleState.longTaskObserver = new PerformanceObserver(list => {
              for (const entry of list.getEntries()) {
                frameSampleState.longTasks.push({
                  startTime: Number((entry.startTime - startedAt).toFixed(1)),
                  duration: Number(entry.duration.toFixed(1))
                });
              }
            });
            frameSampleState.longTaskObserver.observe({ entryTypes: ['longtask'] });
          }
        } catch {
          frameSampleState.longTaskObserver = null;
        }
        frameSampleState.unsubscribe = eventSystem.on(GameEvents.FRAME_UPDATE, ({ now }) => {
          const currentNow = Number(now) || performance.now();
          if (frameSampleState.lastNow != null) {
            const interval = currentNow - frameSampleState.lastNow;
            frameSampleState.intervals.push(interval);
            if (interval > 50) frameSampleState.longFrames += 1;
          }
          frameSampleState.lastNow = currentNow;
          const quality = renderer?.performance?.getCurrentQuality?.() || renderer?.performance?.currentQuality || null;
          if (quality && quality !== frameSampleState.qualityEnd) {
            frameSampleState.qualityShifts.push({
              atMs: Number((currentNow - startedAt).toFixed(1)),
              from: frameSampleState.qualityEnd,
              to: quality
            });
            frameSampleState.qualityEnd = quality;
          }
          const stats = renderer?.performance?.getStats?.() ?? {};
          frameSampleState.renderedEnd = Number(stats.rendered || 0);
        });
        return { started: true, qualityStart: startQuality };
      },
      finishFramePacingSample: () => {
        const sample = frameSampleState;
        if (!sample) return null;
        sample.unsubscribe?.();
        sample.longTaskObserver?.disconnect?.();
        sample.drawImageProbe?.restore?.();
        frameSampleState = null;
        const intervals = sample.intervals;
        const sorted = intervals.slice().sort((a, b) => a - b);
        const average = intervals.reduce((sum, value) => sum + value, 0) / Math.max(1, intervals.length);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || 0;
        const longTaskDurations = sample.longTasks.map(task => task.duration);
        const totalLongTaskMs = longTaskDurations.reduce((sum, value) => sum + value, 0);
        const durationMs = Number((performance.now() - sample.startedAt).toFixed(1));
        const drawImage = summarizeDrawImageProbe(sample.drawImageProbe?.probe, intervals.length);
        const mainThread = summarizeMainThreadProfile(sample, intervals, drawImage, durationMs);
        if (!sample.previousProfilerEnabled) {
          performanceProfiler?.setEnabled?.(false);
        }
        return {
          durationMs,
          frames: intervals.length,
          avgFrameMs: Number(average.toFixed(2)),
          p95FrameMs: Number(p95.toFixed(2)),
          framesOver50ms: sample.longFrames,
          longTaskCount: sample.longTasks.length,
          longTaskMaxMs: Number(Math.max(0, ...longTaskDurations).toFixed(1)),
          longTaskTotalMs: Number(totalLongTaskMs.toFixed(1)),
          qualityStart: sample.qualityStart,
          qualityEnd: sample.qualityEnd,
          qualityShifts: sample.qualityShifts,
          renderedStart: sample.renderedStart,
          renderedEnd: sample.renderedEnd,
          drawImage,
          mainThread
        };
      },
      saveRoundTrip: async () => {
        if (!saveSystem) {
          return { ok: false, reason: 'save-system-unavailable' };
        }

        const before = {
          creatures: world.creatures?.length || 0,
          food: world.food?.length || 0,
          props: world.sandbox?.props?.length || 0,
          t: Number(world.t?.toFixed?.(2) ?? world.t ?? 0),
          playable: playableScenarios?.getSnapshot?.()?.scenario?.id ?? null,
          moments: moments?.moments?.length ?? 0,
          watchMode: !!gameState.watchModeEnabled
        };
        const data = saveSystem.serialize(world, camera, analytics, lineageTracker, {
          source: 'browser-smoke'
        });
        const canApplyLoadedWorld = typeof world.importState === 'function';
        // Mirror the real load paths (file/autosave): hand `deserialize` the
        // active world so the main-thread fallback restores in place. Passing
        // `null` forced the exportState round-trip, which replaces real
        // Creature instances with plain objects.
        const loaded = saveSystem.deserialize(data, World, Creature, Camera, makeGenes, BiomeGenerator, world);

        const applied = applyLoadedState(loaded, 'browser-smoke');
        if (canApplyLoadedWorld && applied) {
          for (let attempt = 0; attempt < 40; attempt++) {
            await new Promise(resolve => window.setTimeout(resolve, 50));
            if ((world.creatures?.length || 0) === before.creatures) break;
          }
        }
        const after = {
          creatures: world.creatures?.length || 0,
          food: world.food?.length || 0,
          props: world.sandbox?.props?.length || 0,
          t: Number(world.t?.toFixed?.(2) ?? world.t ?? 0),
          playable: playableScenarios?.getSnapshot?.()?.scenario?.id ?? null,
          moments: moments?.moments?.length ?? 0,
          watchMode: !!gameState.watchModeEnabled,
          metadata: data.metadata?.preview ?? null
        };

        return {
          ok:
            !!applied &&
            after.creatures === before.creatures &&
            after.food >= before.food &&
            after.props === before.props &&
            after.playable === before.playable &&
            after.moments >= before.moments &&
            after.watchMode === before.watchMode &&
            Number.isFinite(after.t),
          applied: !!applied,
          workerSnapshotOnly: false,
          before,
          after
        };
      },
      selectVisibleCreature: () => {
        let visible = getVisibleCreatures(1)[0];
        if (!visible) {
          // Fallback: nearest alive creature to the camera center. Keeps the
          // smoke hook reliable while the auto-director is mid-pan and the
          // viewport momentarily contains no creatures.
          const cx = camera?.x ?? world.width * 0.5;
          const cy = camera?.y ?? world.height * 0.5;
          let nearest = null;
          let best = Infinity;
          for (const candidate of world.creatures || []) {
            if (!candidate || candidate.alive === false) continue;
            const dx = candidate.x - cx;
            const dy = candidate.y - cy;
            const distSq = dx * dx + dy * dy;
            if (distSq < best) {
              best = distSq;
              nearest = candidate;
            }
          }
          if (nearest) visible = { id: nearest.id };
        }
        if (!visible) return { ok: false, reason: 'no-visible-creature' };
        gameState.selectCreature(visible.id);
        const creature = world.registry?.get?.(visible.id) || world.creatures?.find(item => item.id === visible.id);
        if (creature && camera?.travelTo) {
          camera.travelTo(creature.x, creature.y, { zoom: 0.92, duration: 0.25 });
        }
        uiController?.updateSelectedInfo?.();
        return { ok: true, id: visible.id };
      },
      setPaused: (paused = true) => {
        gameState.paused = !!paused;
        return { paused: gameState.paused };
      },
      playableCatalog: () => ({
        count: playableScenarios?.getScenarios?.()?.length || 0,
        scenarios:
          playableScenarios?.getScenarios?.().map(item => ({
            id: item.id,
            name: item.name,
            objective: item.objective,
            progress: item.progress || null
          })) || []
      }),
      startScenario: (id = 'first_ecosystem') => {
        const snapshot =
          gameDirector?.startScenario?.(id, { announce: false }) ||
          playableScenarios?.startScenario?.(id, { announce: false }) ||
          null;
        uiController?.updateSessionMetaVisibility?.();
        uiController?.renderPlayableDirector?.(snapshot?.playable || snapshot);
        return snapshot;
      },
      directorState: () => gameDirector?.getSnapshot?.() ?? null,
      accessibilitySummary: () => buildCurrentAccessibilitySummary(),
      profileState: () => buildBrowserProfileSnapshot(),
      announceAccessibilitySummary: (force = true) => announceAccessibilitySummary(force),
      setGodTool: (tool = 'food') => {
        godToolSystem?.setTool?.(tool, { source: 'smoke', announce: false });
        if (!godToolSystem) {
          uiController?.setGodModeActive?.(true, { source: 'smoke' });
          uiController?.setGodTool?.(tool, { source: 'smoke', announce: false });
        }
        return {
          active: !!gameState.godModeActive,
          tool: gameState.godModeTool || null,
          hint: document.querySelector('.god-mode-hint')?.textContent || ''
        };
      },
      saveSlotPreview: async (slot = 1) => {
        if (!saveSystem) return { ok: false, reason: 'save-system-unavailable' };
        await saveSystem.saveToSlot(slot, world, camera, analytics, lineageTracker, 'Smoke preview');
        const info = saveSystem.getSaveSlots?.().find(item => item.slot === slot);
        return {
          ok: !!info && !info.empty && !info.error,
          info
        };
      },
      upgradeState: () => upgradeController?.getSnapshot?.() ?? null,
      showUpgradePanel: (options = {}) => {
        upgradeController?.setPanelVisible?.(true, options);
        return upgradeController?.getSnapshot?.() ?? null;
      },
      showAchievementToastForSmoke: () => {
        achievements?.showNotification?.(
          {
            icon: '★',
            name: 'Smoke Toast Bounds',
            xp: 1
          },
          { forceFallback: true }
        );
        const toast = document.querySelector('.achievement-notification');
        const toastRect = getSmokeRect(toast);
        const inspectorRect = getSmokeRect(document.getElementById('inspector'));
        const upgradePanelRect = getSmokeRect(document.getElementById('upgrade-panel'));
        return {
          ok: !!toastRect,
          toast: toastRect,
          inspector: inspectorRect,
          upgradePanel: upgradePanelRect,
          overlapsInspector: rectsOverlap(toastRect, inspectorRect),
          overlapsUpgradePanel: rectsOverlap(toastRect, upgradePanelRect),
          text: toast?.textContent?.trim?.().replace(/\s+/g, ' ').slice(0, 120) || ''
        };
      },
      clearAchievementToastsForSmoke: () => {
        document.querySelectorAll('.achievement-notification').forEach(toast => toast.remove());
        return true;
      },
      runtimeModePreference: () => ({
        activeMode: runtimeModePreference.mode,
        source: runtimeModePreference.source,
        workerMode: USE_SIM_WORKER,
        stored: readStoredRuntimeMode()
      }),
      runtimeModeControlState: () => {
        const toggle = document.getElementById('toggle-worker-runtime');
        const note = document.getElementById('runtime-mode-note');
        return {
          exists: !!toggle,
          checked: !!toggle?.checked,
          note: note?.textContent || '',
          activeMode: runtimeModePreference.mode,
          source: runtimeModePreference.source,
          stored: readStoredRuntimeMode()
        };
      },
      runtimeDiagnostics: () => world.getRuntimeDiagnostics?.() ?? null,
      setRuntimeModePreference: (mode = 'main') => ({
        ok: !!writeStoredRuntimeMode(mode),
        requested: String(mode || ''),
        stored: readStoredRuntimeMode(),
        activeMode: runtimeModePreference.mode,
        workerMode: USE_SIM_WORKER
      }),
      applyRecipe: (id = 'peaceful_meadow') => upgradeController?.applyRecipe?.(id) ?? false,
      setReadabilityMode: (id = 'normal') => {
        upgradeController?.setReadabilityMode?.(id, { announce: false });
        return upgradeController?.getSnapshot?.() ?? null;
      },
      setFollowMode: (id = 'youngest') => {
        const target = upgradeController?.setFollowMode?.(id) ?? null;
        return target ? { ok: true, id: target.id } : { ok: false };
      },
      createPostcard: () => upgradeController?.createPostcard?.() ?? null,
      runBalanceProbe: (seconds = 180) => upgradeController?.runBalanceProbe?.(seconds) ?? null,
      runUpgradeAction: (id = 'paint_food') => upgradeController?.runQuickAction?.(id) ?? false,
      scenarioHistory: () => upgradeController?.getScenarioHistory?.() ?? [],
      setSelectedNickname: (name = 'Scout') => {
        const id = gameState.selectedId || gameState.pinnedId;
        return upgradeController?.setNickname?.(id, name) ?? false;
      },
      runInteractionProbe: () => {
        const visible = getVisibleCreatures(1)[0];
        const creature =
          (visible && (world.registry?.get?.(visible.id) || world.creatures?.find(item => item.id === visible.id))) ||
          world.creatures?.find(item => item?.alive !== false);
        if (!creature) return { ok: false, reason: 'no-creature' };

        const before = {
          throws: gameLoop?.curiosityState?.throwCount ?? 0,
          props: gameLoop?.curiosityState?.propCount ?? 0,
          propTotal: world.sandbox?.props?.length ?? 0
        };
        const x = Math.max(40, Math.min((world.width || 0) - 40, Number(creature.x) || 0));
        const y = Math.max(40, Math.min((world.height || 0) - 40, Number(creature.y) || 0));

        creature.x = x;
        creature.y = y;
        creature.isGrabbed = false;
        gameState.selectCreature(creature.id);
        camera.x = x;
        camera.y = y;
        camera.targetX = x;
        camera.targetY = y;
        creature.applyImpulse?.(260, -90, { decay: 6, cap: 320 });
        eventSystem.emit(GameEvents.CREATURE_THROWN, { creatureId: creature.id, speed: 180 });

        const prop = world.sandbox?.addProp?.('bounce', x - 6, y, { radius: 58, strength: 300 });
        world.sandbox?.update?.(1 / 60);
        gameLoop?.render?.(1 / 60);
        uiController?.updateSelectedInfo?.();

        const after = {
          throws: gameLoop?.curiosityState?.throwCount ?? 0,
          props: gameLoop?.curiosityState?.propCount ?? 0,
          propTotal: world.sandbox?.props?.length ?? 0,
          impulse: {
            vx: Number(creature.externalImpulse?.vx?.toFixed?.(1) ?? creature.externalImpulse?.vx ?? 0),
            vy: Number(creature.externalImpulse?.vy?.toFixed?.(1) ?? creature.externalImpulse?.vy ?? 0)
          }
        };

        return {
          ok: after.throws > before.throws && after.props > before.props,
          creatureId: creature.id,
          propId: prop?.id ?? null,
          before,
          after
        };
      },
      completeScenarioForSmoke: (id = 'first_ecosystem') => {
        if (!playableScenarios) return { ok: false, reason: 'playable-unavailable' };
        const started =
          gameDirector?.startScenario?.(id, { announce: false }) ||
          playableScenarios.startScenario?.(id, { announce: false }) ||
          null;
        const run = playableScenarios.activeRun;
        if (!run) return { ok: false, reason: 'scenario-did-not-start', started };
        run.elapsed = Number(run.scenario?.targetSeconds || 120);
        run.progress = 1;
        playableScenarios._completeRun?.();
        const playable = playableScenarios.getSnapshot?.() ?? null;
        upgradeController?.scanDiscoveries?.();
        upgradeController?.renderPanel?.();
        uiController?.updateSessionMetaVisibility?.();
        uiController?.renderPlayableDirector?.(playable);
        return {
          ok: playable?.state === 'complete',
          playable,
          upgrades: upgradeController?.getSnapshot?.() ?? null
        };
      },
      geneEditorPrefsRoundTrip: async () => {
        const editor = await ensureGeneEditor();
        const before = editor.getPreferenceSnapshot();
        const target = {
          genes: {
            ...before.genes,
            speed: 1.65,
            hue: 208,
            diet: 0.42,
            aggression: 1.35
          },
          spawnCount: 4,
          spawnSpread: 120
        };

        const applied = editor.applyPreferenceSnapshot(target, { persist: true, sync: false });
        const stored = editor.readSavedPreferences();

        editor.applyPreferenceSnapshot(
          {
            genes: { speed: 0.25, hue: 1, diet: 0, aggression: 0.4 },
            spawnCount: 1,
            spawnSpread: 0
          },
          { persist: false, sync: false }
        );
        const restored = editor.reloadSavedPreferences();
        editor.applyPreferenceSnapshot(before, { persist: true, sync: true });

        const matches = snapshot =>
          snapshot &&
          Math.abs(Number(snapshot.genes?.speed) - target.genes.speed) < 0.001 &&
          Math.abs(Number(snapshot.genes?.diet) - target.genes.diet) < 0.001 &&
          Math.abs(Number(snapshot.genes?.aggression) - target.genes.aggression) < 0.001 &&
          Number(snapshot.genes?.hue) === target.genes.hue &&
          Number(snapshot.spawnCount) === target.spawnCount &&
          Number(snapshot.spawnSpread) === target.spawnSpread;

        return {
          ok: matches(applied) && matches(stored) && matches(restored),
          applied,
          stored,
          restored
        };
      },
      perfBudget: () => {
        const rendererStats = renderer?.performance?.getStats?.() ?? renderer?.performance?.stats ?? {};
        const rendered = Number(rendererStats.rendered ?? renderer?.renderedCount ?? 0) || 0;
        const culled = Number(rendererStats.culled ?? renderer?.culledCount ?? 0) || 0;
        const totalObjects = Number(rendererStats.totalObjects ?? rendered + culled) || 0;

        return {
          fps: Number(gameState.fps?.toFixed?.(1) ?? 0),
          rendered,
          culled,
          totalObjects,
          // Frame-pacing provenance for realtime tooling: distinguishes
          // animation-frame runs from deterministic advanceTime soaks.
          timing: {
            mode: 'animation-frame',
            advanceCalls: advanceCallCount,
            sampledFps: Number((gameLoop?._measuredFps ?? 0).toFixed(1)),
            frameTimeMs: Number((1000 / Math.max(1, gameLoop?._measuredFps || 60)).toFixed(2))
          },
          renderer: {
            rendered: Number(rendererStats.rendered ?? rendered) || 0,
            culled: Number(rendererStats.culled ?? culled) || 0,
            totalObjects,
            cullRatio: Number(rendererStats.cullRatio?.toFixed?.(3) ?? rendererStats.cullRatio ?? 0),
            renderEfficiency: Number(
              rendererStats.renderEfficiency?.toFixed?.(3) ?? rendererStats.renderEfficiency ?? 0
            ),
            quality: renderer?.performance?.getCurrentQuality?.() || renderer?.performance?.currentQuality || null
          },
          gameStateCounters: {
            rendered: gameState.renderedCount || 0,
            culled: gameState.culledCount || 0
          },
          canvas: {
            width: canvas.width,
            height: canvas.height,
            cssWidth: Number(canvas.getBoundingClientRect().width.toFixed(0)),
            cssHeight: Number(canvas.getBoundingClientRect().height.toFixed(0))
          },
          world: {
            creatures: world.creatures?.length || 0,
            food: world.food?.length || 0,
            particles: world.particles?.particles?.length || 0,
            maxParticles: world.particles?.maxParticles ?? 0,
            scalarFieldStepInterval: world.scalarFieldStepInterval ?? null,
            particleSpriteCached: !!world.particles?._particleSpriteRuntime?.frames?.length,
            particleSpritePending: !!world.particles?._particleSpriteRequest
          },
          assets: {
            registeredSprites: assetLoader.spriteSheets?.size ?? 0,
            legacySprites: assetLoader.assets?.size ?? 0,
            tintedSpriteVariants: assetLoader.tintedSpriteCache?.size ?? 0,
            untintedSpriteVariants: assetLoader.untintedSpriteCache?.size ?? 0
          },
          runtime: {
            workerMode: USE_SIM_WORKER,
            runtimeModePreference: runtimeModePreference.mode,
            runtimeModeSource: runtimeModePreference.source,
            runtimeModeStored: readStoredRuntimeMode(),
            workerReady: USE_SIM_WORKER ? !!world.isReady : null,
            workerPendingMessages: USE_SIM_WORKER ? Number(world.queue?.length || 0) : null,
            workerSnapshotTime: USE_SIM_WORKER ? Number(world.t?.toFixed?.(2) ?? world.t ?? 0) : null,
            workerDiagnostics: world.getRuntimeDiagnostics?.() ?? null
          }
        };
      }
    };
  }

  // ============================================================================
  // START GAME LOOP
  // ============================================================================

  // Start the modular game loop
  errorHandler.safeExecute(
    () => {
      gameLoop.start();
    },
    'Game loop startup',
    () => {
      errorHandler.criticalError(new Error('Failed to start game loop'), 'Game loop startup');
    }
  );

  // ============================================================================
  // UI AUTO-HIDE SYSTEM
  // ============================================================================

  errorHandler.safeExecute(() => {
    const stats = document.getElementById('stats');

    // Auto-hide check interval
    setInterval(() => {
      const cameraMoving = camera?.isMoving || false;

      // Fade stats when camera moving
      if (stats) {
        if (cameraMoving) {
          stats.classList.add('faded');
        } else {
          stats.classList.remove('faded');
        }
      }
    }, 500);

    console.debug('✨ UI auto-hide system initialized');
  }, 'UI auto-hide system');

  // ============================================================================
  // EXPORTS FOR DEBUGGING
  // ============================================================================

  fieldStation = installFieldStation({
    world,
    gameState,
    camera,
    saveSystem,
    playableScenarios,
    moments,
    controlStrip,
    upgradeController,
    SimulationWorker
  });
  setupDevExports({
    renderGameToText,
    advanceTime,
    debugConsole,
    world,
    camera,
    tools,
    audio,
    achievements,
    tutorial,
    gameState,
    inputManager,
    uiController,
    gameLoop,
    errorHandler,
    notifications,
    performanceProfiler,
    configManager,
    campaignSystemInstance,
    diseaseSystem,
    gameplayModes,
    sessionGoals,
    playableScenarios,
    gameDirector,
    upgradeController
  });

  console.debug('🎉 Creature Sandbox initialized successfully!');
  console.debug('💡 Use the debug console (`) for advanced debugging tools');
}
