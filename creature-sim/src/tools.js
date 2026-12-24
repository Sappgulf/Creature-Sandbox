import { isPredatorFromGenes } from './creature-genetics-helpers.js';
import { eventSystem, GameEvents } from './event-system.js';
import { gameState } from './game-state.js';
import { SANDBOX_PROP_LIMIT, SANDBOX_PROP_TYPES } from './sandbox-props.js';
import { getPropGuide, PROP_GROUPS, PROP_HEADINGS } from './prop-guide.js';
import { renderIcon } from './icon-glyphs.js';
import { CreatureAgentTuning } from './creature-agent-constants.js';

export const ToolModes = Object.freeze({
  INSPECT: 'inspect',
  FOOD: 'food',
  SPAWN: 'spawn',
  ERASE: 'erase',
  PROP: 'prop'
});

/**
 * Action types for undo/redo system
 */
const ActionType = {
  SPAWN_CREATURE: 'spawn_creature',
  ERASE_CREATURES: 'erase_creatures',
  ADD_FOOD: 'add_food',
  PLACE_PROP: 'place_prop',
  ADD_PROP: 'add_prop',
  REMOVE_PROP: 'remove_prop',
  CALM_ZONE: 'calm_zone',
  CHAOS_NUDGE: 'chaos_nudge',
  GOD_FOOD: 'god_food'
};

export class ToolController {
  constructor(world, camera, options = {}) {
    this.world = world;
    this.camera = camera;
    this.onActionFeedback = options.onActionFeedback || null;
    this.mode = ToolModes.INSPECT;
    this.brushSize = 26;
    this.minBrushSize = 8;
    this.maxBrushSize = 120;

    // Undo/redo history
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = 50;

    // Sandbox prop defaults
    this.propType = 'bounce';
    this.propHeadingIndex = 0;
    this._propPickerGroup = 'all';
    this.propTypeOrder = Object.keys(SANDBOX_PROP_TYPES);
    this._propPickerEl = null;
    this._propPickerCards = new Map();
    this._propConfirmBtn = null;
    this._propPickerKeyHandler = null;

    this._onGodJuice = payload => {
      const action = payload?.action;
      // Food and spawn already juice in scatterFood/spawnCreature.
      if (!action || action === 'food' || action === 'spawn') return;
      this.playToolJuice(payload.x, payload.y, action);
    };
    eventSystem.on(GameEvents.GOD_MODE_ACTION, this._onGodJuice);
  }

  playToolJuice(x, y, kind = 'food') {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const particles = this.world?.particles;
    if (!particles) return;
    const palette = {
      food: { color: 'rgba(74, 222, 128, 1)', size: 12, sparks: 8 },
      calm: { color: 'rgba(120, 210, 255, 1)', size: 16, sparks: 8 },
      chaos: { color: 'rgba(200, 120, 255, 1)', size: 18, sparks: 10 },
      bless: { color: 'rgba(255, 220, 120, 1)', size: 14, sparks: 10 },
      curse: { color: 'rgba(255, 90, 90, 1)', size: 14, sparks: 8 },
      attract: { color: 'rgba(120, 170, 255, 1)', size: 14, sparks: 8 },
      repel: { color: 'rgba(180, 180, 190, 1)', size: 14, sparks: 8 },
      spawn: { color: 'rgba(57, 213, 255, 1)', size: 10, sparks: 8 },
      prop: { color: 'rgba(180, 140, 255, 1)', size: 12, sparks: 6 },
      remove: { color: 'rgba(255, 120, 120, 1)', size: 10, sparks: 5 }
    };
    const spec = palette[kind] || palette.food;
    if (typeof particles.addNudgeBurst === 'function') particles.addNudgeBurst(x, y, spec);
    else particles.addImpactRing?.(x, y, spec);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode !== ToolModes.SPAWN) {
      // Keep the last species as a preference, but it is not an armed tool.
      gameState.spawnMode = false;
      gameState.geneEditorSpawnMode = false;
    }
  }

  setBrushSize(size) {
    const numericSize = Number(size);
    const safeSize = Number.isFinite(numericSize) ? numericSize : this.brushSize;
    const next = Math.max(this.minBrushSize, Math.min(this.maxBrushSize, safeSize));
    if (next === this.brushSize) return this.brushSize;
    this.brushSize = next;
    eventSystem.emit(GameEvents.TOOL_BRUSH_CHANGED, { size: next, mode: this.mode });
    return this.brushSize;
  }

  setPropType(type) {
    if (!type) return this.propType;
    const safeType = SANDBOX_PROP_TYPES[type] ? type : 'bounce';
    this.propType = safeType;
    if (gameState) gameState.selectedPropType = safeType;
    this._syncPropPickerSelection();
    return this.propType;
  }

  cyclePropType(direction = 1) {
    const order = this.propTypeOrder?.length ? this.propTypeOrder : Object.keys(SANDBOX_PROP_TYPES);
    const step = Number.isFinite(direction) ? direction : 1;
    const idx = order.indexOf(this.propType);
    const next = order[(idx + step + order.length) % order.length] || 'bounce';
    return this.setPropType(next);
  }

  getPropHeading(type = this.propType) {
    return SANDBOX_PROP_TYPES[type]?.randomDirection ? PROP_HEADINGS[this.propHeadingIndex] : null;
  }

  inspectProp(prop) {
    const meta = SANDBOX_PROP_TYPES[prop?.type];
    if (!meta) return;
    const cooling = prop.cooldown > 0 ? ' Recharging: ' + prop.cooldown.toFixed(1) + 's.' : '';
    eventSystem.emit(GameEvents.NOTIFICATION, {
      message: meta.label + ': ' + getPropGuide(meta.id).tip + cooling,
      type: 'info',
      duration: 3200
    });
  }

  openPropPicker() {
    if (typeof document === 'undefined') return null;
    let drawer = document.getElementById('prop-picker-drawer');
    if (!drawer) {
      drawer = this._buildPropPickerDrawer();
      if (!drawer) return null;
      document.body.appendChild(drawer);
    }
    this._propPickerReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._propPickerEl = drawer;
    this._syncPropPickerSelection();
    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
    // Move focus into the modal so keyboard users are not left behind it.
    const firstFocusable = drawer.querySelector('button, a[href], input, select, [tabindex]:not([tabindex="-1"])');
    firstFocusable?.focus?.({ preventScroll: true });
    return drawer;
  }

  closePropPicker() {
    const drawer =
      this._propPickerEl || (typeof document !== 'undefined' ? document.getElementById('prop-picker-drawer') : null);
    if (!drawer) return;
    drawer.classList.add('hidden');
    drawer.setAttribute('aria-hidden', 'true');
    this._propPickerReturnFocus?.focus?.({ preventScroll: true });
    this._propPickerReturnFocus = null;
  }

  _syncPropPickerSelection() {
    if (!this._propPickerCards || this._propPickerCards.size === 0) return;
    for (const [type, card] of this._propPickerCards) {
      const selected = type === this.propType;
      card.classList.toggle('selected', selected);
      card.setAttribute('aria-pressed', String(selected));
    }
    if (this._propConfirmBtn) {
      const chosen = this._propPickerCards.get(this.propType);
      const canPlace = chosen && !chosen.hidden;
      this._propConfirmBtn.disabled = !canPlace;
      this._propConfirmBtn.textContent = canPlace ? 'Place ' + SANDBOX_PROP_TYPES[this.propType].label : 'Choose a prop above';
    }
  }

  _syncPropPickerGroups() {
    for (const [id, button] of this._propGroupButtons)
      button.setAttribute('aria-pressed', String(id === this._propPickerGroup));
    for (const [type, card] of this._propPickerCards)
      card.hidden = this._propPickerGroup !== 'all' && getPropGuide(type).group !== this._propPickerGroup;
    this._syncPropPickerSelection();
  }

  _buildPropPickerDrawer() {
    if (typeof document === 'undefined') return null;
    const drawer = document.createElement('div');
    drawer.id = 'prop-picker-drawer';
    drawer.className = 'bottom-drawer hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Choose sandbox prop');
    drawer.setAttribute('aria-hidden', 'true');

    const backdrop = document.createElement('div');
    backdrop.className = 'drawer-backdrop';
    backdrop.addEventListener('click', () => this.closePropPicker());

    const content = document.createElement('div');
    content.className = 'drawer-content';

    const handle = document.createElement('div');
    handle.className = 'drawer-handle';

    const header = document.createElement('div');
    header.className = 'drawer-header';
    const title = document.createElement('span');
    title.className = 'drawer-title';
    title.textContent = 'Habitat Props';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'drawer-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => this.closePropPicker());
    header.appendChild(title);
    header.appendChild(closeBtn);

    const tools = document.createElement('div');
    tools.className = 'prop-picker-tools';
    const groups = document.createElement('div');
    groups.className = 'prop-picker-groups';
    groups.setAttribute('role', 'group');
    groups.setAttribute('aria-label', 'Prop purpose');
    this._propGroupButtons = new Map();
    for (const [id, label] of PROP_GROUPS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'prop-picker-filter';
      button.dataset.propGroup = id;
      button.textContent = label;
      button.addEventListener('click', () => {
        this._propPickerGroup = id;
        this._syncPropPickerGroups();
      });
      this._propGroupButtons.set(id, button);
      groups.appendChild(button);
    }
    const aim = document.createElement('button');
    aim.type = 'button';
    aim.id = 'prop-picker-aim';
    aim.className = 'prop-picker-aim';
    aim.title = 'Rotate the next belt, slope or fan clockwise';
    const syncAim = () => {
      const { glyph, name } = PROP_HEADINGS[this.propHeadingIndex];
      aim.textContent = 'Aim ' + glyph + ' ' + name + ' · turn';
      aim.setAttribute('aria-label', 'Aim ' + name + '. Rotate clockwise.');
    };
    aim.addEventListener('click', () => {
      this.propHeadingIndex = (this.propHeadingIndex + 1) % PROP_HEADINGS.length;
      syncAim();
    });
    syncAim();
    tools.append(groups, aim);

    const body = document.createElement('div');
    body.className = 'drawer-body';
    this._propPickerCards = new Map();
    for (const meta of Object.values(SANDBOX_PROP_TYPES)) {
      if (!meta) continue;
      const card = document.createElement('button');
      card.className = 'spawn-card';
      card.dataset.prop = meta.id;
      card.setAttribute('aria-label', meta.label);
      const icon = document.createElement('span');
      icon.className = 'spawn-card-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = renderIcon(meta.icon, { className: 'prop-card-glyph' });
      const info = document.createElement('span');
      info.className = 'spawn-card-info';
      const name = document.createElement('span');
      name.className = 'spawn-card-name';
      name.textContent = meta.label;
      const desc = document.createElement('span');
      desc.className = 'spawn-card-desc';
      desc.id = 'prop-description-' + meta.id;
      desc.textContent = getPropGuide(meta.id).tip + (meta.cooldown ? ' ' + meta.cooldown + 's reset.' : '');
      card.setAttribute('aria-describedby', desc.id);
      info.appendChild(name);
      info.appendChild(desc);
      const check = document.createElement('span');
      check.className = 'spawn-card-check';
      check.textContent = '✓';
      card.appendChild(icon);
      card.appendChild(info);
      card.appendChild(check);
      card.addEventListener('click', () => {
        this.setPropType(meta.id);
        this.setMode('prop');
        eventSystem.emit('tool:changed', { mode: 'prop' });
        this.closePropPicker();
      });
      body.appendChild(card);
      this._propPickerCards.set(meta.id, card);
    }
    this._syncPropPickerGroups();

    const footer = document.createElement('div');
    footer.className = 'drawer-footer';
    const limit = document.createElement('small');
    limit.className = 'prop-picker-limit';
    limit.textContent = 'Limit: ' + SANDBOX_PROP_LIMIT + ' props. A new prop replaces the oldest only when full.';
    footer.appendChild(limit);
    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'drawer-action-btn';
    this._propConfirmBtn = confirmBtn;
    this._syncPropPickerSelection();
    confirmBtn.addEventListener('click', () => {
      this.setMode('prop');
      eventSystem.emit('tool:changed', { mode: 'prop' });
      this.closePropPicker();
    });
    footer.appendChild(confirmBtn);

    content.appendChild(handle);
    content.appendChild(header);
    content.appendChild(tools);
    content.appendChild(body);
    content.appendChild(footer);
    drawer.appendChild(backdrop);
    drawer.appendChild(content);

    if (!this._propPickerKeyHandler) {
      this._propPickerKeyHandler = event => {
        const isOpen = this._propPickerEl && !this._propPickerEl.classList.contains('hidden');
        if (!isOpen) return;
        if (event.key === 'Escape') {
          event.stopPropagation();
          this.closePropPicker();
          return;
        }
        // Trap Tab inside the aria-modal drawer.
        if (event.key === 'Tab') {
          const focusables = Array.from(
            this._propPickerEl.querySelectorAll('button, a[href], input, select, [tabindex]:not([tabindex="-1"])')
          ).filter(el => !el.disabled && el.getClientRects().length);
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      };
      document.addEventListener('keydown', this._propPickerKeyHandler);
    }
    return drawer;
  }

  adjustBrushSize(delta) {
    return this.setBrushSize(this.brushSize + delta);
  }

  _notifyActionFeedback(message, type = 'warning') {
    if (typeof this.onActionFeedback === 'function') {
      this.onActionFeedback(message, type);
    }
  }

  _hasExplicitGenes(genes) {
    return genes != null && typeof genes === 'object' && Object.keys(genes).length > 0;
  }

  _matchesSpawnAction(creature, action) {
    if (!creature || creature.alive === false) return false;
    if (this._hasExplicitGenes(action.genes)) return true;
    if (action.creatureType === 'predator' || action.predator) {
      return isPredatorFromGenes(creature.genes);
    }
    if (
      action.creatureType === 'herbivore' ||
      action.creatureType === 'omnivore' ||
      action.creatureType === 'aquatic'
    ) {
      return !isPredatorFromGenes(creature.genes);
    }
    return true;
  }

  _queryCreaturesNearby(x, y, radius, filterFn = null) {
    let candidates = [];
    if (typeof this.world.queryCreatures === 'function') {
      candidates = this.world.queryCreatures(x, y, radius) || [];
    } else if (Array.isArray(this.world.creatures)) {
      const radiusSq = radius * radius;
      candidates = this.world.creatures.filter(creature => {
        if (!creature || creature.alive === false) return false;
        const dx = creature.x - x;
        const dy = creature.y - y;
        return dx * dx + dy * dy <= radiusSq;
      });
    }

    if (typeof filterFn === 'function') {
      candidates = candidates.filter(filterFn);
    }

    candidates.sort((a, b) => {
      const da = (a.x - x) ** 2 + (a.y - y) ** 2;
      const db = (b.x - x) ** 2 + (b.y - y) ** 2;
      return da - db;
    });

    return candidates;
  }

  apply(localX, localY, opts = {}) {
    const { shiftKey = false } = opts;
    const { x, y } = this.camera.screenToWorld(localX, localY);
    switch (this.mode) {
      case ToolModes.FOOD:
        this.scatterFood(x, y, shiftKey ? 2 : 10);
        break;
      case ToolModes.SPAWN:
        this.spawnCreature(x, y, shiftKey);
        break;
      case ToolModes.ERASE:
        this.eraseAt(x, y);
        break;
      case ToolModes.PROP:
        this.placeProp(x, y);
        break;
      default:
        break;
    }
  }

  /**
   * Push action to undo stack
   */
  pushAction(action) {
    this.undoStack.push(action);
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }
    // Clear redo stack when new action is performed
    this.redoStack = [];
    eventSystem.emit('tools:history-changed', { canUndo: true, canRedo: false });
  }

  /**
   * Undo last action
   */
  undo() {
    if (this.undoStack.length === 0) return false;

    const action = this.undoStack.pop();
    this.redoStack.push(action);

    switch (action.type) {
      case ActionType.SPAWN_CREATURE:
        // Remove the spawned creature
        this.undoSpawnCreature(action);
        break;
      case ActionType.ERASE_CREATURES:
        // Restore erased creatures
        this.undoEraseCreatures(action);
        break;
      case ActionType.ADD_FOOD:
        // Remove added food
        this.undoAddFood(action);
        break;
      case ActionType.PLACE_PROP:
        this.undoPlaceProp(action);
        break;
      case ActionType.ADD_PROP:
        this.undoAddProp(action);
        break;
      case ActionType.REMOVE_PROP:
        this.undoRemoveProp(action);
        break;
      case ActionType.CALM_ZONE:
        this.undoCalmZone(action);
        break;
      case ActionType.CHAOS_NUDGE:
        this.undoChaosNudge(action);
        break;
      case ActionType.GOD_FOOD:
        this.undoAddFood(action);
        break;
    }

    eventSystem.emit('tools:history-changed', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    return true;
  }

  /**
   * Redo last undone action
   */
  redo() {
    if (this.redoStack.length === 0) return false;

    const action = this.redoStack.pop();
    this.undoStack.push(action);

    switch (action.type) {
      case ActionType.SPAWN_CREATURE:
        // Re-spawn the creature
        this.redoSpawnCreature(action);
        break;
      case ActionType.ERASE_CREATURES:
        // Re-erase the creatures
        this.redoEraseCreatures(action);
        break;
      case ActionType.ADD_FOOD:
        // Re-add the food
        this.redoAddFood(action);
        break;
      case ActionType.PLACE_PROP:
        this.redoPlaceProp(action);
        break;
      case ActionType.ADD_PROP:
        this.redoAddProp(action);
        break;
      case ActionType.REMOVE_PROP:
        this.redoRemoveProp(action);
        break;
      case ActionType.CALM_ZONE:
        this.redoCalmZone(action);
        break;
      case ActionType.CHAOS_NUDGE:
        this.redoChaosNudge(action);
        break;
      case ActionType.GOD_FOOD:
        this.redoAddFood(action);
        break;
    }

    eventSystem.emit('tools:history-changed', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    return true;
  }

  recordCalmZone(zone) {
    if (!zone) return;
    this.pushAction({
      type: ActionType.CALM_ZONE,
      zone: {
        id: zone.id,
        x: zone.x,
        y: zone.y,
        radius: zone.radius,
        strength: zone.strength,
        duration: zone.t
      }
    });
  }

  undoCalmZone(action) {
    const zones = this.world.environment?.calmZones;
    if (!Array.isArray(zones) || !action.zone) return;
    const idx = zones.findIndex(zone => zone.id === action.zone.id);
    if (idx >= 0) zones.splice(idx, 1);
  }

  redoCalmZone(action) {
    if (!action.zone || !this.world.addCalmZone) return;
    this.world.addCalmZone(
      action.zone.x,
      action.zone.y,
      action.zone.radius,
      action.zone.duration,
      action.zone.strength
    );
  }

  recordChaosNudge(snapshot) {
    if (!snapshot) return;
    this.pushAction({
      type: ActionType.CHAOS_NUDGE,
      snapshot
    });
  }

  undoChaosNudge(action) {
    const snap = action.snapshot;
    if (!snap || !this.world.chaos) return;
    this.world.chaosBaseLevel = snap.chaosBaseLevel ?? this.world.chaosBaseLevel;
    this.world.chaosNudge = snap.chaosNudge ? { ...snap.chaosNudge } : null;
    const intensity = this.world.chaosNudge?.intensity || 0;
    const fade =
      this.world.chaosNudge?.duration > 0 ? (this.world.chaosNudge.timer || 0) / this.world.chaosNudge.duration : 0;
    this.world._applyChaosLevel?.(this.world.chaosBaseLevel + intensity * fade);
  }

  redoChaosNudge(action) {
    const snap = action.snapshot;
    if (!snap?.applied) return;
    this.world.triggerChaosNudge?.(snap.applied.intensity, snap.applied.duration);
    if (snap.applied.windIntensity) {
      this.world.environment?.triggerWindBurst?.(snap.applied.windIntensity, snap.applied.duration);
    }
  }

  recordGodFood(foodItems) {
    if (!Array.isArray(foodItems) || foodItems.length === 0) return;
    // Worker-mode addFood returns null and snapshot food carries no stable id,
    // so remember coordinates too; removeFoodAt() can then undo by position.
    const positions = foodItems
      .filter(item => item && Number.isFinite(item.x) && Number.isFinite(item.y))
      .map(item => ({ x: item.x, y: item.y, r: item.r ?? 2.2, type: item.type ?? 'grass' }));
    this.pushAction({
      type: ActionType.GOD_FOOD,
      food: foodItems,
      positions
    });
  }

  snapshotChaosBeforeNudge(intensity, duration) {
    return {
      chaosBaseLevel: this.world.chaosBaseLevel,
      chaosNudge: this.world.chaosNudge ? { ...this.world.chaosNudge } : null,
      applied: { intensity, duration, windIntensity: intensity }
    };
  }

  /**
   * Check if undo is available
   */
  canUndo() {
    return this.undoStack.length > 0;
  }

  /**
   * Check if redo is available
   */
  canRedo() {
    return this.redoStack.length > 0;
  }

  scatterFood(x, y, amount = 12) {
    const addedFood = [];
    const positions = [];
    let attempted = 0;
    for (let i = 0; i < amount; i++) {
      const fx = x + (Math.random() - 0.5) * this.brushSize;
      const fy = y + (Math.random() - 0.5) * this.brushSize;
      const food = this.world.addFood(fx, fy, 1.2);
      attempted += 1;
      positions.push({ x: fx, y: fy, r: 1.2, type: 'grass' });
      if (food) {
        addedFood.push(food);
      }
    }

    if (addedFood.length > 0 || positions.length > 0) {
      this.pushAction({
        type: ActionType.ADD_FOOD,
        food: addedFood,
        positions
      });
    }
    // Worker addFood is fire-and-forget (returns null). Still play the drop
    // so the shipping runtime feels the same as main-thread.
    if (attempted > 0) {
      this._reactToFoodDrop(x, y);
      this.playToolJuice(x, y, 'food');
      eventSystem.emit(GameEvents.FOOD_DROP, { count: addedFood.length || attempted, x, y });
    }
  }

  undoAddFood(action) {
    const positions = Array.isArray(action.positions) ? action.positions : [];
    if (positions.length > 0 && typeof this.world.removeFoodAt === 'function') {
      // Worker proxy: snapshot food ids are null, so undo by coordinates.
      for (const position of positions) {
        this.world.removeFoodAt(position.x, position.y, 8);
      }
      return;
    }
    for (const food of action.food || []) {
      if (typeof this.world.removeFood === 'function') {
        this.world.removeFood(food.id);
        continue;
      }

      const idx = this.world.food.indexOf(food);
      if (idx !== -1) {
        this.world.food.splice(idx, 1);
        this.world.foodGrid.remove(food);
      }
    }
  }

  redoAddFood(action) {
    const positions = Array.isArray(action.positions) ? action.positions : [];
    if (
      positions.length > 0 &&
      typeof this.world.addFood === 'function' &&
      typeof this.world.removeFoodAt === 'function'
    ) {
      for (const position of positions) {
        this.world.addFood(position.x, position.y, position.r, position.type);
      }
      return;
    }
    for (const food of action.food || []) {
      if (!this.world.food.includes(food)) {
        this.world.food.push(food);
        this.world.foodGrid.add(food);
      }
    }
  }

  placeProp(x, y, options = {}) {
    const type = options.type || this.propType || 'bounce';
    const heading = this.getPropHeading(type);
    const placement = { ...options };
    if (heading && placement.dir == null) placement.dir = heading.radians;
    const playerPlacement = { ...placement, playerPlacement: true };
    // Worker mode (the shipping default): the proxy forwards to the live
    // simulation; touching world.sandbox directly would only mutate the
    // snapshot stub and silently drop the prop. Mirrors how input-touch.js
    // routes GOD_POWER via `typeof world.applyGodPower === 'function'`.
    if (typeof this.world.addProp === 'function') {
      this.world.addProp(type, x, y, playerPlacement);
      this.pushAction({
        type: ActionType.ADD_PROP,
        prop: { type, x, y, ...placement }
      });
      return null;
    }
    const prop = this.world.sandbox?.addProp?.(type, x, y, playerPlacement);
    if (!prop) return null;

    this.pushAction({
      type: ActionType.PLACE_PROP,
      prop: {
        id: prop.id,
        type: prop.type,
        x: prop.x,
        y: prop.y,
        dir: prop.dir ?? placement.dir ?? 0,
        radius: prop.radius,
        strength: prop.strength,
        color: prop.color
      }
    });

    return prop;
  }

  eraseAt(x, y) {
    // Worker mode: the proxy round-trip is async, so prop-vs-creature
    // priority is decided from the live snapshot props (STATE_UPDATE now
    // carries them) before forwarding. Falls through to creature erase
    // when nothing is under the cursor.
    if (typeof this.world.removeNearestProp === 'function') {
      const radius = this.brushSize * 0.65;
      const props = this.world.sandbox?.props;
      let hit = false;
      if (Array.isArray(props)) {
        const radiusSq = radius * radius;
        for (const prop of props) {
          if (!prop) continue;
          const dx = (prop.x ?? 0) - x;
          const dy = (prop.y ?? 0) - y;
          if (dx * dx + dy * dy < radiusSq) {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        this.world.removeNearestProp(x, y, radius);
        return { kind: 'prop' };
      }
      return this.eraseCreatures(x, y) > 0 ? { kind: 'creature' } : { kind: null };
    }
    const removedProp = this.world.sandbox?.removeNearestProp?.(x, y, this.brushSize * 0.65);
    if (removedProp) {
      this.pushAction({
        type: ActionType.REMOVE_PROP,
        prop: {
          id: removedProp.id,
          type: removedProp.type,
          x: removedProp.x,
          y: removedProp.y,
          dir: removedProp.dir ?? 0,
          radius: removedProp.radius,
          strength: removedProp.strength,
          color: removedProp.color
        }
      });
      return { kind: 'prop' };
    }

    return this.eraseCreatures(x, y) > 0 ? { kind: 'creature' } : { kind: null };
  }

  undoPlaceProp(action) {
    if (!action.prop) return;
    if (action.prop.id != null) this.world.sandbox?.removePropById?.(action.prop.id);
    else this.world.sandbox?.removeNearestProp?.(action.prop.x, action.prop.y, action.prop.radius || 48);
  }

  redoPlaceProp(action) {
    if (!action.prop) return;
    this.world.sandbox?.addProp?.(action.prop.type, action.prop.x, action.prop.y, action.prop);
  }

  // Worker-mode prop undo/redo. The proxy round-trip is async, so the prop is
  // tracked by coordinates and removed/added through the proxy methods.
  undoAddProp(action) {
    if (!action.prop) return;
    const radius = action.prop.radius || 48;
    if (typeof this.world.removeNearestProp === 'function') {
      this.world.removeNearestProp(action.prop.x, action.prop.y, radius);
      return;
    }
    this.world.sandbox?.removeNearestProp?.(action.prop.x, action.prop.y, radius);
  }

  redoAddProp(action) {
    if (!action.prop) return;
    if (typeof this.world.addProp === 'function') {
      this.world.addProp(action.prop.type, action.prop.x, action.prop.y, action.prop);
      return;
    }
    this.world.sandbox?.addProp?.(action.prop.type, action.prop.x, action.prop.y, action.prop);
  }

  undoRemoveProp(action) {
    if (!action.prop) return;
    this.world.sandbox?.addProp?.(action.prop.type, action.prop.x, action.prop.y, action.prop);
  }

  redoRemoveProp(action) {
    if (!action.prop) return;
    if (action.prop.id != null) this.world.sandbox?.removePropById?.(action.prop.id);
    else this.world.sandbox?.removeNearestProp?.(action.prop.x, action.prop.y, action.prop.radius || 48);
  }

  _reactToFoodDrop(x, y) {
    const nearby = this.world.queryCreatures?.(x, y, this.brushSize * 1.2) || [];
    if (!nearby.length) return;
    let reacted = 0;
    for (const creature of nearby) {
      if (reacted >= 4) break;
      if (typeof creature.reactToDrop === 'function') {
        creature.reactToDrop({ x, y });
        reacted += 1;
      }
    }
  }

  spawnCreature(x, y, options = {}) {
    const normalizedOptions = options && typeof options === 'object' ? options : { predator: Boolean(options) };
    const { predator = false, type = predator ? 'predator' : 'herbivore', genes = null } = normalizedOptions;

    // Enforce the same population cap the god-mode spawn path uses. The
    // regular spawn tool (and canvas drag-spawn) had no cap, so rapid clicks
    // could run far past the hard cap before auto-balance culled them.
    const aliveCount = Array.isArray(this.world?.creatures) ? this.world.creatures.length : 0;
    const hardCap = CreatureAgentTuning.MATING?.POPULATION_HARD_CAP;
    if (Number.isFinite(hardCap) && aliveCount >= hardCap) {
      eventSystem.emit(GameEvents.NOTIFICATION, {
        message: 'Population at limit. Let them breathe.',
        type: 'warning',
        duration: 2000
      });
      this.onActionFeedback?.('Population at limit');
      return null;
    }

    const creature = this._spawnForAction({ x, y, creatureType: type, predator, genes }, true);

    // Record undo even when worker proxy returns null synchronously.
    this.pushAction({
      type: ActionType.SPAWN_CREATURE,
      creatureId: creature?.id ?? null,
      x,
      y,
      creatureType: type,
      predator,
      genes: this._hasExplicitGenes(genes) ? { ...genes } : null
    });
    // The proxy acknowledges a committed placement from the worker; native
    // simulation can confirm it directly without counting the request.
    if (creature) eventSystem.emit(GameEvents.CREATURE_SPAWN, { creatureId: creature.id, type, x, y });
    this.playToolJuice(x, y, 'spawn');
  }

  _resolveSpawnedCreatureId(action) {
    if (action?.creatureId != null) {
      return action.creatureId;
    }

    const nearby = this._queryCreaturesNearby(action.x, action.y, 20, candidate =>
      this._matchesSpawnAction(candidate, action)
    );
    return nearby[0]?.id ?? null;
  }

  undoSpawnCreature(action) {
    const targetId = this._resolveSpawnedCreatureId(action);
    if (targetId != null && typeof this.world.killCreature === 'function') {
      this.world.killCreature(targetId);
      return true;
    }

    const creature = targetId != null ? this.world.getAnyCreatureById?.(targetId) : null;
    if (creature) {
      creature.alive = false;
      creature.deathTime = this.world.t;
      this.world.creatureManager?.removeCreature?.(creature);
      if (this.world.gridDirty !== undefined) {
        this.world.gridDirty = true;
      }
      return true;
    }

    this._notifyActionFeedback('Could not undo spawn — no matching creature found');
    return false;
  }

  redoSpawnCreature(action) {
    const creature = this._spawnForAction(action);
    if (creature) {
      // Update action with new creature ID
      action.creatureId = creature.id;
    }
  }

  eraseCreatures(x, y) {
    const candidates = this._queryCreaturesNearby(x, y, this.brushSize * 0.7);
    if (candidates.length === 0) return 0;

    // Store creature data for undo
    const erasedData = candidates.map(c => ({
      id: c.id,
      x: c.x,
      y: c.y,
      genes: { ...(c.genesRaw || c.genes) },
      energy: c.energy,
      health: c.health,
      age: c.age,
      restoredId: null
    }));

    // Erase creatures
    candidates.forEach(c => {
      if (typeof this.world.killCreature === 'function') {
        this.world.killCreature(c.id);
        // Visually hide immediately to feel responsive
        c.alive = false;
      } else {
        c.alive = false;
      }
    });

    if (this.world.gridDirty !== undefined) {
      this.world.gridDirty = true;
    }

    this.pushAction({
      type: ActionType.ERASE_CREATURES,
      creatures: erasedData
    });
    return candidates.length;
  }

  undoEraseCreatures(action) {
    // Restore erased creatures
    for (const data of action.creatures) {
      const creature = this.world.spawnManualWithGenes?.(data.x, data.y, data.genes) ?? null;
      if (creature) {
        creature.energy = data.energy;
        creature.health = data.health;
        creature.age = data.age;
        data.restoredId = creature.id;
      } else if (typeof this.world.spawnManualWithGenes === 'function') {
        // Worker proxy restores asynchronously; snapshot will pick up the respawn.
        data.restoredId = null;
      } else {
        data.restoredId = null;
      }
    }
  }

  redoEraseCreatures(action) {
    // Re-erase by finding creatures from restored ids or nearby positions
    for (const data of action.creatures) {
      const targetId = data.restoredId ?? data.id;

      if (typeof this.world.killCreature === 'function' && targetId) {
        this.world.killCreature(targetId);
        continue;
      }

      let creature = targetId ? this.world.getAnyCreatureById(targetId) : null;

      if (!creature) {
        const nearby = this._queryCreaturesNearby(data.x, data.y, 20);
        creature = nearby[0] || null;
      }

      if (creature) {
        creature.alive = false;
        creature.deathTime = this.world.t;
        this.world.creatureManager.removeCreature(creature);
      }
    }
  }

  _spawnForAction(action, playerPlacement = false) {
    const genes = this._hasExplicitGenes(action.genes) ? { ...action.genes } : null;

    if (genes && typeof this.world.spawnManualWithGenes === 'function') {
      return this.world.spawnManualWithGenes(action.x, action.y, genes, false, playerPlacement);
    }

    if (typeof this.world.spawnCreatureType === 'function' && action.creatureType) {
      return this.world.spawnCreatureType(action.creatureType, action.x, action.y, playerPlacement);
    }

    return this.world.spawnManual(action.x, action.y, action.predator, playerPlacement);
  }
}
