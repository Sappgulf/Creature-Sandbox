/**
 * Control Strip Controller - Unified bottom control bar for mobile-first UI
 * Replaces the legacy top HUD with a thumb-friendly bottom control strip
 */
import { gameState, SPEED_OPTIONS, SPEED_LABELS } from './game-state.js';
import { eventSystem, GameEvents } from './event-system.js';
import { batteryManager } from './battery-manager.js';
import { buildBrowserProfileSnapshot } from './player-profile.js';

const SPAWN_GLYPHS = {
  herbivore: 'i-herbivore',
  omnivore: 'i-omnivore',
  predator: 'i-predator',
  aquatic: 'i-aquatic',
  flying: 'i-flying',
  burrowing: 'i-burrowing'
};

/**
 * Point a control's drawn glyph at a different symbol in the icon sprite.
 * Replaces the old `textContent = 'emoji'` swaps.
 */
function setControlGlyph(button, symbolId) {
  const use = button?.querySelector('.ctrl-glyph use');
  if (use) use.setAttribute('href', `#${symbolId}`);
}

// Speed multipliers for cycling
const DRAWER_FOCUSABLE_SELECTOR = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Rewrite a menu item without collapsing it back into a single text node.
 * These toggles swap their icon as state changes, and assigning
 * textContent would drop the glyph/label spans the row's layout depends on.
 * @param {?HTMLElement} button
 * @param {string} symbolId
 * @param {string} label
 */
function setMenuItemLabel(button, symbolId, label) {
  if (!button) return;
  const use = button.querySelector('.menu-item-glyph use');
  const labelEl = button.querySelector('.menu-item-label');
  if (use && labelEl) {
    use.setAttribute('href', `#${symbolId}`);
    labelEl.textContent = label;
    return;
  }
  button.textContent = label;
}

function getDrawerFocusableElements(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll(DRAWER_FOCUSABLE_SELECTOR)).filter(
    element => !element.disabled && element.getAttribute('aria-hidden') !== 'true'
  );
}

function isPanelVisible(id) {
  const panel = document.getElementById(id);
  return !!panel && !panel.classList.contains('hidden') && panel.getAttribute('aria-hidden') !== 'true';
}

export class ControlStripController {
  constructor(options = {}) {
    this.world = options.world;
    this.camera = options.camera;
    this.tools = options.tools;
    this.uiController = options.uiController;
    this.renderer = options.renderer;

    // State
    this.currentSpawnType = this.loadLastSpawnType();
    this.speedIndex = 1; // Default to 1×
    this.isWatchMode = !!gameState.watchModeEnabled;
    this.isGodMode = !!gameState.godModeActive;

    // Drawer states
    this.spawnDrawerOpen = false;
    this.overflowDrawerOpen = false;
    this.mobilePrefs = this.loadMobilePrefs();
    this.lastDrawerTrigger = null;

    // Initialize
    this.lastUIStateSignature = '';
    this.cacheElements();
    this.bindEvents();
    this.updateUI({ force: true });
  }

  cacheElements() {
    // Control strip
    this.controlStrip = document.getElementById('control-strip');
    this.ctrlPause = document.getElementById('ctrl-pause');
    this.ctrlPauseLabel = this.ctrlPause?.querySelector('.ctrl-label');
    this.ctrlSpeed = document.getElementById('ctrl-speed');
    this.ctrlFood = document.getElementById('ctrl-food');
    this.ctrlSpawn = document.getElementById('ctrl-spawn');
    this.ctrlInspect = document.getElementById('ctrl-inspect');
    this.ctrlWatch = document.getElementById('ctrl-watch');
    this.ctrlMore = document.getElementById('ctrl-more');
    this.toolBrushDecrease = document.getElementById('tool-brush-decrease');
    this.toolBrushIncrease = document.getElementById('tool-brush-increase');
    this.menuFood = document.getElementById('menu-food');
    this.menuMinimap = document.getElementById('menu-minimap');
    this.menuGodMode = document.getElementById('menu-god-mode');
    this.menuMode = document.getElementById('menu-mode');
    this.menuUpgrades = document.getElementById('menu-upgrades');
    this.menuCampaign = document.getElementById('menu-campaign');
    this.menuAchievements = document.getElementById('menu-achievements');
    this.menuScenario = document.getElementById('menu-scenario');
    this.menuFeatures = document.getElementById('menu-features');
    this.menuSound = document.getElementById('menu-sound');
    this.menuEcoHealth = document.getElementById('menu-eco-health');
    this.menuAnalytics = document.getElementById('menu-analytics');
    this.menuGeneEditor = document.getElementById('menu-gene-editor');
    this.menuMobileFocus = document.getElementById('menu-mobile-focus');
    this.menuMobileBattery = document.getElementById('menu-mobile-battery');
    this.menuMobileHaptics = document.getElementById('menu-mobile-haptics');

    // Battery HUD indicator
    this.batteryIndicatorEl = document.getElementById('battery-indicator');
    this.batteryIconEl = this.batteryIndicatorEl?.querySelector('.battery-icon') || null;
    this.batteryPercentEl = this.batteryIndicatorEl?.querySelector('.battery-percent') || null;

    // Spawn drawer
    this.spawnDrawer = document.getElementById('spawn-drawer');
    this.spawnDrawerClose = document.getElementById('spawn-drawer-close');
    this.spawnDrawerConfirm = document.getElementById('spawn-drawer-confirm');
    this.spawnCards = this.spawnDrawer?.querySelectorAll('.spawn-card');

    // Overflow drawer
    this.overflowDrawer = document.getElementById('overflow-drawer');
    this.overflowDrawerClose = document.getElementById('overflow-drawer-close');
    this.menuItems = this.overflowDrawer?.querySelectorAll('.menu-item');

    // Watch strip
    this.watchStrip = document.getElementById('watch-strip');
    this.watchPause = document.getElementById('watch-pause');
    this.watchSpeed = document.getElementById('watch-speed');
    this.watchFollow = document.getElementById('watch-follow');
    this.watchRecenter = document.getElementById('watch-recenter');
    this.watchMoments = document.getElementById('watch-moments');
    this.watchGodMode = document.getElementById('watch-god-mode');
    this.watchExit = document.getElementById('watch-exit');
  }

  bindEvents() {
    // Control strip buttons
    this.ctrlPause?.addEventListener('click', () => this.togglePause());
    this.ctrlSpeed?.addEventListener('click', () => this.cycleSpeed());
    this.ctrlFood?.addEventListener('click', () => this.activateFoodTool());
    this.ctrlSpawn?.addEventListener('click', () => this.openSpawnDrawer());
    this.ctrlInspect?.addEventListener('click', () => this.activateInspectTool());
    this.ctrlWatch?.addEventListener('click', () => this.toggleWatchMode());
    this.ctrlMore?.addEventListener('click', () => this.openOverflowDrawer());
    this.toolBrushDecrease?.addEventListener('click', () => this.adjustBrushSize(-4));
    this.toolBrushIncrease?.addEventListener('click', () => this.adjustBrushSize(4));

    // Spawn drawer
    this.spawnDrawerClose?.addEventListener('click', () => this.closeSpawnDrawer());
    this.spawnDrawerConfirm?.addEventListener('click', () => this.confirmSpawn());
    this.spawnDrawer?.querySelector('.drawer-backdrop')?.addEventListener('click', () => this.closeSpawnDrawer());

    this.spawnCards?.forEach(card => {
      card.addEventListener('click', () => {
        const type = card.dataset.creature;
        if (type) this.selectSpawnType(type);
      });
    });

    // Overflow drawer
    this.overflowDrawerClose?.addEventListener('click', () => this.closeOverflowDrawer());
    this.overflowDrawer?.querySelector('.drawer-backdrop')?.addEventListener('click', () => this.closeOverflowDrawer());

    this.overflowDrawer?.addEventListener('click', event => {
      const item = event.target.closest('.menu-item');
      if (!item) return;
      const action = item.dataset.action;
      if (action) {
        this.handleMenuAction(action);
      }
    });
    this.spawnDrawer?.addEventListener('keydown', event => this.handleDrawerKeydown(event, this.spawnDrawer));
    this.overflowDrawer?.addEventListener('keydown', event => this.handleDrawerKeydown(event, this.overflowDrawer));

    // Watch strip buttons are delegated so bindings survive UI refreshes.
    this.watchStrip?.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;

      switch (button.id) {
        case 'watch-pause':
          this.togglePause();
          break;
        case 'watch-speed':
          this.cycleSpeed();
          break;
        case 'watch-follow':
          this.toggleFollow();
          break;
        case 'watch-recenter':
          this.recenterCamera();
          break;
        case 'watch-moments':
          this.openMoments();
          break;
        case 'watch-god-mode':
          this.toggleGodMode();
          break;
        case 'watch-exit':
          this.exitWatchMode();
          break;
      }
    });

    // Keyboard shortcuts (only actions not handled by InputManager)
    document.addEventListener('keydown', e => this.handleKeyboard(e));

    // Keep control strip state synced with global events
    eventSystem.on('game:paused', () => this.updatePauseButton());
    eventSystem.on('game:resumed', () => this.updatePauseButton());
    // Keyboard save/load (Ctrl/Cmd+S, Ctrl/Cmd+O) routes here so the shortcut
    // and the overflow menu share one implementation.
    eventSystem.on('ui:save-request', () => this.requestSaveGame());
    eventSystem.on('ui:load-request', () => this.requestLoadGame());
    // The +/- shortcuts change the speed without going through this control.
    eventSystem.on('game:speed', () => {
      this.syncSpeedIndexFromState();
      this.updateSpeedButton();
    });
    this.applyMobilePrefs({ syncMenu: true });
    eventSystem.on('tool:changed', data => {
      this.updateToolButtons();
      // The `S` shortcut (owned by input-manager) only sets the tool mode, so
      // backfill the spawn type here — otherwise keyboard spawn places the
      // default instead of the drawer's remembered type.
      if (data?.mode === 'spawn' && !gameState.spawnMode && !gameState.geneEditorSpawnMode) {
        this.syncSpawnModeFromTool();
      }
    });
    eventSystem.on(GameEvents.TOOL_BRUSH_CHANGED, data => {
      this.uiController?.updateToolIndicator?.(data?.mode || this.tools?.mode || 'inspect');
    });

    this._initBatteryManager();
  }

  _initBatteryManager() {
    this._disposeBatteryListener = batteryManager.onChange(state => {
      this._updateBatteryIndicator(state);
    });

    batteryManager
      .init({
        getPrefs: () => ({ batterySaver: this.mobilePrefs.batterySaver }),
        setPrefs: next => {
          if (typeof next?.batterySaver !== 'boolean') return;
          this.mobilePrefs.batterySaver = next.batterySaver;
          this.saveMobilePref('creature-mobile-battery', next.batterySaver);
          this.applyMobilePrefs({ syncMenu: true });
          this.updateSpeedButton();
          this.syncMenuState();
        },
        notifications: this.uiController?.notifications
      })
      .catch(error => {
        console.warn('Battery manager init failed:', error);
      });

    eventSystem.on('battery:saver-auto-changed', () => {
      this.syncMenuState();
    });
  }

  _updateBatteryIndicator(state = batteryManager.getState()) {
    if (!this.batteryIndicatorEl) return;

    if (!state?.supported) {
      this.batteryIndicatorEl.classList.add('hidden');
      this.batteryIndicatorEl.setAttribute('aria-hidden', 'true');
      return;
    }

    const level = Number.isFinite(state.level) ? state.level : 1;
    const pct = Math.round(level * 100);
    const charging = !!state.charging;
    const low = !charging && level < 0.2;

    if (this.batteryPercentEl) {
      this.batteryPercentEl.textContent = `${pct}%`;
    }
    if (this.batteryIconEl) {
      this.batteryIconEl.textContent = charging ? '⚡' : low ? '🪫' : '🔋';
    }

    // Class names must match styles.css: this used to toggle `low`/
    // `saver-active`, which had no rules, so battery state never colored.
    this.batteryIndicatorEl.classList.toggle('battery-level-low', low);
    this.batteryIndicatorEl.classList.toggle('battery-level-medium', !low && !charging && level < 0.5);
    this.batteryIndicatorEl.classList.toggle('battery-level-good', !low && !charging && level >= 0.5);
    this.batteryIndicatorEl.classList.toggle('battery-charging', charging);
    this.batteryIndicatorEl.classList.toggle('battery-saver-on', !!state.saverOn || this.mobilePrefs.batterySaver);
    this.batteryIndicatorEl.classList.remove('hidden');
    this.batteryIndicatorEl.setAttribute('aria-hidden', 'false');
    this.batteryIndicatorEl.setAttribute(
      'aria-label',
      charging ? `Battery charging, ${pct}%` : `Battery ${pct}%${low ? ', low' : ''}`
    );
  }

  loadMobilePrefs() {
    const isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
    const compactMobile = isTouchDevice && Math.min(window.innerWidth, window.innerHeight) <= 430;
    const deviceMemory = Number(navigator.deviceMemory || 0);
    const lowMemoryMobile = isTouchDevice && deviceMemory > 0 && deviceMemory <= 4;

    try {
      const storedFocus = localStorage.getItem('creature-mobile-focus');
      const storedBattery = localStorage.getItem('creature-mobile-battery');
      const storedHaptics = localStorage.getItem('creature-mobile-haptics');
      return {
        // Focus mode hides the stats rail and selected-creature dossier; on a
        // compact phone that left new players with no stats or selection
        // details and no visible way to bring them back. Default it off and
        // keep it as an opt-in via the overflow menu.
        focusMode: storedFocus !== null ? storedFocus === 'true' : false,
        batterySaver: storedBattery !== null ? storedBattery === 'true' : compactMobile || lowMemoryMobile,
        haptics: storedHaptics !== null ? storedHaptics !== 'false' : true
      };
    } catch {
      return {
        focusMode: false,
        batterySaver: compactMobile || lowMemoryMobile,
        haptics: true
      };
    }
  }

  loadLastSpawnType() {
    const allowed = new Set(['herbivore', 'omnivore', 'predator', 'aquatic', 'flying', 'burrowing']);
    try {
      const stored = localStorage.getItem('creature-last-spawn-type');
      return allowed.has(stored) ? stored : 'herbivore';
    } catch {
      return 'herbivore';
    }
  }

  saveMobilePref(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Storage may be unavailable in private browsing contexts.
    }
  }

  buzz(pattern = 12) {
    if (!this.mobilePrefs.haptics) return;
    const isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (!isTouchDevice) return;
    if (typeof navigator.vibrate !== 'function') return;
    navigator.vibrate(pattern);
  }

  applyMobilePrefs({ syncMenu = false } = {}) {
    document.body.classList.toggle('mobile-focus-mode', this.mobilePrefs.focusMode);

    if (this.mobilePrefs.batterySaver) {
      this.renderer?.performance?.setQualityOverride?.('low');
      if (gameState.fastForward > 1) {
        gameState.fastForward = 1;
        // Keep the speed button honest: it renders from `speedIndex`, which
        // was left stale by this clamp.
        this.syncSpeedIndexFromState?.();
        eventSystem.emit('game:speed', { speed: gameState.fastForward });
      }
    } else {
      this.renderer?.performance?.setQualityOverride?.(null);
    }

    if (syncMenu) {
      this.syncMobileMenuLabels();
    }
  }

  syncMobileMenuLabels() {
    const focusBtn = this.menuMobileFocus || document.getElementById('menu-mobile-focus');
    const batteryBtn = this.menuMobileBattery || document.getElementById('menu-mobile-battery');
    const hapticsBtn = this.menuMobileHaptics || document.getElementById('menu-mobile-haptics');
    if (focusBtn) {
      setMenuItemLabel(focusBtn, this.mobilePrefs.focusMode ? 'i-goals' : 'i-recenter', 'Focus Mode');
      focusBtn.setAttribute('aria-pressed', this.mobilePrefs.focusMode ? 'true' : 'false');
    }
    if (batteryBtn) {
      setMenuItemLabel(batteryBtn, this.mobilePrefs.batterySaver ? 'i-goals' : 'i-battery', 'Battery Saver');
      batteryBtn.setAttribute('aria-pressed', this.mobilePrefs.batterySaver ? 'true' : 'false');
    }
    if (hapticsBtn) {
      setMenuItemLabel(hapticsBtn, this.mobilePrefs.haptics ? 'i-goals' : 'i-haptics', 'Haptics');
      hapticsBtn.setAttribute('aria-pressed', this.mobilePrefs.haptics ? 'true' : 'false');
    }
  }

  blurFocusedDescendant(container) {
    const active = document.activeElement;
    if (container && active instanceof HTMLElement && container.contains(active)) {
      active.blur();
    }
  }

  restoreDrawerFocus() {
    if (this.lastDrawerTrigger instanceof HTMLElement && document.body.contains(this.lastDrawerTrigger)) {
      this.lastDrawerTrigger.focus({ preventScroll: true });
    }
    this.lastDrawerTrigger = null;
  }

  focusDrawer(container, preferredSelector = null) {
    window.requestAnimationFrame(() => {
      const preferred = preferredSelector ? container?.querySelector(preferredSelector) : null;
      if (preferred instanceof HTMLElement && !preferred.disabled) {
        preferred.focus({ preventScroll: true });
        return;
      }
      const [first] = getDrawerFocusableElements(container);
      first?.focus?.({ preventScroll: true });
    });
  }

  syncDrawerOpenClass() {
    document.body.classList.toggle('drawer-open', this.spawnDrawerOpen || this.overflowDrawerOpen);
  }

  setMenuActive(button, active, { pressed = null } = {}) {
    if (!button) return;
    button.classList.toggle('active', !!active);
    // Only real toggles advertise pressed state. Panel openers and one-shot
    // actions previously surfaced a misleading "On" badge.
    if (pressed === null) {
      button.removeAttribute('aria-pressed');
    } else {
      button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    }
  }

  syncMenuState() {
    const toolMode = this.tools?.mode || 'inspect';
    this.setMenuActive(this.menuFood, toolMode === 'food', { pressed: toolMode === 'food' });
    const mapVisible = !!this.renderer?.enableMiniMap;
    this.setMenuActive(this.menuMinimap, mapVisible, { pressed: mapVisible });
    this.setMenuActive(this.menuGodMode, gameState.godModeActive, { pressed: gameState.godModeActive });
    this.setMenuActive(this.menuMode, gameState.sessionMetaVisible !== false);
    const journalOpen = isPanelVisible('upgrade-panel');
    this.setMenuActive(this.menuUpgrades, journalOpen);
    this.setMenuActive(this.menuCampaign, isPanelVisible('campaign-panel'));
    this.setMenuActive(this.menuAchievements, isPanelVisible('achievements-panel'));
    this.setMenuActive(this.menuScenario, !!gameState.scenarioPanelVisible);
    this.setMenuActive(this.menuGeneEditor, isPanelVisible('gene-editor-panel'));
    this.setMenuActive(this.menuFeatures, !!gameState.featuresPanelVisible);
    this.setMenuActive(this.menuSound, isPanelVisible('sound-panel'));
    this.setMenuActive(this.menuAnalytics, isPanelVisible('analytics-dashboard'));
    this.setMenuActive(this.menuEcoHealth, isPanelVisible('eco-health-panel'));
    this.setMenuActive(this.menuMobileFocus, this.mobilePrefs.focusMode, { pressed: this.mobilePrefs.focusMode });
    this.setMenuActive(this.menuMobileBattery, this.mobilePrefs.batterySaver, {
      pressed: this.mobilePrefs.batterySaver
    });
    this.setMenuActive(this.menuMobileHaptics, this.mobilePrefs.haptics, { pressed: this.mobilePrefs.haptics });
  }

  handleDrawerKeydown(event, drawer) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (drawer === this.spawnDrawer) this.closeSpawnDrawer();
      if (drawer === this.overflowDrawer) this.closeOverflowDrawer();
      return;
    }

    // aria-modal dialogs must trap Tab inside the drawer.
    if (event.key === 'Tab') {
      const focusable = getDrawerFocusableElements(drawer);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !drawer.contains(active)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (active === last || !drawer.contains(active)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
      return;
    }

    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const focusable = getDrawerFocusableElements(drawer);
    if (!focusable.length) return;
    const currentIndex = Math.max(0, focusable.indexOf(document.activeElement));
    let nextIndex = currentIndex;

    if (event.key === 'ArrowDown') nextIndex = currentIndex + 1;
    if (event.key === 'ArrowUp') nextIndex = currentIndex - 1;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = focusable.length - 1;
    if (nextIndex < 0) nextIndex = focusable.length - 1;
    if (nextIndex >= focusable.length) nextIndex = 0;

    event.preventDefault();
    focusable[nextIndex]?.focus({ preventScroll: true });
  }

  // === PAUSE / PLAY ===
  togglePause() {
    if (this.uiController?.onPause) {
      this.uiController.onPause();
      this.updatePauseButton();
      return;
    }
    const paused = gameState.togglePause();
    eventSystem.emit(paused ? 'game:paused' : 'game:resumed', { reason: 'control-strip' });
    this.updatePauseButton();
    this.buzz(10);
  }

  updatePauseButton() {
    const isPaused = gameState.paused;

    if (this.ctrlPause) {
      setControlGlyph(this.ctrlPause, isPaused ? 'i-play' : 'i-pause');
      this.ctrlPause.classList.toggle('active', isPaused);
      this.ctrlPause.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
      this.ctrlPause.setAttribute('aria-label', isPaused ? 'Resume simulation' : 'Pause simulation');
      if (this.ctrlPauseLabel) this.ctrlPauseLabel.textContent = isPaused ? 'Resume' : 'Pause';
    }
    if (this.watchPause) {
      setControlGlyph(this.watchPause, isPaused ? 'i-play' : 'i-pause');
      this.watchPause.classList.toggle('active', isPaused);
      this.watchPause.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
      this.watchPause.setAttribute('aria-label', isPaused ? 'Resume simulation' : 'Pause simulation');
    }
  }

  // === SPEED ===
  syncSpeedIndexFromState() {
    const idx = SPEED_OPTIONS.indexOf(gameState.fastForward);
    this.speedIndex = idx >= 0 ? idx : 1;
  }

  cycleSpeed() {
    this.syncSpeedIndexFromState();
    // Battery saver caps the top speed, but clamping *after* incrementing
    // pinned the index: from 1x the next index is 2, which clamped straight
    // back to 1 every time. The control could never move at all — not even to
    // the 0.5x the cap allows — so on any device that defaults to battery
    // saver both speed buttons were inert. Cycle within the permitted range.
    const maxIndex = this.mobilePrefs.batterySaver ? 1 : SPEED_OPTIONS.length - 1;
    this.setSpeed(SPEED_OPTIONS[this.speedIndex >= maxIndex ? 0 : this.speedIndex + 1]);
    this.buzz(8);
  }

  setSpeed(speed) {
    const index = SPEED_OPTIONS.indexOf(speed);
    this.speedIndex = Math.min(index < 0 ? 1 : index, this.mobilePrefs.batterySaver ? 1 : SPEED_OPTIONS.length - 1);
    gameState.fastForward = SPEED_OPTIONS[this.speedIndex];
    eventSystem.emit('game:speed', { speed: gameState.fastForward });
    this.updateSpeedButton();
  }

  updateSpeedButton() {
    const label = SPEED_LABELS[this.speedIndex];
    if (this.ctrlSpeed) {
      this.ctrlSpeed.querySelector('.ctrl-icon').textContent = label;
      this.ctrlSpeed.setAttribute('aria-label', `Simulation speed ${label}`);
      this.ctrlSpeed.setAttribute('title', `Speed ${label} (1-4)`);
    }
    if (this.watchSpeed) {
      this.watchSpeed.textContent = label;
      this.watchSpeed.setAttribute('aria-label', `Simulation speed ${label}`);
    }
  }

  // === FOOD TOOL ===
  activateFoodTool() {
    if (this.tools) {
      this.tools.setMode('food');
      eventSystem.emit('tool:changed', { mode: 'food' });
    }
    this.uiController?.updateToolIndicator?.('food');
    this.updateToolButtons();
    this.syncMenuState();

    const pulseTarget = this.ctrlFood || this.menuFood || document.getElementById('menu-food');
    if (pulseTarget) {
      pulseTarget.classList.add('pulse');
      setTimeout(() => pulseTarget.classList.remove('pulse'), 250);
    }
  }

  activateInspectTool() {
    if (this.tools) {
      this.tools.setMode('inspect');
      eventSystem.emit('tool:changed', { mode: 'inspect' });
    }
    this.uiController?.updateToolIndicator?.('inspect');
    this.updateToolButtons();
    this.buzz(8);
  }

  adjustBrushSize(delta) {
    const next = this.tools?.adjustBrushSize?.(delta);
    if (!Number.isFinite(next)) return null;
    this.buzz(6);
    return next;
  }

  updateToolButtons() {
    const mode = gameState.godModeActive ? 'god' : this.tools?.mode || 'inspect';
    this.ctrlFood?.classList.toggle('active', mode === 'food');
    this.ctrlFood?.setAttribute('aria-pressed', mode === 'food' ? 'true' : 'false');
    this.menuFood?.classList.toggle('active', mode === 'food');
    this.menuFood?.setAttribute('aria-pressed', mode === 'food' ? 'true' : 'false');
    this.ctrlSpawn?.classList.toggle('active', mode === 'spawn');
    this.ctrlSpawn?.setAttribute('aria-pressed', mode === 'spawn' ? 'true' : 'false');
    this.ctrlInspect?.classList.toggle('active', mode === 'inspect');
    this.ctrlInspect?.setAttribute('aria-pressed', mode === 'inspect' ? 'true' : 'false');
  }

  // === SPAWN DRAWER ===
  openSpawnDrawer() {
    if (!this.spawnDrawer) return;
    if (this.overflowDrawerOpen) this.closeOverflowDrawer({ restoreFocus: false });
    this.lastDrawerTrigger = document.activeElement;
    this.spawnDrawer.classList.remove('hidden');
    this.spawnDrawer.setAttribute('aria-hidden', 'false');
    this.spawnDrawerOpen = true;
    this.ctrlSpawn?.setAttribute('aria-expanded', 'true');
    this.updateSpawnSelection();
    this.syncDrawerOpenClass();
    this.focusDrawer(this.spawnDrawer, '.spawn-card.selected');
    this.buzz([10, 24, 10]);
  }

  closeSpawnDrawer({ restoreFocus = true } = {}) {
    if (!this.spawnDrawer) return;
    this.blurFocusedDescendant(this.spawnDrawer);
    this.spawnDrawer.classList.add('hidden');
    this.spawnDrawer.setAttribute('aria-hidden', 'true');
    this.spawnDrawerOpen = false;
    this.ctrlSpawn?.setAttribute('aria-expanded', 'false');
    this.syncDrawerOpenClass();
    if (restoreFocus) this.restoreDrawerFocus();
  }

  selectSpawnType(type) {
    this.currentSpawnType = type;
    gameState.selectedCreatureType = type;
    try {
      localStorage.setItem('creature-last-spawn-type', type);
    } catch {
      // Storage may be unavailable in private browsing contexts.
    }
    this.updateSpawnSelection();
  }

  updateSpawnSelection() {
    this.spawnCards?.forEach(card => {
      const isSelected = card.dataset.creature === this.currentSpawnType;
      card.classList.toggle('selected', isSelected);
      // Cards are toggle buttons in a labelled group; aria-pressed is the
      // correct semantics (the old listbox/option pairing made every card a
      // separate tab stop while claiming to be a single composite widget).
      card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    // Update spawn button icon
    if (this.ctrlSpawn) {
      setControlGlyph(this.ctrlSpawn, SPAWN_GLYPHS[this.currentSpawnType] || SPAWN_GLYPHS.herbivore);
    }
  }

  confirmSpawn() {
    // Set the spawn tool with the selected type using proper gameState method
    if (this.tools) {
      this.tools.setMode('spawn');
      eventSystem.emit('tool:changed', { mode: 'spawn' });
    }
    // Use gameState.setSpawnMode which properly sets selectedCreatureType and spawnMode
    gameState.setSpawnMode(this.currentSpawnType);
    try {
      localStorage.setItem('creature-last-spawn-type', this.currentSpawnType);
    } catch {
      // Storage may be unavailable in private browsing contexts.
    }
    this.closeSpawnDrawer();
    this.updateToolButtons();
    this.syncMenuState();
  }

  /**
   * Backfill the spawn type when the spawn tool is armed outside the drawer
   * (e.g. the `S` shortcut owned by input-manager only sets the tool mode).
   * Keeps keyboard spawn on the remembered type, matching confirmSpawn().
   */
  syncSpawnModeFromTool() {
    const type = gameState.selectedCreatureType || this.currentSpawnType || 'herbivore';
    gameState.setSpawnMode(type);
    this.currentSpawnType = gameState.selectedCreatureType || type;
    this.updateSpawnSelection();
    this.syncMenuState();
  }

  /**
   * Arm the spawn tool for an explicit type (drawer-equivalent path exposed
   * for keyboard and menu entry points).
   */
  activateSpawnMode(type = null) {
    const spawnType = type || gameState.selectedCreatureType || this.currentSpawnType || 'herbivore';
    this.currentSpawnType = spawnType;
    if (this.tools) {
      this.tools.setMode('spawn');
    }
    gameState.setSpawnMode(spawnType);
    try {
      localStorage.setItem('creature-last-spawn-type', spawnType);
    } catch {
      // Storage may be unavailable in private browsing contexts.
    }
    eventSystem.emit('tool:changed', { mode: 'spawn' });
    this.updateToolButtons();
    this.updateSpawnSelection();
    this.syncMenuState();
  }

  // === OVERFLOW DRAWER ===
  openOverflowDrawer() {
    if (!this.overflowDrawer) return;
    if (this.spawnDrawerOpen) this.closeSpawnDrawer({ restoreFocus: false });
    this.lastDrawerTrigger = document.activeElement;
    this.overflowDrawer.classList.remove('hidden');
    this.overflowDrawer.setAttribute('aria-hidden', 'false');
    this.overflowDrawerOpen = true;
    this.ctrlMore?.setAttribute('aria-expanded', 'true');
    this.syncMobileMenuLabels();
    this.syncMenuState();
    this.syncDrawerOpenClass();
    this.focusDrawer(this.overflowDrawer, '.menu-item.active');
    this.buzz([8, 18, 8]);
  }

  closeOverflowDrawer({ restoreFocus = true } = {}) {
    if (!this.overflowDrawer) return;
    this.blurFocusedDescendant(this.overflowDrawer);
    this.overflowDrawer.classList.add('hidden');
    this.overflowDrawer.setAttribute('aria-hidden', 'true');
    this.overflowDrawerOpen = false;
    this.ctrlMore?.setAttribute('aria-expanded', 'false');
    this.syncDrawerOpenClass();
    if (restoreFocus) this.restoreDrawerFocus();
  }

  handleMenuAction(action) {
    if (action === 'minimap') {
      if (!this.renderer) return;
      const enabled = !this.renderer.enableMiniMap;
      this.renderer.setFeature('MINIMAP', enabled);
      this.syncMenuState();
      this.closeOverflowDrawer();
      return;
    }

    this.closeOverflowDrawer({ restoreFocus: false });

    if (action === 'help') {
      const shortcutsOverlay = document.getElementById('shortcuts-overlay');
      if (this.uiController?.toggleShortcutsHelp) {
        this.uiController.toggleShortcutsHelp(true, { returnFocus: this.lastDrawerTrigger });
      } else {
        shortcutsOverlay?.classList.remove('hidden');
        shortcutsOverlay?.setAttribute('aria-hidden', 'false');
      }
      if (!this.uiController?.toggleShortcutsHelp) {
        requestAnimationFrame(() => {
          shortcutsOverlay
            ?.querySelector('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
            ?.focus?.({ preventScroll: true });
        });
      }
      return;
    }

    if (action === 'replay-tutorial') {
      this.uiController?.onReplayTutorial?.();
      return;
    }

    if (action === 'food') {
      this.activateFoodTool();
      return;
    }

    if (action === 'god-mode') {
      this.toggleGodMode();
      return;
    }

    if (action === 'save') {
      this.requestSaveGame();
      return;
    }

    if (action === 'load') {
      this.requestLoadGame();
      return;
    }

    if (action === 'copy-seed') {
      this.copyShareSeed();
      return;
    }

    if (action === 'download-profile') {
      this.downloadProfileSnapshot();
      return;
    }

    // Direct controller actions
    switch (action) {
      case 'step':
        this.uiController?.onStep();
        break;
      case 'props':
        // Opening the chooser is not consent to place its default prop.
        // A card or the footer commits the selected tool; closing preserves
        // whatever was armed before the chooser opened.
        if (!this.tools?.openPropPicker?.()) this.uiController?.onPropTool();
        this.updateToolButtons();
        this.syncMenuState();
        break;
      case 'mode':
        // Toggle session meta visibility which contains mode selection
        this.uiController?.onSessionMetaToggle();
        this.syncMenuState();
        break;
      case 'upgrades':
        window.dispatchEvent(new CustomEvent('creature:toggle-upgrades-panel'));
        this.syncMenuState();
        break;
      case 'campaign': {
        const toggle = this.uiController?.onCampaignToggle;
        if (typeof toggle === 'function') {
          toggle.call(this.uiController);
        } else {
          console.warn('Campaign toggle unavailable: no UI controller');
          this.uiController?.notifications?.show?.('Campaign unavailable', 'error', 2200);
        }
        this.syncMenuState();
        break;
      }
      case 'replay':
        this.openLazyPanel('Replay', 'ensureReplayPanel', panel => panel?.show?.());
        break;
      case 'moments':
        this.openMoments();
        break;
      case 'insights':
        this.openLazyPanel('Insights', 'ensureInsightsPanel', panel => panel?.show?.());
        break;
      case 'lineage-album':
        this.openLazyPanel('Lineage album', 'ensureLineageAlbum', panel => panel?.show?.());
        break;
      case 'scenario-editor':
        window.dispatchEvent(new CustomEvent('creature:toggle-scenario-editor'));
        this.syncMenuState();
        break;
      case 'achievements':
        this.uiController?.onAchievementsToggle();
        break;
      case 'gene-editor':
        this.uiController?.onGeneEditorToggle();
        break;
      case 'scenario':
        this.uiController?.onScenarioToggle();
        this.syncMenuState();
        break;
      case 'features':
        this.uiController?.onFeaturesToggle();
        this.syncMenuState();
        break;
      case 'eco-health':
        this.uiController?.onEcoHealthToggle();
        this.syncMenuState();
        break;
      case 'inspector':
        gameState.toggleInspector();
        gameState.setInspectorAutoOpen(gameState.inspectorVisible);
        this.uiController?.updateInspectorVisibility?.();
        break;
      case 'sound':
        this.uiController?.onSoundToggle();
        this.syncMenuState();
        break;
      case 'analytics':
        this.uiController?.onAnalyticsToggle();
        break;
      case 'fullscreen':
        this.toggleFullscreen();
        break;
      case 'mobile-focus':
        this.mobilePrefs.focusMode = !this.mobilePrefs.focusMode;
        this.saveMobilePref('creature-mobile-focus', this.mobilePrefs.focusMode);
        this.applyMobilePrefs({ syncMenu: true });
        this.syncMenuState();
        this.buzz(this.mobilePrefs.focusMode ? [12, 20, 16] : 10);
        break;
      case 'mobile-battery':
        this.mobilePrefs.batterySaver = !this.mobilePrefs.batterySaver;
        this.saveMobilePref('creature-mobile-battery', this.mobilePrefs.batterySaver);
        batteryManager.notifyUserOverride();
        this.applyMobilePrefs({ syncMenu: true });
        this.updateSpeedButton();
        this._updateBatteryIndicator();
        this.syncMenuState();
        this.buzz(this.mobilePrefs.batterySaver ? [16, 24, 24] : 10);
        break;
      case 'mobile-haptics':
        this.mobilePrefs.haptics = !this.mobilePrefs.haptics;
        this.saveMobilePref('creature-mobile-haptics', this.mobilePrefs.haptics);
        this.syncMobileMenuLabels();
        this.syncMenuState();
        this.buzz(14);
        break;
    }
  }

  requestSaveGame() {
    if (typeof this.uiController?.onSaveGame === 'function') {
      this.uiController.onSaveGame();
      return;
    }
    console.warn('Save unavailable: no UI controller save handler');
    this.uiController?.notifications?.show?.('Save unavailable', 'error', 2200);
  }

  requestLoadGame() {
    if (typeof this.uiController?.onLoadGame === 'function') {
      this.uiController.onLoadGame();
      return;
    }
    console.warn('Load unavailable: no UI controller load handler');
    this.uiController?.notifications?.show?.('Load unavailable', 'error', 2200);
  }

  openLazyPanel(label, loaderName, show) {
    import('./bootstrap-lazy-loaders.js')
      .then(loaders => {
        const ensure = loaders?.[loaderName];
        if (typeof ensure !== 'function') {
          throw new Error(`Unknown lazy loader: ${loaderName}`);
        }
        // The lazy panels are cached on first open, so hand them the owning
        // systems here; without this the Replay/Insights/Lineage views opened
        // as permanently empty shells.
        return ensure({
          getWorld: () => this.world,
          replay: this.uiController?.replaySystem,
          engine: this.uiController?.insightsEngine,
          getLineageTracker: () => this.uiController?.lineageTracker || this.world?.lineageTracker
        });
      })
      .then(panel => {
        show(panel);
        this.syncMenuState();
      })
      .catch(error => {
        console.error(`${label} panel failed to open:`, error);
        this.uiController?.notifications?.show?.(`${label} panel failed to open`, 'error', 2600);
      });
  }

  async copyShareSeed() {
    const url = window.location.href;
    try {
      await navigator.clipboard?.writeText?.(url);
      this.uiController?.notifications?.show?.('Share seed copied', 'success', 1400);
    } catch {
      this.uiController?.notifications?.show?.('Share URL ready in the address bar', 'info', 1800);
    }
  }

  /**
   * Download a machine-readable snapshot of browser-local profile state
   * (accessibility and mobile preferences, progress caches, save inventory).
   * World saves stay separate — this is the diagnostic/backup companion.
   */
  downloadProfileSnapshot() {
    try {
      const snapshot = buildBrowserProfileSnapshot();
      const payload = { exportedAt: new Date().toISOString(), ...snapshot };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `creature-sandbox-profile-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      this.uiController?.notifications?.show?.('Profile downloaded', 'success', 1800);
    } catch (error) {
      console.warn('Profile export failed:', error);
      this.uiController?.notifications?.show?.('Profile export failed', 'error', 2200);
    }
  }

  async toggleFullscreen() {
    const root = document.documentElement;
    const isFullscreen = !!document.fullscreenElement;

    try {
      if (isFullscreen) {
        await document.exitFullscreen?.();
      } else {
        if (typeof root.requestFullscreen === 'function') {
          try {
            await root.requestFullscreen({ navigationUI: 'hide' });
          } catch {
            await root.requestFullscreen();
          }
        }
      }
      this.buzz(isFullscreen ? 10 : [10, 18, 10]);
    } catch (error) {
      console.warn('Fullscreen toggle failed:', error);
      this.buzz(8);
    }
  }

  // === WATCH MODE ===
  toggleWatchMode() {
    this.closeSpawnDrawer({ restoreFocus: false });
    this.closeOverflowDrawer({ restoreFocus: false });
    if (this.uiController?.onWatchModeToggle) {
      this.uiController.onWatchModeToggle();
    } else {
      gameState.watchModeEnabled = !gameState.watchModeEnabled;
    }
    this.updateWatchMode();
  }

  exitWatchMode() {
    if (gameState.watchModeEnabled && this.uiController?.onWatchModeToggle) {
      this.uiController.onWatchModeToggle();
    } else {
      gameState.watchModeEnabled = false;
    }
    this.updateWatchMode();
  }

  updateWatchMode() {
    this.isWatchMode = !!gameState.watchModeEnabled;
    // Toggle control strip vs watch strip visibility
    if (this.isWatchMode) {
      this.blurFocusedDescendant(this.controlStrip);
      this.controlStrip?.classList.add('hidden');
      this.watchStrip?.classList.remove('hidden');
      this.watchStrip?.setAttribute('aria-hidden', 'false');
    } else {
      this.blurFocusedDescendant(this.watchStrip);
      this.controlStrip?.classList.remove('hidden');
      this.watchStrip?.classList.add('hidden');
      this.watchStrip?.setAttribute('aria-hidden', 'true');
    }

    this.ctrlWatch?.classList.toggle('active', this.isWatchMode);
    this.ctrlWatch?.setAttribute('aria-pressed', this.isWatchMode ? 'true' : 'false');
    this.syncMenuState();
  }

  toggleFollow() {
    if (this.uiController?.onWatchFollow) {
      this.uiController.onWatchFollow();
    } else if (this.camera) {
      const hasFollow = this.camera.followMode !== 'free';
      this.camera.followMode = hasFollow ? 'free' : 'smooth-follow';
      if (hasFollow) {
        this.camera.followTarget = null;
      } else if (gameState.selectedId) {
        this.camera.followTarget = gameState.selectedId;
      }
    }
    this.watchFollow?.classList.toggle('active', this.camera?.followMode !== 'free');
  }

  openMoments() {
    const momentsPanel = document.getElementById('moments-panel');
    if (!momentsPanel) return;
    // Keep the DOM fallback and the UI controller on the same overlay
    // transition. In the normal runtime the controller owns Moments and can
    // close God Mode before revealing the panel; the fallback preserves that
    // invariant for lightweight embeds/tests without a full controller.
    if (this.uiController?.onWatchMoments) {
      this.uiController.onWatchMoments();
      return;
    }
    if (gameState.godModeActive) {
      gameState.godModeActive = false;
      document.body.classList.remove('god-mode');
      this.isGodMode = false;
      const godModePanel = document.getElementById('god-mode-panel');
      godModePanel?.classList.add('hidden');
      godModePanel?.setAttribute('aria-hidden', 'true');
    }
    const visible = momentsPanel.classList.contains('hidden');
    momentsPanel.classList.toggle('hidden', !visible);
    momentsPanel.setAttribute('aria-hidden', visible ? 'false' : 'true');

    // Moments is reachable outside Watch Mode now, so it owns its own focus
    // lifecycle instead of relying on the watch strip.
    const returnFocus = this.lastDrawerTrigger;
    window.requestAnimationFrame(() => {
      if (visible) {
        const closeBtn = momentsPanel.querySelector('#moments-close, button');
        closeBtn?.focus?.({ preventScroll: true });
      } else if (returnFocus instanceof HTMLElement && document.body.contains(returnFocus)) {
        returnFocus.focus({ preventScroll: true });
      }
    });
  }

  /**
   * Re-enable auto-director camera control.
   * Clears user permanent override so auto-director can move camera again.
   */
  recenterCamera() {
    // Clear camera user override
    if (this.camera?.clearUserOverride) {
      this.camera.clearUserOverride();
    }

    // Clear gameState override
    gameState.autoDirectorOverrideUntil = 0;

    // Visual feedback
    this.watchRecenter?.classList.add('active');
    setTimeout(() => {
      this.watchRecenter?.classList.remove('active');
    }, 300);

    console.debug('🎥 Camera control returned to auto-director');
  }

  // === GOD MODE ===
  toggleGodMode() {
    if (this.uiController?.setGodModeActive) {
      this.uiController.setGodModeActive(!gameState.godModeActive, { source: 'control-strip' });
    } else {
      gameState.godModeActive = !gameState.godModeActive;
    }
    this.isGodMode = !!gameState.godModeActive;

    const godTarget = this.menuGodMode || document.getElementById('menu-god-mode');
    godTarget?.classList.toggle('active', this.isGodMode);
    this.watchGodMode?.classList.toggle('active', this.isGodMode);
    godTarget?.setAttribute('aria-pressed', this.isGodMode ? 'true' : 'false');
    this.watchGodMode?.setAttribute('aria-pressed', this.isGodMode ? 'true' : 'false');
    this.syncMenuState();
    this.buzz(this.isGodMode ? [12, 20, 12] : 10);
  }

  // === KEYBOARD SHORTCUTS ===
  handleKeyboard(e) {
    // Don't handle if typing in an input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    switch (e.key.toLowerCase()) {
      case 'w':
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        this.toggleWatchMode();
        break;
      case 'escape':
        if (this.spawnDrawerOpen || this.overflowDrawerOpen) {
          // Close only the open drawer: closeSpawnDrawer() consumes
          // lastDrawerTrigger, so calling both destroyed focus return.
          if (this.spawnDrawerOpen) this.closeSpawnDrawer();
          else this.closeOverflowDrawer();
          return;
        }
        if (gameState.godModeActive) this.toggleGodMode();
        break;
    }
  }

  // === UI UPDATE ===
  computeUIStateSignature() {
    const followMode = this.camera?.followMode || 'free';
    const selectedType = gameState.selectedCreatureType || this.currentSpawnType;
    return [
      gameState.paused ? 1 : 0,
      gameState.fastForward,
      gameState.watchModeEnabled ? 1 : 0,
      gameState.godModeActive ? 1 : 0,
      this.tools?.mode || 'inspect',
      selectedType,
      followMode
    ].join('|');
  }

  updateUI({ force = false } = {}) {
    const stateSignature = this.computeUIStateSignature();
    if (!force && stateSignature === this.lastUIStateSignature) {
      return;
    }

    if (gameState.selectedCreatureType) {
      this.currentSpawnType = gameState.selectedCreatureType;
    }
    this.syncSpeedIndexFromState();
    this.isGodMode = !!gameState.godModeActive;
    this.updatePauseButton();
    this.updateSpeedButton();
    this.updateWatchMode();
    this.updateSpawnSelection();
    this.updateToolButtons();
    this.watchFollow?.classList.toggle('active', this.camera?.followMode !== 'free');
    this.menuGodMode?.classList.toggle('active', this.isGodMode);
    this.watchGodMode?.classList.toggle('active', this.isGodMode);
    this.menuGodMode?.setAttribute('aria-pressed', this.isGodMode ? 'true' : 'false');
    this.watchGodMode?.setAttribute('aria-pressed', this.isGodMode ? 'true' : 'false');
    this.syncMenuState();
    this.lastUIStateSignature = this.computeUIStateSignature();
  }

  // Called by main loop to sync state
  update() {
    this.updateUI();
  }
}

export default ControlStripController;
