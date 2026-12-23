import { assetLoader } from './asset-loader.js';
import { colorCache } from './color-cache.js';
import { clamp } from './utils.js';

const SPRITE_SIZES = [32, 48, 64, 96, 128];
const pendingSpriteRequests = new Set();
const DEFAULT_SPRITE_ANCHOR = { x: 0.5, y: 0.5 };

function nearestSpriteSize(renderSize) {
  const target = Number(renderSize) || 64;
  let closest = SPRITE_SIZES[0];
  let closestDelta = Math.abs(closest - target);
  for (let i = 1; i < SPRITE_SIZES.length; i++) {
    const delta = Math.abs(SPRITE_SIZES[i] - target);
    if (delta < closestDelta) {
      closest = SPRITE_SIZES[i];
      closestDelta = delta;
    }
  }
  return closest;
}

function numericGene(value, fallback = 0) {
  if (value && typeof value === 'object') {
    const expressed = Number(value.expressed ?? value.value ?? value.mean);
    return Number.isFinite(expressed) ? expressed : fallback;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function quantizeHue(value) {
  const hue = numericGene(value, 0);
  return (((Math.round(hue / 24) * 24) % 360) + 360) % 360;
}

export function getCreatureAssetKey(creature = {}) {
  const genes = creature.genes || {};
  const creatureType = creature.traits?.creatureType || creature.creatureType || null;
  const aquaticAffinity = numericGene(creature.aquaticAffinity, numericGene(genes.aquatic, 0));
  const flying = numericGene(genes.flying, creatureType === 'flying' ? 1 : 0);
  const burrowing = numericGene(genes.burrowing, creatureType === 'burrowing' ? 1 : 0);
  const diet = numericGene(genes.diet, genes.predator ? 1 : 0);

  if (creature.ageStage === 'baby') return 'creature_baby';
  if (creature.ageStage === 'elder') return 'creature_elder';
  if (creatureType === 'flying' || flying > 0.6) return 'creature_flying';
  if (creatureType === 'burrowing' || burrowing > 0.6) return 'creature_burrowing';
  if (aquaticAffinity > 0.6) return 'creature_aquatic';
  if (creature.socialRank === 'alpha') return 'creature_alpha';
  if (diet > 0.7 || genes.predator) return 'creature_predator';
  if (diet > 0.3) return 'creature_omnivore';
  return 'creature_herbivore';
}

const CREATURE_CLIPS = {
  idle: { start: 0, count: 4, fps: 8, pingPong: true },
  walking: { start: 2, count: 6, fps: 12 },
  running: { start: 4, count: 6, fps: 16 },
  eating: { start: 7, count: 3, fps: 10 },
  sleeping: { start: 0, count: 3, fps: 4, pingPong: true }
};

export function prewarmCreatureSprites() {
  const keys = [
    'creature_herbivore',
    'creature_omnivore',
    'creature_predator',
    'creature_baby',
    'creature_elder',
    'creature_alpha',
    'creature_aquatic',
    'creature_flying',
    'creature_burrowing'
  ];
  const hues = [96, 48, 168, 24, 240];
  for (const key of keys) {
    requestSpriteFrames(key, 32, null);
    requestSpriteFrames(key, 48, null);
    for (const hue of hues) {
      const color = colorCache.cssHsl(hue, 85, 58);
      requestSpriteFrames(key, 32, color);
      requestSpriteFrames(key, 48, color);
    }
  }
}

export function getCreatureHue(creature = {}, clusterHue = null) {
  const genes = creature.genes || {};
  return quantizeHue(clusterHue ?? genes.hue ?? 0);
}

export function getCreatureSpriteColor(creature = {}, clusterHue = null) {
  const predator = Boolean(creature.genes?.predator) || getCreatureAssetKey(creature) === 'creature_predator';
  // Slightly brighter than the original 50/60: on the dark field the old tint
  // read as indistinct blobs at default zoom.
  return colorCache.cssHsl(getCreatureHue(creature, clusterHue), 85, predator ? 56 : 66);
}

export function getCreatureAnimationDetails(creature = {}) {
  const state = creature.animation?.state || creature.state || 'idle';
  const speedRatio = clamp(numericGene(creature.animation?.speedRatio, 0.5), 0.2, 2);
  let speedScale = 0.7;
  if (state === 'walking') speedScale = 0.9 + speedRatio * 0.7;
  else if (state === 'running') speedScale = 1.1 + speedRatio * 1.1;
  else if (state === 'eating') speedScale = 1.3;
  else if (state === 'sleeping') speedScale = 0.35;
  return { state, speedScale };
}

export function getCreatureRenderSize(creature = {}, { zoom = 1, isSelected = false, isPinned = false } = {}) {
  const energyRatio = clamp(numericGene(creature.energy, 40) / 40, 0.2, 1);
  const creatureSize = Math.max(1, numericGene(creature.size, 5));
  // Body size comes from genes and age. Energy used to scale the whole sprite
  // 0.2-1x, so a hungry creature shrank to a third of a fed one and the herd
  // looked randomly mismatched; now it is a subtle 85-100% cue.
  const radius = (0.85 + 0.15 * energyRatio) * (3 + creatureSize);
  // One size formula for every render path. The LOD path used x5 with a 24px
  // floor while the detailed path used x14 with a 16px floor, so a creature
  // grew ~2.8x when hovered/selected or when the camera crossed the LOD zoom.
  // x8 keeps adults readable at the 0.9 opening zoom without turning a herd
  // into an overlapping blob.
  const minimumScreenSize = isSelected || isPinned ? 38 : 32;
  return Math.max(radius * 11, minimumScreenSize / Math.max(0.01, numericGene(zoom, 1)));
}

function requestSpriteFrames(assetKey, size, color) {
  const requestKey = `${assetKey}|${size}|${color}`;
  if (pendingSpriteRequests.has(requestKey)) return;
  pendingSpriteRequests.add(requestKey);
  assetLoader
    .requestSpriteFrames(assetKey, { size, color })
    .catch(error => console.debug(`[CreaturePresentation] sprite load failed: ${assetKey}`, error))
    .finally(() => pendingSpriteRequests.delete(requestKey));
}

export function getCreatureSpriteFrame(
  creature = {},
  { worldTime = 0, renderSize = 64, clusterHue = null, spriteColor = null } = {}
) {
  if (typeof document === 'undefined') return null;
  const assetKey = getCreatureAssetKey(creature);
  const size = assetLoader.getNearestSpriteSize(nearestSpriteSize(renderSize));
  const color = spriteColor || getCreatureSpriteColor(creature, clusterHue);
  let sprite = assetLoader.getSpriteFramesSync(assetKey, { size, color });
  if (!sprite) {
    requestSpriteFrames(assetKey, size, color);
    sprite = assetLoader.getSpriteFramesSync(assetKey, { size, color: null });
    if (!sprite) {
      requestSpriteFrames(assetKey, size, null);
      return null;
    }
  }

  const { state, speedScale } = getCreatureAnimationDetails(creature);
  // Cache the clip-wrapped sprite on the cached sprite set instead of cloning
  // it for every creature every frame.
  if (!sprite.animations && !sprite._clipsWrapped) {
    sprite._clipsWrapped = {
      ...sprite,
      animations: CREATURE_CLIPS,
      defaultAnimation: 'idle',
      frameCount: sprite.frames?.length || 10
    };
  }
  const clipped = sprite.animations ? sprite : sprite._clipsWrapped;
  const frameIndex = assetLoader.getAnimationFrameIndex(clipped, state, worldTime, speedScale);
  return {
    assetKey,
    frame: sprite.frames[frameIndex] || sprite.frames[0] || null,
    anchor: sprite.anchor || DEFAULT_SPRITE_ANCHOR,
    size
  };
}

/**
 * Orient a right-facing side-view sprite toward `dir`. Rotating the art the
 * full 360 degrees laid creatures on their backs or stood them on their tails
 * whenever they headed left or up; instead mirror left/right and keep only a
 * gentle nose-up/nose-down tilt. Call with the origin at the creature.
 */
export function applySpriteFacing(ctx, dir) {
  const heading = Number.isFinite(dir) ? dir : 0;
  if (Math.cos(heading) < 0) ctx.scale(-1, 1);
  ctx.rotate(Math.sin(heading) * 0.3);
}

export function drawCreatureSprite(ctx, creature = {}, opts = {}) {
  const renderSize =
    opts.renderSize ??
    getCreatureRenderSize(creature, {
      zoom: opts.zoom,
      isSelected: opts.isSelected,
      isPinned: opts.isPinned
    });
  const sprite = getCreatureSpriteFrame(creature, {
    worldTime: opts.worldTime,
    renderSize,
    clusterHue: opts.clusterHue,
    spriteColor: opts.spriteColorOverride || null
  });
  if (!sprite?.frame) return false;

  const anchorX = Number.isFinite(Number(sprite.anchor?.x)) ? Number(sprite.anchor.x) : 0.5;
  const anchorY = Number.isFinite(Number(sprite.anchor?.y)) ? Number(sprite.anchor.y) : 0.5;
  const spriteZoom = Math.max(0.01, numericGene(opts.zoom, 1));
  const screenSize = renderSize * spriteZoom;
  ctx.save();
  ctx.translate(Number(creature.x) || 0, Number(creature.y) || 0);

  // Contact shadow and dark separation glow. The detailed draw path carries
  // these, but most creatures at play zoom render through this sprite path, so
  // without them a green herbivore disappears into green ground cover.
  if (screenSize >= 8) {
    ctx.save();
    ctx.globalAlpha *= 0.3;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, renderSize * 0.19, renderSize * 0.28, renderSize * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Perf: shadowBlur forces software rasterization per creature. Gate it like
  // the food glow path (golden/zoomed only) — contact ellipse above already
  // gives separation at play zoom.
  const detailedSprite = !!(opts.forceDetail || opts.isSelected || opts.isPinned);
  if (screenSize >= 24 || (detailedSprite && screenSize >= 12) || (spriteZoom >= 1.25 && screenSize >= 12)) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = Math.min(10, screenSize * 0.22);
  }

  // An outline glyph stays legible without color or motion: a pointed prow
  // for a hunter, a grazing leaf for a plant eater. Only foreground animals
  // get marks; distant swarms keep the cheap single-sprite path.
  if (screenSize >= 16 && (opts.isSelected || opts.isPinned || spriteZoom > 1.05)) {
    const hunter = creature.genes?.predator || creature.genes?.diet > 0.7;
    const x = -renderSize * 0.34,
      y = -renderSize * 0.34;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hunter ? '#ffcc9e' : '#e0f4ad';
    ctx.lineWidth = 1.2 / spriteZoom;
    ctx.beginPath();
    ctx.moveTo(x - 2, y + 2);
    ctx.lineTo(x + 1, y - 3);
    ctx.lineTo(x + 3, y + 2);
    if (!hunter) {
      ctx.quadraticCurveTo(x, y + 5, x - 2, y + 2);
    }
    ctx.stroke();
    ctx.restore();
  }
  applySpriteFacing(ctx, Number(creature.dir));
  ctx.drawImage(sprite.frame, -renderSize * anchorX, -renderSize * anchorY, renderSize, renderSize);
  ctx.restore();
  return true;
}
