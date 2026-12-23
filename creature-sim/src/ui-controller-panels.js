import { gameState } from './game-state.js';
import { domCache } from './dom-cache.js';
import { loadEnhancedAnalyticsModule } from './enhanced-analytics-loader.js';
import { touchOnboarding } from './touch-onboarding.js';
import { eventSystem } from './event-system.js';

function _focusWhenPainted(panel, maxFrames, focusFn) {
  window.requestAnimationFrame(() => {
    if (panel.classList.contains('hidden')) return;
    focusFn(panel);
    if (panel.contains(document.activeElement) || document.activeElement === panel) return;
    if (maxFrames > 0) {
      _focusWhenPainted(panel, maxFrames - 1, focusFn);
    }
  });
}

export function applyUiPanelMethods(UIController) {
  UIController.prototype._ensurePanelEscapeHandler = function () {
    if (this._panelEscapeBound || typeof document === 'undefined') return;
    this._panelEscapeBound = true;
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const open = document.querySelector('.panel:not(.hidden)');
      if (!open) return;
      // Don't fight drawers/modals that already handle Escape.
      if (event.defaultPrevented) return;
      event.preventDefault();
      this.setPanelVisibility(open, false);
    });
  };

  UIController.prototype.setPanelVisibility = function (panel, visible) {
    if (!panel) return false;
    const isVisible = !!visible;
    if (!isVisible) {
      this.blurFocusedDescendant(panel);
    } else {
      // Store return focus like the drawer pattern so Escape restores it.
      const active = document.activeElement;
      this._panelReturnTarget =
        active && active !== panel && !panel.contains(active) && typeof active.focus === 'function' ? active : null;
    }
    panel.classList.toggle('hidden', !isVisible);
    panel.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
    // Scrim for all form factors — desktop panels had no backdrop and could
    // sit under other chrome with no defined stacking.
    const anyPanelOpen = document.querySelector('.panel:not(.hidden)');
    document.body.classList.toggle('panel-open', !!anyPanelOpen);
    if (isVisible) {
      // Focus must land deterministically: the sim's render rAF can precede
      // ours for ~100ms+ under load, so focus asynchronously after the
      // class flip (usually within the same frame) and re-verify for a few
      // frames in case the target element is replaced while content renders.
      _focusWhenPainted(panel, 6, this._focusPanelContent.bind(this));
      this._ensurePanelEscapeHandler?.();
    } else if (!document.querySelector('.panel:not(.hidden)')) {
      const returnTarget = this._panelReturnTarget;
      this._panelReturnTarget = null;
      if (returnTarget && document.body.contains(returnTarget)) {
        returnTarget.focus({ preventScroll: true });
      }
    }
    return isVisible;
  };

  UIController.prototype._focusPanelContent = function (panel) {
    if (!panel) return;
    // Prefer the panel's first real control over its header close button;
    // landing on "Close" before any content was a keyboard dead end.
    const selector = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusable = Array.from(panel.querySelectorAll(selector)).filter(
      el => !el.disabled && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null
    );
    if (focusable.length) {
      const preferred =
        panel.querySelector('[data-panel-initial-focus]') ||
        focusable.find(el => !el.classList.contains('panel-close')) ||
        focusable[0];
      preferred.focus({ preventScroll: true });
    } else {
      // No interactive content (e.g. a medal board where every level is
      // locked): fall back to the panel itself so focus stays inside.
      if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
      panel.focus({ preventScroll: true });
    }
  };

  UIController.prototype.closeMajorPanels = function (exceptPanelId = null) {
    const panelIds = [
      'features-panel',
      'sound-panel',
      'upgrade-panel',
      'scenario-panel',
      'achievements-panel',
      'gene-editor-panel',
      'eco-health-panel',
      'replay-panel',
      'insights-panel',
      'lineage-album-panel',
      'campaign-panel'
    ];

    for (const panelId of panelIds) {
      if (panelId === exceptPanelId) continue;
      const panel = document.getElementById(panelId);
      if (!panel) continue;
      this.setPanelVisibility(panel, false);
    }

    if (exceptPanelId !== 'features-panel') {
      gameState.featuresPanelVisible = false;
    }
    if (exceptPanelId !== 'scenario-panel') {
      gameState.scenarioPanelVisible = false;
    }
  };

  UIController.prototype.togglePanelVisibility = function (panel) {
    if (!panel) return false;
    const nextVisible = panel.classList.contains('hidden');
    return this.setPanelVisibility(panel, nextVisible);
  };

  UIController.prototype.bindPanelControls = function () {
    this.bindPanelCollapse();
    this.bindMetaCardCollapse();

    const featuresCloseBtn = domCache.get('featuresCloseBtn') || document.getElementById('btn-features-close');
    const soundCloseBtn = document.getElementById('btn-sound-close');
    const scenarioCloseBtn = domCache.get('scenarioCloseBtn') || document.getElementById('btn-scenario-close');
    const achievementsCloseBtn =
      domCache.get('achievementsCloseBtn') || document.getElementById('btn-achievements-close');
    const geneEditorCloseBtn = domCache.get('geneEditorCloseBtn') || document.getElementById('btn-gene-editor-close');
    const ecoHealthCloseBtn = domCache.get('ecoHealthCloseBtn') || document.getElementById('btn-eco-health-close');
    const shortcutsCloseBtn = document.getElementById('btn-shortcuts-close');

    if (featuresCloseBtn) featuresCloseBtn.addEventListener('click', this.boundHandlers.onFeaturesToggle);

    if (soundCloseBtn) soundCloseBtn.addEventListener('click', this.boundHandlers.onSoundToggle);

    if (scenarioCloseBtn) scenarioCloseBtn.addEventListener('click', this.boundHandlers.onScenarioToggle);

    if (achievementsCloseBtn) achievementsCloseBtn.addEventListener('click', this.boundHandlers.onAchievementsToggle);

    if (shortcutsCloseBtn) {
      shortcutsCloseBtn.addEventListener('click', () => this.toggleShortcutsHelp());
    }

    if (geneEditorCloseBtn) geneEditorCloseBtn.addEventListener('click', this.boundHandlers.onGeneEditorToggle);

    if (ecoHealthCloseBtn) ecoHealthCloseBtn.addEventListener('click', this.boundHandlers.onEcoHealthToggle);
  };

  UIController.prototype.bindPanelCollapse = function () {
    if (this._panelCollapseBound || typeof document === 'undefined') return;
    this._panelCollapseBound = true;
    const headers = document.querySelectorAll('.panel-header[data-panel]');
    for (const header of headers) {
      header.addEventListener('click', event => {
        // Let buttons inside the header (close, tabs) keep their own actions.
        if (event.target.closest('button, a, input, select, textarea')) return;
        const panel = header.closest('.panel');
        if (!panel) return;
        const collapsed = panel.classList.toggle('collapsed');
        panel.setAttribute('data-collapsed', collapsed ? 'true' : 'false');
      });
    }
  };

  // Meta cards (Game Mode, Session Goals) fold to their header row. The toggle
  // uses the panel collapse icon and keeps aria-expanded in step with the card.
  UIController.prototype.bindMetaCardCollapse = function () {
    if (this._metaCollapseBound || typeof document === 'undefined') return;
    this._metaCollapseBound = true;
    for (const toggle of document.querySelectorAll('.meta-collapse[aria-controls]')) {
      toggle.addEventListener('click', () => {
        const card = toggle.closest('.meta-card');
        if (!card) return;
        const collapsed = card.classList.toggle('collapsed');
        const label = toggle.dataset.label || 'details';
        const verb = collapsed ? 'Show' : 'Hide';
        toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        toggle.setAttribute('aria-label', `${verb} ${label}`);
        toggle.title = `${verb} ${label}`;
      });
    }
  };

  UIController.prototype.bindScenarioControls = function () {
    if (this._scenarioControlsBound) return;

    const panel = domCache.get('scenarioPanel') || document.getElementById('scenario-panel');
    const typeSelect = domCache.get('scenarioType') || document.getElementById('scenario-type');
    const durationSlider = domCache.get('scenarioDuration') || document.getElementById('scenario-duration');
    const intensitySlider = domCache.get('scenarioIntensity') || document.getElementById('scenario-intensity');
    const delaySlider = domCache.get('scenarioDelay') || document.getElementById('scenario-delay');
    const cooldownToggle = domCache.get('scenarioCooldown') || document.getElementById('scenario-cooldown');
    const autoBalanceToggle = domCache.get('scenarioAutoBalance') || document.getElementById('scenario-autobalance');
    const triggerButton = domCache.get('scenarioTriggerBtn') || document.getElementById('btn-scenario-trigger');
    const queueButton = domCache.get('scenarioQueueBtn') || document.getElementById('btn-scenario-queue');
    const endButton = domCache.get('scenarioEndBtn') || document.getElementById('btn-scenario-end');
    const clearButton = domCache.get('scenarioClearBtn') || document.getElementById('btn-scenario-clear');
    const queue = domCache.get('scenarioQueue') || document.getElementById('scenario-queue');

    if (
      !panel ||
      !typeSelect ||
      !durationSlider ||
      !intensitySlider ||
      !delaySlider ||
      !triggerButton ||
      !queueButton
    ) {
      return;
    }

    const durationValue = document.getElementById('scenario-duration-value');
    const intensityValue = document.getElementById('scenario-intensity-value');
    const delayValue = document.getElementById('scenario-delay-value');

    const syncLabels = () => {
      if (durationValue) durationValue.textContent = `${durationSlider.value}s`;
      if (intensityValue) intensityValue.textContent = `${Number(intensitySlider.value).toFixed(1)}×`;
      if (delayValue) delayValue.textContent = `${delaySlider.value}s`;
    };

    const syncAutoBalance = () => {
      if (autoBalanceToggle && this.world.autoBalanceSettings) {
        autoBalanceToggle.checked = this.world.autoBalanceSettings.enabled !== false;
      }
    };

    const readNumber = (input, fallback) => {
      const value = Number(input?.value);
      return Number.isFinite(value) ? value : fallback;
    };

    const readOptions = queueMode => ({
      duration: readNumber(durationSlider, 30),
      intensity: readNumber(intensitySlider, 1),
      delay: readNumber(delaySlider, 0),
      manual: true,
      queue: queueMode,
      waitForClear: true,
      applyCooldown: cooldownToggle?.checked !== false
    });

    const setAutoBalance = () => {
      if (autoBalanceToggle && this.world.autoBalanceSettings) {
        this.world.autoBalanceSettings.enabled = autoBalanceToggle.checked;
      }
    };

    const announce = (message, type = 'info') => {
      this.notifications?.show?.(message, type, 2200);
    };

    const startScenario = queueMode => {
      try {
        setAutoBalance();
        const type = typeSelect.value;
        const result = this.world.triggerDisaster?.(type, readOptions(queueMode));
        if (result === false) {
          throw new Error(`Unable to start disaster: ${type}`);
        }
        const label = typeSelect.options[typeSelect.selectedIndex]?.textContent?.trim() || type;
        announce(queueMode ? `${label} queued` : `${label} started`, 'success');
      } catch (error) {
        console.error('Scenario action failed:', error);
        announce('Scenario action failed. Try again.', 'error');
      }
    };

    durationSlider.addEventListener('input', syncLabels);
    intensitySlider.addEventListener('input', syncLabels);
    delaySlider.addEventListener('input', syncLabels);
    triggerButton.addEventListener('click', () => startScenario(false));
    queueButton.addEventListener('click', () => startScenario(true));

    endButton?.addEventListener('click', () => {
      const active = this.world.getActiveDisaster?.();
      if (!active) {
        announce('No active disaster to end.', 'info');
        return;
      }
      this.world.cancelDisaster?.();
      announce(`${active.name || 'Disaster'} ended`, 'success');
    });

    clearButton?.addEventListener('click', () => {
      const pending = this.world.getPendingDisasters?.() || [];
      if (!pending.length) {
        announce('No queued disasters to clear.', 'info');
        return;
      }
      this.world.clearPendingDisasters?.();
      announce('Queued disasters cleared', 'success');
    });

    queue?.addEventListener('click', event => {
      const removeButton = event.target.closest?.('.scenario-queue-remove');
      if (!removeButton) return;
      const rawId = removeButton.dataset.queueId;
      const numericId = Number(rawId);
      this.world.cancelPendingDisaster?.(Number.isFinite(numericId) ? numericId : rawId);
      announce('🗑️ Queued disaster removed', 'success');
    });

    this._scenarioControlsBound = true;
    this.syncScenarioControls = () => {
      syncLabels();
      syncAutoBalance();
    };
    this.syncScenarioControls();
  };

  UIController.prototype.toggleShortcutsHelp = function (forceVisible = null, options = {}) {
    const overlay = document.getElementById('shortcuts-overlay');
    if (!overlay) return;
    const shouldShow = forceVisible === null ? overlay.classList.contains('hidden') : !!forceVisible;
    if (shouldShow) {
      const returnTarget = options.returnFocus || document.activeElement;
      this._shortcutsReturnTarget =
        returnTarget &&
        returnTarget !== overlay &&
        !overlay.contains(returnTarget) &&
        typeof returnTarget.focus === 'function'
          ? returnTarget
          : null;
    } else {
      this.blurFocusedDescendant(overlay);
    }
    overlay.classList.toggle('hidden', !shouldShow);
    overlay.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
    if (shouldShow) {
      const firstFocusable = overlay.querySelector(
        'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus?.({ preventScroll: true });
    } else {
      const returnTarget = this._shortcutsReturnTarget;
      this._shortcutsReturnTarget = null;
      if (returnTarget && document.body.contains(returnTarget)) {
        returnTarget.focus({ preventScroll: true });
      }
    }
  };

  UIController.prototype.bindFeaturesEnhancements = function () {
    const panel = document.getElementById('features-panel');
    if (!panel) return;

    const searchInput = document.getElementById('features-search');
    const results = document.getElementById('features-results-count');
    const enableVisualsBtn = document.getElementById('btn-features-enable-visuals');
    const disableOverlaysBtn = document.getElementById('btn-features-disable-overlays');
    const resetBtn = document.getElementById('btn-features-reset');

    const applySearchFilter = () => {
      const query = (searchInput?.value || '').trim().toLowerCase();
      const allRows = [...panel.querySelectorAll('.feature-toggle')];
      let visibleCount = 0;

      allRows.forEach(row => {
        const matches = !query || row.textContent.toLowerCase().includes(query);
        row.classList.toggle('feature-hidden', !matches);
        if (matches) visibleCount += 1;
      });

      const sections = [...panel.querySelectorAll('.features-section')];
      sections.forEach(section => {
        const hasVisible = section.querySelector('.feature-toggle:not(.feature-hidden)');
        section.classList.toggle('section-hidden', !hasVisible);
      });

      if (results) {
        results.textContent = query
          ? `Showing ${visibleCount} matching controls`
          : `Showing all controls (${allRows.length})`;
      }
    };

    const setControls = (ids, checked) => {
      ids.forEach(id => {
        const input = document.getElementById(id);
        if (!input || input.checked === checked) return;
        input.checked = checked;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    if (searchInput && !searchInput._boundFeaturesSearch) {
      searchInput.addEventListener('input', applySearchFilter);
      searchInput._boundFeaturesSearch = true;
      applySearchFilter();
    }

    if (enableVisualsBtn && !enableVisualsBtn._boundFeaturesAction) {
      enableVisualsBtn.addEventListener('click', () => {
        setControls(
          [
            'toggle-vision',
            'toggle-clustering',
            'toggle-territories',
            'toggle-memory',
            'toggle-social',
            'toggle-nameplates',
            'toggle-migration',
            'toggle-nests',
            'toggle-emotions',
            'toggle-sensory',
            'toggle-intelligence',
            'toggle-mating',
            'toggle-minigraphs'
          ],
          true
        );
      });
      enableVisualsBtn._boundFeaturesAction = true;
    }

    if (disableOverlaysBtn && !disableOverlaysBtn._boundFeaturesAction) {
      disableOverlaysBtn.addEventListener('click', () => {
        setControls(
          [
            'toggle-vision',
            'toggle-clustering',
            'toggle-territories',
            'toggle-memory',
            'toggle-social',
            'toggle-migration',
            'toggle-nests',
            'toggle-emotions',
            'toggle-sensory',
            'toggle-intelligence',
            'toggle-mating',
            'toggle-minigraphs'
          ],
          false
        );
        const offRadio = document.getElementById('toggle-heatmap-off');
        if (offRadio && !offRadio.checked) {
          offRadio.checked = true;
          offRadio.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      disableOverlaysBtn._boundFeaturesAction = true;
    }

    if (resetBtn && !resetBtn._boundFeaturesAction) {
      resetBtn.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          applySearchFilter();
        }
        const chaosSlider = document.getElementById('chaos-slider');
        if (chaosSlider) {
          chaosSlider.value = '50';
        }
        chaosSlider?.dispatchEvent(new Event('input', { bubbles: true }));
        // Restore renderer features to defaults (the label promised a reset).
        eventSystem.emit('creature:features-reset');
      });
      resetBtn._boundFeaturesAction = true;
    }
  };

  UIController.prototype.onFeaturesToggle = function () {
    const featuresPanel = domCache.get('featuresPanel') || document.getElementById('features-panel');
    if (featuresPanel) {
      const willShow = featuresPanel.classList.contains('hidden');
      if (willShow) {
        this.closeMajorPanels('features-panel');
      }
      gameState.featuresPanelVisible = willShow;
      this.setPanelVisibility(featuresPanel, gameState.featuresPanelVisible);
    }
    this.dismissInteractionHint();
  };

  UIController.prototype.onSoundToggle = function () {
    const soundPanel = document.getElementById('sound-panel');
    if (soundPanel) {
      const willShow = soundPanel.classList.contains('hidden');
      if (willShow) {
        this.closeMajorPanels('sound-panel');
      }
      this.setPanelVisibility(soundPanel, willShow);
    }
    this.dismissInteractionHint();
  };

  UIController.prototype.onScenarioToggle = function () {
    const scenarioPanel = domCache.get('scenarioPanel') || document.getElementById('scenario-panel');
    if (scenarioPanel) {
      const willShow = scenarioPanel.classList.contains('hidden');
      if (willShow) {
        this.closeMajorPanels('scenario-panel');
        this.syncScenarioControls?.();
      }
      gameState.scenarioPanelVisible = willShow;
      this.setPanelVisibility(scenarioPanel, gameState.scenarioPanelVisible);
    }
    this.updateSandboxUiVisibility();
    this.dismissInteractionHint();
  };

  UIController.prototype.onGeneEditorToggle = async function () {
    if (this._geneEditorBusy) return;
    const panel = domCache.get('geneEditorPanel') || document.getElementById('gene-editor-panel');
    const shouldShow = panel?.classList.contains('hidden') ?? false;
    if (shouldShow && gameState.geneEditorSpawnMode) {
      this.tools?.setMode?.('inspect');
      eventSystem.emit('tool:changed', { mode: 'inspect' });
    }
    // Show a busy state on the invoking control (the first load is a lazy
    // chunk fetch); repeated clicks used to race overlapping ensure() calls.
    const invoker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._geneEditorBusy = true;
    invoker?.classList?.add('loading');
    invoker?.setAttribute?.('aria-busy', 'true');
    let editor = null;
    try {
      if (shouldShow) {
        this.closeMajorPanels('gene-editor-panel');
        editor = await this.geneEditor?.ensure?.();
      } else {
        editor = await this.geneEditor?.ensure?.();
      }
    } catch (error) {
      console.error('Gene editor failed to load:', error);
      this.notifications?.show?.('Gene editor failed to load', 'error', 3000);
    } finally {
      this._geneEditorBusy = false;
      invoker?.classList?.remove('loading');
      invoker?.removeAttribute?.('aria-busy');
    }

    if (editor) {
      if (shouldShow) editor.show?.();
      else editor.hide?.();
    } else if (panel) {
      this.togglePanelVisibility(panel);
    }

    if (panel) {
      panel.setAttribute('aria-hidden', panel.classList.contains('hidden') ? 'true' : 'false');
    }
    this.updateSandboxUiVisibility();
    this.dismissInteractionHint();
  };

  UIController.prototype.onEcoHealthToggle = function () {
    const panel = document.getElementById('eco-health-panel');
    if (panel) {
      if (panel.classList.contains('hidden')) {
        this.closeMajorPanels('eco-health-panel');
      }
      this.togglePanelVisibility(panel);
      // The panel readout is driven by the ecosystem-health instance; without
      // show()/hide() the score stayed at its initial "Analyzing..." state.
      const ecoHealth = this.subsystems?.ecoHealth;
      if (ecoHealth) {
        if (panel.classList.contains('hidden')) {
          ecoHealth.hide?.();
        } else {
          ecoHealth.show?.();
        }
      }
    }
    this.dismissInteractionHint();
  };

  UIController.prototype.onAnalyticsToggle = async function () {
    if (this._analyticsBusy) return;
    this._analyticsBusy = true;
    const invoker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    invoker?.classList?.add('loading');
    try {
      const { analyticsDashboard } = await loadEnhancedAnalyticsModule();
      analyticsDashboard.toggle();
    } finally {
      this._analyticsBusy = false;
      invoker?.classList?.remove('loading');
    }
  };

  UIController.prototype.onDebugToggle = function () {
    if (this.debugConsole) {
      this.debugConsole.toggle();
    }
  };

  UIController.prototype.onPerformanceToggle = function () {
    // Performance monitor is toggled with F12 key
    const monitor = document.querySelector('#performance-monitor');
    if (monitor) {
      const isVisible = monitor.style.display !== 'none';
      if (isVisible) {
        monitor.style.display = 'none';
      } else {
        monitor.style.display = 'block';
      }
    }
  };

  UIController.prototype.onReplayTutorial = function () {
    // Two separate onboarding surfaces exist: the eight-step tutorial that
    // every player sees, and the touch gesture card that only appears on a
    // touch device. This replayed the touch card alone and returned early when
    // there was none, so on a mouse the button did nothing at all — and the
    // step tutorial, whose steps auto-advance and persist as completed, could
    // never be replayed once it had run.
    let replayed = false;

    if (this.tutorial?.restart) {
      replayed = this.tutorial.restart() !== false;
    }

    if (touchOnboarding) {
      // Only force the gesture card on touch hardware; `force` bypasses the
      // onboarding's own coarse-pointer check, which used to show "Pinch to
      // zoom" to mouse users.
      const coarsePointer =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      if (coarsePointer) {
        touchOnboarding.reset();
        touchOnboarding.show({ force: true });
        replayed = true;
      }
    }

    if (replayed) {
      this.notifications?.show?.('🎓 Replaying tutorial…', 'info', 1600);
    }
  };
}
