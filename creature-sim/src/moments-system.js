import { eventSystem, GameEvents } from './event-system.js';
import { gameState } from './game-state.js';
import { clamp } from './utils.js';
import { CreatureAgentTuning } from './creature-agent-constants.js';
import { escapeHtml } from './safe-html.js';
import { renderIcon } from './icon-glyphs.js';

export class MomentsSystem {
  constructor({ world, camera, notifications } = {}) {
    this.world = world;
    this.camera = camera;
    this.notifications = notifications;
    this.moments = [];
    this.maxMoments = 60;
    this.cooldowns = new Map();
    this.summary = {
      births: 0,
      deaths: 0,
      peakPopulation: world?.creatures?.length ?? 0,
      peakStress: 0,
      peakStressAt: null,
      migrations: 0,
      largestMigration: 0
    };
    this.lastSummaryStoredAt = 0;
    this.panel = null;
    this.listEl = null;
    this.summaryEl = null;
    this._listBound = false;
    this._migrationCooldowns = new Map();
    this.lastPanelTrigger = null;

    this._bindEvents();
  }

  resetHabitat() {
    this.moments.length = 0;
    this.cooldowns.clear();
    this._migrationCooldowns.clear();
    Object.assign(this.summary, {
      births: 0,
      deaths: 0,
      peakPopulation: 0,
      peakStress: 0,
      peakStressAt: null,
      migrations: 0,
      largestMigration: 0
    });
    this.lastSummaryStoredAt = 0;
    this.renderList();
    this.renderSummary();
  }

  bindDom({ panel, listEl, summaryEl, closeBtn } = {}) {
    if (panel) this.panel = panel;
    if (listEl) this.listEl = listEl;
    if (summaryEl) this.summaryEl = summaryEl;

    if (closeBtn && !closeBtn.dataset.boundMoments) {
      closeBtn.addEventListener('click', () => this.closePanel());
      closeBtn.dataset.boundMoments = 'true';
    }

    if (this.listEl && !this._listBound) {
      this.listEl.addEventListener('click', event => {
        const row = event.target.closest('.moment-row');
        if (!row) return;
        const id = row.dataset.momentId;
        const moment = this.moments.find(item => item.id === id);
        if (!moment || moment.x == null || moment.y == null) return;
        if (typeof this.camera?.startTravel === 'function') {
          this.camera.startTravel(moment.x, moment.y, 1.3);
        } else if (this.camera?.focusOn) {
          this.camera.focusOn(moment.x, moment.y);
        }
      });
      this._listBound = true;
    }

    this.render();
  }

  togglePanel() {
    if (!this.panel) return;
    if (this.panel.classList.contains('hidden')) {
      this.openPanel();
    } else {
      this.closePanel();
    }
  }

  openPanel() {
    if (!this.panel) return;
    const active = document.activeElement;
    this.lastPanelTrigger = active instanceof HTMLElement && !this.panel.contains(active) ? active : null;
    this.panel.classList.remove('hidden');
    this.panel.setAttribute('aria-hidden', 'false');
    document.getElementById('watch-moments')?.setAttribute('aria-expanded', 'true');
    this.render();
    requestAnimationFrame(() => {
      this.panel
        ?.querySelector('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        ?.focus?.({ preventScroll: true });
    });
  }

  closePanel() {
    if (!this.panel) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.panel.contains(active)) {
      active.blur();
    }
    this.panel.classList.add('hidden');
    this.panel.setAttribute('aria-hidden', 'true');
    document.getElementById('watch-moments')?.setAttribute('aria-expanded', 'false');
    const trigger = this.lastPanelTrigger;
    this.lastPanelTrigger = null;
    if (trigger instanceof HTMLElement && document.body.contains(trigger)) {
      trigger.focus({ preventScroll: true });
    }
  }

  logMoment({ type, icon, text, x, y, worldTime }) {
    const now = worldTime ?? this.world?.t ?? 0;
    if (!this._cooldownReady(type, now)) return;

    const entry = {
      id: `moment-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      icon,
      text,
      x,
      y,
      worldTime: now
    };

    this.moments.unshift(entry);
    if (this.moments.length > this.maxMoments) {
      this.moments.pop();
    }
    this.render();
  }

  render() {
    if (this.panel && this.panel.classList.contains('hidden')) return;
    this.renderList();
    this.renderSummary();
  }

  renderList() {
    if (!this.listEl) return;
    if (!this.moments.length) {
      this.listEl.innerHTML = '<div class="muted tiny">Moments will appear as the world unfolds.</div>';
      return;
    }

    this.listEl.innerHTML = this.moments
      .map(
        moment => `
      <button class="moment-row" data-moment-id="${escapeHtml(moment.id)}" type="button" aria-label="${escapeHtml(moment.text)}">
        <span class="moment-icon">${renderIcon(moment.icon, { className: 'moment-glyph' })}</span>
        <span class="moment-text">${escapeHtml(moment.text)}</span>
        <span class="moment-time">${this._formatTime(moment.worldTime)}</span>
      </button>
    `
      )
      .join('');
  }

  renderSummary() {
    this._observePopulation();
    if (!this.summaryEl) return;
    const summary = this.summary;
    const stressLabel = summary.peakStressAt
      ? `${Math.round(summary.peakStress)} @ ${this._formatTime(summary.peakStressAt)}`
      : '—';
    const narrative = this._buildSummaryNarrative();

    this.summaryEl.innerHTML = `
      <div class="summary-grid">
        <div class="summary-item"><span>Peak Pop</span><strong>${summary.peakPopulation}</strong></div>
        <div class="summary-item"><span>Births</span><strong>${summary.births}</strong></div>
        <div class="summary-item"><span>End-of-life</span><strong>${summary.deaths}</strong></div>
        <div class="summary-item"><span>Peak Stress</span><strong>${stressLabel}</strong></div>
        <div class="summary-item"><span>Biggest Migration</span><strong>${summary.largestMigration || 0}</strong></div>
      </div>
      <div class="summary-narrative" style="margin-top: 8px; color: rgba(255, 255, 255, 0.82); line-height: 1.5;">${narrative}</div>
    `;

    const now = performance.now();
    if (now - this.lastSummaryStoredAt > 8000) {
      this.lastSummaryStoredAt = now;
      this.storeSummary();
    }
  }

  storeSummary() {
    if (typeof window === 'undefined') return;
    try {
      const payload = {
        ...this.summary,
        storedAt: Date.now()
      };
      window.localStorage?.setItem('creature-sim-last-summary', JSON.stringify(payload));
    } catch (error) {
      console.warn('Failed to store session summary:', error);
    }
  }

  serialize() {
    return {
      moments: this.moments.slice(0, this.maxMoments).map(moment => ({
        id: moment.id,
        type: moment.type,
        icon: moment.icon,
        text: moment.text,
        x: Number(moment.x ?? 0),
        y: Number(moment.y ?? 0),
        worldTime: Number(moment.worldTime ?? 0)
      })),
      summary: { ...this.summary },
      cooldowns: Array.from(this.cooldowns.entries()).slice(-80),
      migrationCooldowns: Array.from(this._migrationCooldowns.entries()).slice(-80)
    };
  }

  restore(data) {
    if (!data || typeof data !== 'object') return false;
    if (Array.isArray(data.moments)) {
      this.moments = data.moments
        .slice(0, this.maxMoments)
        .filter(Boolean)
        .map((moment, index) => ({
          id: moment.id || `moment-restored-${index}`,
          type: moment.type || 'restored',
          icon: moment.icon || '✨',
          text: String(moment.text || 'Saved moment'),
          x: Number(moment.x ?? 0),
          y: Number(moment.y ?? 0),
          worldTime: Number(moment.worldTime ?? 0)
        }));
    }
    if (data.summary && typeof data.summary === 'object') {
      this.summary = {
        ...this.summary,
        ...data.summary
      };
    }
    if (Array.isArray(data.cooldowns)) {
      this.cooldowns = new Map(data.cooldowns);
    }
    if (Array.isArray(data.migrationCooldowns)) {
      this._migrationCooldowns = new Map(data.migrationCooldowns);
    }
    this.render();
    this.storeSummary();
    return true;
  }

  _buildSummaryNarrative() {
    const summary = this.summary;
    const currentPopulation = this.world?.creatures?.length ?? 0;

    if (currentPopulation <= 0) {
      return 'The world is quiet for now.';
    }

    if (summary.peakStress > 60 && summary.migrations > 0) {
      return 'Crowding and stress are pushing creatures to migrate and settle elsewhere.';
    }

    if ((summary.largestMigration || 0) >= 8) {
      return 'A large migration has reshaped the map and shifted the population into new regions.';
    }

    if (summary.births > summary.deaths + 5) {
      return 'Births are outpacing losses, so the population is still expanding.';
    }

    if (summary.deaths > summary.births + 5) {
      return 'Losses are outpacing births, and the population is under pressure.';
    }

    return 'The ecosystem is balancing itself while smaller events continue to reshape the world.';
  }

  _observePopulation(world = this.world) {
    this.summary.peakPopulation = Math.max(this.summary.peakPopulation, world?.creatures?.length ?? 0);
  }

  updateStatsFromWorld(world) {
    if (!world) return;
    this._observePopulation(world);
    this._detectMigration(world);
  }

  _detectMigration(world) {
    const creatures = world.creatures || [];
    if (!creatures.length || !world.getRegionId) return;
    const now = world.t ?? 0;
    const minGroup = CreatureAgentTuning.MIGRATION.FOCUS_GROUP_MIN;
    const groups = new Map();

    for (const creature of creatures) {
      if (!creature?.alive || !creature.migration?.active || creature.migration.settled) continue;
      const regionId = world.getRegionId(creature.x, creature.y);
      if (!groups.has(regionId)) {
        groups.set(regionId, { count: 0, x: 0, y: 0 });
      }
      const group = groups.get(regionId);
      group.count += 1;
      group.x += creature.x;
      group.y += creature.y;
    }

    for (const [regionId, group] of groups) {
      if (!group || group.count < minGroup) continue;
      const lastLogged = this._migrationCooldowns.get(regionId) ?? -Infinity;
      if (now - lastLogged < 18) continue;

      const avgX = group.x / group.count;
      const avgY = group.y / group.count;
      this._migrationCooldowns.set(regionId, now);
      this.summary.migrations += 1;
      this.summary.largestMigration = Math.max(this.summary.largestMigration, group.count);

      const payload = {
        x: avgX,
        y: avgY,
        count: group.count,
        regionId,
        worldTime: now
      };
      eventSystem.emit(GameEvents.WORLD_MIGRATION_START, payload);
      this.logMoment({
        type: GameEvents.WORLD_MIGRATION_START,
        icon: '🧭',
        text: `A migration started (${group.count})`,
        x: avgX,
        y: avgY,
        worldTime: now
      });
    }
  }

  _bindEvents() {
    // A newborn or manually added animal changes the headcount immediately,
    // even while paused between periodic ecology samples. Only offspring are births.
    eventSystem.on(GameEvents.CREATURE_INTRODUCED, () => this._observePopulation());
    eventSystem.on(GameEvents.CREATURE_BORN, data => {
      const creature = data?.creature;
      if (!creature) return;
      this._observePopulation();
      this.summary.births += 1;
      this.logMoment({
        type: GameEvents.CREATURE_BORN,
        icon: '🐣',
        text: 'A baby was born',
        x: creature.x,
        y: creature.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.CREATURE_DIED, data => {
      const creature = data?.creature;
      if (!creature) return;
      this.summary.deaths += 1;
      this.logMoment({
        type: GameEvents.CREATURE_DIED,
        icon: '🌙',
        text: `Creature #${creature.id} died${data.cause && data.cause !== 'unknown' ? ' · ' + data.cause : ''}`,
        x: creature.x,
        y: creature.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.CREATURE_EAT, data => {
      if (!data?.hungry || !data.creature) return;
      const creature = data.creature;
      this.logMoment({
        type: GameEvents.CREATURE_EAT,
        icon: '🍃',
        text: 'A hungry creature ate',
        x: creature.x,
        y: creature.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.CREATURE_BOND, data => {
      const creature = data?.creature;
      if (!creature) return;
      this.logMoment({
        type: GameEvents.CREATURE_BOND,
        icon: '💞',
        text: 'A mating bond formed',
        x: creature.x,
        y: creature.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.CREATURE_PANIC, data => {
      const creature = data?.creature;
      if (!creature) return;
      const stress = clamp(Number(data?.stress ?? creature.ecosystem?.stress ?? 0), 0, 100);
      if (stress > this.summary.peakStress) {
        this.summary.peakStress = stress;
        this.summary.peakStressAt = data?.worldTime ?? this.world?.t ?? 0;
      }
      this.logMoment({
        type: GameEvents.CREATURE_PANIC,
        icon: '😱',
        text: 'A panic spike hit',
        x: creature.x,
        y: creature.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.CREATURE_OVERCROWD, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.CREATURE_OVERCROWD,
        icon: '👥',
        text: 'Overcrowding surged',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.WORLD_FOOD_SCARCITY, data => {
      if (!data) return;
      const zone = this._zoneLabel(data.patchId);
      this.logMoment({
        type: GameEvents.WORLD_FOOD_SCARCITY,
        icon: '🥀',
        text: `Food ran low in ${zone}`,
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.WORLD_ECOSYSTEM_CULL, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.WORLD_ECOSYSTEM_CULL,
        icon: '⚖️',
        text: 'The ecosystem thinned an overpopulated predator',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.NEST_ESTABLISHED, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.NEST_ESTABLISHED,
        icon: '🪹',
        text: 'A nest was established',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.NEST_OVERCROWDED, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.NEST_OVERCROWDED,
        icon: '😵',
        text: 'A nest grew overcrowded',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.WORLD_MIGRATION_SETTLED, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.WORLD_MIGRATION_SETTLED,
        icon: '🏡',
        text: 'A migration settled',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.WORLD_REGION_DEPLETED, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.WORLD_REGION_DEPLETED,
        icon: '🥀',
        text: 'A region was depleted',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.WORLD_REGION_THRIVING, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.WORLD_REGION_THRIVING,
        icon: '🌿',
        text: 'A region is thriving',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.PREDATOR_LITE_CHASE, data => {
      if (!data) return;
      this.logMoment({
        type: GameEvents.PREDATOR_LITE_CHASE,
        icon: '🏃',
        text: 'A chase scattered the herd',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.CREATURE_THROWN, data => {
      if (!data) return;
      const distance = Number(data.distance || data.speed || 0);
      this.logMoment({
        type: GameEvents.CREATURE_THROWN,
        icon: '🚀',
        text: distance > 180 ? 'Creature launched across the map' : 'Creature tossed into motion',
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
    });

    eventSystem.on(GameEvents.SANDBOX_PROP_TRIGGERED, data => {
      if (!data) return;
      const propLabel = data.type ? `${data.type} prop` : 'Sandbox prop';
      this.logMoment({
        type: GameEvents.SANDBOX_PROP_TRIGGERED,
        icon: '🎢',
        text: `${propLabel} sent a creature flying`,
        x: data.x,
        y: data.y,
        worldTime: data?.worldTime
      });
      if (this.notifications?.show && gameState.watchModeEnabled) {
        this.notifications.show(`Prop combo: ${propLabel}`, 'info', 1800);
      }
    });

    eventSystem.on(GameEvents.GOD_MODE_ACTION, data => {
      if (!data || data.action !== 'chaos') return;
      this.logMoment({
        type: GameEvents.GOD_MODE_ACTION,
        icon: '🌪️',
        text: 'Chaos nudge rippled through the herd',
        x: data.x,
        y: data.y,
        worldTime: this.world?.t
      });
    });

    eventSystem.on(GameEvents.WORLD_UPDATE, data => {
      const world = data?.world ?? this.world;
      this.updateStatsFromWorld(world);
    });
  }

  _cooldownReady(type, worldTime) {
    const now = worldTime ?? this.world?.t ?? 0;
    const cooldown = this._cooldownFor(type);
    const last = this.cooldowns.get(type) ?? -Infinity;
    if (now - last < cooldown) return false;
    this.cooldowns.set(type, now);
    return true;
  }

  _cooldownFor(type) {
    switch (type) {
      case GameEvents.CREATURE_BORN:
        return 4;
      case GameEvents.CREATURE_DIED:
        return 5;
      case GameEvents.CREATURE_EAT:
        return 5;
      case GameEvents.CREATURE_BOND:
        return 6;
      case GameEvents.CREATURE_PANIC:
        return 6;
      case GameEvents.CREATURE_OVERCROWD:
        return 8;
      case GameEvents.WORLD_FOOD_SCARCITY:
        return 12;
      case GameEvents.WORLD_ECOSYSTEM_CULL:
        return 15;
      case GameEvents.NEST_ESTABLISHED:
        return 10;
      case GameEvents.NEST_OVERCROWDED:
        return 12;
      case GameEvents.WORLD_MIGRATION_START:
        return 12;
      case GameEvents.WORLD_MIGRATION_SETTLED:
        return 12;
      case GameEvents.WORLD_REGION_DEPLETED:
        return 12;
      case GameEvents.WORLD_REGION_THRIVING:
        return 12;
      case GameEvents.PREDATOR_LITE_CHASE:
        return 7;
      default:
        return 6;
    }
  }

  _zoneLabel(patchId) {
    if (!patchId) return 'a zone';
    const charCode = 65 + (patchId % 26);
    return `Zone ${String.fromCharCode(charCode)}`;
  }

  _formatTime(worldTime = 0) {
    const total = Math.max(0, Math.floor(worldTime));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }
}

export default MomentsSystem;
