import { clamp } from './utils.js';
import { assetLoader } from './asset-loader.js';
import { habitatLayoutKey, paintHabitatRaster } from './habitat-terrain.js';

const LANDSCAPE_LANDMARKS = Object.freeze([
  { u: 0.39, v: 0.39, radius: 170, fallbackFrame: 4 },
  { u: 0.5, v: 0.26, radius: 180, fallbackFrame: 1 },
  { u: 0.61, v: 0.39, radius: 170, fallbackFrame: 2 },
  { u: 0.38, v: 0.61, radius: 170, fallbackFrame: 3 },
  { u: 0.5, v: 0.5, radius: 200, fallbackFrame: 0 },
  { u: 0.62, v: 0.61, radius: 170, fallbackFrame: 4 },
  { u: 0.5, v: 0.74, radius: 180, fallbackFrame: 5 }
]);

const pendingDecorationRequests = new Set();

// Legible, quiet ground; specialized inspection palettes retain their dark field.
const DARK_FIELD = '#020304';
const FIELD_GROUND = '#3f5b35';
export function useLightGround() {
  const mode = typeof document !== 'undefined' && document.body?.dataset?.readabilityMode;
  return !mode || mode === 'normal' || mode === 'cozy';
}
const SEASON_TINT_SCALE = 0.25;

// The base is one bounded opaque world-space raster. Cache invalidation includes
// every patch location and biome seed; a late build can never replace a newer map.
const terrainLayerCache = { key: '', canvas: null, pendingKey: '', water: [] };

function buildTerrainLayer(world, key) {
  const scale = Math.min(0.39, Math.sqrt(2200000 / Math.max(1, world.width * world.height)));
  const width = Math.max(1, Math.round(world.width * scale));
  const height = Math.max(1, Math.round(world.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const layerCtx = canvas.getContext('2d');
  if (!layerCtx) return null;
  let water = [];
  if (useLightGround()) water = paintHabitatRaster(layerCtx, world, width, height);
  terrainLayerCache.key = key;
  terrainLayerCache.canvas = canvas;
  terrainLayerCache.water = water;
  return canvas;
}

export function getTerrainLayer(world) {
  const key = habitatLayoutKey(world) + '|' + useLightGround();
  if (terrainLayerCache.key === key && terrainLayerCache.canvas) return terrainLayerCache.canvas;
  if (terrainLayerCache.pendingKey !== key) {
    terrainLayerCache.pendingKey = key;
    const build = () => {
      if (terrainLayerCache.pendingKey !== key) return;
      terrainLayerCache.pendingKey = '';
      if (key !== habitatLayoutKey(world) + '|' + useLightGround()) return;
      if (terrainLayerCache.key !== key) buildTerrainLayer(world, key);
    };
    const schedule = () =>
      typeof requestIdleCallback === 'function' ? requestIdleCallback(build, { timeout: 1200 }) : build();
    setTimeout(schedule, 300);
  }
  return null;
}

export function getLandscapeLandmarks(width, height) {
  const safeWidth = Number.isFinite(Number(width)) && Number(width) > 0 ? Number(width) : 4000;
  const safeHeight = Number.isFinite(Number(height)) && Number(height) > 0 ? Number(height) : 2800;
  return LANDSCAPE_LANDMARKS.map(landmark => ({
    ...landmark,
    x: safeWidth * landmark.u,
    y: safeHeight * landmark.v
  }));
}

export function getSeasonalGroundTint(season, phase) {
  const tintFactors = {
    spring: { r: 0.01, g: 0.02, b: -0.01 },
    summer: { r: 0.02, g: 0.01, b: -0.01 },
    autumn: { r: 0.03, g: -0.01, b: -0.02 },
    winter: { r: -0.02, g: -0.01, b: 0.03 }
  };

  const t = tintFactors[season];
  const blendFactor = 0.5 + phase * 0.5;

  return {
    r: t.r * blendFactor,
    g: t.g * blendFactor,
    b: t.b * blendFactor
  };
}

export function getBiomeTint(biomeType) {
  switch (biomeType) {
    case 'forest':
      return 'rgba(72, 96, 84, 0.42)';
    case 'jungle':
      return 'rgba(42, 98, 70, 0.44)';
    case 'desert':
      return 'rgba(168, 128, 78, 0.38)';
    case 'savanna':
      return 'rgba(158, 132, 72, 0.36)';
    case 'tundra':
      return 'rgba(92, 112, 132, 0.34)';
    case 'mountain':
      return 'rgba(111, 102, 96, 0.32)';
    case 'swamp':
      return 'rgba(48, 86, 72, 0.4)';
    case 'wetland':
      return 'rgba(86, 122, 111, 0.4)';
    case 'ocean':
    case 'water':
      return 'rgba(76, 112, 146, 0.5)';
    case 'meadow':
      return 'rgba(129, 143, 104, 0.36)';
    case 'grassland':
    default:
      return 'rgba(114, 124, 92, 0.34)';
  }
}

export function drawBiomeBase(renderer, ctx, _world) {
  const bounds = renderer._viewBounds;
  ctx.fillStyle = useLightGround() ? FIELD_GROUND : DARK_FIELD;
  ctx.fillRect(bounds.x1, bounds.y1, bounds.x2 - bounds.x1, bounds.y2 - bounds.y1);
}

export function drawBiomeDetail(renderer, ctx, world) {
  if (!useLightGround()) return false;
  const layer = getTerrainLayer(world);
  if (!layer) return false;
  // Submit only the visible crop instead of resampling the entire world.
  const b = renderer._viewBounds;
  const x = Math.max(0, b.x1),
    y = Math.max(0, b.y1);
  const w = Math.min(world.width, b.x2) - x,
    h = Math.min(world.height, b.y2) - y;
  if (w <= 0 || h <= 0) return false;
  const sx = layer.width / world.width,
    sy = layer.height / world.height;
  ctx.drawImage(layer, x * sx, y * sy, w * sx, h * sy, x, y, w, h);
  return true;
}

/** Natural water colour and texture are already in the terrain. Only sparse,
 * batched ripple lines animate above it. Preserve the dark analysis palette. */
export function drawWaterBiomes(renderer, ctx, world, natural = useLightGround()) {
  const b = renderer._viewBounds,
    zoom = renderer.camera.zoom;
  if (zoom < 0.25) return;
  const t = world.t || 0;
  if (natural) {
    if (renderer._reducedMotion || zoom < 0.5 || terrainLayerCache.key !== habitatLayoutKey(world) + '|true') return;
    const water = terrainLayerCache.water;
    ctx.strokeStyle = 'rgba(177,221,219,.26)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const p of water) {
      if (p.x < b.x1 || p.x > b.x2 || p.y < b.y1 || p.y > b.y2) continue;
      const move = Math.sin(t * 0.9 + p.phase) * 4;
      const x = p.x + move,
        y = p.y + Math.cos(t * 0.7 + p.phase) * 3;
      ctx.moveTo(x - p.size * 0.16, y);
      ctx.quadraticCurveTo(x, y - 2, x + p.size * 0.16, y);
    }
    ctx.stroke();
    return;
  }
  // Non-natural inspection palettes still identify real water.
  const size = Math.max(50, 100 / zoom);
  ctx.fillStyle = 'rgba(52,101,151,.52)';
  ctx.beginPath();
  for (let y = Math.max(0, Math.floor(b.y1 / size) * size); y < Math.min(world.height, b.y2); y += size)
    for (let x = Math.max(0, Math.floor(b.x1 / size) * size); x < Math.min(world.width, b.x2); x += size)
      if (['water', 'ocean'].includes(world.getBiomeAt(x, y)?.type)) ctx.rect(x, y, size, size);
  ctx.fill();
}

/**
 * Draw creature territory zones showing dominant creature types in regions
 */
export function drawCreatureTerritoryZones(renderer, ctx, world) {
  if (!world.creatures || world.creatures.length < 5) return;

  const bounds = renderer._viewBounds;
  const zoom = renderer.camera.zoom;

  // Sample grid size based on zoom
  const sampleSize = Math.max(80, 150 / zoom);
  const startX = Math.floor(bounds.x1 / sampleSize) * sampleSize;
  const startY = Math.floor(bounds.y1 / sampleSize) * sampleSize;
  const endX = Math.min(world.width, bounds.x2);
  const endY = Math.min(world.height, bounds.y2);

  ctx.save();

  // Track territory data for each grid cell
  const cellSize = sampleSize;
  const gridCols = Math.ceil((endX - startX) / cellSize);
  const gridRows = Math.ceil((endY - startY) / cellSize);

  // Initialize grid with type counts
  const grid = [];
  for (let i = 0; i < gridCols * gridRows; i++) {
    grid.push({ predator: 0, herbivore: 0, omnivore: 0, total: 0 });
  }

  // Count creatures in each cell
  for (const c of world.creatures) {
    if (!c.alive || c.x < startX || c.x > endX || c.y < startY || c.y > endY) continue;

    const col = Math.floor((c.x - startX) / cellSize);
    const row = Math.floor((c.y - startY) / cellSize);
    const idx = row * gridCols + col;
    if (idx < 0 || idx >= grid.length) continue;

    const diet = c.genes?.diet ?? (c.genes?.predator ? 1.0 : 0.0);
    if (diet > 0.7) {
      grid[idx].predator++;
    } else if (diet > 0.3) {
      grid[idx].omnivore++;
    } else {
      grid[idx].herbivore++;
    }
    grid[idx].total++;
  }

  // Draw territory zones with gradient overlays
  for (let row = 0; row < gridRows; row++) {
    for (let col = 0; col < gridCols; col++) {
      const idx = row * gridCols + col;
      const cell = grid[idx];
      if (cell.total < 2) continue; // Need at least 2 creatures to show territory

      const x = startX + col * cellSize;
      const y = startY + row * cellSize;

      // Determine dominant type
      let dominantColor, dominantAlpha;
      if (cell.predator >= cell.herbivore && cell.predator >= cell.omnivore && cell.predator >= 2) {
        dominantColor = 'rgba(220, 60, 60, 0.035)';
        dominantAlpha = Math.min(0.08, cell.predator * 0.014);
      } else if (cell.omnivore >= cell.herbivore && cell.omnivore >= 2) {
        dominantColor = 'rgba(200, 160, 80, 0.032)';
        dominantAlpha = Math.min(0.07, cell.omnivore * 0.012);
      } else if (cell.herbivore >= 3) {
        dominantColor = 'rgba(80, 180, 80, 0.028)';
        dominantAlpha = Math.min(0.06, cell.herbivore * 0.01);
      } else {
        continue;
      }

      // Draw territory gradient
      const gradient = ctx.createRadialGradient(
        x + cellSize / 2,
        y + cellSize / 2,
        0,
        x + cellSize / 2,
        y + cellSize / 2,
        cellSize * 0.7
      );
      gradient.addColorStop(0, dominantColor.replace(/[\d.]+\)$/, `${dominantAlpha})`));
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x + cellSize / 2, y + cellSize / 2, cellSize * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawDayNightOverlay(renderer, ctx, world) {
  const dayNight = world.dayNightState || world.environment?.getDayNightState?.();
  const light = dayNight?.light ?? 1;
  const phase = dayNight?.phase ?? null;
  // Night used to cap at 0.75 and stacked with season/mood/storm fills, which
  // could crush the ground to near-black while creatures stayed full-bright.
  const darkness = clamp(1 - light, 0, 0.58);

  if (darkness > 0.05) {
    // Fill entire visible area, not just world bounds
    const bounds = renderer._viewBounds;
    const visibleWidth = bounds.x2 - bounds.x1;
    const visibleHeight = bounds.y2 - bounds.y1;
    const extendAmount = Math.max(visibleWidth, visibleHeight) * 2;
    ctx.fillStyle = `rgba(5, 14, 34, ${darkness})`;
    ctx.fillRect(
      bounds.x1 - extendAmount,
      bounds.y1 - extendAmount,
      visibleWidth + extendAmount * 2,
      visibleHeight + extendAmount * 2
    );
  }

  if (phase === 'dawn' || phase === 'dusk' || phase === 'night') {
    const tint =
      phase === 'dawn'
        ? `rgba(255, 170, 120, ${0.12 * (1 - darkness * 0.5)})`
        : phase === 'dusk'
          ? `rgba(120, 110, 200, ${0.12 * (1 - darkness * 0.4)})`
          : `rgba(35, 60, 120, ${0.06 + darkness * 0.12})`;
    const bounds = renderer._viewBounds;
    const visibleWidth = bounds.x2 - bounds.x1;
    const visibleHeight = bounds.y2 - bounds.y1;
    const extendAmount = Math.max(visibleWidth, visibleHeight) * 2;
    ctx.fillStyle = tint;
    ctx.fillRect(
      bounds.x1 - extendAmount,
      bounds.y1 - extendAmount,
      visibleWidth + extendAmount * 2,
      visibleHeight + extendAmount * 2
    );
  }
}

// NEW: Draw season-based overlay tint with smooth transitions
// Enhanced for visual impact — full-screen color grading that makes each
// season feel distinct.
export function drawSeasonOverlay(renderer, ctx, world) {
  const season = world.currentSeason || 'spring';
  const phase = world.seasonPhase || 0;

  // More saturated, higher-alpha tints for visible seasonal shifts
  const seasonColors = {
    spring: { r: 156, g: 220, b: 186, baseAlpha: 0.06, warm: 0.0 },
    summer: { r: 252, g: 212, b: 120, baseAlpha: 0.07, warm: 0.15 },
    autumn: { r: 224, g: 130, b: 60, baseAlpha: 0.09, warm: 0.25 },
    winter: { r: 170, g: 210, b: 250, baseAlpha: 0.1, warm: 0.0 }
  };

  const seasonOrder = ['spring', 'summer', 'autumn', 'winter'];
  const currentIdx = seasonOrder.indexOf(season);
  const nextIdx = (currentIdx + 1) % 4;

  const current = seasonColors[season] || seasonColors.spring;
  const next = seasonColors[seasonOrder[nextIdx]] || seasonColors.spring;
  if (!Number.isFinite(phase)) return;

  let r, g, b, alpha, warm;
  if (phase < 0.7) {
    const t = phase / 0.7;
    r = Math.round(current.r + (next.r - current.r) * t);
    g = Math.round(current.g + (next.g - current.g) * t);
    b = Math.round(current.b + (next.b - current.b) * t);
    alpha = current.baseAlpha + (next.baseAlpha - current.baseAlpha) * t;
    warm = current.warm + (next.warm - current.warm) * t;
  } else {
    const t = (phase - 0.7) / 0.3;
    r = Math.round(next.r + (next.r - current.r) * t * 0.3);
    g = Math.round(next.g + (next.g - current.g) * t * 0.3);
    b = Math.round(next.b + (next.b - current.b) * t * 0.3);
    alpha = next.baseAlpha;
    warm = next.warm;
  }

  const bounds = renderer._viewBounds;
  const visibleWidth = bounds.x2 - bounds.x1;
  const visibleHeight = bounds.y2 - bounds.y1;
  const extendAmount = Math.max(visibleWidth, visibleHeight) * 2;

  // Primary season color overlay
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha * SEASON_TINT_SCALE})`;
  ctx.fillRect(
    bounds.x1 - extendAmount,
    bounds.y1 - extendAmount,
    visibleWidth + extendAmount * 2,
    visibleHeight + extendAmount * 2
  );

  // Warm/cool bias overlay (adds emotional temperature)
  if (warm > 0) {
    ctx.fillStyle = `rgba(255, 180, 80, ${warm * 0.12})`;
    ctx.fillRect(
      bounds.x1 - extendAmount,
      bounds.y1 - extendAmount,
      visibleWidth + extendAmount * 2,
      visibleHeight + extendAmount * 2
    );
  } else if (season === 'winter') {
    // Cool blue shadow overlay
    ctx.fillStyle = 'rgba(80, 130, 200, 0.04)';
    ctx.fillRect(
      bounds.x1 - extendAmount,
      bounds.y1 - extendAmount,
      visibleWidth + extendAmount * 2,
      visibleHeight + extendAmount * 2
    );
  }
}

export function drawMoodOverlay(renderer, ctx, world, intensity, type) {
  if (!type || intensity <= 0.05) return;
  const bounds = renderer._viewBounds;
  const visibleWidth = bounds.x2 - bounds.x1;
  const visibleHeight = bounds.y2 - bounds.y1;
  const extendAmount = Math.max(visibleWidth, visibleHeight) * 2;
  const tint =
    type === 'wind'
      ? `rgba(168, 140, 255, ${0.1 * intensity})`
      : type === 'calm'
        ? `rgba(110, 200, 180, ${0.1 * intensity})`
        : `rgba(129, 167, 255, ${0.08 * intensity})`;
  ctx.fillStyle = tint;
  ctx.fillRect(
    bounds.x1 - extendAmount,
    bounds.y1 - extendAmount,
    visibleWidth + extendAmount * 2,
    visibleHeight + extendAmount * 2
  );

  if (type === 'wind' && intensity > 0.12) {
    drawWindStreaks(renderer, ctx, world, intensity);
  }
}

export function drawWindStreaks(renderer, ctx, world, intensity) {
  const bounds = renderer._viewBounds;
  const streakCount = Math.floor(10 + intensity * 10);
  const baseLength = 45 + intensity * 60;
  ctx.save();
  ctx.strokeStyle = `rgba(226, 240, 255, ${0.12 + intensity * 0.2})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < streakCount; i++) {
    const seed = i * 73.1;
    const x = bounds.x1 + ((seed * 31) % 1) * (bounds.x2 - bounds.x1);
    const y = bounds.y1 + ((seed * 17) % 1) * (bounds.y2 - bounds.y1);
    const offset = Math.sin(world.t * 0.6 + seed) * 12;
    ctx.beginPath();
    ctx.moveTo(x - baseLength * 0.4, y + offset);
    ctx.lineTo(x + baseLength * 0.6, y + offset - baseLength * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

export function getDecorationSpriteAsset(dec) {
  switch (dec.type) {
    case 'tree':
      return 'env_trees';
    case 'rock':
      return 'env_rocks';
    case 'flower':
      return 'env_flowers';
    case 'grass':
      // Grass used to borrow the flower sheet, so the ground-cover layer was
      // thousands of flowers. It has its own tuft sheet now.
      return 'env_grass';
    default:
      return null;
  }
}

export function getSeasonalDecorationModifier(dec, world) {
  const season = world.currentSeason || 'spring';
  const phase = world.seasonPhase || 0;

  const modifier = {
    hueShift: 0,
    saturationMult: 1,
    lightnessMult: 1,
    alphaMult: 1,
    isBare: false
  };

  switch (season) {
    case 'spring':
      modifier.saturationMult = 0.7 + phase * 0.3;
      modifier.lightnessMult = 0.85 + phase * 0.15;
      if (dec.type === 'flower') {
        modifier.alphaMult = 0.4 + phase * 0.6;
      }
      break;

    case 'summer':
      modifier.saturationMult = 1.0;
      modifier.lightnessMult = 1.0;
      if (dec.type === 'flower') {
        modifier.alphaMult = 0.9 + phase * 0.1;
      }
      break;

    case 'autumn': {
      const autumnProgress = phase;
      modifier.hueShift = -30 * autumnProgress;
      modifier.saturationMult = 1.0 - autumnProgress * 0.3;
      modifier.lightnessMult = 0.9 - autumnProgress * 0.2;
      if (dec.type === 'tree') {
        modifier.alphaMult = 1.0 - autumnProgress * 0.4;
        modifier.isBare = autumnProgress > 0.7;
      } else if (dec.type === 'flower') {
        modifier.alphaMult = 0.7 - autumnProgress * 0.6;
      } else if (dec.type === 'grass') {
        modifier.alphaMult = 0.8 - autumnProgress * 0.5;
      }
      break;
    }

    case 'winter': {
      modifier.hueShift = -35;
      modifier.saturationMult = 0.3;
      modifier.lightnessMult = 0.7;
      if (dec.type === 'tree') {
        modifier.alphaMult = 0.6;
        modifier.isBare = true;
      } else if (dec.type === 'flower') {
        modifier.alphaMult = 0.1;
      } else if (dec.type === 'grass') {
        modifier.alphaMult = 0.3;
      }
      break;
    }
  }

  return modifier;
}

export function drawDecoration(renderer, ctx, dec, world) {
  const assetKey = getDecorationSpriteAsset(dec);

  if (assetKey && assetLoader) {
    const spriteInfo = assetLoader.spriteSheets?.get(assetKey);
    if (spriteInfo) {
      drawDecorationFromSprite(renderer, ctx, dec, spriteInfo, assetKey, world);
      return;
    }
  }

  drawDecorationFallback(renderer, ctx, dec, world);
}

export function drawDecorationFromSprite(renderer, ctx, dec, spriteInfo, assetKey, world) {
  const { frameWidth, frameHeight } = spriteInfo;
  const spriteIndex = dec.sprite || 0;

  const mod = getSeasonalDecorationModifier(dec, world);

  ctx.save();
  ctx.translate(dec.x, dec.y);

  const scale = (dec.size || 40) / frameHeight;
  // Mirror and rotate individual instances so a stand of the same sprite does
  // not read as a stamped tile.
  if (dec.flipX) ctx.scale(-scale, scale);
  else ctx.scale(scale, scale);
  if (dec.rotation) ctx.rotate(dec.rotation);

  // Ground cover is scenery, not subject. At a flat 0.85 the grass and flowers
  // carried more visual weight than the creatures standing on them, so a
  // player scanning the field found texture before they found life. Trees and
  // rocks stay heavier — they are the landmarks you navigate by.
  const isGroundCover = dec.type === 'grass' || dec.type === 'flower' || dec.type === 'rock';
  // Ground cover was faded to 0.46, which made a field of flowers read as a
  // faint smudge. Keep it a touch under full so life stays the subject, but
  // let the layer actually show.
  ctx.globalAlpha = (isGroundCover ? 0.9 : 0.95) * mod.alphaMult;

  // NOTE: this used to set ctx.filter (saturate/brightness/hue-rotate) before
  // every filtered sprite draw. In software rendering Chromium flushes that
  // filter as an offscreen pass per decoration, which stalled entire frames
  // for seconds. Only the seasonal hue shift is baked into the tint (stable
  // per hue, so the tint cache does not churn); saturation/brightness ride on
  // globalAlpha and the season overlays. Rocks keep a darker stone value.
  const tintHue = Math.round(((Number(dec.hue) || 0) + (mod.hueShift || 0)) / 8) * 8;
  const tintLightness = dec.type === 'rock' ? 60 : 66;
  const tintColor = `hsl(${tintHue}, 52%, ${tintLightness}%)`;

  const frame = assetLoader.getSpriteFrameSync(assetKey, spriteIndex, frameWidth, tintColor);
  if (frame) {
    const anchor = spriteInfo.anchor || { x: 0.5, y: 1 };
    const anchorX = Number.isFinite(Number(anchor.x)) ? Number(anchor.x) : 0.5;
    const anchorY = Number.isFinite(Number(anchor.y)) ? Number(anchor.y) : 1;
    // Soft contact shadow grounds the sprite on the floor at no per-frame cost
    // beyond one small gradient-free ellipse.
    if (dec.type !== 'grass') {
      ctx.save();
      ctx.globalAlpha *= 0.2;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(0, -frameHeight * 0.03, frameWidth * 0.3, frameHeight * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.drawImage(frame, -frameWidth * anchorX, -frameHeight * anchorY);
  } else {
    const requestKey = `${assetKey}|${frameWidth}|${tintColor}`;
    if (!pendingDecorationRequests.has(requestKey)) {
      pendingDecorationRequests.add(requestKey);
      assetLoader
        .requestSpriteFrames(assetKey, {
          size: frameWidth,
          color: tintColor
        })
        .catch(error => console.debug(`[Renderer] decoration sprite load failed: ${assetKey}`, error))
        .finally(() => pendingDecorationRequests.delete(requestKey));
    }
    ctx.restore();
    drawDecorationFallback(renderer, ctx, dec, world);
    return;
  }

  ctx.restore();
}

export function drawDecorationFallback(renderer, ctx, dec, world) {
  const mod = getSeasonalDecorationModifier(dec, world);

  ctx.save();
  ctx.translate(dec.x, dec.y);
  ctx.globalAlpha = (dec.type === 'grass' || dec.type === 'flower' ? 0.38 : 0.6) * mod.alphaMult;

  const size = dec.size || 30;

  const applyHsl = (hue, saturation, lightness) => {
    const h = (hue + mod.hueShift + 360) % 360;
    const s = clamp(saturation * mod.saturationMult, 0, 100);
    // Black world: fallback shapes are lifted so they read on the black field.
    const l = clamp(lightness * mod.lightnessMult * 1.35, 0, 100);
    return `hsl(${h}, ${s}%, ${l}%)`;
  };

  switch (dec.type) {
    case 'tree':
      if (mod.isBare) {
        ctx.fillStyle = applyHsl(25, 30, 20);
        ctx.fillRect(-size * 0.1, -size * 0.1, size * 0.2, size * 0.75);
        ctx.globalAlpha *= 0.5;
      } else {
        ctx.fillStyle = applyHsl(dec.hue, 35, 25);
        ctx.fillRect(-size * 0.1, -size * 0.1, size * 0.2, size * 0.75);
        ctx.fillStyle = applyHsl(dec.hue, 45, 32);
        ctx.beginPath();
        ctx.arc(0, -size * 0.35, size * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = applyHsl(dec.hue + 10, 40, 28);
        ctx.beginPath();
        ctx.arc(-size * 0.18, -size * 0.28, size * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(size * 0.15, -size * 0.32, size * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = applyHsl(dec.hue + 5, 50, 38);
        ctx.beginPath();
        ctx.arc(size * 0.05, -size * 0.48, size * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case 'rock':
      ctx.fillStyle = applyHsl(dec.hue, 12, 40);
      ctx.beginPath();
      ctx.moveTo(-size * 0.4, size * 0.2);
      ctx.lineTo(-size * 0.1, -size * 0.4);
      ctx.lineTo(size * 0.3, -size * 0.2);
      ctx.lineTo(size * 0.4, size * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = applyHsl(dec.hue, 10, 52);
      ctx.beginPath();
      ctx.moveTo(-size * 0.15, size * 0.08);
      ctx.lineTo(size * 0.05, -size * 0.2);
      ctx.lineTo(size * 0.28, size * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = applyHsl(dec.hue, 8, 60);
      ctx.beginPath();
      ctx.arc(-size * 0.1, -size * 0.15, size * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'flower': {
      ctx.strokeStyle = applyHsl(dec.hue, 45, 35);
      ctx.lineWidth = size * 0.07;
      ctx.beginPath();
      ctx.moveTo(0, size * 0.45);
      ctx.lineTo(0, -size * 0.05);
      ctx.stroke();
      const petalCount = 5 + (Math.floor(dec.hue) % 3);
      const petalSize = size * 0.2;
      const petalRadius = size * 0.28;
      for (let i = 0; i < petalCount; i++) {
        const angle = (i / petalCount) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(angle) * petalRadius;
        const py = -size * 0.1 + Math.sin(angle) * petalRadius;
        ctx.fillStyle = applyHsl(dec.hue, 70, 55);
        ctx.beginPath();
        ctx.ellipse(px, py, petalSize, petalSize * 0.6, angle, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = applyHsl(dec.hue + 40, 85, 65);
      ctx.beginPath();
      ctx.arc(0, -size * 0.1, size * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = applyHsl(dec.hue + 50, 90, 75);
      ctx.beginPath();
      ctx.arc(0, -size * 0.1, size * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'grass':
      ctx.strokeStyle = applyHsl(dec.hue, 50, 30);
      ctx.lineWidth = size * 0.07;
      for (let i = 0; i < 6; i++) {
        const offset = (i - 2.5) * size * 0.12;
        const lean = (i - 2.5) * 0.15;
        ctx.beginPath();
        ctx.moveTo(offset, size * 0.35);
        ctx.quadraticCurveTo(
          offset + lean * size * 0.2,
          -size * 0.05,
          offset + lean * size * 0.15 + Math.sin(i) * size * 0.05,
          -size * 0.45
        );
        ctx.stroke();
      }
      ctx.fillStyle = applyHsl(dec.hue + 20, 55, 25);
      ctx.beginPath();
      ctx.ellipse(0, size * 0.35, size * 0.15, size * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      break;

    default:
      ctx.fillStyle = applyHsl(dec.hue, 40, 40);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
  }

  ctx.restore();
}
