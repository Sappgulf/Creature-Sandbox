const NAMES = [
  'Aurora',
  'Zephyr',
  'Nimbus',
  'Marrow',
  'Sylph',
  'Ember',
  'Quartz',
  'Halcyon',
  'Vanta',
  'Caldera',
  'Mistral',
  'Solace',
  'Echo',
  'Tundra',
  'Nova',
  'Beryl',
  'Thorne',
  'Juniper',
  'Fable',
  'Lumen'
];

export class LineageTracker {
  constructor() {
    this.names = new Map();
    this.events = [];
    this.heroGenerations = new Map();
    this.rootCache = new Map(); // Cache root lookups
    this.generationCache = new Map(); // Cache generation depths
    this.parents = new Map();
  }

  reset() {
    this.names.clear();
    this.events.length = 0;
    this.heroGenerations.clear();
    this.rootCache.clear();
    this.generationCache.clear();
    this.parents.clear();
  }

  /**
   * Compatibility wrapper: invoked by world/creature manager when a creature is born.
   * Accepts either (creature, world) or (creature, world, parent).
   */
  onCreatureBorn(creature, world, parent = null) {
    if (creature?.id != null && creature.parentId !== undefined) this.parents.set(creature.id, creature.parentId);
    const parentCreature =
      parent || (creature?.parentId != null ? world?.getAnyCreatureById(creature.parentId) : null) || null;
    // Reuse existing noteBirth logic
    this.noteBirth(world, parentCreature, creature);
  }

  /**
   * Compatibility wrapper for death events. Currently just trims caches and records a simple event.
   */
  onCreatureDied(creature, world = null) {
    if (!creature) return;
    // Death stops observation, not ancestry. Descendants may outlive
    // every earlier generation and still retain the same root and depth.
    if (creature.parentId !== undefined) this.parents.set(creature.id, creature.parentId);
    // Optional: record a short death event
    if (world) {
      const rootId = this.getRoot(world, creature.id);
      const name = this.ensureName(rootId);
      this.events.unshift({ time: world.t, rootId, title: `${name}: died` });
      this.trim();
    }
  }

  ensureName(rootId) {
    if (this.names.has(rootId)) return this.names.get(rootId);
    const name = NAMES[(this.names.size + rootId) % NAMES.length] + '-' + rootId;
    this.names.set(rootId, name);
    return name;
  }

  noteBirth(world, parent, child) {
    const rootId = this.getRoot(world, child.id);
    const name = this.ensureName(rootId);
    const gen = this.generation(world, child.id);
    if (gen >= 5 && !this.heroGenerations.has(rootId)) {
      this.heroGenerations.set(rootId, gen);
      this.events.unshift({
        time: world.t,
        rootId,
        title: `${name} lineage reaches generation ${gen}`
      });
      this.trim();
    }
  }

  noteMilestone(world, creature, message) {
    const rootId = this.getRoot(world, creature.id);
    const name = this.ensureName(rootId);
    this.events.unshift({ time: world.t, rootId, title: `${name}: ${message}` });
    this.trim();

    // Visual feedback: evolution particles for milestone achievement
    if (world.particles && typeof world.particles.addEvolutionEffect === 'function') {
      world.particles.addEvolutionEffect(creature.x, creature.y);
    }

    // Audio feedback for milestone
    if (world.audio && typeof world.audio.playUISound === 'function') {
      world.audio.playUISound('success');
    }
  }

  recordEvent(event, world = null) {
    if (!event || typeof event !== 'object') return;

    const time = Number(event.time ?? world?.t ?? 0);
    const rootId = event.rootId ?? event.root ?? event.creatureId ?? event.creature?.id ?? null;
    const title = typeof event.title === 'string' && event.title.trim() ? event.title : this._formatEventTitle(event);

    this.events.unshift({
      ...event,
      type: event.type || 'event',
      time: Number.isFinite(time) ? time : 0,
      rootId,
      title
    });
    this.trim();
  }

  _formatEventTitle(event) {
    switch (event?.type) {
      case 'disaster_start':
        return `Disaster started: ${event.disaster || 'unknown'}`;
      case 'disaster_end':
        return `Disaster ended: ${event.disaster || 'unknown'}`;
      case 'season_change':
        return `Season changed: ${event.season || 'unknown'}`;
      default:
        return event?.message || String(event?.type || 'event').replace(/_/g, ' ');
    }
  }

  restoreParents(entries) {
    const founders = new Set();
    for (const { parentId, childIds } of Array.isArray(entries) ? entries : []) {
      if (!Number.isFinite(parentId) || !Array.isArray(childIds)) continue;
      founders.add(parentId);
      for (const id of childIds) if (Number.isFinite(id)) this.parents.set(id, parentId);
    }
    // Complete saved relationship maps include every non-founder edge.
    for (const id of founders) if (!this.parents.has(id)) this.parents.set(id, null);
  }

  resolveAncestry(world, id) {
    const path = [];
    const seen = new Set();
    let node = id;
    let depth = 0;
    let root = id;
    while (!seen.has(node)) {
      if (this.rootCache.has(node) && this.generationCache.has(node)) {
        root = this.rootCache.get(node);
        depth = this.generationCache.get(node);
        break;
      }
      seen.add(node);
      const liveParent = world.getAnyCreatureById(node)?.parentId;
      if (liveParent !== undefined) this.parents.set(node, liveParent);
      const parent = this.parents.get(node);
      if (parent === undefined) return { root: node, depth: path.length };
      if (parent === null) {
        root = node;
        break;
      }
      if (seen.has(parent)) return { root: id, depth: 0 };
      path.push(node);
      node = parent;
    }
    // Start at the cached (or true) ancestor. Every traversed edge adds one,
    // even when that ancestor has already been cached by a different animal.
    this.rootCache.set(node, root);
    this.generationCache.set(node, depth);
    for (let i = path.length - 1; i >= 0; i--) {
      this.rootCache.set(path[i], root);
      this.generationCache.set(path[i], ++depth);
    }
    return { root, depth };
  }

  getRoot(world, id) {
    return this.rootCache.get(id) ?? this.resolveAncestry(world, id).root;
  }

  generation(world, id) {
    return this.generationCache.get(id) ?? this.resolveAncestry(world, id).depth;
  }

  trim(limit = 12) {
    if (this.events.length > limit) this.events.length = limit;
  }

  getStories() {
    return this.events.slice(0, 8);
  }
}
