import { gameState } from './game-state.js';
import { buildBondsSummary, getCreatureEmotion, getLifeStageDisplay } from './upgrade-data.js';
import { escapeHtml } from './safe-html.js';
import { renderIcon } from './icon-glyphs.js';
import { GOD_TOOL_REGISTRY } from './game/god-tool-system.js';
import { geneValue } from './creature-genetics-helpers.js';
import { getBadges } from './creature-render.js';
import { isMobileDevice } from './device-profile.js';

// Animated number counter helper
const _counterState = new Map();
let inspectorActiveTab = 'stats';

// Phase 2 frame-pacing caches: skip innerHTML rebuilds when the rendered
// output is unchanged. DOM structure is identical; only redundant
// parse/layout work is skipped.
const _statsHtmlByEl = new WeakMap();
const _selectedHtmlByEl = new WeakMap();
function _setInnerHtmlIfChanged(cache, el, html) {
  if (cache.get(el) === html) return false;
  cache.set(el, html);
  el.innerHTML = html;
  return true;
}

function finiteNumber(value, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

export function formatCreatureAge(age) {
  const n = Number(age);
  if (!Number.isFinite(n) || n < 1) return 'Newborn';
  if (n < 60) return `${Math.round(n)}s`;
  return `${(n / 60).toFixed(1)}m`;
}

// Inspector throttle: at most ~4Hz unless the selection changes. The key
// below is quantized so rapidly-changing floats (age/energy) settle into
// 4Hz buckets instead of forcing a rebuild every frame.
const INSPECTOR_MIN_INTERVAL_MS = 250;
let _lastInspectorAt = 0;
let _lastInspectorCreatureId;
let _lastInspectorKey = '';
function _inspectorModelKey(model = {}) {
  const c = model.creature ?? null;
  if (!c) {
    return [
      'none',
      model.lineageRootId ?? '',
      model.lineageLeaders?.length ?? 0,
      model.lineageStories?.length ?? 0,
      model.ancestors?.length ?? 0,
      (model.activity ?? []).length
    ].join('|');
  }
  const q4 = v => Math.round(Number(v) * 4) / 4;
  const stats = model.stats ?? c.stats;
  const memLocs = Array.isArray(c.memory?.locations) ? c.memory.locations : [];
  const topMem = [...memLocs].sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0)).slice(0, 2);
  const activity = Array.isArray(model.activity) ? model.activity : [];
  const leaders = Array.isArray(model.lineageLeaders) ? model.lineageLeaders : [];
  const stories = Array.isArray(model.lineageStories) ? model.lineageStories : [];
  const ancestors = Array.isArray(model.ancestors) ? model.ancestors : [];
  const lineage = model.lineage ?? null;
  const g = c.genes ?? {};
  return [
    c.id,
    c.alive ? 1 : 0,
    c.sex ?? '',
    q4(c.age ?? 0),
    q4(c.energy ?? 0),
    q4(c.health ?? 0),
    c.maxHealth ?? '',
    stats?.births ?? '',
    stats?.food ?? '',
    stats?.kills ?? '',
    q4(stats?.damageDealt ?? 0),
    q4(stats?.damageTaken ?? 0),
    q4(g.speed ?? 0),
    Math.round(g.fov ?? 0),
    Math.round(g.sense ?? 0),
    q4(g.metabolism ?? 0),
    g.hue ?? '',
    q4(g.spines ?? 0),
    q4(g.herdInstinct ?? 0),
    q4(g.panicPheromone ?? 0),
    q4(g.grit ?? 0),
    g.predator ? `${q4(g.packInstinct ?? 0)}|${q4(g.ambushDelay ?? 0)}|${q4(g.aggression ?? 0)}` : '',
    c.parentId ?? '',
    Array.isArray(c.children) ? c.children.slice(0, 6).join(',') : '',
    (c.disorders || []).join(','),
    (c.mutations || c.rareMutations || []).length,
    (model.badges ?? []).join(','),
    c.memory?.focus?.tag ?? '',
    memLocs.length,
    topMem.map(m => `${m.type || m.tag || ''}:${q4(m.strength ?? 0)}`).join(','),
    activity.length,
    activity
      .slice(0, 4)
      .map(a => `${Number(a.time ?? 0).toFixed(1)}:${a.message ?? ''}`)
      .join(','),
    model.lineageRootId ?? '',
    lineage ? `${lineage.totalDesc}|${lineage.aliveDesc}|${lineage.levels?.length ?? 0}` : 'nolineage',
    (lineage?.levels ?? []).map(l => `${l.depth}:${l.alive}/${l.total}:${(l.sample || []).join(',')}`).join(';'),
    ancestors.map(a => a?.id ?? '').join(','),
    leaders.map(l => `${l.rootId}:${l.alive}:${l.delta}:${l.peak}`).join(';'),
    stories.length,
    stories
      .slice(0, 4)
      .map(s => `${s.rootId}:${s.title}:${Number(s.time ?? 0).toFixed(1)}`)
      .join(';'),
    model.pinned ? 1 : 0,
    model.isRoot ? 1 : 0
  ].join('|');
}
function animateNumber(key, target, duration = 400) {
  const now = performance.now();
  const state = _counterState.get(key);
  if (!state) {
    _counterState.set(key, { value: target, target, startTime: now, from: target });
    return target;
  }
  if (state.target !== target) {
    state.from = state.value;
    state.target = target;
    state.startTime = now;
  }
  const elapsed = now - state.startTime;
  if (elapsed >= duration) {
    state.value = target;
    return target;
  }
  const t = elapsed / duration;
  const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  state.value = state.from + (target - state.from) * ease;
  return Math.round(state.value);
}

export function renderStats(el, world, fps, extra = {}) {
  if (!el) return;

  const n = world.creatures.length;
  const isMobile = isMobileDevice();
  // Drawn glyphs rather than emoji: the stats rail is chrome the player reads
  // at a glance, and emoji render as a different typeface on every platform.
  const toolMeta = {
    food: { icon: glyph('i-food'), label: 'Food' },
    spawn: { icon: glyph('i-herbivore'), label: 'Spawn' },
    erase: { icon: glyph('i-erase'), label: 'Erase' },
    inspect: { icon: glyph('i-inspect'), label: 'Inspect' },
    prop: { icon: glyph('i-prop'), label: 'Props' }
  };

  // Count creature types efficiently
  let preds = 0;
  for (let i = 0; i < n; i++) {
    const diet = world.creatures[i].genes.diet ?? (world.creatures[i].genes.predator ? 1.0 : 0.0);
    if (diet > 0.7) preds++;
  }

  // Build minimal, clean stats line
  const statParts = [];

  // Core metrics - always show (animated counters)
  const animPop = animateNumber('pop', n);
  const animPreds = animateNumber('preds', preds);
  const animFood = animateNumber('food', world.food.length);
  statParts.push(
    `<span>${glyph('i-population')} <span class="sr-only">Creatures</span> <span class="value">${animPop}</span></span>`
  );
  statParts.push(
    `<span>${glyph('i-predator')} <span class="sr-only">Predators</span> <span class="value">${animPreds}</span></span>`
  );
  statParts.push(
    `<span>${glyph('i-food')} <span class="sr-only">Food</span> <span class="value">${animFood}</span></span>`
  );

  // Tool indicator. God Mode overrides the brush tool, so its own chip
  // (below) replaces this one rather than showing two competing tools.
  if (extra.tool && !(extra.godModeActive && !isMobile)) {
    const meta = toolMeta[extra.tool] || { icon: glyph('i-tool'), label: extra.tool };
    const brushSize = Number.isFinite(extra.brushSize) ? Math.round(extra.brushSize) : null;
    // World units mean nothing to a player; describe the brush instead of
    // leaking "Food 26px" debug units into the HUD.
    const brushLabel =
      !brushSize || extra.tool === 'inspect'
        ? ''
        : brushSize <= 16
          ? ' · fine'
          : brushSize <= 34
            ? ' · medium'
            : brushSize <= 70
              ? ' · wide'
              : ' · huge';
    const toolLabel = `${meta.label}${brushLabel}`;
    statParts.push(`<span class="stat-tool">${meta.icon} <span class="value">${toolLabel}</span></span>`);
  }

  if (isMobile) {
    if (extra.fastForward && extra.fastForward !== 1) {
      statParts.push(`<span>${glyph('i-bolt')}<span class="value">×${extra.fastForward}</span></span>`);
    }
    if (extra.paused) {
      statParts.push(
        `<span style="color: var(--accent-danger);">${glyph('i-paused')}<span class="sr-only">Paused</span></span>`
      );
    }
    if (fps < 40) {
      statParts.push(`<span style="color: var(--accent-warning);">${fps.toFixed(0)} FPS</span>`);
    }
    _setInnerHtmlIfChanged(_statsHtmlByEl, el, statParts.join(''));
    return;
  }

  if (extra.godModeActive) {
    // Single source: labels live on GOD_TOOL_REGISTRY. Same rendered text as
    // the previous inline map; unknown ids still fall back to the raw id.
    const godLabels = Object.fromEntries(GOD_TOOL_REGISTRY.map(entry => [entry.id, entry.label]));
    const toolLabel = extra.godModeTool ? godLabels[extra.godModeTool] || extra.godModeTool : 'Mode';
    const label = `God ${toolLabel}`;
    statParts.push(`<span class="stat-tool">${glyph('i-god')} <span class="value">${label}</span></span>`);
  }

  // Season info - compact
  if (world.getSeasonInfo) {
    const seasonInfo = world.getSeasonInfo();
    if (seasonInfo?.name) {
      const progressPct = Math.round((seasonInfo.progress ?? 0) * 100);
      statParts.push(
        `<span>${glyph('i-expedition')} <span class="sr-only">${seasonInfo.name}</span> <span class="value">${progressPct}%</span></span>`
      );
    }
  }

  // Time of day - compact
  if (extra.timeOfDay !== undefined) {
    const hour = Math.floor(extra.timeOfDay);
    const isDaytime = hour >= 6 && hour < 20;
    statParts.push(
      `<span>${glyph(isDaytime ? 'i-sun' : 'i-moon')} <span class="sr-only">${isDaytime ? 'Day' : 'Night'}</span></span>`
    );
  }

  // FPS - only if performance mode or low
  if (fps < 50) {
    statParts.push(`<span style="color: var(--accent-warning);">${fps.toFixed(0)} FPS</span>`);
  }

  // Speed indicator
  if (extra.fastForward && extra.fastForward !== 1) {
    statParts.push(`<span>${glyph('i-bolt')}<span class="value">×${extra.fastForward}</span></span>`);
  }

  // Paused state
  if (extra.paused) {
    statParts.push(
      `<span style="color: var(--accent-danger);">${glyph('i-paused')}<span class="sr-only">Paused</span></span>`
    );
  }

  // Active events - very compact
  const events = typeof world.getActiveEvents === 'function' ? world.getActiveEvents() : [];
  if (events.length) {
    const evt = events[0];
    const icon = evt.icon || '✦';
    const label = evt.label || 'Event';
    const remaining = Number(evt.remaining);
    const remainingLabel = Number.isFinite(remaining) ? ` · ${Math.max(0, Math.ceil(remaining))}s` : '';
    statParts.push(`<span style="color: var(--accent-warning);">${icon} ${label}${remainingLabel}</span>`);
  }

  _setInnerHtmlIfChanged(_statsHtmlByEl, el, statParts.join(''));
}

export function renderInteractionHint(
  el,
  {
    tool = 'inspect',
    propType = null,
    hasSelection = false,
    hintDurationMs = 3200,
    customMessage = null,
    customId = null,
    godMode = false,
    godTool = null
  } = {}
) {
  if (!el) return;
  const propLabels = {
    bounce: 'Bounce Pad',
    spring: 'Spring Pad',
    spinner: 'Spinner',
    seesaw: 'See-Saw',
    conveyor: 'Conveyor Belt',
    slope: 'Speed Slope',
    fan: 'Wind Fan',
    sticky: 'Sticky Zone',
    gravity: 'Gravity Well',
    button: 'Food Button',
    launch: 'Launch Button'
  };

  let message = '';
  if (godMode) {
    const godLabels = {
      food: 'Scatter food',
      calm: 'Place a calm zone',
      chaos: 'Nudge chaos',
      spawn: 'Spawn creatures',
      prop: 'Place a sandbox prop',
      remove: 'Remove a creature or prop',
      bless: 'Bless creatures',
      curse: 'Curse creatures',
      attract: 'Attract creatures',
      repel: 'Repel creatures'
    };
    message = `God Mode: ${godLabels[godTool] || 'use the selected tool'} · tap the world`;
  } else {
    switch (tool) {
      case 'food':
        message = 'Paint food · drag to brush';
        break;
      case 'spawn':
        message = 'Spawn creatures · tap the world';
        break;
      case 'erase':
        message = 'Erase creatures or props';
        break;
      case 'prop': {
        const label = propLabels[propType] || 'Prop';
        message = `Place ${label} · use the props menu`;
        break;
      }
      case 'inspect':
      default:
        // With nothing selected the selection panel already carries this exact
        // prompt; showing it twice at once, in two places, reads as a bug. The
        // hint speaks only when it has something the panel does not.
        message = hasSelection ? 'Drag to move · tap to inspect' : '';
        break;
    }
  }

  const now = performance.now();
  const textEl = el.querySelector('.interaction-hint-text') || el;
  const activeMessage =
    customMessage && String(customMessage).trim().length > 0 ? String(customMessage).trim() : message;
  const messageKey = customMessage ? `prompt:${customId || activeMessage}` : activeMessage;
  const lastMessage = el.dataset.message || '';

  if (activeMessage && messageKey !== lastMessage) {
    el.dataset.message = messageKey;
    el.dataset.promptId = customId || '';
    el.dataset.dismissed = 'false';
    el.dataset.expiresAt = String(now + hintDurationMs);
  }

  const dismissed = el.dataset.dismissed === 'true';
  const expiresAt = Number(el.dataset.expiresAt || 0);
  const isExpired = expiresAt > 0 && now > expiresAt;
  const shouldHide = !activeMessage || dismissed || isExpired;

  if (!shouldHide) {
    textEl.textContent = activeMessage;
  }

  el.classList.toggle('hidden', shouldHide);
  el.setAttribute('aria-hidden', shouldHide ? 'true' : 'false');
}

/** Inline reference to a symbol in the field-guide icon sprite. */
function glyph(id) {
  return `<svg class="stat-glyph" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;
}

const INSPECTED_KEY = 'creature-sim-has-inspected';
let inspectedCache = null;

function hasInspectedBefore() {
  if (inspectedCache !== null) return inspectedCache;
  try {
    inspectedCache = localStorage.getItem(INSPECTED_KEY) === 'true';
  } catch {
    inspectedCache = false;
  }
  return inspectedCache;
}

function markInspected() {
  if (inspectedCache) return;
  inspectedCache = true;
  try {
    localStorage.setItem(INSPECTED_KEY, 'true');
  } catch {
    // Private browsing: the prompt simply keeps showing, which is harmless.
  }
}

// Keep the close button outside the live stats markup. Replacing it during
// a simulation tick can discard a pointer-down, focus, and its eventual click.
function ensureSelectedCloseHandler(el, onDismiss) {
  if (el.dataset.closeBound === 'true' || typeof onDismiss !== 'function') return;
  const button = el.querySelector('.selected-close');
  if (!button) return;
  el.dataset.closeBound = 'true';
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    el.dataset.closePressed = 'true';
    // Hold the control's input ownership, including when the finger drifts
    // across the card. The canvas must never receive this dismissal gesture.
    button.setPointerCapture?.(event.pointerId);
  });
  const release = () => delete el.dataset.closePressed;
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
  button.addEventListener('click', event => {
    event.stopPropagation();
    release();
    onDismiss?.();
  });
}

export function renderSelectedInfo(
  el,
  creature,
  { world = null, lineageTracker = null, inspectorOpen = false, threat = null, onDismiss = null } = {}
) {
  if (!el) return;
  ensureSelectedCloseHandler(el, onDismiss);
  // The card is bottom-anchored, so new text can move the top edge. Keep
  // its geometry steady while the close gesture is underway.
  if (creature && el.dataset.closePressed === 'true') return false;
  const content = el.querySelector('.selected-content');
  const isMobile = isMobileDevice();
  const useInspectorChip = !isMobile && !!inspectorOpen;
  if (!creature) {
    el.classList.remove('selected-dossier');
    el.classList.remove('selected-inspector-chip');
    el.classList.add('selected-empty');
    // Once the player has inspected anything, the prompt has done its job.
    // It used to hold a full card in the bottom-left corner for the whole
    // session to say that nothing was selected — prime real estate spent on
    // the absence of information.
    if (
      hasInspectedBefore() ||
      (typeof document !== 'undefined' && document.body?.classList?.contains('expedition-entry'))
    ) {
      el.classList.add('hidden');
      _setInnerHtmlIfChanged(_selectedHtmlByEl, content, '');
      return;
    }
    el.classList.remove('hidden');
    _setInnerHtmlIfChanged(
      _selectedHtmlByEl,
      content,
      isMobile
        ? '<div class="empty-title">Tap a creature to inspect</div><ul class="empty-list"><li>Observe one animal</li><li>Paint a food trail</li><li>Place a calm zone</li></ul>'
        : '<div class="empty-title">Click a creature to inspect</div><div class="muted">One field note: drive, family, next nudge. Shift-click pins the line.</div><ul class="empty-list"><li>Observe — pick one animal</li><li>Influence — paint food or calm</li><li>Preserve — save a seed when it sings</li></ul>'
    );
    return;
  }

  markInspected();
  el.classList.remove('hidden');
  el.classList.remove('selected-empty');
  el.classList.add('selected-dossier');
  el.classList.toggle('selected-inspector-chip', useInspectorChip);

  // Resolve lineage-friendly name if available
  let lineageName = null;
  let familyRootId = null;
  let generation = Number.isFinite(creature.generation) ? creature.generation : null;
  if (
    world &&
    lineageTracker &&
    typeof lineageTracker.getRoot === 'function' &&
    typeof lineageTracker.ensureName === 'function'
  ) {
    const rootId = lineageTracker.getRoot(world, creature.id);
    if (rootId != null) {
      familyRootId = rootId;
      lineageName = lineageTracker.ensureName(rootId);
    }
    if (typeof lineageTracker.generation === 'function') {
      generation = lineageTracker.generation(world, creature.id);
    }
  }

  // Determine diet label
  const rawDiet = creature.genes?.diet ?? (creature.genes?.predator ? 1.0 : 0.0);
  let dietLabel = 'Herbivore';
  if (creature.genes?.predator || rawDiet >= 0.7) {
    dietLabel = 'Predator';
  } else if (rawDiet >= 0.3) {
    dietLabel = 'Omnivore';
  }
  const dietRole = creature.traits?.dietRole;
  if (dietRole === 'scavenger') {
    dietLabel = 'Scavenger';
  } else if (dietRole === 'predator-lite') {
    dietLabel = 'Predator-lite';
  }

  const statusClass = creature.alive ? 'alive' : 'dead';
  const threatBadge = threat ? '<span class="status threatened">⚠ Hunted</span>' : '';
  const sexEmoji = creature.sex === 'male' ? ' ♂️' : ' ♀️';
  const disorderEmojis = (creature.disorders || [])
    .map(d => {
      const disorders = {
        ALBINISM: ' 🤍',
        HEMOPHILIA: ' 🩸',
        GIGANTISM: ' 🦕',
        DWARFISM: ' 🐁',
        HYPERMETABOLISM: ' ⚡'
      };
      return disorders[d] || '';
    })
    .join('');

  const headline = lineageName
    ? `${escapeHtml(lineageName)} · #${escapeHtml(creature.id)}${sexEmoji}${disorderEmojis}`
    : `Creature #${escapeHtml(creature.id)}${sexEmoji}${disorderEmojis}`;
  const lifeStage = getLifeStageDisplay(creature);
  const emotion = getCreatureEmotion(creature);
  const bonds = buildBondsSummary(creature, world);
  const sublineParts = [
    dietLabel,
    `${renderIcon(lifeStage.glyph, { className: 'inline-glyph' })} ${lifeStage.label}`,
    formatCreatureAge(creature.age)
  ];
  if (creature.parentId) {
    sublineParts.push(`Parent #${creature.parentId}`);
  }

  const energy = creature.energy?.toFixed(1) ?? '0.0';
  const maxHealth = creature.maxHealth ?? creature.health ?? 0;
  const health = `${(creature.health ?? 0).toFixed(0)} / ${maxHealth.toFixed(0)}`;
  const speed = geneValue(creature.genes, 'speed', 0).toFixed(2);
  const sense = Math.round((geneValue(creature.genes, 'sense', 0) / 200) * 100);
  const socialDrive = Math.round(Number(creature.needs?.socialDrive ?? creature.social?.bondStrength ?? 0));
  const biomeInfo = world?.getBiomeAt?.(creature.x, creature.y);
  const biome = biomeInfo?.name ?? biomeInfo?.type ?? 'Unknown';
  const nameSuggestion = creature.nameSuggestion ? `💡 ${creature.nameSuggestion}` : null;
  const quirks = Array.isArray(creature.quirks) ? creature.quirks : [];
  const showQuirks = gameState.showQuirks && quirks.length > 0;
  const quirkLabelMap = {
    wanderer: 'Wanderer',
    homebody: 'Homebody',
    squeamish: 'Squeamish',
    sturdy: 'Sturdy',
    bouncy: 'Bouncy',
    dramatic: 'Dramatic',
    greedy: 'Greedy',
    night_owl: 'Night Owl',
    social_butterfly: 'Social Butterfly'
  };
  const temperament = creature.temperament;
  const temperamentChips = temperament
    ? [
        { label: 'Bold', value: temperament.boldness },
        { label: 'Social', value: temperament.sociability },
        { label: 'Calm', value: temperament.calmness },
        { label: 'Curious', value: temperament.curiosity }
      ]
        .map(
          trait =>
            `<span class="temperament-chip" title="${trait.label} ${Math.round(trait.value * 100)}%">${trait.label} ${trait.value >= 0.65 ? '↑' : trait.value <= 0.35 ? '↓' : '•'}</span>`
        )
        .join('')
    : '';
  const temperamentLine = temperamentChips ? `<div class="subline temperament-chips">${temperamentChips}</div>` : '';
  const quirkLine = showQuirks
    ? `<div class="subline quirks">Quirks: ${quirks.map(q => quirkLabelMap[q] || q).join(', ')}</div>`
    : '';
  const quirkHint = quirks.length ? '<div class="hint">Press Q to toggle quirks</div>' : '';
  const hunger = Number(creature.needs?.hunger ?? 0);
  const stress = Number(creature.needs?.stress ?? creature.ecosystem?.stress ?? 0);
  const energyNeed = Number(creature.needs?.energy ?? creature.energy ?? 0);
  const goal = creature.goal?.current || creature.currentGoal || creature.state || 'exploring';
  const readableState = (() => {
    if (!creature.alive) return 'Gone';
    if (hunger > 72 || creature.energy < 14) return 'Hungry';
    if (stress > 64) return 'Scared';
    if (goal === 'rest' || energyNeed < 32) return 'Resting';
    if (goal === 'mate') return 'Looking for mate';
    if (goal === 'eat') return 'Seeking food';
    if (goal === 'wander') return 'Exploring';
    return String(goal).replaceAll('_', ' ');
  })();
  const memoryCount = Array.isArray(creature.memory?.locations) ? creature.memory.locations.length : 0;
  // Identity chips (rare mutations, statuses) so the compact mobile dossier
  // shows why a creature looks special, not only its vitals.
  const identityBadges = getBadges(creature)
    .filter(badge => /Glow|Albino|Dark|Sick|Poisoned|Venom|Giant|Tiny|Armor|Mind|Heal|Hidden|Lucky/.test(badge))
    .slice(0, isMobile ? 2 : 4);
  const stateTags = [
    `${renderIcon(emotion.glyph, { className: 'inline-glyph' })} ${emotion.label}`,
    readableState,
    `Hunger ${Math.round(hunger)}`,
    `Stress ${Math.round(stress)}`,
    ...identityBadges,
    memoryCount ? `${memoryCount} memories` : null
  ].filter(Boolean);
  const stateTagMarkup = `<div class="state-tags">${stateTags.map(tag => `<span>${tag}</span>`).join('')}</div>`;
  const memoryTypeLabel = memory => {
    const type = memory?.type || memory?.tag || 'memory';
    const labels = {
      food: 'Food source',
      calm: 'Calm place',
      nest: 'Nest',
      danger: 'Danger',
      social: 'Social spot'
    };
    return labels[type] || String(type).replaceAll('_', ' ');
  };
  const memoryLocations = Array.isArray(creature.memory?.locations)
    ? [...creature.memory.locations].sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0)).slice(0, isMobile ? 2 : 3)
    : [];
  const focusMemory = creature.memory?.focus;
  const whyLine = (() => {
    if (focusMemory?.tag) return `Recalling ${memoryTypeLabel(focusMemory)} while ${readableState.toLowerCase()}.`;
    if (hunger > 72) return 'Moving because hunger is high.';
    if (stress > 64) return 'Moving because stress is high.';
    if (goal === 'mate') return 'Looking for a compatible mate.';
    if (goal === 'rest') return 'Conserving energy and seeking safety.';
    if (goal === 'eat') return 'Searching for food using scent and memory.';
    return `Current drive: ${readableState.toLowerCase()}.`;
  })();
  const fieldNudge =
    hunger > 55
      ? 'Nudge · paint food nearby (F)'
      : stress > 50
        ? 'Nudge · place a calm zone'
        : familyRootId
          ? 'Remember · this family line is pinned on Shift-click'
          : 'Observe · follow in Watch Mode';
  const memoryRowsMarkup = memoryLocations
    .map(memory => {
      const strength = Math.round((memory.strength ?? 0) * 100);
      const age =
        Number.isFinite(memory.timestamp) && world?.t != null
          ? `${Math.max(0, Math.round(world.t - memory.timestamp))}s ago`
          : 'recent';
      return `<span><strong>${memoryTypeLabel(memory)}</strong><em>${strength}% · ${age}</em></span>`;
    })
    .join('');
  const memoryTrailMarkup = `
    <div class="memory-trail">
      <div class="memory-trail-head">
        <span>Why it moved</span>
        <strong>${focusMemory?.tag ? 'Recall' : readableState}</strong>
      </div>
      <div class="memory-reason">${whyLine}</div>
      <div class="field-nudge">${fieldNudge}</div>
      ${
        memoryLocations.length
          ? `
        <div class="memory-list">
          ${memoryRowsMarkup}
        </div>
      `
          : '<div class="memory-list empty">No learned places yet.</div>'
      }
    </div>
  `;
  const desktopMemoryMarkup = `
    <div class="memory-trail compact">
      <div class="memory-trail-head">
        <span>Drive</span>
        <strong>${focusMemory?.tag ? 'Recall' : readableState}</strong>
      </div>
      <div class="memory-reason">${whyLine}</div>
      <div class="field-nudge">${fieldNudge}</div>
    </div>
  `;

  if (useInspectorChip) {
    _setInnerHtmlIfChanged(
      _selectedHtmlByEl,
      content,
      `
      <div class="headline">
        <span>${headline}</span>
        <span class="status ${statusClass}">${creature.alive ? 'Alive' : 'Dead'}</span>${threatBadge}
      </div>
      <div class="subline">${renderIcon(lifeStage.glyph, { className: 'inline-glyph' })} ${lifeStage.label} · ${renderIcon(emotion.glyph, { className: 'inline-glyph' })} ${emotion.label} · ${readableState}</div>
      <div class="state-tags">
        <span>Energy ${energy}</span>
        <span>Hunger ${Math.round(hunger)}</span>
        <span>Stress ${Math.round(stress)}</span>
      </div>
    `
    );
    return;
  }

  if (isMobile) {
    _setInnerHtmlIfChanged(
      _selectedHtmlByEl,
      content,
      `
      <div class="headline">
        <span>${headline}</span>
        <span class="status ${statusClass}">${creature.alive ? 'Alive' : 'Dead'}</span>${threatBadge}
      </div>
      <div class="subline">${sublineParts.join(' · ')}</div>
      ${nameSuggestion ? `<div class="muted tiny">${nameSuggestion}</div>` : ''}
      ${showQuirks ? `<div class="hint">Quirks: ${quirks.map(q => quirkLabelMap[q] || q).join(', ')}</div>` : quirkHint}
      ${stateTagMarkup}
      <div class="metrics compact">
        <span><span>Stage</span><span>${lifeStage.label}</span></span>
        <span><span>Gen</span><span>${generation ?? '—'}</span></span>
        <span><span>Energy</span><span>${energy}</span></span>
        <span><span>Health</span><span>${health}</span></span>
        <span><span>Speed</span><span>${speed}</span></span>
        <span><span>Social</span><span>${socialDrive}</span></span>
      </div>
      <div class="subline compact-meta">${bonds.label}</div>
      <div class="subline compact-meta">${biome} biome · ${dietLabel} · Family ${familyRootId ?? '—'}</div>
      ${memoryTrailMarkup}
    `
    );
    return;
  }

  _setInnerHtmlIfChanged(
    _selectedHtmlByEl,
    content,
    `
    <div class="headline">
      <span>${headline}</span>
      <span class="status ${statusClass}">${creature.alive ? 'Alive' : 'Dead'}</span>${threatBadge}
    </div>
    <div class="subline">${sublineParts.join(' · ')}</div>
    ${nameSuggestion ? `<div class="muted tiny">${nameSuggestion}</div>` : ''}
    ${temperamentLine || ''}
    ${quirkLine || ''}
    ${quirkHint}
    ${stateTagMarkup}
    <div class="metrics desktop-focus">
      <span><span>Energy</span><span>${energy}</span></span>
      <span><span>Health</span><span>${health}</span></span>
      <span><span>Speed</span><span>${speed}</span></span>
      <span><span>Senses</span><span>${sense}</span></span>
      <span><span>Hunger</span><span>${Math.round(hunger)}</span></span>
      <span><span>Stress</span><span>${Math.round(stress)}</span></span>
      <span><span>Biome</span><span>${biome}</span></span>
      <span><span>Family</span><span>${familyRootId ?? '—'}</span></span>
      <span><span>Social</span><span>${socialDrive}</span></span>
    </div>
    <div class="subline compact-meta">${bonds.label}</div>
    ${desktopMemoryMarkup}
  `
  );
}

export function renderInspector(model = {}, handlers = {}) {
  const body = document.getElementById('inspector-body');
  const badgesPanel = document.getElementById('badges-panel');
  const familyPanel = document.getElementById('family-panel');
  const familyContent = document.getElementById('family-content');
  const lineageSummaryEl = document.getElementById('lineage-summary');
  const lineageStoriesEl = document.getElementById('lineage-stories');
  const lineageStoryPanel = document.getElementById('lineage-story');
  const lineagePulsePanel = document.getElementById('lineage-dashboard');
  const lineagePulseMeta = document.getElementById('lineage-pulse-meta');
  const lineageSparkCanvas = document.getElementById('lineage-sparkline');
  const lineageTopEl = document.getElementById('lineage-top-families');
  const activityFeedEl = document.getElementById('activity-feed');
  const pinBtn = document.getElementById('btn-pin');
  const rootBtn = document.getElementById('btn-root');
  const minimizeBtn = document.getElementById('btn-minimize-inspector');

  if (!body || !lineageSummaryEl || !activityFeedEl) return;

  // Phase 2: dirty-check + ~4Hz throttle (selection changes always render).
  // DOM structure below is unchanged; this only skips redundant rebuilds.
  {
    const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    const creatureId = model.creature?.id ?? null;
    const modelKey = _inspectorModelKey(model);
    const selectionChanged = creatureId !== _lastInspectorCreatureId;
    if (!selectionChanged && modelKey === _lastInspectorKey) return;
    if (!selectionChanged && now - _lastInspectorAt < INSPECTOR_MIN_INTERVAL_MS) return;
    _lastInspectorAt = now;
    _lastInspectorCreatureId = creatureId;
    _lastInspectorKey = modelKey;
  }

  const creature = model.creature ?? null;
  const stats = creature ? (model.stats ?? creature.stats) : null;
  const worldRef = model.world ?? null;
  const badges = creature ? (model.badges ?? []) : [];
  const activity = creature ? (model.activity ?? []) : [];
  const drawLineageSparkline = (canvas, series = []) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#11131d';
    ctx.fillRect(0, 0, width, height);
    if (!series.length) return;
    const padX = 4;
    const padY = 4;
    let min = series[0].alive;
    let max = series[0].alive;
    for (const pt of series) {
      if (pt.alive < min) min = pt.alive;
      if (pt.alive > max) max = pt.alive;
    }
    if (min === max) max = min + 1;
    const range = max - min;
    ctx.beginPath();
    series.forEach((pt, idx) => {
      const x = padX + (idx / Math.max(1, series.length - 1)) * (width - padX * 2);
      const y = height - padY - ((pt.alive - min) / range) * (height - padY * 2);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#6ea8ff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (series.length < 3) {
      ctx.fillStyle = '#9ec5ff';
      series.forEach((pt, idx) => {
        const x = padX + (idx / Math.max(1, series.length - 1)) * (width - padX * 2);
        const y = height - padY - ((pt.alive - min) / range) * (height - padY * 2);
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  };
  const toPulseMeta = source => {
    if (!source) return null;
    return {
      name: source.name ?? `Lineage ${source.rootId}`,
      current: source.latest?.alive ?? source.alive ?? 0,
      delta: source.delta ?? 0,
      peak: source.peak ?? 0,
      series: source.series ?? []
    };
  };

  if (!creature) {
    body.innerHTML =
      '<div class="muted">Click a creature to inspect.<br/>Shift-click to set lineage root.</div>' +
      '<ul class="empty-list inspector-empty-next"><li>Observe one animal</li><li>Influence with food or calm</li><li>Preserve the seed</li></ul>';
  } else {
    const parentCell = creature.parentId
      ? `<button class="btn-link" id="btn-parent">#${escapeHtml(creature.parentId)}</button>`
      : '—';
    const sexEmoji = creature.sex === 'male' ? '♂️' : '♀️';
    const sexLabel = creature.sex === 'male' ? 'Male' : 'Female';
    const disorderLabels =
      (creature.disorders || [])
        .map(d => {
          const disorders = {
            ALBINISM: '🤍 Albinism',
            HEMOPHILIA: '🩸 Hemophilia',
            GIGANTISM: '🦕 Gigantism',
            DWARFISM: '🐁 Dwarfism',
            HYPERMETABOLISM: '⚡ Hypermetabolism'
          };
          return escapeHtml(disorders[d] || d);
        })
        .join(', ') || 'None';

    const mutationBadge =
      creature.mutations && creature.mutations.length > 0
        ? ` <span class="chip" style="font-size:9px;padding:2px 6px;">🧬 ${escapeHtml(creature.mutations.length)}</span>`
        : '';

    const memoryLocations = Array.isArray(creature.memory?.locations)
      ? [...creature.memory.locations].sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0)).slice(0, 4)
      : [];
    const memoryMarkup = memoryLocations.length
      ? memoryLocations
          .map(memory => {
            const label = escapeHtml(String(memory.type || memory.tag || 'memory').replaceAll('_', ' '));
            const strength = Math.round((memory.strength ?? 0) * 100);
            return `<div class="row"><div>${label}</div><div>${strength}%</div></div>`;
          })
          .join('')
      : '<div class="muted tiny">No learned places yet.</div>';
    const childMarkup =
      Array.isArray(creature.children) && creature.children.length
        ? creature.children
            .slice(0, 6)
            .map(
              id => `<button class="btn-link family-jump-body" data-id="${escapeHtml(id)}">#${escapeHtml(id)}</button>`
            )
            .join(', ')
        : '—';
    const births = stats?.births ?? 0;
    const familyMarkup = `
      <div class="row${creature.parentId ? '' : ' dim'}"><div>Parent</div><div>${parentCell}</div></div>
      <div class="row${childMarkup === '—' ? ' dim' : ''}"><div>Children</div><div>${childMarkup}</div></div>
      <div class="row${births ? '' : ' dim'}"><div>Births</div><div>${births}</div></div>
    `;
    const genes = creature.genes ?? {};
    const energyNum = finiteNumber(creature.energy);
    const energyMax = finiteNumber(creature.maxEnergy, 100) || 100;
    const energyPct = Math.max(0, Math.min(100, (energyNum / energyMax) * 100));
    const healthNum = finiteNumber(creature.health);
    const healthMax = finiteNumber(creature.maxHealth, healthNum || 1) || 1;
    const healthPct = Math.max(0, Math.min(100, (healthNum / healthMax) * 100));
    const foodEaten = finiteNumber(stats?.food);
    const kills = finiteNumber(stats?.kills);
    const dmgDealt = finiteNumber(stats?.damageDealt);
    const dmgTaken = finiteNumber(stats?.damageTaken);
    const statsMarkup = `
      <div class="vitals">
        <div class="vital energy"><span>Energy</span><div class="vital-bar"><i style="width:${energyPct.toFixed(0)}%"></i></div><b>${energyNum.toFixed(1)}</b></div>
        <div class="vital health"><span>Health</span><div class="vital-bar"><i style="width:${healthPct.toFixed(0)}%"></i></div><b>${healthNum.toFixed(1)} / ${healthMax.toFixed(0)}</b></div>
      </div>
      <div class="row"><div>ID</div><div>#${escapeHtml(creature.id)}${creature.alive ? '' : ' †'}${mutationBadge}</div></div>
      <div class="row"><div>Sex</div><div>${sexEmoji} ${sexLabel}</div></div>
      <div class="row"><div>Type</div><div><span class="tag">${genes.predator ? 'Predator' : 'Herbivore'}</span></div></div>
      <div class="row"><div>Age</div><div>${formatCreatureAge(creature.age)}</div></div>
      ${creature.disorders && creature.disorders.length > 0 ? `<div class="row"><div>Disorders</div><div style="color:#ff6b6b;">${escapeHtml(disorderLabels)}</div></div>` : ''}
      <div class="row${foodEaten ? '' : ' dim'}"><div>Food eaten</div><div>${foodEaten}</div></div>
      <div class="row${kills ? '' : ' dim'}"><div>Kills</div><div>${kills}</div></div>
      <div class="row${dmgDealt || dmgTaken ? '' : ' dim'}"><div>Damage</div><div>${Number(dmgDealt).toFixed(1)} / ${Number(dmgTaken).toFixed(1)}</div></div>
    `;
    const geneNumber = (key, fallback = 0) => {
      const value = Number(geneValue(genes, key, fallback));
      return Number.isFinite(value) ? value : fallback;
    };
    const genesMarkup = `
      <div class="row"><div>Speed</div><div>${geneNumber('speed').toFixed(2)}</div></div>
      <div class="row"><div>FOV</div><div>${geneNumber('fov').toFixed(0)}°</div></div>
      <div class="row"><div>Sense</div><div>${Math.round((geneNumber('sense') / 200) * 100)}</div></div>
      <div class="row"><div>Metabolism</div><div>${geneNumber('metabolism').toFixed(2)}</div></div>
      <div class="row"><div>Hue</div><div>${geneNumber('hue')}</div></div>
      <div class="row"><div>Spines</div><div>${(geneNumber('spines') * 100).toFixed(0)}%</div></div>
      <div class="row"><div>Herd</div><div>${(geneNumber('herdInstinct') * 100).toFixed(0)}%</div></div>
      <div class="row"><div>Panic</div><div>${(geneNumber('panicPheromone') * 100).toFixed(0)}%</div></div>
      <div class="row"><div>Grit</div><div>${(geneNumber('grit') * 100).toFixed(0)}%</div></div>
      ${
        genes.predator
          ? `
        <div class="row"><div>Pack</div><div>${(geneNumber('packInstinct') * 100).toFixed(0)}%</div></div>
        <div class="row"><div>Ambush</div><div>${geneNumber('ambushDelay').toFixed(1)}s</div></div>
        <div class="row"><div>Aggression</div><div>${geneNumber('aggression').toFixed(2)}</div></div>
      `
          : ''
      }
    `;

    const focusedTab =
      document.activeElement && body.contains(document.activeElement) ? document.activeElement.dataset?.tab : null;
    const previousScrollTop = body.scrollTop;
    body.innerHTML = `
      <div class="inspector-tabs" role="tablist" aria-label="Inspector sections">
        <button class="inspector-tab" id="inspector-tab-stats" data-tab="stats" role="tab" aria-selected="false" aria-controls="inspector-panel-stats">Stats</button>
        <button class="inspector-tab" id="inspector-tab-memory" data-tab="memory" role="tab" aria-selected="false" aria-controls="inspector-panel-memory">Memory</button>
        <button class="inspector-tab" id="inspector-tab-family" data-tab="family" role="tab" aria-selected="false" aria-controls="inspector-panel-family">Family</button>
        <button class="inspector-tab" id="inspector-tab-genes" data-tab="genes" role="tab" aria-selected="false" aria-controls="inspector-panel-genes">Genes</button>
      </div>
      <div class="inspector-tab-panel" id="inspector-panel-stats" data-tab-panel="stats" role="tabpanel" aria-labelledby="inspector-tab-stats">${statsMarkup}</div>
      <div class="inspector-tab-panel" id="inspector-panel-memory" data-tab-panel="memory" role="tabpanel" aria-labelledby="inspector-tab-memory">${memoryMarkup}</div>
      <div class="inspector-tab-panel" id="inspector-panel-family" data-tab-panel="family" role="tabpanel" aria-labelledby="inspector-tab-family">${familyMarkup}</div>
      <div class="inspector-tab-panel" id="inspector-panel-genes" data-tab-panel="genes" role="tabpanel" aria-labelledby="inspector-tab-genes">${genesMarkup}</div>
    `;
    const showInspectorTab = tab => {
      inspectorActiveTab = tab;
      body.querySelectorAll('.inspector-tab').forEach(button => {
        const active = button.dataset.tab === tab;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
        button.tabIndex = active ? 0 : -1;
      });
      body.querySelectorAll('.inspector-tab-panel').forEach(panel => {
        panel.classList.toggle('active', panel.dataset.tabPanel === tab);
      });
    };
    body.querySelectorAll('.inspector-tab').forEach(button => {
      button.onclick = () => showInspectorTab(button.dataset.tab || 'stats');
    });
    showInspectorTab(inspectorActiveTab);
    // innerHTML rebuilds (up to 4Hz) used to drop keyboard focus to <body> and
    // reset panel scroll; restore both across the refresh.
    if (focusedTab) {
      body.querySelector(`.inspector-tab[data-tab="${focusedTab}"]`)?.focus?.({ preventScroll: true });
    }
    body.scrollTop = previousScrollTop;
    body.querySelectorAll('.family-jump-body').forEach(btn => {
      btn.onclick = () => handlers.onInspectId?.(Number(btn.dataset.id));
    });
  }

  if (pinBtn) {
    if (!creature) {
      pinBtn.disabled = true;
      pinBtn.classList.remove('active');
      pinBtn.textContent = 'Pin';
      pinBtn.onclick = null;
    } else {
      pinBtn.disabled = false;
      pinBtn.classList.toggle('active', !!model.pinned);
      pinBtn.textContent = model.pinned ? 'Unpin' : 'Pin';
      pinBtn.onclick = handlers.onTogglePin ?? null;
    }
  }

  if (rootBtn) {
    if (!creature) {
      rootBtn.disabled = true;
      rootBtn.classList.remove('active');
      rootBtn.textContent = 'Set Root';
      rootBtn.onclick = null;
    } else {
      rootBtn.disabled = false;
      rootBtn.classList.toggle('active', !!model.isRoot);
      rootBtn.textContent = model.isRoot ? 'Clear Root' : 'Set Root';
      rootBtn.onclick = handlers.onSetRoot ?? null;
    }
  }

  if (minimizeBtn) {
    minimizeBtn.onclick = handlers.onMinimize ?? null;
  }

  if (creature && creature.parentId) {
    const parentBtn = document.getElementById('btn-parent');
    if (parentBtn) parentBtn.onclick = () => handlers.onFocusParent?.(creature.parentId);
  }

  if (badgesPanel) {
    if (creature && badges.length) {
      badgesPanel.classList.remove('hidden');
      badgesPanel.innerHTML = `
        <div class="section-title">Badges</div>
        <div class="badge-list">${badges.map(b => `<span class="badge">${escapeHtml(b)}</span>`).join('')}</div>
      `;
    } else {
      badgesPanel.classList.add('hidden');
      badgesPanel.innerHTML = '';
    }
  }

  if (familyPanel && familyContent) {
    if (creature) {
      const parentIds =
        Array.isArray(creature.parents) && creature.parents.length
          ? creature.parents
          : creature.parentId
            ? [creature.parentId]
            : [];
      const parentMarkup = parentIds.length
        ? parentIds
            .map(id => {
              const parent = worldRef?.getAnyCreatureById?.(id);
              const alive = parent ? parent.alive !== false : false;
              const label = alive ? `#${escapeHtml(id)}` : `#${escapeHtml(id)}✝`;
              return `<button class="btn-link family-jump ${alive ? '' : 'muted'}" data-id="${escapeHtml(id)}">${label}</button>`;
            })
            .join(', ')
        : '<span class="muted">Unknown</span>';

      const childIds = Array.isArray(creature.children) ? creature.children : [];
      let childrenMarkup;
      if (!childIds.length) {
        childrenMarkup = '<span class="muted">None</span>';
      } else {
        const entries = childIds
          .slice(0, 6)
          .map(id => {
            const child = worldRef?.getAnyCreatureById?.(id);
            const alive = child ? child.alive !== false : false;
            const label = alive ? `#${escapeHtml(id)}` : `#${escapeHtml(id)}✝`;
            return `<button class="btn-link family-jump ${alive ? '' : 'muted'}" data-id="${escapeHtml(id)}">${label}</button>`;
          })
          .join(', ');
        const extra = childIds.length > 6 ? `<span class="muted"> +${childIds.length - 6} more</span>` : '';
        childrenMarkup = `${entries}${extra}`;
      }

      familyContent.innerHTML = `
        <div><strong>Parents:</strong> ${parentMarkup}</div>
        <div><strong>Children:</strong> ${childrenMarkup}</div>
      `;
      familyPanel.classList.remove('hidden');
      familyContent.querySelectorAll('.family-jump').forEach(btn => {
        btn.onclick = () => handlers.onInspectId?.(Number(btn.dataset.id));
      });
    } else {
      familyPanel.classList.add('hidden');
      familyContent.innerHTML = 'No family data.';
    }
  }

  if (lineageSummaryEl) {
    if (!model.lineageRootId) {
      const ancestorStr =
        creature && model.ancestors && model.ancestors.length
          ? `Ancestors: ${model.ancestors.map(a => formatId(a)).join(' ← ')}`
          : 'Shift-click a creature to pick a lineage root.';
      lineageSummaryEl.textContent = ancestorStr;
    } else {
      const overview = model.lineage ?? null;
      if (!overview) {
        lineageSummaryEl.textContent = `Lineage root #${model.lineageRootId}, no descendants yet.`;
      } else {
        let html = `<div>Root #${model.lineageRootId} · ${overview.totalDesc} descendants (${overview.aliveDesc} alive)</div>`;
        if (overview.levels.length) {
          html += overview.levels
            .map(level => {
              const samples = level.sample
                .filter(Boolean)
                .map(
                  id => `<button class="btn-link lineage-jump" data-id="${escapeHtml(id)}">#${escapeHtml(id)}</button>`
                )
                .join(', ');
              return `<div class="lineage-level"><span>Gen ${level.depth}</span><span class="count">${level.alive}/${level.total}</span>${samples ? `<span class="ids">${samples}</span>` : ''}</div>`;
            })
            .join('');
        } else {
          html += '<div class="muted" style="margin-top:4px;">No descendants yet.</div>';
        }
        if (creature && model.ancestors && model.ancestors.length) {
          html += `<div class="muted" style="margin-top:6px;">Ancestors: ${model.ancestors.map(a => formatId(a)).join(' ← ')}</div>`;
        }
        lineageSummaryEl.innerHTML = html;
      }
    }

    lineageSummaryEl.querySelectorAll('.lineage-jump').forEach(btn => {
      btn.onclick = () => handlers.onInspectId?.(Number(btn.dataset.id));
    });
  }

  if (lineagePulsePanel && lineagePulseMeta && lineageTopEl) {
    const leaders = model.lineageLeaders ?? [];
    const pulseData = model.lineagePulse ?? null;
    const primaryMeta = toPulseMeta(pulseData);
    const fallbackMeta = !primaryMeta && leaders.length ? toPulseMeta(leaders[0]) : null;
    const sparkMeta = primaryMeta ?? fallbackMeta;

    if (!sparkMeta && !leaders.length) {
      lineagePulsePanel.classList.add('hidden');
      lineagePulseMeta.textContent = 'No samples yet.';
      lineageTopEl.textContent = 'Collecting lineage data…';
      if (lineageSparkCanvas) {
        const ctx = lineageSparkCanvas.getContext('2d');
        ctx?.clearRect(0, 0, lineageSparkCanvas.width, lineageSparkCanvas.height);
      }
    } else {
      lineagePulsePanel.classList.remove('hidden');
      if (sparkMeta && sparkMeta.series.length) {
        drawLineageSparkline(lineageSparkCanvas, sparkMeta.series);
      } else if (lineageSparkCanvas) {
        const ctx = lineageSparkCanvas.getContext('2d');
        ctx?.clearRect(0, 0, lineageSparkCanvas.width, lineageSparkCanvas.height);
      }

      if (primaryMeta) {
        const trend =
          primaryMeta.delta > 0 ? `+${primaryMeta.delta}` : primaryMeta.delta < 0 ? `${primaryMeta.delta}` : '0';
        lineagePulseMeta.textContent = `${primaryMeta.name}: ${primaryMeta.current} alive (peak ${primaryMeta.peak}, trend ${trend})`;
      } else if (fallbackMeta) {
        const trend =
          fallbackMeta.delta > 0 ? `+${fallbackMeta.delta}` : fallbackMeta.delta < 0 ? `${fallbackMeta.delta}` : '0';
        lineagePulseMeta.textContent = `${fallbackMeta.name}: ${fallbackMeta.current} alive (peak ${fallbackMeta.peak}, trend ${trend})`;
      } else {
        lineagePulseMeta.textContent = 'Collecting lineage data…';
      }

      if (!leaders.length) {
        lineageTopEl.textContent = 'No dominant families yet.';
      } else {
        lineageTopEl.innerHTML = leaders
          .map(entry => {
            const trendClass = entry.delta > 0 ? 'up' : entry.delta < 0 ? 'down' : 'flat';
            const trendVal = entry.delta > 0 ? `+${entry.delta}` : entry.delta < 0 ? `${entry.delta}` : '±0';
            return `<div class="family"><button class="family-root" data-root="${escapeHtml(entry.rootId)}">${escapeHtml(entry.name)}</button><div class="metrics"><span>${entry.alive} alive</span><span class="direction ${trendClass}">${trendVal}</span><span class="muted">peak ${entry.peak}</span></div></div>`;
          })
          .join('');
        lineageTopEl.querySelectorAll('.family-root').forEach(btn => {
          btn.onclick = () => handlers.onSetRootId?.(Number(btn.dataset.root));
        });
      }
    }
  }

  if (lineageStoriesEl && lineageStoryPanel) {
    const stories = model.lineageStories ?? [];
    if (!stories.length) {
      lineageStoryPanel.classList.add('hidden');
      lineageStoriesEl.innerHTML = 'No milestones yet.';
    } else {
      lineageStoryPanel.classList.remove('hidden');
      lineageStoriesEl.innerHTML = stories
        .map(evt => {
          return `<button class="story" data-root="${escapeHtml(evt.rootId)}"><strong>${escapeHtml(evt.title)}</strong><br><span class="muted">t=${evt.time.toFixed(1)}s</span></button>`;
        })
        .join('');
      lineageStoriesEl.querySelectorAll('.story').forEach(btn => {
        btn.onclick = () => handlers.onInspectId?.(Number(btn.dataset.root));
      });
    }
  }

  if (activityFeedEl) {
    if (!creature) {
      activityFeedEl.innerHTML = 'No activity yet.';
    } else if (!activity.length) {
      activityFeedEl.innerHTML = 'No recent events.';
    } else {
      const items = activity
        .map(entry => {
          const time = entry.time != null ? `${entry.time.toFixed(1)}s` : '';
          return `<li><time>${time}</time>${escapeHtml(entry.message)}</li>`;
        })
        .join('');
      activityFeedEl.innerHTML = `<ul class="activity-list">${items}</ul>`;
    }
  }
}

export function renderAnalyticsCharts(ctxMap, data) {
  if (!data || !data.time || data.time.length < 2) {
    Object.values(ctxMap).forEach(ctx => ctx && ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height));
    return;
  }

  drawChart(
    ctxMap.pop,
    [
      { series: data.population, color: '#7fd36a', label: 'Pop', decimals: 0 },
      { series: data.predators, color: '#f37f7f', label: 'Pred', decimals: 0 }
    ],
    { min: 0 }
  );

  drawChart(ctxMap.speed, [{ series: data.meanSpeed, color: '#76a9ff', label: 'Speed', decimals: 2 }]);

  drawChart(ctxMap.metabolism, [{ series: data.meanMetabolism, color: '#ffbd7a', label: 'Metab', decimals: 2 }]);

  drawChart(
    ctxMap.variance,
    [
      { series: data.speedVar, color: '#8df0ff', label: 'Speed σ²', decimals: 3 },
      { series: data.senseVar, color: '#d496ff', label: 'Sense σ²', decimals: 3 }
    ],
    { min: 0 }
  );

  drawChart(ctxMap.ratio, [{ series: data.predatorRatio, color: '#ff8888', label: 'Pred %', decimals: 2 }], {
    min: 0,
    max: 1
  });

  drawChart(ctxMap.predators, [
    { series: data.meanPackInstinct, color: '#5bdadf', label: 'Pack', decimals: 2 },
    { series: data.meanAggression, color: '#ff9f6d', label: 'Agg', decimals: 2 },
    { series: data.meanAmbushDelay, color: '#d5b4ff', label: 'Amb', decimals: 2 }
  ]);

  drawChart(
    ctxMap.health,
    [
      { series: data.meanHealth, color: '#7fe07f', label: 'HP', decimals: 1 },
      { series: data.meanMaxHealth, color: '#a3b0ff', label: 'HPmax', decimals: 1 }
    ],
    { min: 0 }
  );
}

function drawChart(ctx, lines, { min = null, max = null } = {}) {
  if (!ctx || !lines || !lines.length) return;
  const len = lines[0].series.length;
  if (len < 2) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    return;
  }
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  // Guard against hidden canvases (0x0 dimensions)
  if (w <= 0 || h <= 0) return;
  const pad = 6;

  // OPTIMIZATION: Single clear/fill operation
  ctx.fillStyle = '#11131d';
  ctx.fillRect(0, 0, w, h);

  // Optimize: avoid flatMap and spread operator for better performance
  let minVal = min != null ? min : Infinity;
  let maxVal = max != null ? max : -Infinity;
  if (min == null || max == null) {
    for (let i = 0; i < lines.length; i++) {
      const series = lines[i].series;
      for (let j = 0; j < series.length; j++) {
        const val = series[j];
        if (min == null && val < minVal) minVal = val;
        if (max == null && val > maxVal) maxVal = val;
      }
    }
  }
  const range = maxVal - minVal || 1;

  // OPTIMIZATION: Draw baseline once
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, h - pad);
  ctx.lineTo(w - pad, h - pad);
  ctx.stroke();

  // OPTIMIZATION: Cache calculations and use for loops
  const xStep = (w - pad * 2) / (len - 1);
  const yScale = (h - pad * 2) / range;

  ctx.lineWidth = 1.4;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    ctx.strokeStyle = line.color;
    ctx.beginPath();

    // Use for loop for better performance
    for (let j = 0; j < len; j++) {
      const value = line.series[j];
      const x = pad + j * xStep;
      const y = h - pad - (value - minVal) * yScale;
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // OPTIMIZATION: Batch text rendering
  ctx.font = '11px system-ui, sans-serif';
  let textY = pad + 10;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const last = line.series[len - 1];
    ctx.fillStyle = line.color;
    ctx.fillText(`${line.label ?? ''} ${formatNumber(last, line.decimals ?? 1)}`, pad, textY);
    textY += 12;
  }
}

function formatNumber(value, decimals = 1) {
  return Number.parseFloat(value).toFixed(decimals);
}

function formatId(creature) {
  if (!creature) return '—';
  const marker = creature.alive ? '' : '†';
  return `<button class="btn-link lineage-jump" data-id="${creature.id}">#${creature.id}${marker}</button>`;
}
