/**
 * UI Controller - Centralized UI state and DOM manipulation
 * Handles all UI updates and event bindings
 */
import { gameState } from './game-state.js';
import { domCache } from './dom-cache.js';
import { eventSystem, GameEvents } from './event-system.js';
import { isMobileDevice } from './device-profile.js';
import { SANDBOX_PROP_TYPES } from './sandbox-props.js';
import { clamp } from './utils.js';
import { BehaviorConfig, setBehaviorWeights } from './behavior.js';
import { togglePerformanceMonitor } from './performance-profiler.js';
import { renderIcon } from './icon-glyphs.js';

import { applyUiExportMethods } from './ui-controller-exports.js';
import { applyUiGameModeMethods } from './ui-controller-game-mode.js';
import { applyUiPlayableMethods } from './ui-controller-playable.js';
import { applyUiWatchMethods } from './ui-controller-watch.js';
import { applyUiGodModeMethods } from './ui-controller-god-mode.js';
import { DEFAULT_SPAWN_TYPE, applyUiSpawnMethods } from './ui-controller-spawn.js';
import { applyUiAchievementsMethods } from './ui-controller-achievements.js';
import { applyUiPanelMethods } from './ui-controller-panels.js';
import { GOD_TOOL_REGISTRY } from './game/god-tool-system.js';

// Local helper to validate notification subsystem shape without relying on external export
export function isNotificationSystem(candidate) {
  return (
    !!candidate &&
    typeof candidate.show === 'function' &&
    typeof candidate.update === 'function' &&
    typeof candidate.draw === 'function'
  );
}

export class UIController {
  constructor(world, camera, tools, subsystems = {}) {
    this.world = world;
    this.camera = camera;
    this.tools = tools;
    this.lastSpawnType = DEFAULT_SPAWN_TYPE;
    this.propTypeOrder = Object.keys(SANDBOX_PROP_TYPES);

    // Store subsystems for enhanced integration
    this.subsystems = subsystems;
    this.tutorial = subsystems.tutorial;
    this.achievements = subsystems.achievements;
    this.audio = subsystems.audio;
    this.notifications = isNotificationSystem(subsystems.notifications) ? subsystems.notifications : null;
    this.debugConsole = subsystems.debugConsole;
    this.geneEditor = subsystems.geneEditor;
    this.ecoHealth = subsystems.ecoHealth;
    this.gameplayModes = subsystems.gameplayModes;
    this.sessionGoals = subsystems.sessionGoals;
    this.playableScenarios = subsystems.playableScenarios;
    this.autoDirector = subsystems.autoDirector;
    this.moments = subsystems.moments;

    this.boundHandlers = {
      onPause: this.onPause.bind(this),
      onStep: this.onStep.bind(this),
      onFood: this.onFood.bind(this),
      onSaveGame: this.onSaveGame.bind(this),
      onLoadGame: this.onLoadGame.bind(this),
      onBehaviorChange: this.onBehaviorChange.bind(this),

      onPropTool: this.onPropTool.bind(this),
      onGodModeToggle: this.onGodModeToggle.bind(this),
      onGodModeExit: this.onGodModeExit.bind(this),
      onGodToolSelect: this.onGodToolSelect.bind(this),
      onFeaturesToggle: this.onFeaturesToggle.bind(this),
      onSoundToggle: this.onSoundToggle.bind(this),
      onScenarioToggle: this.onScenarioToggle.bind(this),
      onAchievementsToggle: this.onAchievementsToggle.bind(this),
      onAchievementsReset: this.onAchievementsReset.bind(this),
      onGeneEditorToggle: this.onGeneEditorToggle.bind(this),
      onEcoHealthToggle: this.onEcoHealthToggle.bind(this),
      onAnalyticsToggle: this.onAnalyticsToggle.bind(this),
      onDebugToggle: this.onDebugToggle.bind(this),
      onPerformanceToggle: this.onPerformanceToggle.bind(this),
      onSessionMetaToggle: this.onSessionMetaToggle.bind(this),
      onCampaignToggle: this.onCampaignToggle.bind(this),
      onModeChange: this.onModeChange.bind(this),
      onModeCycle: this.onModeCycle.bind(this),
      onRefreshGoals: this.onRefreshGoals.bind(this),
      onPlayableScenarioStart: this.onPlayableScenarioStart.bind(this),

      onWatchModeToggle: this.onWatchModeToggle.bind(this),
      onWatchPause: this.onWatchPause.bind(this),
      onWatchSpeed: this.onWatchSpeed.bind(this),
      onWatchFollow: this.onWatchFollow.bind(this),
      onWatchMoments: this.onWatchMoments.bind(this),
      onWatchGodMode: this.onWatchGodMode.bind(this),
      onWatchRecenter: this.onWatchRecenter.bind(this),

      onReplayTutorial: this.onReplayTutorial.bind(this)
    };

    // Setup event listeners for enhanced systems
    this.setupEventListeners();

    this.initialize();
  }

  /**
   * Setup event listeners for enhanced systems
   */
  setupEventListeners() {
    // Performance alerts are now silent by default
    // They only show when explicitly enabled via performanceProfiler.setOverlayAlerts(true)
    eventSystem.on('performance:alert', alert => {
      // Only show if notifications are configured to show performance alerts
      if (this.hasNotifications() && this.notifications.showPerformanceAlerts) {
        this.notifications.show(alert.message, 'performance', 3000);
      }
    });

    // Generic UI notifications (campaign, disease, etc.)
    eventSystem.on(GameEvents.NOTIFICATION, data => {
      if (!data || !this.hasNotifications()) return;
      const message = data.message || '';
      if (!message) return;
      this.notifications.show(message, data.type || 'info', data.duration || 3000);
    });

    eventSystem.on(GameEvents.GOD_MODE_TOGGLE, data => {
      this.setGodModeActive(!gameState.godModeActive, { source: data?.source || 'gesture' });
    });

    eventSystem.on('gene-editor:arm', () => {
      // Close the editor and its mobile scrim before the one-shot map
      // placement. Preserve the configured genes in the loaded editor.
      this.setPanelVisibility(document.getElementById('gene-editor-panel'), false);
      this.tools?.setMode?.('spawn');
      eventSystem.emit('tool:changed', { mode: 'spawn' });
      this.updateSandboxUiVisibility();
    });

    eventSystem.on('god:tool-changed', data => {
      const tool = data?.tool;
      if (!tool) return;
      this.setGodTool(tool, {
        source: data?.source || 'event',
        announce: data?.source === 'hotkey'
      });
    });

    // This controller presents unlocks itself, so the achievement system's own
    // fallback DOM toast must stand down or the player sees both.
    this.achievements?.useExternalNotifications?.(true);

    // Listen for achievement unlocks
    eventSystem.on(GameEvents.ACHIEVEMENT_UNLOCKED, data => {
      const notificationsEnabled = this.achievements?.notificationsEnabled !== false;
      if (this.hasNotifications() && notificationsEnabled) {
        this.notifications.show(`Achievement unlocked · ${data.name}`, 'achievement', 3000);
      }
      if (this.audio) {
        this.audio.playSound('achievement');
      }
      this.renderAchievementsPanel();
    });

    // XP grants (campaign rewards, etc.)
    eventSystem.on(GameEvents.ACHIEVEMENT_XP, data => {
      const amount = Number(data?.amount) || 0;
      const levelUp = !!data?.levelUp;
      const notificationsEnabled = this.achievements?.notificationsEnabled !== false;
      // A silent grant is one bundled into an achievement unlock, which raises
      // its own toast naming the award — a second "+N XP" pill is noise.
      const silent = !!data?.silent && !levelUp;
      if (this.hasNotifications() && notificationsEnabled && !silent && (amount > 0 || levelUp)) {
        const message = levelUp
          ? `Level ${Number(data?.level) || this.achievements?.level || 1} reached`
          : `+${amount} XP`;
        if (message) {
          this.notifications.show(message, 'achievement', levelUp ? 2600 : 2200);
        }
      }
      if (levelUp && this.world?.particles) {
        const fxX = this.camera?.x ?? this.world.width * 0.5;
        const fxY = this.camera?.y ?? this.world.height * 0.5;
        this.world.particles.emit(fxX, fxY, 'levelup');
        this.world.particles.triggerShake?.(3.5);
      }
      this.renderAchievementsPanel();
    });

    // Live progress updates
    eventSystem.on(GameEvents.ACHIEVEMENT_PROGRESS, () => {
      this.renderAchievementsPanel();
    });

    eventSystem.on(GameEvents.GAME_MODE_CHANGED, data => {
      this.renderGameMode(data);
    });

    eventSystem.on(GameEvents.SESSION_GOAL_UPDATED, goals => {
      this.renderSessionGoals(goals);
    });

    eventSystem.on(GameEvents.SESSION_GOAL_COMPLETED, _goal => {
      const card = domCache.get('goalCard');
      if (card) {
        card.classList.add('pulse');
        setTimeout(() => card.classList.remove('pulse'), 400);
      }
      if (this.audio) this.audio.playUISound?.('success');
    });

    eventSystem.on('playable:updated', snapshot => {
      this.renderPlayableDirector(snapshot);
      this.syncExpeditionRuleControls(snapshot);
      if (snapshot?.active) {
        this.updateSessionMetaVisibility();
      } else {
        document.body.classList.remove('expedition-entry');
      }
    });

    // Listen for game pause/resume events (from blur/focus)
    eventSystem.on('game:paused', () => {
      this.updatePauseButton();
    });

    eventSystem.on('game:resumed', () => {
      this.updatePauseButton();
    });

    // Tool change events (from keyboard shortcuts)
    eventSystem.on('tool:changed', data => {
      if (data?.mode) {
        // An explicit normal tool is a mode transition. God powers are chosen
        // via god:tool-changed, not this event, so Observe can never secretly
        // leave Remove/Curse/Food armed under its highlighted icon.
        if (gameState.godModeActive) this.setGodModeActive(false, { source: 'canvas-tool' });
        this.updateToolIndicator(data.mode);
      }
    });
  }

  /**
   * Initialize UI event bindings
   */
  initialize() {
    this.bindCoreControls();

    this.bindPropControls();
    this.bindGodModeControls();
    this.bindPanelControls();
    this.bindScenarioControls();
    this.bindInteractionHintControls();
    this.bindBehaviorControls();
    this.bindEnhancedControls();
    this.bindChaosControls();
    this.bindFeaturesEnhancements();
    this.bindGameplayModeControls();
    this.bindSessionGoalControls();
    this.bindPlayableControls();
    this.bindWatchControls();
    this.bindSliderFills();
    this.applyMobileDefaults();
    this.bindResponsiveLayoutSync();
    this.updateInspectorVisibility();

    this.updateSessionMetaVisibility();
    this.applySpawnSelection(gameState.selectedCreatureType || this.lastSpawnType, { silent: true });
    this.setPropType(gameState.selectedPropType || 'bounce');
    this.updateSandboxUiVisibility();
    this.updateGodModeUI();
    this.updateWatchModeUI();
  }

  applyMobileDefaults() {
    if (this.mobileDefaultsApplied) return;
    const isMobile =
      document.body.classList.contains('mobile-device') ||
      (window.matchMedia && window.matchMedia('(max-width: 768px)').matches);
    if (!isMobile) return;

    this.mobileDefaultsApplied = true;
    gameState.inspectorVisible = false;
    gameState.inspectorAutoOpen = false;
    gameState.sessionMetaVisible = false;

    const panels = [
      document.getElementById('scenario-panel'),
      document.getElementById('gene-editor-panel'),
      document.getElementById('eco-health-panel'),
      document.getElementById('achievements-panel'),
      document.getElementById('features-panel')
    ];

    for (const panel of panels) {
      if (!panel) continue;
      panel.classList.add('hidden');
      panel.setAttribute('aria-hidden', 'true');
    }
  }

  bindResponsiveLayoutSync() {
    if (this.responsiveLayoutSyncBound) return;
    this.responsiveLayoutSyncBound = true;
    const sync = () => {
      const isMobile =
        document.body.classList.contains('mobile-device') ||
        (window.matchMedia && window.matchMedia('(max-width: 768px)').matches);
      if (!isMobile) return;

      this.mobileDefaultsApplied = false;
      this.applyMobileDefaults();
      this.closeMajorPanels?.();
      this.updateInspectorVisibility();
      this.updateSessionMetaVisibility();
      this.updateSandboxUiVisibility();
    };

    window.addEventListener('creature:mobile-layout-change', sync);
  }

  /**
   * Check if notifications subsystem is available
   */
  hasNotifications() {
    return isNotificationSystem(this.notifications);
  }

  blurFocusedDescendant(container) {
    const active = document.activeElement;
    if (container && active instanceof HTMLElement && container.contains(active)) {
      active.blur();
    }
  }

  /**
   * Bind core game controls
   */
  bindCoreControls() {
    // Panel overlay (mobile — closes panels on tap outside)
    const panelOverlay = document.querySelector('.panel-overlay');
    if (panelOverlay) {
      panelOverlay.addEventListener('click', () => {
        this.closeMajorPanels();
        const inspector = domCache.get('inspector');
        if (inspector) inspector.classList.add('hidden');
        gameState.inspectorVisible = false;
        this.updateInspectorVisibility();
      });
    }

    // Export buttons
    const exportBtn = domCache.get('exportBtn');
    const exportCSVBtn = domCache.get('exportCSVBtn');
    const exportGenesBtn = domCache.get('exportGenesBtn');

    if (exportBtn) exportBtn.addEventListener('click', () => this.exportSnapshot());
    if (exportCSVBtn) exportCSVBtn.addEventListener('click', () => this.exportCSV());
    if (exportGenesBtn) exportGenesBtn.addEventListener('click', () => this.exportGenesCSV());

    // Inspector controls
    const showInspectorBtn = domCache.get('showInspectorBtn');
    const closeInspectorBtn = domCache.get('closeInspectorBtn');
    const minimizeInspectorBtn = domCache.get('minimizeInspectorBtn');
    const inspector = domCache.get('inspector');

    if (showInspectorBtn) {
      showInspectorBtn.addEventListener('click', () => {
        if (inspector) inspector.classList.remove('minimized');
        this.setInspectorVisibility(true, true);
      });
    }
    if (closeInspectorBtn) {
      closeInspectorBtn.addEventListener('click', () => {
        if (this.gameLoop?.dismissSelectedCreature) this.gameLoop.dismissSelectedCreature();
        else this.setInspectorVisibility(false, false);
      });
    }
    if (minimizeInspectorBtn && inspector) {
      minimizeInspectorBtn.addEventListener('click', () => {
        inspector.classList.toggle('minimized');
      });
    }

    // Quick action buttons (spawn food)
    const spawnFoodBtn = domCache.get('spawnFoodBtn');
    if (spawnFoodBtn) {
      spawnFoodBtn.addEventListener('click', this.boundHandlers.onFood);
    }

    // Spawn creature button and dropdown
    this.bindSpawnCreatureControls();
  }

  bindInteractionHintControls() {
    const hint = domCache.get('interactionHint');
    const hintClose = domCache.get('interactionHintClose');
    if (hintClose) {
      hintClose.addEventListener('click', event => {
        event.stopPropagation();
        this.dismissInteractionHint();
      });
    }

    document.addEventListener('pointerdown', event => {
      if (!hint || hint.classList.contains('hidden')) return;
      if (!hint.contains(event.target)) {
        this.dismissInteractionHint();
      }
    });
  }

  /**
   * Bind behavior weight controls
   */
  bindBehaviorControls() {
    const forageSlider = domCache.get('forageSlider');
    const wanderSlider = domCache.get('wanderSlider');
    const restSlider = domCache.get('restSlider');

    if (forageSlider) forageSlider.addEventListener('input', this.boundHandlers.onBehaviorChange);
    if (wanderSlider) wanderSlider.addEventListener('input', this.boundHandlers.onBehaviorChange);
    if (restSlider) restSlider.addEventListener('input', this.boundHandlers.onBehaviorChange);

    // Initialize behavior weights
    this.updateBehaviorWeights();
  }

  /**
   * Bind enhanced system controls
   */
  bindEnhancedControls() {
    const analyticsToggle = domCache.get('analytics-dashboard-toggle');
    const debugToggle = domCache.get('debug-console-toggle');
    const performanceToggle = domCache.get('performance-monitor-toggle');

    if (analyticsToggle) analyticsToggle.setAttribute('aria-label', 'Toggle analytics dashboard');
    if (debugToggle) debugToggle.setAttribute('aria-label', 'Toggle debug console');
    if (performanceToggle) performanceToggle.setAttribute('aria-label', 'Toggle performance monitor');
  }

  bindChaosControls() {
    const chaosSlider = domCache.get('chaosSlider');
    const chaosValue = domCache.get('chaosValue');
    if (!chaosSlider) return;

    const stored =
      typeof window !== 'undefined' ? Number(window.localStorage?.getItem('creatureSandboxChaosLevel')) : null;
    const initialLevel = Number.isFinite(stored) ? stored : gameState.chaosLevel;
    const safeLevel = clamp(initialLevel, 0, 1);
    gameState.chaosLevel = safeLevel;
    if (this.world?.setChaosLevel) {
      this.world.setChaosLevel(safeLevel);
    }

    chaosSlider.value = String(Math.round(safeLevel * 100));
    if (chaosValue) {
      chaosValue.textContent = `${Math.round(safeLevel * 100)}%`;
    }

    chaosSlider.addEventListener('input', () => {
      const level = clamp(Number(chaosSlider.value) / 100, 0, 1);
      gameState.chaosLevel = level;
      if (this.world?.setChaosLevel) {
        this.world.setChaosLevel(level);
      }
      if (chaosValue) {
        chaosValue.textContent = `${Math.round(level * 100)}%`;
      }
      if (typeof window !== 'undefined') {
        window.localStorage?.setItem('creatureSandboxChaosLevel', String(level));
      }
    });
  }

  /**
   * Update pause button state
   */
  _setPauseGlyph(button, isPaused) {
    // Prefer swapping the SVG <use> reference; falling back to an emoji
    // textContent write only when the element has no icon sprite (assigning
    // textContent destroys the sprite for every later update).
    const use = button?.querySelector?.('.ctrl-glyph use');
    if (use) {
      use.setAttribute('href', isPaused ? '#i-play' : '#i-pause');
      return;
    }
    button.textContent = isPaused ? '▶️' : '⏸️';
  }

  updatePauseButton() {
    const pauseBtn = domCache.get('pauseBtn');
    if (pauseBtn) {
      this._setPauseGlyph(pauseBtn, gameState.paused);
      pauseBtn.setAttribute('aria-label', gameState.paused ? 'Resume simulation' : 'Pause simulation');
      pauseBtn.setAttribute('aria-pressed', gameState.paused ? 'true' : 'false');
      pauseBtn.classList.toggle('active', gameState.paused);
    }

    const watchPauseBtn = domCache.get('watchPauseBtn');
    if (watchPauseBtn) {
      this._setPauseGlyph(watchPauseBtn, gameState.paused);
      watchPauseBtn.setAttribute('aria-pressed', gameState.paused ? 'true' : 'false');
      watchPauseBtn.setAttribute('aria-label', gameState.paused ? 'Resume simulation' : 'Pause simulation');
      watchPauseBtn.classList.toggle('active', gameState.paused);
    }
  }

  updateSessionMetaVisibility() {
    const sessionMeta = domCache.get('sessionMeta');
    const modeBtn = domCache.get('modeBtn');
    const isVisible = gameState.sessionMetaVisible !== false;

    if (sessionMeta) {
      sessionMeta.classList.toggle('hidden', !isVisible);
      sessionMeta.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
    }

    if (modeBtn) {
      modeBtn.setAttribute('aria-pressed', isVisible ? 'true' : 'false');
      modeBtn.setAttribute('aria-expanded', isVisible ? 'true' : 'false');
      modeBtn.setAttribute('aria-label', isVisible ? 'Hide modes and goals' : 'Show modes and goals');
      modeBtn.title = isVisible ? 'Hide modes and goals' : 'Show modes and goals';
    }
  }

  updateSandboxUiVisibility() {
    const quickActions = domCache.get('quickActions');
    const mobileQuickActions = domCache.get('mobileQuickActions');
    const interactionHint = domCache.get('interactionHint');
    const scenarioPanel = domCache.get('scenarioPanel') || document.getElementById('scenario-panel');
    const geneEditorPanel = domCache.get('geneEditorPanel') || document.getElementById('gene-editor-panel');
    const editorOpen =
      (scenarioPanel && !scenarioPanel.classList.contains('hidden')) ||
      (geneEditorPanel && !geneEditorPanel.classList.contains('hidden'));
    const godModeActive = gameState.godModeActive;
    const watchMode = gameState.watchModeEnabled;

    if (quickActions) quickActions.classList.toggle('hidden', editorOpen || godModeActive || watchMode);
    if (mobileQuickActions) mobileQuickActions.classList.toggle('hidden', editorOpen || godModeActive || watchMode);
    if (interactionHint) {
      interactionHint.classList.toggle('hidden', editorOpen || godModeActive || watchMode);
      interactionHint.setAttribute('aria-hidden', editorOpen || godModeActive || watchMode ? 'true' : 'false');
    }
  }

  dismissInteractionHint() {
    const hint = domCache.get('interactionHint');
    if (!hint) return;
    const promptId = gameState.curiosityPrompt?.id;
    if (promptId) {
      gameState.curiosityPromptDismissed.add(promptId);
      gameState.curiosityPrompt = null;
    }
    hint.dataset.dismissed = 'true';
    hint.classList.add('hidden');
    hint.setAttribute('aria-hidden', 'true');
  }

  /**
   * Update behavior weight sliders
   */
  updateBehaviorWeights() {
    const forageSlider = domCache.get('forageSlider');
    const wanderSlider = domCache.get('wanderSlider');
    const restSlider = domCache.get('restSlider');

    if (forageSlider) forageSlider.value = BehaviorConfig.forageWeight;
    if (wanderSlider) wanderSlider.value = BehaviorConfig.wanderWeight;
    if (restSlider) restSlider.value = BehaviorConfig.restWeight;
  }

  /**
   * Update inspector visibility
   */
  updateInspectorVisibility() {
    const inspector = domCache.get('inspector');
    const showBtn = domCache.get('showInspectorBtn');

    if (gameState.inspectorVisible) {
      if (inspector) inspector.classList.remove('hidden');
      if (inspector) inspector.setAttribute('aria-hidden', 'false');
      if (showBtn) {
        showBtn.classList.add('hidden');
        showBtn.setAttribute('aria-hidden', 'true');
      }
    } else {
      if (inspector) inspector.classList.add('hidden');
      if (inspector) inspector.setAttribute('aria-hidden', 'true');
      if (showBtn) {
        showBtn.classList.remove('hidden');
        showBtn.setAttribute('aria-hidden', 'false');
      }
    }
    const isMobile = isMobileDevice();
    if (isMobile) {
      const anyPanelOrInspectorOpen = document.querySelector('.panel:not(.hidden), #inspector:not(.hidden)');
      document.body.classList.toggle('panel-open', !!anyPanelOrInspectorOpen);
      document.body.classList.toggle('inspector-sheet-open', !!document.querySelector('#inspector:not(.hidden)'));
    } else {
      document.body.classList.remove('panel-open');
      document.body.classList.remove('inspector-sheet-open');
    }
  }

  setInspectorVisibility(visible, autoOpen = visible) {
    gameState.setInspectorVisible(visible);
    gameState.setInspectorAutoOpen(autoOpen);
    this.updateInspectorVisibility();
  }

  /**
   * Update performance metrics display
   */
  updatePerformanceMetrics(_rendered, _culled, _draws) {
    // Note: Performance metrics are now handled by the performance profiler overlay
    // This method is kept for compatibility but metrics are displayed in the profiler UI
  }

  /**
   * Event handlers
   */
  onProfilerToggle() {
    // The F8 shortcut used to call a method that did not exist, so the
    // documented performance overlay never opened.
    const visible = togglePerformanceMonitor();
    if (visible === false) {
      this.notifications?.show?.('Performance monitor unavailable', 'info', 1600);
    }
  }

  onPause() {
    const paused = gameState.togglePause();
    eventSystem.emit(paused ? 'game:paused' : 'game:resumed', { reason: 'ui' });
    this.updatePauseButton();
    this.updateMobileControls();
  }

  onStep() {
    const wasPaused = gameState.paused;
    gameState.paused = true;
    if (!wasPaused) {
      eventSystem.emit('game:paused', { reason: 'step' });
    }
    // Actually advance one fixed tick. Previously this only paused.
    if (typeof this.gameLoop?.stepOnce === 'function') {
      this.gameLoop.stepOnce();
    }
    this.updatePauseButton();
    this.updateMobileControls();
  }

  onSessionMetaToggle() {
    this.setSessionMetaVisible(!gameState.sessionMetaVisible);
  }

  setSessionMetaVisible(visible = true) {
    gameState.sessionMetaVisible = !!visible;
    this.updateSessionMetaVisibility();
    if (visible) {
      this.renderPlayableDirector(this.playableScenarios?.getSnapshot());
      const sessionMeta = domCache.get('sessionMeta');
      const firstFocusable = sessionMeta?.querySelector(
        'button, select, input, a[href], [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus?.({ preventScroll: true });
    }
  }

  onFood() {
    // Spawn diverse vegetation randomly across the map (10-20 pieces)
    const count = Math.floor(Math.random() * 11) + 10; // 10-20
    const stats = { grass: 0, berries: 0, fruit: 0 };

    for (let i = 0; i < count; i++) {
      const x = Math.random() * this.world.width;
      const y = Math.random() * this.world.height;
      // Let addFood determine the type based on spawn chances
      this.world.addFood(x, y);
      const added = this.world.food[this.world.food.length - 1];
      stats[added.type]++;
    }
  }

  /**
   * Save the current simulation straight through SaveSystem instead of
   * dispatching a synthetic Ctrl+S keypress. Failures surface via
   * notification rather than failing silently.
   */
  async onSaveGame() {
    if (!this.world || !this.camera) {
      console.warn('Save unavailable: world or camera missing');
      this.notifications?.show?.('Save unavailable', 'error', 2200);
      return;
    }
    try {
      const { SaveSystem } = await import('./save-system.js');
      const saver = new SaveSystem();
      await saver.saveToFile(this.world, this.camera, this.subsystems?.analytics ?? null, null);
      this.notifications?.show?.('💾 Save file downloaded', 'success', 2000);
    } catch (error) {
      console.error('Save failed:', error);
      this.notifications?.show?.('Save failed. Check console for details.', 'error', 3000);
    }
  }

  /**
   * Load a simulation file straight through SaveSystem. Mirrors the
   * file-load path: hydrate in place when the live world is compatible,
   * otherwise import the snapshot into it.
   */
  async onLoadGame() {
    if (!this.world || !this.camera) {
      console.warn('Load unavailable: world or camera missing');
      this.notifications?.show?.('Load unavailable', 'error', 2200);
      return;
    }
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.crsim,.json,application/json';
    picker.className = 'hidden';
    const chosen = new Promise(resolve => {
      const finish = () => resolve(picker.files?.[0] || null);
      picker.addEventListener('change', finish, { once: true });
      // Without this, cancelling the dialog left the promise (and input)
      // dangling forever.
      picker.addEventListener('cancel', finish, { once: true });
    });
    document.body.appendChild(picker);
    picker.click();
    const file = await chosen;
    picker.remove();
    if (!file) return;
    try {
      const [{ SaveSystem }, { World, Creature, makeGenes, BiomeGenerator }, { Camera }] = await Promise.all([
        import('./save-system.js'),
        import('./core/index.js'),
        import('./camera.js')
      ]);
      const saver = new SaveSystem();
      const existingWorld = typeof this.world.importState === 'function' ? this.world : null;
      const loaded = await saver.loadFromFile(file, World, Creature, Camera, makeGenes, BiomeGenerator, existingWorld);
      if (!loaded) {
        throw new Error('Invalid save file');
      }
      if (loaded.world && loaded.world !== this.world) {
        const snapshot = typeof loaded.world.exportState === 'function' ? loaded.world.exportState() : loaded.world;
        if (typeof this.world.importState !== 'function') {
          throw new Error('Loaded world is incompatible with the active simulation mode');
        }
        this.world.importState(snapshot);
      }
      if (loaded.camera) {
        Object.assign(this.camera, loaded.camera);
      }
      this.notifications?.show?.('📂 Save loaded', 'success', 2000);
    } catch (error) {
      console.error('Load failed:', error);
      this.notifications?.show?.('Load failed. Verify the save file.', 'error', 3200);
    }
  }

  /**
   * Update tool indicator and quick action button states
   */
  updateToolIndicator(mode) {
    const fromRegistry = Object.fromEntries(
      GOD_TOOL_REGISTRY.map(entry => [
        entry.mode || entry.id,
        { icon: entry.icon, label: entry.label, hint: entry.hint }
      ])
    );
    const toolMeta = {
      inspect: { icon: 'i-search', label: 'Observe', hint: '' },
      food: fromRegistry.food || { icon: 'i-food', label: 'Nudge food', hint: '[/] brush' },
      spawn: fromRegistry.spawn || { icon: 'i-herbivore', label: 'Spawn', hint: '' },
      erase: fromRegistry.erase || { icon: 'i-erase', label: 'Erase', hint: '[/] brush' },
      prop: fromRegistry.prop || { icon: 'i-prop', label: 'Props', hint: '' }
    };

    // Update quick action button active states
    const foodBtn = domCache.get('spawnFoodBtn');
    const spawnBtn = domCache.get('spawnCreatureBtn');
    const propBtn = domCache.get('propToolBtn');

    foodBtn?.classList.toggle('active', mode === 'food');
    spawnBtn?.classList.toggle('active', mode === 'spawn');
    propBtn?.classList.toggle('active', mode === 'prop');

    // Pulse the active button
    const activeBtn = mode === 'food' ? foodBtn : mode === 'spawn' ? spawnBtn : mode === 'prop' ? propBtn : null;
    if (activeBtn) {
      activeBtn.classList.add('pulse');
      setTimeout(() => activeBtn.classList.remove('pulse'), 250);
    }

    // Update tool indicator
    const indicator = document.getElementById('tool-indicator');
    if (!indicator) return;

    const meta = toolMeta[mode];
    if (!meta) {
      indicator.classList.remove('visible');
      return;
    }

    const iconEl = indicator.querySelector('.tool-icon');
    const nameEl = indicator.querySelector('.tool-name');
    const hintEl = indicator.querySelector('.tool-hint');
    const brushControls = indicator.querySelector('#tool-brush-controls');
    const brushOutput = indicator.querySelector('#tool-brush-size');
    const brushDecrease = indicator.querySelector('#tool-brush-decrease');
    const brushIncrease = indicator.querySelector('#tool-brush-increase');

    if (iconEl) iconEl.innerHTML = renderIcon(meta.icon, { className: 'tool-indicator-glyph' });
    if (nameEl) nameEl.textContent = meta.label;

    // Live brush size in hint for relevant tools
    const brush = this.tools?.brushSize;
    const brushMode = mode === 'food' || mode === 'erase';
    if (hintEl) {
      if (brushMode && Number.isFinite(brush)) {
        hintEl.textContent = `[/] ${Math.round(brush)}px`;
      } else {
        hintEl.textContent = meta.hint || '';
      }
    }

    if (brushControls) {
      brushControls.hidden = !brushMode;
      brushControls.setAttribute('aria-hidden', brushMode ? 'false' : 'true');
      if (brushMode && Number.isFinite(brush)) {
        const size = Math.round(brush);
        const sizeLabel = size <= 16 ? 'Fine' : size <= 34 ? 'Medium' : size <= 70 ? 'Wide' : 'Huge';
        brushControls.setAttribute('aria-label', `${meta.label} brush size: ${sizeLabel}, ${size} world units`);
        if (brushOutput) {
          brushOutput.textContent = sizeLabel;
          brushOutput.setAttribute('aria-label', `Brush size: ${sizeLabel}, ${size} world units`);
          brushOutput.title = `${sizeLabel} brush · ${size} world units`;
        }
        if (brushDecrease) {
          brushDecrease.disabled = size <= (this.tools?.minBrushSize ?? 8);
          brushDecrease.setAttribute('aria-label', `Make ${sizeLabel.toLowerCase()} brush smaller`);
        }
        if (brushIncrease) {
          brushIncrease.disabled = size >= (this.tools?.maxBrushSize ?? 120);
          brushIncrease.setAttribute('aria-label', `Make ${sizeLabel.toLowerCase()} brush larger`);
        }
      }
    }

    indicator.classList.add('visible');

    // Brush controls are persistent while a paint/erase tool is armed so the
    // player can adjust them with touch. Other tool confirmations remain
    // transient and do not add permanent HUD chrome.
    clearTimeout(this._toolIndicatorTimeout);
    indicator.classList.toggle('persistent', brushMode);
    if (!brushMode) {
      this._toolIndicatorTimeout = setTimeout(() => {
        indicator.classList.remove('visible');
      }, 1800);
    }
  }

  onBehaviorChange() {
    const forageSlider = domCache.get('forageSlider');
    const wanderSlider = domCache.get('wanderSlider');
    const restSlider = domCache.get('restSlider');

    setBehaviorWeights({
      forage: Number(forageSlider?.value ?? 1),
      wander: Number(wanderSlider?.value ?? 1),
      rest: Number(restSlider?.value ?? 0.6)
    });
  }

  updateMobileControls() {
    const ctrlPauseIcon = document.querySelector('#ctrl-pause .ctrl-icon');
    const ctrlPauseBtn = document.getElementById('ctrl-pause');
    const ctrlSpeedIcon = document.querySelector('#ctrl-speed .ctrl-icon');

    if (ctrlPauseIcon) {
      // Keep the SVG glyph intact; only fall back to emoji for legacy markup.
      const use = ctrlPauseIcon.querySelector('.ctrl-glyph use');
      if (use) {
        use.setAttribute('href', gameState.paused ? '#i-play' : '#i-pause');
      } else {
        ctrlPauseIcon.textContent = gameState.paused ? '▶️' : '⏸️';
      }
    }
    if (ctrlPauseBtn) {
      ctrlPauseBtn.classList.toggle('active', gameState.paused);
      ctrlPauseBtn.setAttribute('aria-pressed', gameState.paused ? 'true' : 'false');
      ctrlPauseBtn.setAttribute('aria-label', gameState.paused ? 'Resume simulation' : 'Pause simulation');
    }

    if (ctrlSpeedIcon) {
      ctrlSpeedIcon.textContent = `${gameState.fastForward}×`;
    }
  }

  bindSliderFills() {
    const updateSliderFill = slider => {
      const min = Number(slider.min) || 0;
      const max = Number(slider.max) || 100;
      const val = Number(slider.value) || 0;
      const pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
      slider.style.setProperty('--value', `${pct}%`);
    };

    const sliders = document.querySelectorAll('input[type="range"]');
    for (const slider of sliders) {
      updateSliderFill(slider);
      slider.addEventListener('input', () => updateSliderFill(slider));
    }

    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(mutations => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === 1) {
              const newSliders = node.matches?.('input[type="range"]')
                ? [node]
                : node.querySelectorAll?.('input[type="range"]') || [];
              for (const slider of newSliders) {
                updateSliderFill(slider);
                slider.addEventListener('input', () => updateSliderFill(slider));
              }
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }
}

// Apply prototype methods from focused modules
applyUiExportMethods(UIController);
applyUiGameModeMethods(UIController);
applyUiPlayableMethods(UIController);
applyUiWatchMethods(UIController);
applyUiGodModeMethods(UIController);
applyUiSpawnMethods(UIController);
applyUiAchievementsMethods(UIController);
applyUiPanelMethods(UIController);
