import { clamp } from './utils.js';
import { isMobileDevice } from './device-profile.js';
import { RendererConfig, fieldSampler } from './renderer-config.js';
import { RendererFeatureManager } from './renderer-features.js';
import { RendererPerformanceMonitor } from './renderer-performance.js';
import { getDebugFlags } from './debug-flags.js';
import { isReducedMotion } from './accessibility-prefs.js';
import { CreatureAgentTuning } from './creature-agent-constants.js';
import { godPowers } from './god-powers.js';
import { assetLoader } from './asset-loader.js';
import { applyFeatureVizMethods } from './renderer-features-viz.js';
import { applyMinimapMethods } from './renderer-minimap.js';
import { applyCreatureMethods } from './renderer-creatures.js';
import {
  drawBiomeBase,
  getTerrainLayer,
  drawBiomeDetail,
  drawWaterBiomes,
  drawCreatureTerritoryZones,
  drawDayNightOverlay,
  drawSeasonOverlay,
  drawMoodOverlay,
  drawWindStreaks,
  getBiomeTint,
  useLightGround
} from './renderer-biome.js';
import { drawDisasterOverlay, drawWeatherEffects } from './renderer-weather.js';
import {
  drawParallaxBackground,
  drawVignette,
  drawAmbientSpores,
  drawSeasonalParticles,
  drawGrainOverlay
} from './renderer-parallax.js';
import { ghostTrails } from './ecosystem-ghosts.js';
import { drawFieldSite } from './field-watch.js';
import { HabitatSceneryLayer, HabitatFoodLayer } from './habitat-render-layer.js';

// SPLIT: biome and weather rendering extracted to renderer-biome.js / renderer-weather.js

export class Renderer {
  constructor(ctx, camera) {
    this.ctx = ctx;
    this.camera = camera;

    // Detect mobile for performance optimizations
    this.isMobile = isMobileDevice();

    // Setup image smoothing based on device
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = this.isMobile
      ? RendererConfig.CANVAS.IMAGE_SMOOTHING.MOBILE
      : RendererConfig.CANVAS.IMAGE_SMOOTHING.DESKTOP;

    // Initialize subsystems
    this.features = new RendererFeatureManager(this);
    this.performance = new RendererPerformanceMonitor(this);

    // Legacy properties for backward compatibility
    this.background = RendererConfig.CANVAS.DEFAULT_BACKGROUND;
    this.lastMiniMap = null;
    this.miniMapSettings = {
      heatmap: true,
      disaster: true,
      territories: true
    };

    // Day/night cycle state
    this.timeOfDay = RendererConfig.DAY_NIGHT.START_TIME;
    this.dayNightSpeed = RendererConfig.DAY_NIGHT.SPEED;

    // Mini-map state
    this.miniMapAutoHide = RendererConfig.FEATURES.MINIMAP_AUTO_HIDE;
    this.miniMapOpacity = RendererConfig.MINIMAP.OPACITY;
    this.miniMapTargetOpacity = RendererConfig.MINIMAP.TARGET_OPACITY;

    // Visual enhancement settings
    this.weatherIntensity = 0;
    this.weatherType = null;

    // NEW: Name labels & trait visualization
    this.enableNameLabels = true;
    this.enableTraitVisualization = true;
    this.enableCreatureZones = false; // Advanced overlay; keep gameplay assets readable by default.
    // Off by default so creatures wear their own genetic hue. Per-creature
    // colour is the population's richest visual signal — it is how a player
    // tracks a lineage across generations — and the cluster overlay discards
    // it. Players opt in via the Clustering toggle or the keyboard shortcut.
    this.enableClustering = RendererConfig.FEATURES.CLUSTERING;
    this.hoveredCreatureId = null;
    this.enableNests = false;

    // Cache lineage computation
    this._lineageCache = { rootId: null, set: null, frame: 0 };
    this._clusterCache = { clusters: null, frame: -1 };
    this._nameCache = null; // Cache for creature names to avoid repeated lookups
    this._visibleCreatures = [];
    this._renderList = [];
    this._creatureRenderOptions = {};

    // OPTIMIZATION: Mini-map static/cached layers
    this._miniMapLayoutCache = {
      key: null,
      layout: null
    };
    this._miniMapBiomeCache = {
      key: null,
      canvas: null
    };
    this._heatmapCache = {
      data: null,
      width: 0,
      height: 0,
      canvas: null,
      canvasWidth: 0,
      canvasHeight: 0,
      lastUpdate: 0,
      updateInterval: 30 // Update every 30 frames (~0.5s at 60fps)
    };

    // LEGENDARY OPTIMIZATION: Frustum culling + performance tracking
    this._viewBounds = { x1: 0, y1: 0, x2: 0, y2: 0 };
    this.renderedCount = 0;
    this.culledCount = 0;

    // Particle system for atmospheric effects (reduced on mobile)
    this.particles = [];
    this.maxParticles = this.isMobile ? 50 : 200;

    this._foodTypeOrder = ['grass', 'berries', 'fruit', 'golden_fruit'];
    this._foodVisuals = { grass: '#9ec65c', berries: '#d76d73', fruit: '#e9a951', golden_fruit: '#f6d776' };
    this._propSpriteAssetByType = {
      bounce: 'prop_bounce',
      spring: 'prop_spring',
      spinner: 'prop_spinner',
      seesaw: 'prop_seesaw',
      conveyor: 'prop_conveyor',
      slope: 'prop_slope',
      fan: 'prop_fan',
      sticky: 'prop_sticky',
      gravity: 'prop_gravity',
      button: 'prop_button',
      launch: 'prop_launch'
    };
    this._habitatScenery = new HabitatSceneryLayer();
    this._habitatFood = new HabitatFoodLayer();
    this._propSpriteSize = 96;
  }

  clear(width, height) {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillStyle = this.background;
    this.ctx.fillRect(0, 0, width, height);
    this.ctx.restore();
  }

  setMiniMapOption(option, value) {
    if (Object.prototype.hasOwnProperty.call(this.miniMapSettings, option)) {
      this.miniMapSettings[option] = !!value;
    }
  }

  // Feature management methods
  setFeature(feature, enabled) {
    this.features.setFeature(feature, enabled);
  }

  toggleFeature(feature) {
    this.features.toggleFeature(feature);
  }

  isFeatureEnabled(feature) {
    return this.features.isFeatureEnabled(feature);
  }

  getPerformanceStats() {
    return {
      renderer: this.performance.getStats(),
      features: this.features.getPerformanceImpact()
    };
  }

  drawWorld(world, opts = {}) {
    // Performance monitoring
    this.performance.beginFrame();

    // Single wall-clock sample per frame; forwarded via opts so per-creature
    // outline pulses share it instead of calling performance.now() each.
    const nowMs = performance.now();

    const {
      selectedId = null,
      pinnedId = null,
      lineageRootId = null,
      hoveredId = null,
      worldTime = 0,
      travelPreview = null,
      cameraTravel = null
    } = opts;
    const camera = this.camera;
    const ctx = this.ctx;
    const debugFlags = getDebugFlags();
    const spawnDebug = debugFlags.spawnDebug;

    ctx.save();

    ctx.imageSmoothingQuality = fieldSampler(
      camera.zoom,
      ctx.canvas.width / opts.viewportWidth,
      ctx.imageSmoothingQuality
    );

    // Apply screen shake offset (for dramatic effects)
    const shakeOffset =
      world.particles && typeof world.particles.getShakeOffset === 'function'
        ? world.particles.getShakeOffset()
        : { x: 0, y: 0 };

    ctx.translate(opts.viewportWidth / 2 + shakeOffset.x, opts.viewportHeight / 2 + shakeOffset.y);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    // OPTIMIZATION: Calculate view frustum for culling
    const margin = 100; // Extra margin for smooth culling
    // Guard against a zero/non-finite zoom or viewport (transient during
    // startup/resize) producing Infinity/NaN bounds, which would crash
    // downstream canvas calls like createLinearGradient.
    const safeZoom = camera.zoom > 0.001 && Number.isFinite(camera.zoom) ? camera.zoom : 0.1;
    this._viewBounds.x1 = camera.x - opts.viewportWidth / (2 * safeZoom) - margin;
    this._viewBounds.y1 = camera.y - opts.viewportHeight / (2 * safeZoom) - margin;
    this._viewBounds.x2 = camera.x + opts.viewportWidth / (2 * safeZoom) + margin;
    this._viewBounds.y2 = camera.y + opts.viewportHeight / (2 * safeZoom) + margin;
    if (!Number.isFinite(this._viewBounds.x1) || !Number.isFinite(this._viewBounds.y1)) {
      this._viewBounds.x1 = -margin;
      this._viewBounds.y1 = -margin;
      this._viewBounds.x2 = margin;
      this._viewBounds.y2 = margin;
    }
    if (spawnDebug && world._debugSpawn && world._debugSpawn.version !== this._lastDebugSpawnVersion) {
      this._pendingDebugSpawn = world._debugSpawn;
      this._lastDebugSpawnVersion = world._debugSpawn.version;
    }

    // Parallax background is drawn inside drawBiomes, between the opaque base
    // fill and the biome detail layers, so it is no longer painted over.
    // Draw biomes
    this.drawBiomes(world);
    // Hunger/crowding rings are a management readout; outside God Mode they
    // read as unexplained orange circles on the meadow.
    if (opts.godModeActive) this.drawRegionPressure(world);

    // Sandbox props
    this.drawSandboxProps(world);

    // Calm zones (subtle, ambient)
    this.drawCalmZones(world, opts);
    this.drawFoodPatches(world, { ambient: !opts.godModeActive });

    if (this.enableNests) {
      this.drawNests(world);
    }

    // Feature 1: Draw territories
    if (this.enableTerritories) {
      this.drawTerritories(world);
    }

    this.drawFood(world);
    this.drawCorpses(world); // NEW: Draw corpses for scavengers

    // Feature 2: Draw memory for selected creature
    if (this.enableMemory && selectedId) {
      const creature = world.getAnyCreatureById(selectedId);
      if (creature && creature.memory) {
        this.drawMemory(creature);
      }
    }

    // Feature 4: Draw social bonds
    if (this.enableSocialBonds) {
      this.drawSocialBonds(world);
    }

    // Feature 9: Draw migration arrows
    if (this.enableMigration) {
      this.drawMigration(world);
    }

    // Cache lineage descendants to avoid expensive BFS every frame
    let lineageSet = null;
    if (lineageRootId) {
      if (this._lineageCache.rootId === lineageRootId && this._lineageCache.frame === world.t) {
        lineageSet = this._lineageCache.set;
      } else {
        const descendants = world.descendantsOf(lineageRootId);
        lineageSet =
          descendants instanceof Set ? descendants : new Set((descendants || []).map(item => item?.id ?? item));
        this._lineageCache = { rootId: lineageRootId, set: lineageSet, frame: world.t };
      }
    }

    // Advanced visualizations (after food, before creatures)
    if (this.enableMating) {
      this.drawMatingDisplays(world);
    }

    // Draw ecosystem ghost trails (behind creatures)
    ghostTrails.update();
    ghostTrails.draw(ctx, camera, worldTime);

    this.drawCreatures(world, {
      selectedId,
      pinnedId,
      hoveredId,
      lineageSet,
      worldTime,
      nowMs,
      selectionPulseUntil: opts.selectionPulseUntil
    });
    if (spawnDebug && this._pendingDebugSpawn) {
      const spawnInfo = this._pendingDebugSpawn;
      const creature = world.getAnyCreatureById?.(spawnInfo.creatureId);
      const bounds = this._viewBounds;
      const inView = creature
        ? creature.x >= bounds.x1 && creature.x <= bounds.x2 && creature.y >= bounds.y1 && creature.y <= bounds.y2
        : false;
      const alpha = creature ? clamp(creature.energy / 40, 0.25, 1) : null;
      console.debug('[Spawn][render]', {
        spawn: spawnInfo,
        camera: {
          x: Number(camera.x.toFixed(2)),
          y: Number(camera.y.toFixed(2)),
          zoom: Number(camera.zoom.toFixed(3))
        },
        bounds: {
          x1: Number(bounds.x1.toFixed(2)),
          y1: Number(bounds.y1.toFixed(2)),
          x2: Number(bounds.x2.toFixed(2)),
          y2: Number(bounds.y2.toFixed(2))
        },
        creature: creature
          ? {
              id: creature.id,
              x: Number(creature.x.toFixed(2)),
              y: Number(creature.y.toFixed(2)),
              size: creature.size,
              energy: Number(creature.energy?.toFixed?.(2) ?? creature.energy),
              alpha,
              inView,
              visible: creature.visible !== false
            }
          : null,
        renderedCount: this.renderedCount,
        culledCount: this.culledCount
      });
      this._pendingDebugSpawn = null;
    }

    if (opts.showGoalDebug) {
      this.drawGoalDebug(world);
    }

    if (opts.godModeActive) {
      this.drawGodModePreview(opts);
    }
    if (opts.showMemoryDebug) {
      this.drawMemoryDebug(world);
    }
    if (opts.showLifeStageDebug) {
      this.drawLifeStageDebug(world);
    }

    // NEW: Draw particle effects (birth sparkles, death markers, etc.)
    if (world.particles) {
      // Pass the camera so the particle system culls off-screen work; without
      // it every particle was iterated and drawn even outside the viewport.
      world.particles.draw(ctx, this.camera);
    }

    // Birth/death/mating/hit effects store world coordinates; draw them while
    // the camera transform is still active.
    if (opts.visualEffects?.draw) {
      opts.visualEffects.draw(ctx);
    }

    if (selectedId) {
      const selectedCreature = world.getAnyCreatureById?.(selectedId);
      if (selectedCreature) {
        this._drawFamilyConnections(world, selectedCreature);
      }
    }

    // Advanced visualizations (after creatures)
    if (this.enableEmotions && selectedId) {
      const creature = world.getAnyCreatureById(selectedId);
      if (creature) this.drawEmotions(creature);
    }

    if (this.enableIntelligence) {
      this.drawIntelligenceIndicators(world);
    }

    // The Sensory Types toggle had no consumer; draw the sense-radius overlay
    // when it is enabled (main-thread creatures carry `senseType`).
    if (this.enableSensoryViz && this.camera.zoom > 0.3) {
      this.drawSensoryViz(world);
    }

    if (cameraTravel) {
      this.drawTravelIndicator(cameraTravel, { preview: false });
    }
    if (travelPreview) {
      this.drawTravelIndicator(travelPreview, { preview: true });
    }

    if (opts.fieldSite)
      drawFieldSite(ctx, opts.fieldSite, { zoom: camera.zoom, bounds: this._viewBounds, worldTime, nowMs });
    ctx.restore();

    // Store viewport size for screen-space overlays
    this._viewportWidth = opts.viewportWidth;
    this._viewportHeight = opts.viewportHeight;

    // Vignette overlay (screen-space, pulls focus to center)
    if (!useLightGround()) drawVignette(this, ctx);

    // Subtle film-grain texture (screen-space, cached noise pattern --
    // effectively free). Skipped on mobile to stay conservative on
    // lower-power GPUs.
    if (!this.isMobile && !useLightGround()) {
      drawGrainOverlay(this, ctx);
    }

    // Draw mini-map overlay (bottom-right corner)
    const mapLayout = this.enableMiniMap ? this._miniMapDisplayLayout(world, opts) : null;
    if (mapLayout && !this._miniMapCoveredByPanel(mapLayout)) this.drawMiniMap(world, opts, mapLayout);
    else this.lastMiniMap = null;

    // Performance monitoring and adaptive quality
    this.performance.endFrame();
    this.performance.adjustQuality();
  }

  _drawFamilyConnections(world, creature) {
    const ctx = this.ctx;
    ctx.save();
    const dashLength = 4 / this.camera.zoom;
    ctx.setLineDash([dashLength, dashLength * 0.75]);
    ctx.lineWidth = 1.2 / this.camera.zoom;

    const parents =
      Array.isArray(creature.parents) && creature.parents.length
        ? creature.parents
        : creature.parentId
          ? [creature.parentId]
          : [];
    if (parents.length) {
      ctx.strokeStyle = 'rgba(255,210,130,0.45)';
      ctx.beginPath();
      for (const pid of parents) {
        const parent = world.getAnyCreatureById?.(pid);
        if (!parent) continue;
        ctx.moveTo(creature.x, creature.y);
        ctx.lineTo(parent.x, parent.y);
      }
      ctx.stroke();
    }

    const children = Array.isArray(creature.children) ? creature.children : [];
    if (children.length) {
      ctx.strokeStyle = 'rgba(146,210,255,0.55)';
      ctx.beginPath();
      for (const cid of children) {
        const child = world.getAnyCreatureById?.(cid);
        if (!child) continue;
        ctx.moveTo(creature.x, creature.y);
        ctx.lineTo(child.x, child.y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  drawTravelIndicator(segment, { preview = false } = {}) {
    if (!segment?.from || !segment?.to) return;
    const ctx = this.ctx;
    const from = segment.from;
    const to = segment.to;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ringRadius = Math.max(10, Math.min(36, dist * 0.08));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = preview ? 0.85 : 1;
    if (preview) {
      ctx.setLineDash([14, 10]);
      ctx.strokeStyle = 'rgba(123, 183, 255, 0.7)';
      ctx.lineWidth = 2.5;
    } else {
      const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
      gradient.addColorStop(0, 'rgba(250, 250, 200, 0.85)');
      gradient.addColorStop(1, 'rgba(250, 204, 21, 0.85)');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 4;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.lineWidth = preview ? 2 : 3;
    ctx.strokeStyle = preview ? 'rgba(123, 183, 255, 0.9)' : 'rgba(250, 204, 21, 0.95)';
    ctx.fillStyle = preview ? 'rgba(123, 183, 255, 0.2)' : 'rgba(250, 204, 21, 0.25)';
    ctx.arc(to.x, to.y, ringRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!preview) {
      const progress = clamp(segment.progress ?? 0, 0, 1);
      const markerX = from.x + dx * progress;
      const markerY = from.y + dy * progress;
      ctx.fillStyle = 'rgba(255, 253, 130, 0.95)';
      ctx.beginPath();
      ctx.arc(markerX, markerY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBiomes(world) {
    const ctx = this.ctx;
    const natural = useLightGround();
    this._reducedMotion = isReducedMotion();
    drawBiomeBase(this, ctx, world);
    // The playfield terrain is opaque. Previous star/orb/particle layers
    // submitted hundreds of operations per frame that were painted over.
    // Keep them in the explicitly dark analysis themes, never the natural map.
    if (!natural && !this._reducedMotion) drawParallaxBackground(this, ctx, world);
    const terrain = natural ? getTerrainLayer(world) : null;
    if (!terrain || !this._habitatScenery.draw(this, ctx, world, terrain)) {
      if (natural) drawBiomeDetail(this, ctx, world);
      this._habitatScenery.draw(this, ctx, world);
    }

    // Draw creature territory zones (dominant creature types in regions)
    if (this.enableCreatureZones && this.camera.zoom > 0.3) {
      drawCreatureTerritoryZones(this, ctx, world);
    }

    // Draw water biomes with animated waves
    drawWaterBiomes(this, ctx, world, natural);

    // Day/night lighting overlay
    if (this.enableDayNight) {
      drawDayNightOverlay(this, ctx, world);
    }

    // NEW: Season visual overlay
    drawSeasonOverlay(this, ctx, world);

    // Seasonal ambient particles (pollen, leaves, snow). Skipped entirely
    // under reduced-motion; static background layers still draw.
    if (!this._reducedMotion) {
      drawSeasonalParticles(this, ctx, world);
    }

    const mood = world.moodState || world.environment?.getMoodState?.();
    if (mood?.type && mood.type !== 'neutral') {
      drawMoodOverlay(this, ctx, world, mood.intensity, mood.type);
    }

    // Weather effects. Sync the state from the world every frame: the
    // renderer's weatherType/weatherIntensity were initialized to null/0 and
    // never updated, so the whole authored weather overlay was unreachable.
    const weatherSource = world.weatherType != null ? world : world.environment;
    const weatherType = weatherSource?.weatherType ?? null;
    const weatherIntensity = Number(weatherSource?.weatherIntensity);
    this.weatherType = weatherType;
    this.weatherIntensity = Number.isFinite(weatherIntensity) ? weatherIntensity : 0;
    if (this.enableWeather && weatherType && this.weatherIntensity > 0) {
      drawWeatherEffects(this, ctx, world);
    }

    drawDisasterOverlay(this, ctx, world);

    // Ambient spore particles floating through the scene (motion-only layer).
    if (!this._reducedMotion && (this.enableAtmosphere || !natural)) {
      drawAmbientSpores(this, ctx);
    }
  }

  _getBiomeTint(biomeType) {
    return getBiomeTint(biomeType);
  }

  drawWindStreaks(world, intensity) {
    drawWindStreaks(this, this.ctx, world, intensity);
  }

  drawCalmZones(world) {
    const calmZones = world.environment?.calmZones || [];
    // Scenario rest zones live on world.restZones (main thread) or arrive via
    // the worker snapshot's environment payload. They were previously never
    // drawn, so authored safe areas were invisible to the player.
    const restZones = (world.restZones?.length ? world.restZones : world.environment?.restZones) || [];
    if (calmZones.length === 0 && restZones.length === 0) return;
    const ctx = this.ctx;
    const t = Number(world.t || 0);
    const bounds = this._viewBounds;
    ctx.save();
    for (const zone of calmZones) {
      if (!Number.isFinite(zone.x) || !Number.isFinite(zone.y)) continue;
      const baseRadius = zone.radius || 80;
      if (
        bounds &&
        (zone.x + baseRadius < bounds.x1 ||
          zone.x - baseRadius > bounds.x2 ||
          zone.y + baseRadius < bounds.y1 ||
          zone.y - baseRadius > bounds.y2)
      )
        continue;
      const pulse = 0.85 + Math.sin(t * 2.2 + (zone.id || 0)) * 0.08;
      const radius = baseRadius * pulse;
      const strength = Number(zone.strength ?? 0.6);
      // A soft glow that fades out rather than an outlined circle: the hard
      // ring read as a UI overlay sitting on the meadow.
      const glow = ctx.createRadialGradient(zone.x, zone.y, radius * 0.15, zone.x, zone.y, radius);
      glow.addColorStop(0, `rgba(150, 235, 210, ${0.05 + strength * 0.06})`);
      glow.addColorStop(1, 'rgba(150, 235, 210, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rest/safe zones: slower breathing pulse and a dashed ring so they read
    // as calm habitat rather than an active god-power.
    if (restZones.length) {
      for (const zone of restZones) {
        if (!Number.isFinite(zone.x) || !Number.isFinite(zone.y)) continue;
        const restRadius = zone.radius || 120;
        if (
          bounds &&
          (zone.x + restRadius < bounds.x1 ||
            zone.x - restRadius > bounds.x2 ||
            zone.y + restRadius < bounds.y1 ||
            zone.y - restRadius > bounds.y2)
        )
          continue;
        const pulse = 0.92 + Math.sin(t * 0.9 + zone.x * 0.01) * 0.05;
        const radius = (zone.radius || 120) * pulse;
        const glow = ctx.createRadialGradient(zone.x, zone.y, radius * 0.2, zone.x, zone.y, radius);
        glow.addColorStop(0, 'rgba(170, 240, 190, 0.06)');
        glow.addColorStop(1, 'rgba(170, 240, 190, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  drawFoodPatches(world, { ambient = false } = {}) {
    // Patch stock/pressure rings are a management readout. In normal play
    // they showed up as orange warning circles scattered over the field, so
    // they now appear only while God Mode (the tool that acts on them) is on.
    if (ambient) return;
    const patches = world.ecosystem?.foodPatches;
    if (!patches || patches.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineWidth = ambient ? 1.2 : 1.7;
    ctx.setLineDash(ambient ? [10, 14] : []);
    for (const patch of patches) {
      if (!Number.isFinite(patch.x) || !Number.isFinite(patch.y)) continue;
      const stockRatio = clamp((patch.stock ?? 0) / Math.max(1, patch.maxStock ?? 1), 0, 1);
      const pressure = clamp(Number(patch.pressure ?? 0), 0, 1);
      const stressed = pressure > 0.32 || stockRatio < 0.28;
      if (!stressed && ambient && this.camera.zoom >= 0.85) continue;
      ctx.globalAlpha = stressed ? 0.9 : ambient ? 0.35 : 0.7;
      ctx.fillStyle = stressed
        ? `rgba(241, 140, 70, ${0.06 + pressure * 0.1})`
        : `rgba(108, 214, 122, ${0.03 + stockRatio * 0.05})`;
      ctx.strokeStyle = stressed ? 'rgba(255, 176, 110, 0.38)' : 'rgba(140, 255, 180, 0.14)';
      ctx.beginPath();
      ctx.arc(patch.x, patch.y, (patch.radius || 80) * (stressed ? 0.82 : 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (stressed) {
        ctx.strokeStyle = 'rgba(255, 210, 140, 0.26)';
        ctx.setLineDash([6, 10]);
        ctx.beginPath();
        ctx.arc(patch.x, patch.y, (patch.radius || 80) * 0.58, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawRegionPressure(world) {
    const regions = world.regions;
    if (!Array.isArray(regions) || regions.length === 0) return;
    const ctx = this.ctx;
    const t = Number(world.t || 0);
    const bounds = this._viewBounds;
    ctx.save();
    for (const region of regions) {
      if (!Number.isFinite(region?.x) || !Number.isFinite(region?.y)) continue;
      const regionRadius = region.size || 220;
      if (
        bounds &&
        (region.x + regionRadius < bounds.x1 ||
          region.x - regionRadius > bounds.x2 ||
          region.y + regionRadius < bounds.y1 ||
          region.y - regionRadius > bounds.y2)
      )
        continue;
      const pressure = clamp(Number(region.pressure ?? 0), 0, 1);
      const foodRatio = clamp(Number(region.foodRatio ?? 0.5), 0, 1);
      const stress = clamp(Number(region.stressAvg ?? 0) / 100, 0, 1);
      const hungry = 1 - foodRatio;
      const crowd = Math.max(pressure, stress * 0.7);
      const populated = Number(region.population || 0) > 0;
      if (!populated) continue;
      if (crowd < 0.12 && hungry < 0.55) continue;
      const radius = (region.size || 220) * (0.38 + crowd * 0.08);
      if (hungry >= 0.55) {
        const pulse = 0.9 + Math.sin(t * 1.6 + region.x * 0.01) * 0.08;
        ctx.fillStyle = `rgba(241, 180, 80, ${0.045 + hungry * 0.1})`;
        ctx.strokeStyle = `rgba(255, 196, 110, ${0.16 + hungry * 0.18})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(region.x, region.y, radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (crowd >= 0.12) {
        ctx.fillStyle = `rgba(220, 80, 70, ${0.05 + crowd * 0.12})`;
        ctx.beginPath();
        ctx.arc(region.x, region.y, radius * 0.82, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawGodModePreview(opts) {
    const pointer = opts.godModePointer;
    if (!pointer) return;
    const ctx = this.ctx;
    const tool = opts.godModeTool || 'food';
    // Derive radii from the tuning the tools actually use so placement reads
    // true. Previously food previewed ~3x its real spread and calm understated
    // the zone by ~30%, which made the first tutorials feel imprecise.
    const brushSize = Number(opts.toolBrushSize) > 0 ? Number(opts.toolBrushSize) : 26;
    const powerRadius = godPowers.brushSize || 50;
    let radius = Math.max(16, brushSize * 0.5);
    let color = 'rgba(120, 255, 180, 0.12)';
    let stroke = 'rgba(120, 255, 180, 0.34)';
    if (tool === 'calm') {
      radius = CreatureAgentTuning.GOD_MODE.CALM_RADIUS;
      color = 'rgba(120, 210, 255, 0.1)';
      stroke = 'rgba(120, 210, 255, 0.34)';
    } else if (tool === 'chaos') {
      radius = 108;
      color = 'rgba(200, 120, 255, 0.09)';
      stroke = 'rgba(200, 120, 255, 0.32)';
    } else if (tool === 'spawn') {
      radius = 26;
      color = 'rgba(130, 200, 255, 0.14)';
      stroke = 'rgba(130, 200, 255, 0.44)';
    } else if (tool === 'prop') {
      radius = 48;
      color = 'rgba(180, 140, 255, 0.1)';
      stroke = 'rgba(180, 140, 255, 0.38)';
    } else if (tool === 'remove') {
      radius = Math.max(16, brushSize * 0.7);
      color = 'rgba(255, 120, 120, 0.12)';
      stroke = 'rgba(255, 120, 120, 0.44)';
    } else if (tool === 'bless') {
      radius = powerRadius;
      color = 'rgba(255, 220, 120, 0.12)';
      stroke = 'rgba(255, 220, 120, 0.44)';
    } else if (tool === 'curse') {
      radius = powerRadius;
      color = 'rgba(255, 90, 90, 0.12)';
      stroke = 'rgba(255, 90, 90, 0.44)';
    } else if (tool === 'attract') {
      radius = powerRadius;
      color = 'rgba(120, 170, 255, 0.12)';
      stroke = 'rgba(120, 170, 255, 0.44)';
    } else if (tool === 'repel') {
      radius = powerRadius;
      color = 'rgba(170, 170, 180, 0.12)';
      stroke = 'rgba(170, 170, 180, 0.44)';
    }

    const nowMs = Number(opts.nowMs || 0);
    const pulse = 1 + Math.sin(nowMs * 0.006) * 0.06;
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _getSpriteRuntime(name, size, color = null) {
    if (!name) return null;
    const options = color ? { size, color } : { size };
    const cached = assetLoader.getSpriteFramesSync(name, options);
    if (cached) return cached;
    assetLoader.requestSpriteFrames(name, options).catch(e => {
      console.debug('[Renderer] sprite load failed:', name, e);
    });
    return null;
  }

  _drawSpriteAt(frame, x, y, size, anchor = null) {
    if (!frame || !size || size <= 0) return;
    const anchorX = Number.isFinite(Number(anchor?.x)) ? Number(anchor.x) : 0.5;
    const anchorY = Number.isFinite(Number(anchor?.y)) ? Number(anchor.y) : 0.5;
    this.ctx.drawImage(frame, x - size * anchorX, y - size * anchorY, size, size);
  }

  _shouldUsePropSprites(propCount) {
    if (propCount <= 0) return false;
    if (this.camera.zoom < 0.7) return false;
    const maxDetailed = this.isMobile ? 36 : 72;
    return propCount <= maxDetailed;
  }

  _drawSandboxPropSprite(prop, world) {
    if (!prop) return false;
    const spriteName = this._propSpriteAssetByType[prop.type];
    if (!spriteName) return false;
    const tintColor = assetLoader.isSpriteTintable(spriteName) ? prop.color || null : null;
    const sprite = this._getSpriteRuntime(spriteName, this._propSpriteSize, tintColor);
    if (!sprite) return false;

    const time = world?.t ?? 0;
    const speedScale = 0.8 + Math.min(1.4, (prop.strength ?? 1) * 0.5);
    const frameIndex = assetLoader.getAnimationFrameIndex(sprite, 'idle', time, speedScale);
    const frame = sprite.frames[frameIndex] || sprite.frames[0];
    if (!frame) return false;

    const radius = prop.radius || 40;
    const drawSize = Math.max(18, radius * 2.2);
    const directional = prop.type === 'conveyor' || prop.type === 'slope' || prop.type === 'fan';
    const dynamicSpin = prop.type === 'spinner';
    const dynamicTilt = prop.type === 'seesaw';
    if (directional || dynamicSpin || dynamicTilt) {
      let angle = prop.dir ?? 0;
      if (dynamicSpin) {
        angle += (time * 2.2) % (Math.PI * 2);
      } else if (dynamicTilt) {
        angle += Math.sin(time * 1.8 + (prop.id || 0)) * 0.2;
      }
      this.ctx.save();
      this.ctx.translate(prop.x, prop.y);
      this.ctx.rotate(angle);
      const anchorX = Number.isFinite(Number(sprite.anchor?.x)) ? Number(sprite.anchor.x) : 0.5;
      const anchorY = Number.isFinite(Number(sprite.anchor?.y)) ? Number(sprite.anchor.y) : 0.5;
      this.ctx.drawImage(frame, -drawSize * anchorX, -drawSize * anchorY, drawSize, drawSize);
      this.ctx.restore();
      return true;
    }

    this._drawSpriteAt(frame, prop.x, prop.y, drawSize, sprite.anchor);
    return true;
  }

  drawSandboxProps(world) {
    const props = world.sandbox?.props;
    if (!props || props.length === 0) return;
    const useSpriteProps = this._shouldUsePropSprites(props.length);

    const ctx = this.ctx;
    const bounds = this._viewBounds;
    if (!this._gravityGradientCache) this._gravityGradientCache = new Map();
    const gravityGradients = this._gravityGradientCache;
    ctx.save();

    for (const prop of props) {
      if (!prop) continue;
      const radius = prop.radius || 40;
      if (
        bounds &&
        (prop.x + radius < bounds.x1 ||
          prop.x - radius > bounds.x2 ||
          prop.y + radius < bounds.y1 ||
          prop.y - radius > bounds.y2)
      ) {
        continue;
      }
      if (useSpriteProps && this._drawSandboxPropSprite(prop, world)) {
        ctx.globalAlpha = 1;
        continue;
      }
      const color = prop.color || '#94a3b8';

      switch (prop.type) {
        case 'bounce': {
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius * 0.45, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'spring': {
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = '#f0fdf4';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius * 0.55, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(prop.x - radius * 0.35, prop.y);
          ctx.lineTo(prop.x + radius * 0.35, prop.y);
          ctx.stroke();
          break;
        }
        case 'spinner': {
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          const spin = (world.t * 2.2) % (Math.PI * 2);
          ctx.save();
          ctx.translate(prop.x, prop.y);
          ctx.rotate(spin);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.6, 0);
          ctx.lineTo(radius * 0.6, 0);
          ctx.moveTo(0, -radius * 0.6);
          ctx.lineTo(0, radius * 0.6);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'seesaw': {
          ctx.globalAlpha = 0.6;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.6;
          ctx.save();
          ctx.translate(prop.x, prop.y);
          const tilt = Math.sin(world.t * 1.8 + prop.id) * 0.2;
          ctx.rotate(tilt);
          ctx.beginPath();
          ctx.moveTo(-radius * 0.7, 0);
          ctx.lineTo(radius * 0.7, 0);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = '#1f2937';
          ctx.beginPath();
          ctx.arc(prop.x, prop.y + radius * 0.25, radius * 0.18, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'conveyor': {
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          const dir = prop.dir ?? 0;
          ctx.save();
          ctx.translate(prop.x, prop.y);
          ctx.rotate(dir);
          ctx.strokeStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(-radius * 0.5, 0);
          ctx.lineTo(radius * 0.5, 0);
          ctx.lineTo(radius * 0.35, -radius * 0.2);
          ctx.moveTo(radius * 0.5, 0);
          ctx.lineTo(radius * 0.35, radius * 0.2);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'slope': {
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.4;
          const dir = prop.dir ?? 0;
          ctx.save();
          ctx.translate(prop.x, prop.y);
          ctx.rotate(dir);
          ctx.beginPath();
          ctx.moveTo(-radius * 0.6, radius * 0.3);
          ctx.lineTo(radius * 0.6, -radius * 0.3);
          ctx.stroke();
          ctx.strokeStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(radius * 0.35, -radius * 0.25);
          ctx.lineTo(radius * 0.55, -radius * 0.25);
          ctx.lineTo(radius * 0.48, -radius * 0.1);
          ctx.moveTo(radius * 0.55, -radius * 0.25);
          ctx.lineTo(radius * 0.48, -radius * 0.4);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'fan': {
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          const dir = prop.dir ?? 0;
          ctx.save();
          ctx.translate(prop.x, prop.y);
          ctx.rotate(dir);
          ctx.fillStyle = 'rgba(226,232,240,0.5)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, radius * 0.7, -0.35, 0.35);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'sticky': {
          ctx.globalAlpha = 0.4;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.6;
          ctx.strokeStyle = '#fdf2f8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius * 0.55, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'gravity': {
          const gradientKey = `${Math.round(radius)}|${color}`;
          let gradient = gravityGradients.get(gradientKey);
          if (!gradient) {
            gradient = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius);
            gradient.addColorStop(0, 'rgba(255,255,255,0.3)');
            gradient.addColorStop(1, 'rgba(30,41,59,0.05)');
            gravityGradients.set(gradientKey, gradient);
            if (gravityGradients.size > 24) {
              gravityGradients.delete(gravityGradients.keys().next().value);
            }
          }
          ctx.save();
          ctx.translate(prop.x, prop.y);
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'button': {
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius * 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius * 0.4, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'launch': {
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius * 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fee2e2';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius * 0.35, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(prop.x, prop.y - radius * 0.4);
          ctx.lineTo(prop.x, prop.y - radius * 0.7);
          ctx.stroke();
          break;
        }
        default: {
          // Unknown prop type (e.g. from a newer save): draw a visible
          // placeholder instead of silently skipping the prop.
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = '#f8fafc';
          ctx.font = `bold ${Math.max(12, Math.round(radius * 0.6))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', prop.x, prop.y);
          ctx.restore();
          break;
        }
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  /**
   * The world map is painted on the canvas in the bottom-right corner, so
   * right-hand panels (Sound, Features, Achievements, Eco Health, Moments...)
   * used to sit on top of it with the map bleeding through underneath. Skip
   * it while an open panel overlaps its rectangle; re-checked a few times a
   * second rather than every frame.
   */
  _miniMapCoveredByPanel(layout) {
    if (typeof document === 'undefined') return false;
    const now = performance.now();
    if (this._miniMapCoverLayout === layout && now - this._miniMapCoverCheckAt < 250) return this._miniMapCovered;
    this._miniMapCoverLayout = layout;
    this._miniMapCoverCheckAt = now;
    // The last live hitbox is deliberately absent while covered or faded.
    // Test the next paint's layout, not that hitbox, or coverage would clear
    // and briefly show the map beneath an inspector every other check.
    const { mapXCss: x, mapYCss: y, mapW: width, mapH: height } = layout;
    const panels = document.querySelectorAll(
      '.panel:not(.hidden), #upgrade-panel:not(.hidden), #god-mode-panel:not(.hidden), #moments-panel:not(.hidden), #inspector:not(.hidden)'
    );
    this._miniMapCovered = Array.from(panels).some(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.left < x + width && r.right > x && r.top < y + height && r.bottom > y;
    });
    return this._miniMapCovered;
  }

  drawFood(world) {
    if (!world || !world.food || world.food.length === 0 || !world.foodGrid) return;
    const ctx = this.ctx;
    const bounds = this._viewBounds;

    // Painting food in a paused native world still updates the derived index.
    // The worker proxy uses its current snapshot and has no dirty grid to rebuild.
    if (!world.isWorker && world.foodGridDirty && world.foodGrid.buildIndex) {
      world.foodGrid.clear();
      for (const f of world.food) world.foodGrid.add(f);
      world.foodGrid.buildIndex();
      world.foodGridDirty = false;
    }
    // OPTIMIZATION: Use spatial grid for frustum culling
    const visibleFood = world.foodGrid.queryRect(bounds.x1, bounds.y1, bounds.x2, bounds.y2);

    // Update performance stats
    this.performance.stats.totalObjects += world.food.length;
    this.performance.stats.rendered += visibleFood.length;
    this.performance.stats.culled += world.food.length - visibleFood.length;

    if (visibleFood.length === 0) return;
    if (this._habitatFood.draw(this, ctx, visibleFood)) {
      return;
    }

    // OPTIMIZATION: Reuse type grouping to avoid allocations
    if (!this._foodByType) this._foodByType = { grass: [], berries: [], fruit: [], golden_fruit: [] };
    const byType = this._foodByType;
    byType.grass.length = 0;
    byType.berries.length = 0;
    byType.fruit.length = 0;
    byType.golden_fruit.length = 0;

    for (let i = 0; i < visibleFood.length; i++) {
      const f = visibleFood[i];
      const type = f.type || 'grass';
      if (byType[type]) {
        byType[type].push(f);
      }
    }

    // Low-zoom or cold-start fallback: draw edible types in four batch
    // paths. The authored, grounded food sprites take over at normal zoom.
    for (const type of this._foodTypeOrder) {
      const items = byType[type];
      if (!items.length) continue;
      ctx.fillStyle = this._foodVisuals[type];
      ctx.strokeStyle = 'rgba(34,52,29,.7)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (const f of items) {
        const r = Math.max(2, Number.isFinite(f.r) ? f.r : 2);
        if (type === 'golden_fruit') {
          ctx.moveTo(f.x, f.y - r - 1);
          ctx.lineTo(f.x + r + 1, f.y);
          ctx.lineTo(f.x, f.y + r + 1);
          ctx.lineTo(f.x - r - 1, f.y);
          ctx.closePath();
        } else {
          ctx.moveTo(f.x + r, f.y);
          ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      ctx.stroke();
    }
  }

  // NEW: Draw corpses for scavengers to find
  drawCorpses(world) {
    if (!world || !world.corpses || world.corpses.length === 0 || !world.corpseGrid) return;
    const ctx = this.ctx;
    const bounds = this._viewBounds;

    // OPTIMIZATION: Use spatial grid for frustum culling
    const visibleCorpses = world.corpseGrid.queryRect(bounds.x1, bounds.y1, bounds.x2, bounds.y2);

    // Update performance stats
    this.performance.stats.totalObjects += world.corpses.length;
    this.performance.stats.rendered += visibleCorpses.length;
    this.performance.stats.culled += world.corpses.length - visibleCorpses.length;

    for (const corpse of visibleCorpses) {
      const decay = Number.isFinite(corpse.decay) ? corpse.decay : 0;
      const decayAlpha = 1 - decay;
      const maxEnergy = Number.isFinite(corpse.maxEnergy) && corpse.maxEnergy > 0 ? corpse.maxEnergy : 1;
      const energyRatio = clamp((Number.isFinite(corpse.energy) ? corpse.energy : 0) / maxEnergy, 0, 1);
      const corpseSize = Number.isFinite(corpse.size) ? corpse.size : 4;

      // Draw corpse as a dark brown/gray decaying mass
      ctx.save();
      ctx.globalAlpha = decayAlpha * 0.7;
      ctx.fillStyle = corpse.fromPredator ? '#5D4E37' : '#6B8E23'; // Brown for predators, olive for herbivores
      ctx.beginPath();
      ctx.arc(corpse.x, corpse.y, corpseSize * energyRatio, 0, Math.PI * 2);
      ctx.fill();

      // Draw small X to indicate it's dead
      ctx.strokeStyle = '#000000';
      ctx.globalAlpha = decayAlpha * 0.5;
      ctx.lineWidth = 1;
      const x = corpse.x;
      const y = corpse.y;
      const s = corpseSize * 0.5;
      ctx.beginPath();
      ctx.moveTo(x - s, y - s);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s);
      ctx.lineTo(x - s, y + s);
      ctx.stroke();

      ctx.restore();
    }
  }
}

applyFeatureVizMethods(Renderer);
applyCreatureMethods(Renderer);
applyMinimapMethods(Renderer);
