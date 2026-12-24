/* =============================================================================
 * creature-render.js — Per-creature canvas drawing
 *
 * Performance optimizations (added 2026-Q2):
 *
 *   A. Color string cache (colorCache)
 *      The hot per-creature draw loop allocates many CSS color strings every
 *      frame (e.g. `hsl(${hue}, 80%, 55%)`). Each allocation is GC pressure.
 *      `colorCache` quantizes inputs to small buckets (hue 5°, sat 5%, light
 *      5%, alpha 1/8) and returns stable string references from a Map.
 *      Replaces ~12-15 of the hottest call sites: body fill, day/night auras,
 *      shadow rings, color-keyed body strokes, etc.
 *
 *   B. Skip alpha save/restore for fully-opaque creatures
 *      `renderer-creatures.js` now uses `if (alpha < 1)` to early-exit the
 *      ctx.save/globalAlpha/ctx.restore triplet for healthy creatures. The
 *      default globalAlpha is 1 so this is a no-op visually but skips the
 *      canvas state push/pop for the common case.
 *
 *   C. Batched trail rendering (drawBatchedTrails)
 *      Replaces per-segment beginPath/stroke (1000+ per frame at 100+ creatures
 *      × 10+ trail points) with a 2-pass approach: pass 1 collects segments
 *      into 3 color groups (lineage / selected / default), pass 2 strokes
 *      each group with one beginPath + N lineTo + one stroke. Per-segment
 *      lineWidth variation is preserved via per-bucket strokes within a group.
 *
 *   D. Pre-rendered glow canvases
 *      The night-glow and day-aura radial gradients are baked into offscreen
 *      canvases (`_nightGlowCanvas`, `_dayAuraCanvas`) once per creature when
 *      the cached color changes. The per-frame draw path then just calls
 *      `ctx.drawImage(canvas, ...)` instead of allocating a fresh gradient
 *      object + 2 addColorStop calls for every creature on every frame.
 *
 *   E. Memoized day-aura gradient (WeakMap)
 *      As a fallback to the pre-rendered canvas (e.g. before the first cache
 *      update completes), the inline `createRadialGradient` result is cached
 *      in a WeakMap keyed by (zoomBucket|hueBucket|dietBucket). Similar
 *      creatures share a single gradient object.
 *
 *  Debug: `window.__colorCache` exposes the singleton's hit/miss stats from
 *  the browser console. Hit rate > 0.9 is the goal once 100+ creatures are
 *  on screen.
 * ============================================================================*/

import { clamp } from './utils.js';
import { CreatureConfig } from './creature-config.js';
import { ECOSYSTEM_STATES } from './creature-ecosystem.js';
import { assetLoader } from './asset-loader.js';
import { getDebugFlags } from './debug-flags.js';
import { renderResolution } from './render-resolution.js';
import { colorCache } from './color-cache.js';
import {
  applySpriteFacing,
  getCreatureAssetKey,
  getCreatureRenderSize,
  getCreatureAnimationDetails
} from './creature-presentation.js';
import { MUTATION_BITS, STATUS_BITS } from './simulation-state.js';

import { getAgeStageIcon, getElderFadeAlpha } from './creature-age.js';
import { isReducedMotion } from './accessibility-prefs.js';

const { TAU } = CreatureConfig;
const SPRITE_CACHE_SIZES = [32, 48, 64, 96, 128];
const BASE_SPRITE_CACHE_SIZE = 64;

// OPTIMIZATION: Per-creature memoization of the day-time ambient glow's
// CanvasGradient object. createRadialGradient is expensive (allocation +
// 2 addColorStop calls). For similar-looking creatures (same zoom bucket,
// hue bucket, diet bucket) we can reuse the same gradient. WeakMap so
// creatures are not held in memory by this cache.
const _dayAuraGradientCache = new WeakMap();

// Scratch arrays for per-creature spatial queries. Without these, the calls
// below reuse SpatialGrid.tempResults — the very array the renderer iterates
// as its visible-creature list, which rewrote the list mid-frame and skipped
// or duplicated creatures.
const _fearQueryScratch = [];
const _packQueryScratch = [];

function quantizeHue(value, step = 24) {
  const hue = Number(value);
  if (!Number.isFinite(hue)) return 0;
  return (((Math.round(hue / step) * step) % 360) + 360) % 360;
}

function quantizeLightness(value, step = 5) {
  const lightness = Number(value);
  if (!Number.isFinite(lightness)) return 60;
  return Math.round(clamp(lightness, 20, 90) / step) * step;
}

// Phase 2: deterministic 0..1 hash for render FX. Replaces Math.random() in
// per-frame particle jitter so fire/electric FX are stable per (id, frame)
// instead of flickering nondeterministically every draw.
function seededRand(seed) {
  let h = (Number(seed) || 0) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Zoom floor for rare (multi-stop gradient / shadowBlur) FX. Below this the
// creature is a few pixels and gradients are invisible; selected/pinned
// creatures bypass via forceDetail. Matches the status-cue visibility floor.
const RARE_FX_MIN_ZOOM = 0.55;

export function isAlphaCreature(creature, world) {
  if (!creature || !world?.lineageTracker) return false;
  if (creature.parentId === null || creature.parentId === undefined) return true;
  const rootId = world.lineageTracker.getRoot(world, creature.id);
  return rootId === creature.id;
}

export function getBadges(creature) {
  if (!creature) return [];
  const badges = [];
  const g = creature.genes || {};
  const stats = creature.stats || {};

  badges.push(getAgeStageIcon(creature.ageStage));

  if (g._luckyMutation) badges.push('🍀 Lucky');

  if (Number.isFinite(g.speed) && g.speed >= 1.45) badges.push('Swift');
  if (Number.isFinite(g.sense) && g.sense >= 150) badges.push('Scout');
  if (Number.isFinite(g.metabolism) && g.metabolism <= 0.6) badges.push('Efficient');
  if (creature.ageStage === 'elder') badges.push('Elder');
  if (!g.predator && (stats.food ?? 0) >= 15) badges.push('Grazer');
  if (g.predator && (stats.kills ?? 0) >= 3) badges.push('Apex');
  if (Number.isFinite(creature.energy) && creature.energy >= 35) badges.push('Charged');
  if (creature.aquaticAffinity > 0.6) badges.push('Amphibious');
  if (creature.hasStatus && creature.hasStatus('disease')) badges.push('Sick');
  if (creature.hasStatus && creature.hasStatus('venom')) badges.push('Poisoned');
  // Worker snapshots do not expose statuses/rare mutations as objects; read the
  // packed presentation bits instead so worker creatures are not badge-less.
  if (!creature.hasStatus && creature.statusBits) {
    if (creature.statusBits & STATUS_BITS.DISEASE) badges.push('Sick');
    if (creature.statusBits & STATUS_BITS.VENOM) badges.push('Poisoned');
  }
  if (creature.funStats?.hardLandings >= 2) badges.push('😵 Crash Landed');
  if (creature.funStats?.propBounces >= 3) badges.push('🎯 Bounce Star');
  if (creature.funStats?.goofyFails >= 2) badges.push('🤹 Goofball');

  // Rare mutation badges
  const rareMutations = creature.rareMutations || creature.mutations || [];
  for (const mutation of rareMutations) {
    switch (mutation.name) {
      case 'Bioluminescence':
        badges.push('✨ Glow');
        break;
      case 'Regeneration':
        badges.push('💚 Heal');
        break;
      case 'Gigantism':
        badges.push('🦖 Giant');
        break;
      case 'Dwarfism':
        badges.push('🐹 Tiny');
        break;
      case 'Albinism':
        badges.push('⚪ Albino');
        break;
      case 'Melanism':
        badges.push('⬛ Dark');
        break;
      case 'Chameleon':
        badges.push('🌈 Hidden');
        break;
      case 'Venomous':
        badges.push('🐍 Venom');
        break;
      case 'Armored Shell':
        badges.push('🛡️ Armor');
        break;
      case 'Telepathy':
        badges.push('📡 Mind');
        break;
    }
  }

  if (!rareMutations.length && creature.mutationBits) {
    if (creature.mutationBits & MUTATION_BITS.BIOLUMINESCENT) badges.push('✨ Glow');
    if (creature.mutationBits & MUTATION_BITS.ALBINO) badges.push('⚪ Albino');
    else if (creature.mutationBits & MUTATION_BITS.MELANIC) badges.push('⬛ Dark');
  }
  return badges;
}

export function drawCreature(creature, ctx, opts = {}) {
  const {
    isSelected = false,
    isPinned = false,
    inLineage = false,
    showTrail = false,
    showVision = false,
    clusterHue = null
  } = opts;
  const damageFx = creature.damageFx ?? null;
  const g = creature.genes;

  // Enhanced trail rendering with gradient fade and creature-specific coloring
  // OPTIMIZATION: When the renderer is doing batched trails (skipTrail=true), skip
  // the per-creature path so the same trails aren't drawn twice. The batched
  // pass collects and strokes all trails across all creatures in 3 color groups.
  if (showTrail && !opts.skipTrail && creature.trail.length > 1) {
    ctx.save();

    const trail = creature.trail;
    const trailLen = trail.length;

    // Determine trail color based on creature traits and state
    let baseTrailColor;
    if (inLineage) {
      baseTrailColor = { r: 123, g: 198, b: 255 };
    } else if (isSelected || isPinned) {
      baseTrailColor = { r: 255, g: 240, b: 180 };
    } else if (g?.bioluminescent) {
      // Bioluminescent creatures leave glowing trails
      const glowHue = ((opts.worldTime || 0) * 20) % 360;
      const hsl = colorCache.cssHsl(glowHue, 100, 70);
      ctx.shadowColor = hsl;
      ctx.shadowBlur = 8;
      baseTrailColor = { r: 0, g: 255, b: 200 };
    } else if (g?.elementalAffinity) {
      // Elemental creatures leave elemental trails
      switch (g.elementalAffinity) {
        case 'fire':
          baseTrailColor = { r: 255, g: 150, b: 50 };
          break;
        case 'ice':
          baseTrailColor = { r: 200, g: 230, b: 255 };
          break;
        case 'electric':
          baseTrailColor = { r: 255, g: 255, b: 150 };
          break;
        case 'earth':
          baseTrailColor = { r: 139, g: 119, b: 101 };
          break;
        default:
          baseTrailColor = { r: 200, g: 210, b: 255 };
      }
    } else if (g?.predator) {
      baseTrailColor = { r: 255, g: 180, b: 180 };
    } else {
      baseTrailColor = { r: 180, g: 220, b: 180 };
    }

    // Draw trail with gradient opacity (fades from head to tail)
    const maxWidth = inLineage ? 2.5 : 1.8;

    for (let i = 1; i < trailLen; i++) {
      const pt = trail[i];
      const prevPt = trail[i - 1];
      const fadeRatio = i / trailLen;
      const alpha = fadeRatio * (inLineage ? 0.5 : 0.3);
      const lineWidth = fadeRatio * maxWidth;

      ctx.beginPath();
      ctx.moveTo(prevPt.x, prevPt.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.strokeStyle = colorCache.cssRgba(baseTrailColor.r, baseTrailColor.g, baseTrailColor.b, alpha);
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Trail head marker (current position dot)
    if (trailLen > 0) {
      const head = trail[trailLen - 1];
      ctx.beginPath();
      ctx.arc(head.x, head.y, 2, 0, TAU);
      ctx.fillStyle = colorCache.cssRgba(baseTrailColor.r, baseTrailColor.g, baseTrailColor.b, 0.6);
      ctx.fill();
    }

    ctx.restore();
  }

  if (showVision && (isSelected || isPinned)) {
    ctx.save();

    const senseRadius = creature.genes.sense;
    ctx.beginPath();
    ctx.arc(creature.x, creature.y, senseRadius, 0, TAU);
    const hasTarget = creature.target !== null;
    const senseColor = hasTarget
      ? creature.genes.predator
        ? 'rgba(255,100,100,0.08)'
        : 'rgba(100,255,100,0.08)'
      : 'rgba(200,200,255,0.05)';
    ctx.fillStyle = senseColor;
    ctx.fill();
    ctx.strokeStyle = hasTarget
      ? creature.genes.predator
        ? 'rgba(255,100,100,0.25)'
        : 'rgba(100,255,100,0.25)'
      : 'rgba(200,200,255,0.15)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    const halfFov = creature._halfFovRad;
    ctx.beginPath();
    ctx.moveTo(creature.x, creature.y);
    ctx.arc(creature.x, creature.y, senseRadius, creature.dir - halfFov, creature.dir + halfFov);
    ctx.closePath();
    ctx.fillStyle = hasTarget
      ? creature.genes.predator
        ? 'rgba(255,80,80,0.12)'
        : 'rgba(80,255,80,0.12)'
      : 'rgba(255,255,150,0.08)';
    ctx.fill();
    ctx.strokeStyle = hasTarget
      ? creature.genes.predator
        ? 'rgba(255,80,80,0.4)'
        : 'rgba(80,255,80,0.4)'
      : 'rgba(255,255,150,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (creature.target && creature.target.x !== undefined && creature.target.y !== undefined) {
      const targetDist = Math.sqrt((creature.target.x - creature.x) ** 2 + (creature.target.y - creature.y) ** 2);
      const lineLength = Math.min(targetDist, senseRadius * 0.8);
      const angle = Math.atan2(creature.target.y - creature.y, creature.target.x - creature.x);

      ctx.beginPath();
      ctx.moveTo(creature.x, creature.y);
      ctx.lineTo(creature.x + Math.cos(angle) * lineLength, creature.y + Math.sin(angle) * lineLength);
      ctx.strokeStyle =
        creature.target.creatureId !== undefined
          ? 'rgba(255,100,100,0.6)'
          : creature.target.isCorpse
            ? 'rgba(180,130,80,0.5)'
            : 'rgba(100,220,100,0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (targetDist <= senseRadius) {
        ctx.beginPath();
        ctx.arc(creature.target.x, creature.target.y, 3, 0, TAU);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
      }
    }

    ctx.restore();
  }

  ctx.save();
  ctx.translate(creature.x, creature.y);

  // Fear tremble: displace the whole body (the old block saved/restored around
  // an empty transform, so scared creatures never visibly shook).
  const fearAmount = creature.emotions?.fear ?? 0;
  if (fearAmount > 0.6 && !isSelected && !isPinned && !isReducedMotion()) {
    const trembleTime = opts.worldTime ?? creature._lastWorld?.t ?? 0;
    ctx.translate(Math.sin(trembleTime * 20) * 0.8, Math.sin(trembleTime * 31) * 0.35);
  }

  ctx.globalAlpha *= getElderFadeAlpha(creature.age);

  const spawnScale = creature.spawnScale ?? 1;
  if (spawnScale < 1) {
    ctx.scale(spawnScale, spawnScale);
    ctx.globalAlpha *= 0.4 + spawnScale * 0.6;
  }

  const shouldAnimate = isSelected || isPinned || (opts.zoom && opts.zoom > 0.8);
  if (shouldAnimate) {
    creature._applyAnimationTransform(ctx);
  }

  ctx.rotate(creature.dir);

  const energyRatio = clamp(creature.energy / 40, 0.2, 1.0);
  const r = energyRatio * (3 + creature.size);

  if (damageFx?.recentDamage > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, creature.size + 5, 0, TAU);
    ctx.strokeStyle = colorCache.cssRgba(255, 96, 96, clamp(damageFx.recentDamage / 2.6, 0.15, 0.55));
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const displayHue = clusterHue !== null ? clusterHue : g.hue;

  if (inLineage) {
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TAU);
    ctx.fillStyle = colorCache.cssHsla(displayHue, 100, 70, 0.18);
    ctx.fill();
  }

  // Day/night aware lighting
  const rareMutations = creature.rareMutations || creature.mutations || [];
  const mutationSet = creature._mutationSet || (creature._mutationSet = new Set(rareMutations.map(m => m.name)));
  const worldTime = opts.worldTime ?? creature._lastWorld?.t ?? 0;

  // Phase 2 gate for rare FX (multi-stop gradients / shadowBlur): render only
  // when zoomed in enough and quality is not 'low', unless forceDetail
  // (selected/pinned/hovered/grabbed). Defaults preserve current visuals for
  // callers that do not pass quality/forceDetail yet.
  const fxZoom = opts.zoom ?? 1;
  const fxQuality = opts.quality ?? 'high';
  const fxForceDetail = opts.forceDetail ?? (isSelected || isPinned);
  const allowRareFx = fxForceDetail || (fxQuality !== 'low' && fxZoom >= RARE_FX_MIN_ZOOM);
  const fxFrame = Math.floor(worldTime * 30);
  const fxSeedBase = Number(creature.id) | 0 || 0;

  const dayLight = opts.dayLight ?? 1;
  const isNight = dayLight < 0.4;
  const isDawnDusk = dayLight >= 0.4 && dayLight < 0.7;

  // Base lightness adjusted for time of day
  const baseLight = g.predator ? 45 : 60;
  const flash = damageFx ? damageFx.hitFlash : 0;
  const eco = creature.ecosystem;
  const stressTint = eco ? clamp(eco.stress / 100, 0, 1) : 0;
  const calmBoost = eco?.state === ECOSYSTEM_STATES.CALM ? 2 : 0;

  // Time of day affects creature visibility
  let dayNightAdjust = 0;
  if (isNight) {
    // Creatures glow slightly at night to remain visible
    dayNightAdjust = -10 + (1 - dayLight) * 15;
    // Bioluminescent creatures glow brighter at night
    const bioGlow = mutationSet.has('Bioluminescence');
    if (bioGlow) {
      dayNightAdjust += 20 * (1 - dayLight);
    }
  } else if (isDawnDusk) {
    // Slight dimming at dawn/dusk
    dayNightAdjust = -(1 - dayLight) * 5;
  }

  const lightness = Math.min(85, baseLight + flash * 90 - stressTint * 6 + calmBoost + dayNightAdjust);
  ctx.fillStyle = colorCache.cssHsl(displayHue, 85, lightness);

  // Night ambient glow for creatures (makes them visible in dark)
  if (isNight && !isSelected && !isPinned) {
    const isNocturnal = (g.nocturnal ?? 0.5) > 0.5;
    const nocturnalBonus = isNocturnal ? g.nocturnal * 1.5 : 0;
    const nightGlowIntensity = (1 - dayLight) * 0.15 + nocturnalBonus * 0.25;
    const glowRadius = isNocturnal ? r * (3 + nocturnalBonus) : r * 3;
    // OPTIMIZATION: prefer the pre-rendered glow canvas (created in
    // updateCachedCanvas). Falls back to the inline createRadialGradient
    // when the canvas is not yet available.
    if (creature._nightGlowCanvas) {
      const diameter = glowRadius * 2;
      ctx.drawImage(creature._nightGlowCanvas, -glowRadius, -glowRadius, diameter, diameter);
    } else {
      let nightGlowColor;
      if (rareMutations.some(m => m.name === 'Bioluminescence')) {
        nightGlowColor = colorCache.cssHsla(displayHue + 180, 100, 70, nightGlowIntensity * 2);
      } else if (g.elementalAffinity) {
        const elemColors = {
          fire: [30, 100, 50],
          ice: [200, 100, 85],
          electric: [60, 100, 70],
          earth: [30, 50, 40]
        };
        const elem = elemColors[g.elementalAffinity] || [60, 100, 70];
        nightGlowColor = colorCache.cssHsla(elem[0], elem[1], elem[2], nightGlowIntensity);
      } else if (isNocturnal) {
        nightGlowColor = colorCache.cssHsla(displayHue, 80, 75, nightGlowIntensity);
      } else {
        nightGlowColor = colorCache.cssHsla(displayHue, 60, 70, nightGlowIntensity);
      }
      const nightGlow = ctx.createRadialGradient(0, 0, r, 0, 0, glowRadius);
      nightGlow.addColorStop(0, nightGlowColor);
      nightGlow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      ctx.fillStyle = nightGlow;
      ctx.beginPath();
      ctx.arc(0, 0, glowRadius, 0, TAU);
      ctx.fill();
    }
    // Reset fill style for actual creature
    ctx.fillStyle = colorCache.cssHsl(displayHue, 85, lightness);
  } else {
    // Day-time ambient glow - subtle creature aura to help stand out against background
    const zoom = opts.zoom ?? 1;
    const isLowZoom = zoom < 1.2;
    if (isLowZoom && !isSelected && !isPinned) {
      const diet = g.diet ?? (g.predator ? 1.0 : 0.0);
      const auraRadius = r * (1.8 + (1.2 - zoom) * 0.5);
      // OPTIMIZATION: prefer the pre-rendered day-aura canvas.
      if (creature._dayAuraCanvas) {
        const diameter = auraRadius * 2;
        ctx.drawImage(creature._dayAuraCanvas, -auraRadius, -auraRadius, diameter, diameter);
      } else {
        // Fallback: inline gradient. Memoize per (zoomBucket|hueBucket|dietBucket)
        // so creatures with similar appearance share a single gradient object.
        let auraColor;
        if (diet > 0.7) {
          auraColor = colorCache.cssHsla(displayHue, 70, 55, 0.12);
        } else if (diet > 0.3) {
          auraColor = colorCache.cssHsla(displayHue, 65, 60, 0.1);
        } else {
          auraColor = colorCache.cssHsla(displayHue, 75, 55, 0.08);
        }
        // Quantize r and auraRadius for the cache key. The gradient is
        // geometric so re-using it at slightly different sizes still looks
        // identical (a few % drift is below perception threshold).
        const rBucket = Math.round(r * 4);
        const aBucket = Math.round(auraRadius * 4);
        const cacheKey = `${rBucket}|${aBucket}|${auraColor}`;
        let dayGlow = _dayAuraGradientCache.get(creature);
        if (!dayGlow || dayGlow._key !== cacheKey) {
          dayGlow = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, auraRadius);
          dayGlow.addColorStop(0, auraColor);
          dayGlow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
          dayGlow._key = cacheKey;
          _dayAuraGradientCache.set(creature, dayGlow);
        }
        ctx.fillStyle = dayGlow;
        ctx.beginPath();
        ctx.arc(0, 0, auraRadius, 0, TAU);
        ctx.fill();
      }
    }
  }

  // Personality-based visual effects
  if (creature.personality) {
    const zoom = opts.zoom ?? 1;
    const isLowZoom = zoom < 1.5;
    const aggression = creature.personality.aggression ?? 0.5;
    const boldness = creature.personality.boldness ?? 0.5;

    // Aggressive creatures have a subtle red tint ring
    if (aggression > 0.7 && isLowZoom && !isSelected && !isPinned) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.6, 0, TAU);
      ctx.strokeStyle = colorCache.cssRgba(255, 80, 60, (aggression - 0.7) * 0.25);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Bold creatures have a subtle confidence ring
    if (boldness > 0.65 && isLowZoom && !isSelected && !isPinned) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.4, 0, TAU);
      ctx.strokeStyle = colorCache.cssRgba(255, 220, 100, (boldness - 0.65) * 0.2);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Emotion-based visual effects
  if (creature.emotions) {
    const zoom = opts.zoom ?? 1;
    const isLowZoom = zoom < 1.5;
    const stress = creature.emotions.stress ?? 0;
    const fear = creature.emotions.fear ?? 0;
    const joy = creature.emotions.joy ?? 0;

    // Stressed creatures have a subtle purple/red tinge
    if (stress > 0.5 && isLowZoom && !isSelected && !isPinned && allowRareFx) {
      const stressGlow = ctx.createRadialGradient(0, 0, r, 0, 0, r * 2);
      stressGlow.addColorStop(0, `rgba(180, 80, 160, ${(stress - 0.5) * 0.12})`);
      stressGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = stressGlow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2, 0, TAU);
      ctx.fill();
    }

    // Scared creatures tremble — applied at the body transform above.

    // Very scared creatures emit fear wave ripples (emotion contagion visualization)
    if (fear > 0.7 && isLowZoom && !isSelected && !isPinned && allowRareFx) {
      const fearPhase = worldTime * 2.5;
      const contagionRadius = 80 + fear * 40;
      for (let i = 0; i < 3; i++) {
        const waveProgress = (fearPhase + i * 0.4) % 1;
        const waveRadius = r * (1 + waveProgress * 4);
        if (waveRadius > contagionRadius) break;
        const waveAlpha = ((1 - waveProgress) * 0.2 * (fear - 0.7)) / 0.3;
        ctx.beginPath();
        ctx.arc(0, 0, waveRadius, 0, TAU);
        ctx.strokeStyle = `rgba(160, 100, 180, ${waveAlpha})`;
        ctx.lineWidth = 1.5 - waveProgress;
        ctx.stroke();
      }

      // Note: fear contagion tinting lives in the throttled post-pass
      // (renderer-features-viz.js) to avoid O(n²) queries inside draw.
    }

    // Happy creatures have a subtle warm glow
    if (joy > 0.6 && isLowZoom && !isSelected && !isPinned && allowRareFx) {
      const joyGlow = ctx.createRadialGradient(0, 0, r, 0, 0, r * 1.8);
      joyGlow.addColorStop(0, `rgba(255, 220, 100, ${(joy - 0.6) * 0.1})`);
      joyGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = joyGlow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.8, 0, TAU);
      ctx.fill();
    }
  }

  const showTraitDetails =
    opts.showTraitVisualization !== false && (isSelected || isPinned || (opts.zoom && opts.zoom > 1.0));

  const assetType = getCreatureAssetKey(creature);

  const spriteHue = quantizeHue(displayHue);
  // Exclude the transient hit flash from the sprite tint. Including it made
  // combat rebuild the creature's sprite cache bucket-by-bucket for every
  // flash step; the damage ring at the top of this function still reads the
  // hit, and the flash overlay is separate.
  const spriteLightness = quantizeLightness(Math.min(85, baseLight - stressTint * 6 + calmBoost + dayNightAdjust));
  const colorStr = colorCache.cssHsl(spriteHue, 85, spriteLightness);

  if (assetLoader.isReady() && (creature._cachedColor !== colorStr || creature._cachedAssetType !== assetType)) {
    // OPTIMIZATION: Pass glow-rendering hints so updateCachedCanvas can
    // pre-render the radial-gradient glows as offscreen canvases.
    updateCachedCanvas(creature, assetType, colorStr, {
      displayHue,
      diet: g.diet ?? (g.predator ? 1.0 : 0.0),
      isNocturnal: (g.nocturnal ?? 0.5) > 0.5,
      hasBioGlow: mutationSet.has('Bioluminescence'),
      elemAffinity: g.elementalAffinity || null,
      nightGlowIntensity: Math.min(0.6, (1 - dayLight) * 0.15 + (g.nocturnal ?? 0.5) * 0.25 * 1.5)
    });
  }

  // Enhanced Bioluminescence glow effect with pulsing animation
  const bioGlow = mutationSet.has('Bioluminescence');
  if (bioGlow && allowRareFx) {
    const pulsePhase = worldTime * 3 + (creature.id % 100) * 0.1;
    const pulseIntensity = 0.5 + Math.sin(pulsePhase) * 0.3;
    const nightBoost = opts.dayLight !== undefined ? (1 - opts.dayLight) * 0.5 : 0;
    const totalIntensity = Math.min(1, pulseIntensity + nightBoost);
    const glowSize = r * (4 + Math.sin(pulsePhase * 0.5) * 0.5);
    const hueShift = (worldTime * 20) % 360;

    ctx.save();
    ctx.shadowColor = `hsl(${hueShift}, 100%, 60%)`;
    ctx.shadowBlur = 15 * totalIntensity;

    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, glowSize);
    glow.addColorStop(0, `hsla(${hueShift}, 100%, 70%, ${0.8 * totalIntensity})`);
    glow.addColorStop(0.2, `hsla(${hueShift + 30}, 100%, 60%, ${0.6 * totalIntensity})`);
    glow.addColorStop(0.4, `hsla(${hueShift + 60}, 80%, 50%, ${0.4 * totalIntensity})`);
    glow.addColorStop(0.6, `hsla(${hueShift + 90}, 60%, 40%, ${0.2 * totalIntensity})`);
    glow.addColorStop(0.8, `hsla(${hueShift + 120}, 40%, 30%, ${0.1 * totalIntensity})`);
    glow.addColorStop(1, `hsla(${hueShift}, 100%, 50%, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowSize, 0, TAU);
    ctx.fill();

    ctx.shadowBlur = 0;

    for (let i = 0; i < 4; i++) {
      const sparklePhase = pulsePhase * 1.5 + i * 1.5;
      const sparkleIntensity = Math.max(0, Math.sin(sparklePhase));
      if (sparkleIntensity > 0.3) {
        const angle = (i / 4) * TAU + worldTime * 0.5;
        const dist = r * (1.5 + Math.sin(sparklePhase) * 0.5);
        const sx = Math.cos(angle) * dist;
        const sy = Math.sin(angle) * dist;
        const ss = r * 0.15 * sparkleIntensity;

        ctx.beginPath();
        ctx.arc(sx, sy, ss, 0, TAU);
        ctx.fillStyle = `hsla(${hueShift + 60}, 100%, 90%, ${sparkleIntensity * 0.8})`;
        ctx.fill();
      }
    }

    ctx.beginPath();
    ctx.arc(0, 0, r * 2, 0, TAU);
    ctx.strokeStyle = `hsla(${hueShift}, 100%, 80%, ${0.5 * totalIntensity})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, TAU);
    ctx.strokeStyle = `hsla(${hueShift + 30}, 100%, 85%, ${0.3 * totalIntensity})`;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  // Chameleon camouflage shimmer effect
  const chameleonMut = mutationSet.has('Chameleon');
  if (chameleonMut && creature.camouflageActive && allowRareFx) {
    const shimmerPhase = worldTime * 8;
    const shimmerCount = 3;
    for (let i = 0; i < shimmerCount; i++) {
      const angle = shimmerPhase + (i / shimmerCount) * TAU;
      const shimmerX = Math.cos(angle) * r * 0.8;
      const shimmerY = Math.sin(angle) * r * 0.8;
      const shimmerSize = r * 0.3 * (0.5 + Math.sin(shimmerPhase * 2 + i) * 0.5);
      ctx.beginPath();
      ctx.arc(shimmerX, shimmerY, shimmerSize, 0, TAU);
      ctx.fillStyle = `hsla(${displayHue + 40}, 30%, 60%, 0.3)`;
      ctx.fill();
    }
    // Camouflage aura
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.8, 0, TAU);
    ctx.strokeStyle = `hsla(${displayHue}, 20%, 40%, 0.2)`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Regeneration healing particle effect
  const regenMut = mutationSet.has('Regeneration');
  if (regenMut && creature.health < creature.maxHealth && allowRareFx) {
    const healPhase = worldTime * 4;
    const particleCount = 3;
    for (let i = 0; i < particleCount; i++) {
      const angle = healPhase + (i / particleCount) * TAU;
      const dist = r * (1 + (healPhase % 1) * 0.5);
      const px = Math.cos(angle) * dist;
      const py = Math.sin(angle) * dist - r;
      const pSize = 2 + Math.sin(healPhase + i) * 1;
      const life = 1 - (healPhase % 1);
      ctx.beginPath();
      ctx.arc(px, py, pSize, 0, TAU);
      ctx.fillStyle = `rgba(100, 255, 150, ${life * 0.7})`;
      ctx.fill();
    }
    // Green health ring when regenerating
    const healthRatio = creature.health / creature.maxHealth;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * healthRatio);
    ctx.strokeStyle = 'rgba(100, 255, 150, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Armored shell plates visual
  const armorMut = mutationSet.has('Armored Shell');
  if (armorMut && allowRareFx) {
    const armorStrength = g.armorStrength || 0.5;
    ctx.save();
    ctx.rotate(-creature.dir);
    // Shell plate pattern
    ctx.strokeStyle = `hsla(${displayHue}, 20%, 30%, ${0.6 * armorStrength})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const plateAngle = (i / 5) * Math.PI - Math.PI * 0.5;
      const plateX = Math.cos(plateAngle) * r * 0.7;
      const plateY = Math.sin(plateAngle) * r * 0.7;
      ctx.beginPath();
      ctx.arc(plateX, plateY, r * 0.35, 0, TAU);
      ctx.stroke();
    }
    // Shoulder plates
    ctx.beginPath();
    ctx.ellipse(-r * 0.5, 0, r * 0.4, r * 0.25, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r * 0.3, 0, r * 0.3, r * 0.2, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // Elemental affinity auras
  if (g.elementalAffinity && allowRareFx) {
    const elemPhase = worldTime * 2;
    switch (g.elementalAffinity) {
      case 'fire':
        {
          const fireSize = r * 2.5;
          const fireGlow = ctx.createRadialGradient(0, 0, r, 0, 0, fireSize);
          const flicker = 0.7 + Math.sin(elemPhase * 8) * 0.15 + Math.sin(elemPhase * 13) * 0.1;
          fireGlow.addColorStop(0, `rgba(255, 100, 0, ${0.4 * flicker})`);
          fireGlow.addColorStop(0.4, `rgba(255, 50, 0, ${0.25 * flicker})`);
          fireGlow.addColorStop(1, 'rgba(255, 0, 0, 0)');
          ctx.fillStyle = fireGlow;
          ctx.beginPath();
          ctx.arc(0, 0, fireSize, 0, TAU);
          ctx.fill();
          // Flame particles with glow
          ctx.save();
          ctx.shadowColor = 'rgba(255, 150, 0, 0.8)';
          ctx.shadowBlur = 8;
          for (let i = 0; i < 5; i++) {
            const fAngle = elemPhase + (i / 5) * TAU;
            const fDist = r * 1.5 + Math.sin(elemPhase * 5 + i) * r * 0.5;
            const fx = Math.cos(fAngle) * fDist;
            const fy = Math.sin(fAngle) * fDist;
            // Deterministic per (creature id, frame, particle) — no Math.random in render.
            const fSeed = (fxSeedBase * 31 + fxFrame * 101 + i * 17) | 0;
            ctx.beginPath();
            ctx.arc(fx, fy, 2 + seededRand(fSeed) * 0.5, 0, TAU);
            ctx.fillStyle = `rgba(255, ${150 + seededRand(fSeed ^ 0x9e37) * 100}, 0, 0.7)`;
            ctx.fill();
          }
          ctx.restore();
        }
        break;
      case 'ice':
        {
          const iceSize = r * 2;
          const iceGlow = ctx.createRadialGradient(0, 0, r, 0, 0, iceSize);
          iceGlow.addColorStop(0, 'rgba(200, 230, 255, 0.4)');
          iceGlow.addColorStop(0.5, 'rgba(150, 200, 255, 0.2)');
          iceGlow.addColorStop(1, 'rgba(100, 180, 255, 0)');
          ctx.fillStyle = iceGlow;
          ctx.beginPath();
          ctx.arc(0, 0, iceSize, 0, TAU);
          ctx.fill();
          // Ice crystal rays with glow
          ctx.save();
          ctx.shadowColor = 'rgba(200, 240, 255, 0.9)';
          ctx.shadowBlur = 6;
          ctx.strokeStyle = 'rgba(200, 240, 255, 0.6)';
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 6; i++) {
            const iceAngle = (i / 6) * TAU + elemPhase * 0.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(iceAngle) * r, Math.sin(iceAngle) * r);
            ctx.lineTo(Math.cos(iceAngle) * r * 2, Math.sin(iceAngle) * r * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
        break;
      case 'electric':
        {
          const boltPhase = elemPhase * 10;
          // Electric bolts with glow
          ctx.save();
          ctx.shadowColor = 'rgba(255, 255, 150, 0.9)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = `rgba(255, 255, 100, ${0.6 + Math.sin(boltPhase) * 0.3})`;
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 3; i++) {
            const eAngle = (i / 3) * TAU + boltPhase;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            let ex = 0,
              ey = 0;
            for (let j = 0; j < 4; j++) {
              // Deterministic per (creature id, frame, bolt, segment) — no Math.random in render.
              const eSeed = (fxSeedBase * 31 + fxFrame * 101 + i * 17 + j * 7) | 0;
              ex += Math.cos(eAngle + (seededRand(eSeed) - 0.5) * 0.5) * r * 0.5;
              ey += Math.sin(eAngle + (seededRand(eSeed ^ 0x51f3) - 0.5) * 0.5) * r * 0.5;
              ctx.lineTo(ex, ey);
            }
            ctx.stroke();
          }
          ctx.restore();
          // Electric aura
          const elecGlow = ctx.createRadialGradient(0, 0, r, 0, 0, r * 2);
          elecGlow.addColorStop(0, 'rgba(255, 255, 150, 0.3)');
          elecGlow.addColorStop(1, 'rgba(255, 255, 100, 0)');
          ctx.fillStyle = elecGlow;
          ctx.beginPath();
          ctx.arc(0, 0, r * 2, 0, TAU);
          ctx.fill();
        }
        break;
      case 'earth':
        {
          const earthGlow = ctx.createRadialGradient(0, 0, r, 0, 0, r * 1.8);
          earthGlow.addColorStop(0, 'rgba(139, 119, 101, 0.4)');
          earthGlow.addColorStop(1, 'rgba(101, 67, 33, 0)');
          ctx.fillStyle = earthGlow;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.8, 0, TAU);
          ctx.fill();
          // Rock fragments orbiting
          ctx.fillStyle = 'hsla(30, 20%, 40%, 0.6)';
          for (let i = 0; i < 4; i++) {
            const rockAngle = elemPhase + (i / 4) * TAU;
            const rockDist = r * 1.4 + Math.sin(elemPhase * 2 + i) * r * 0.2;
            ctx.beginPath();
            ctx.arc(
              Math.cos(rockAngle) * rockDist,
              Math.sin(rockAngle) * rockDist,
              3 + Math.sin(elemPhase + i) * 1.5,
              0,
              TAU
            );
            ctx.fill();
          }
        }
        break;
    }
  }

  // Telepathy brain wave rings
  const telepathyMut = mutationSet.has('Telepathy');
  if (telepathyMut && allowRareFx) {
    const telepathyPhase = worldTime * 3;
    for (let i = 0; i < 3; i++) {
      const waveProgress = (telepathyPhase + i * 0.33) % 1;
      const waveRadius = r * (1 + waveProgress * 3);
      const waveAlpha = (1 - waveProgress) * 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, waveRadius, 0, TAU);
      ctx.strokeStyle = `rgba(180, 100, 255, ${waveAlpha})`;
      ctx.lineWidth = 1.5 - waveProgress;
      ctx.stroke();
    }
  }

  // Venomous poison drip effect
  const venomMut = mutationSet.has('Venomous');
  if (venomMut && allowRareFx) {
    const venomPhase = worldTime * 2;
    // Dripping poison drops
    for (let i = 0; i < 2; i++) {
      const dripProgress = (venomPhase + i * 0.5) % 1;
      const dripY = r * 0.5 + dripProgress * r * 1.5;
      const dripX = Math.sin(venomPhase * 3 + i) * r * 0.3;
      ctx.beginPath();
      ctx.arc(dripX, dripY, 1.5 * (1 - dripProgress * 0.5), 0, TAU);
      ctx.fillStyle = `rgba(100, 200, 0, ${0.7 * (1 - dripProgress)})`;
      ctx.fill();
    }
    // Venomous aura
    const venomGlow = ctx.createRadialGradient(0, 0, r, 0, 0, r * 1.5);
    venomGlow.addColorStop(0, 'rgba(150, 200, 50, 0.2)');
    venomGlow.addColorStop(1, 'rgba(100, 150, 0, 0)');
    ctx.fillStyle = venomGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, TAU);
    ctx.fill();
  }

  // Gigantism power aura with massive ripple rings
  const gigantismMut = mutationSet.has('Gigantism');
  if (gigantismMut && allowRareFx) {
    const gigPhase = worldTime * 2;
    const gigStrength = g.size ? Math.min(2, g.size / 6) : 1.5;
    // Power ripples expanding outward
    for (let i = 0; i < 3; i++) {
      const waveProgress = (gigPhase + i * 0.4) % 1;
      const waveRadius = r * (1.5 + waveProgress * 4 * gigStrength);
      const waveAlpha = (1 - waveProgress) * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, waveRadius, 0, TAU);
      ctx.strokeStyle = `rgba(255, 150, 50, ${waveAlpha})`;
      ctx.lineWidth = 2 - waveProgress;
      ctx.stroke();
    }
    // Power aura glow
    const gigGlow = ctx.createRadialGradient(0, 0, r, 0, 0, r * 2.5 * gigStrength);
    gigGlow.addColorStop(0, 'rgba(255, 100, 50, 0.15)');
    gigGlow.addColorStop(0.5, 'rgba(255, 50, 0, 0.08)');
    gigGlow.addColorStop(1, 'rgba(200, 50, 0, 0)');
    ctx.fillStyle = gigGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.5 * gigStrength, 0, TAU);
    ctx.fill();
    // Power particles
    for (let i = 0; i < 4; i++) {
      const pAngle = gigPhase * 1.5 + (i / 4) * TAU;
      const pDist = r * (2 + Math.sin(gigPhase * 3 + i) * 0.5);
      ctx.beginPath();
      ctx.arc(Math.cos(pAngle) * pDist, Math.sin(pAngle) * pDist, 2, 0, TAU);
      ctx.fillStyle = `rgba(255, 200, 100, ${0.5 + Math.sin(gigPhase + i) * 0.3})`;
      ctx.fill();
    }
  }

  // Dwarfism cute sparkle effect with heart particles
  const dwarfismMut = mutationSet.has('Dwarfism');
  if (dwarfismMut && allowRareFx) {
    const dwarfPhase = worldTime * 4;
    // Soft pink/purple cute aura
    const dwarfGlow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
    dwarfGlow.addColorStop(0, 'rgba(255, 200, 220, 0.3)');
    dwarfGlow.addColorStop(0.5, 'rgba(255, 150, 200, 0.15)');
    dwarfGlow.addColorStop(1, 'rgba(255, 100, 150, 0)');
    ctx.fillStyle = dwarfGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2, 0, TAU);
    ctx.fill();
    // Sparkle stars
    for (let i = 0; i < 3; i++) {
      const sparkleAngle = dwarfPhase + (i / 3) * TAU;
      const sparkleDist = r * (1.2 + Math.sin(dwarfPhase * 2 + i) * 0.3);
      const sx = Math.cos(sparkleAngle) * sparkleDist;
      const sy = Math.sin(sparkleAngle) * sparkleDist;
      const sparkleSize = r * 0.15 * (0.5 + Math.sin(dwarfPhase * 3 + i * 2) * 0.5);
      ctx.beginPath();
      ctx.arc(sx, sy, sparkleSize, 0, TAU);
      ctx.fillStyle = `rgba(255, 220, 240, ${0.6 + Math.sin(dwarfPhase + i) * 0.3})`;
      ctx.fill();
    }
    // Mini heart particles (using small circles to approximate)
    for (let i = 0; i < 2; i++) {
      const heartPhase = dwarfPhase * 0.7 + i * Math.PI;
      const heartDist = r * (1.5 + (heartPhase % TAU) * 0.1);
      const hx = Math.cos(heartPhase) * heartDist;
      const hy = Math.sin(heartPhase) * heartDist - r * 0.5;
      const heartSize = r * 0.1;
      ctx.beginPath();
      ctx.arc(hx - heartSize * 0.3, hy, heartSize * 0.5, 0, TAU);
      ctx.arc(hx + heartSize * 0.3, hy, heartSize * 0.5, 0, TAU);
      ctx.fillStyle = `rgba(255, 150, 180, ${0.5 - (heartPhase % TAU) * 0.05})`;
      ctx.fill();
    }
  }

  // Albinism UV damage sparks and pale glow
  const albinismMut = mutationSet.has('Albinism');
  if (albinismMut && allowRareFx) {
    const albinoPhase = worldTime * 3;
    // Pale UV-sensitive glow
    const albinoGlow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
    albinoGlow.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
    albinoGlow.addColorStop(0.6, 'rgba(200, 220, 255, 0.1)');
    albinoGlow.addColorStop(1, 'rgba(150, 180, 255, 0)');
    ctx.fillStyle = albinoGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2, 0, TAU);
    ctx.fill();
    // UV damage sparks (more frequent during day)
    const uvIntensity = opts.dayLight !== undefined ? opts.dayLight : 0.5;
    if (uvIntensity > 0.3) {
      for (let i = 0; i < 3; i++) {
        const sparkPhase = albinoPhase + (i / 3) * TAU;
        const sparkDist = r * (1.3 + Math.sin(sparkPhase * 2) * 0.3);
        const sparkAngle = Math.sin(sparkPhase * 1.5 + i) * Math.PI;
        const sx = Math.cos(sparkAngle) * sparkDist;
        const sy = Math.sin(sparkAngle) * sparkDist;
        const sparkSize = r * 0.08 * uvIntensity;
        ctx.beginPath();
        ctx.arc(sx, sy, sparkSize, 0, TAU);
        ctx.fillStyle = `rgba(255, 255, 200, ${0.7 * uvIntensity * Math.max(0, Math.sin(sparkPhase))})`;
        ctx.fill();
      }
    }
    // Pale outline ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.4, 0, TAU);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.2 + Math.sin(albinoPhase) * 0.1})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Melanism night vision eye glow
  const melanismMut = mutationSet.has('Melanism');
  if (melanismMut && allowRareFx) {
    const melanoPhase = worldTime * 2;
    // Dark aura with subtle purple/blue night vision tint
    const melanoGlow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
    melanoGlow.addColorStop(0, 'rgba(30, 20, 50, 0.4)');
    melanoGlow.addColorStop(0.5, 'rgba(20, 10, 40, 0.2)');
    melanoGlow.addColorStop(1, 'rgba(10, 5, 30, 0)');
    ctx.fillStyle = melanoGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2, 0, TAU);
    ctx.fill();
    // Night vision eye glow effect
    const nightGlowIntensity = 0.5 + Math.sin(melanoPhase) * 0.2;
    ctx.save();
    ctx.shadowColor = 'rgba(100, 200, 255, 0.8)';
    ctx.shadowBlur = 8 * nightGlowIntensity;
    ctx.beginPath();
    ctx.arc(r * 0.3, -r * 0.2, r * 0.2, 0, TAU);
    ctx.fillStyle = `rgba(100, 200, 255, ${0.4 * nightGlowIntensity})`;
    ctx.fill();
    ctx.restore();
    // Dark energy wisps
    for (let i = 0; i < 2; i++) {
      const wispAngle = melanoPhase + i * Math.PI;
      const wispDist = r * (1.5 + Math.sin(melanoPhase * 0.5 + i) * 0.3);
      ctx.beginPath();
      ctx.arc(Math.cos(wispAngle) * wispDist, Math.sin(wispAngle) * wispDist, r * 0.1, 0, TAU);
      ctx.fillStyle = `rgba(50, 30, 80, ${0.3 + Math.sin(melanoPhase + i * 2) * 0.2})`;
      ctx.fill();
    }
  }

  // Longevity golden age rings
  const longevityMut = mutationSet.has('Longevity');
  if (longevityMut && allowRareFx) {
    const longevPhase = worldTime;
    // Golden aura
    const longevGlow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.5);
    longevGlow.addColorStop(0, 'rgba(255, 215, 100, 0.2)');
    longevGlow.addColorStop(0.5, 'rgba(255, 200, 50, 0.1)');
    longevGlow.addColorStop(1, 'rgba(255, 180, 0, 0)');
    ctx.fillStyle = longevGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.5, 0, TAU);
    ctx.fill();
    // Age indicator rings
    for (let i = 0; i < 3; i++) {
      const ringProgress = (longevPhase * 0.3 + i * 0.33) % 1;
      const ringRadius = r * (1.2 + ringProgress * 2);
      const ringAlpha = (1 - ringProgress) * 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, ringRadius, 0, TAU);
      ctx.strokeStyle = `rgba(255, 215, 100, ${ringAlpha})`;
      ctx.lineWidth = 1.5 - ringProgress;
      ctx.stroke();
    }
    // Golden sparkle particles
    for (let i = 0; i < 4; i++) {
      const sparkleAngle = longevPhase * 0.8 + (i / 4) * TAU;
      const sparkleDist = r * (1.8 + Math.sin(longevPhase * 2 + i) * 0.4);
      ctx.beginPath();
      ctx.arc(Math.cos(sparkleAngle) * sparkleDist, Math.sin(sparkleAngle) * sparkleDist, r * 0.08, 0, TAU);
      ctx.fillStyle = `rgba(255, 235, 150, ${0.5 + Math.sin(longevPhase + i) * 0.3})`;
      ctx.fill();
    }
  }

  // Accelerated Aging rapid decay effect
  const accelAgingMut = mutationSet.has('Accelerated Aging');
  if (accelAgingMut && allowRareFx) {
    const accelPhase = worldTime * 8;
    // Rapid ticking rings
    for (let i = 0; i < 4; i++) {
      const tickProgress = (accelPhase + i * 0.25) % 1;
      const tickRadius = r * (1 + tickProgress * 2);
      const tickAlpha = (1 - tickProgress) * 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, tickRadius, 0, TAU);
      ctx.strokeStyle = `rgba(200, 150, 100, ${tickAlpha})`;
      ctx.lineWidth = 2 - tickProgress * 1.5;
      ctx.stroke();
    }
    // Time urgency particles
    for (let i = 0; i < 6; i++) {
      const particleAngle = accelPhase * 2 + (i / 6) * TAU;
      const particleDist = r * (1.3 + Math.sin(accelPhase * 4 + i) * 0.3);
      ctx.beginPath();
      ctx.arc(Math.cos(particleAngle) * particleDist, Math.sin(particleAngle) * particleDist, r * 0.06, 0, TAU);
      ctx.fillStyle = `rgba(200, 150, 100, ${0.6 + Math.sin(accelPhase + i * 1.5) * 0.3})`;
      ctx.fill();
    }
    // Decay aura
    const decayGlow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.8);
    decayGlow.addColorStop(0, 'rgba(180, 120, 80, 0.2)');
    decayGlow.addColorStop(1, 'rgba(150, 100, 60, 0)');
    ctx.fillStyle = decayGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.8, 0, TAU);
    ctx.fill();
  }

  // Super Senses radar wave effect
  const superSensesMut = mutationSet.has('Super Senses');
  if (superSensesMut && allowRareFx) {
    const sensePhase = worldTime * 4;
    const senseRange = g.sense ? Math.min(3, g.sense / 100) : 1.8;
    // Radar sweep
    for (let i = 0; i < 2; i++) {
      const radarProgress = (sensePhase + i * 0.5) % 1;
      const radarRadius = r * (1 + radarProgress * 3 * senseRange);
      const radarAlpha = (1 - radarProgress) * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, radarRadius, 0, TAU);
      ctx.strokeStyle = `rgba(255, 255, 100, ${radarAlpha})`;
      ctx.lineWidth = 1.5 - radarProgress;
      ctx.stroke();
    }
    // Detection sweep line
    const sweepAngle = sensePhase * TAU;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sweepAngle) * r * 4 * senseRange, Math.sin(sweepAngle) * r * 4 * senseRange);
    ctx.strokeStyle = `rgba(255, 255, 100, ${0.3 + Math.sin(sensePhase * 2) * 0.2})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    // Sensory particles
    for (let i = 0; i < 5; i++) {
      const pAngle = (i / 5) * TAU + sensePhase * 0.3;
      const pDist = r * (1.5 + Math.sin(sensePhase * 2 + i) * 0.5);
      ctx.beginPath();
      ctx.arc(Math.cos(pAngle) * pDist, Math.sin(pAngle) * pDist, r * 0.08, 0, TAU);
      ctx.fillStyle = `rgba(255, 255, 150, ${0.4 + Math.sin(sensePhase + i) * 0.3})`;
      ctx.fill();
    }
  }

  // Photosynthesis sun energy absorption
  const photosynMut = mutationSet.has('Photosynthesis');
  if (photosynMut && !g.predator && allowRareFx) {
    const photoPhase = worldTime * 2;
    const photoIntensity = opts.dayLight !== undefined ? opts.dayLight : 0.5;
    if (photoIntensity > 0.4) {
      // Sun energy absorption glow
      const photoGlow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2);
      photoGlow.addColorStop(0, `rgba(100, 255, 100, ${0.3 * photoIntensity})`);
      photoGlow.addColorStop(0.5, `rgba(150, 255, 50, ${0.15 * photoIntensity})`);
      photoGlow.addColorStop(1, 'rgba(100, 200, 0, 0)');
      ctx.fillStyle = photoGlow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2, 0, TAU);
      ctx.fill();
      // Energy absorption particles from above
      for (let i = 0; i < 4; i++) {
        const pPhase = photoPhase + (i / 4) * TAU;
        const pProgress = (pPhase % TAU) / TAU;
        const px = Math.sin(pPhase * 0.7 + i) * r * 0.8;
        const py = -r * (1 + pProgress * 2);
        const pSize = r * 0.1 * (1 - pProgress * 0.5);
        ctx.beginPath();
        ctx.arc(px, py, pSize, 0, TAU);
        ctx.fillStyle = `rgba(200, 255, 100, ${(0.8 - pProgress * 0.6) * photoIntensity})`;
        ctx.fill();
      }
      // Chlorophyll sparkles
      for (let i = 0; i < 3; i++) {
        const sparkleAngle = photoPhase * 0.5 + (i / 3) * TAU;
        const sparkleDist = r * (1.2 + Math.sin(photoPhase * 1.5 + i) * 0.3);
        ctx.beginPath();
        ctx.arc(Math.cos(sparkleAngle) * sparkleDist, Math.sin(sparkleAngle) * sparkleDist, r * 0.1, 0, TAU);
        ctx.fillStyle = `rgba(150, 255, 100, ${0.5 + Math.sin(photoPhase + i * 2) * 0.3})`;
        ctx.fill();
      }
    }
  }

  // Chimera hybrid trait markers
  const chimeraMut = mutationSet.has('Chimera');
  if (chimeraMut && allowRareFx) {
    const chimPhase = worldTime * 2;
    const hybridTraits = g.hybridTraits || {};
    // Multi-colored chaotic aura
    const chimGlow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.2);
    chimGlow.addColorStop(0, 'rgba(200, 100, 255, 0.25)');
    chimGlow.addColorStop(0.4, 'rgba(100, 200, 255, 0.15)');
    chimGlow.addColorStop(0.7, 'rgba(255, 150, 100, 0.1)');
    chimGlow.addColorStop(1, 'rgba(100, 255, 150, 0)');
    ctx.fillStyle = chimGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.2, 0, TAU);
    ctx.fill();
    // Trait indicator particles
    const traitCount =
      [hybridTraits.hasWings, hybridTraits.hasTail, hybridTraits.hasHorns, hybridTraits.multipleEyes].filter(Boolean)
        .length || 2;
    const traitColors = [
      'rgba(255, 200, 100, ',
      'rgba(100, 200, 255, ',
      'rgba(255, 150, 200, ',
      'rgba(200, 100, 255, '
    ];
    for (let i = 0; i < Math.max(2, traitCount); i++) {
      const tAngle = chimPhase + (i / traitCount) * TAU;
      const tDist = r * (1.6 + Math.sin(chimPhase * 1.5 + i) * 0.4);
      const colorIdx = i % traitColors.length;
      ctx.beginPath();
      ctx.arc(Math.cos(tAngle) * tDist, Math.sin(tAngle) * tDist, r * 0.12, 0, TAU);
      ctx.fillStyle = `${traitColors[colorIdx]}${0.5 + Math.sin(chimPhase + i) * 0.3})`;
      ctx.fill();
    }
    // Chaotic swirl lines
    ctx.save();
    ctx.rotate(chimPhase * 0.3);
    for (let i = 0; i < 3; i++) {
      const swirlAngle = (i / 3) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(swirlAngle) * r, Math.sin(swirlAngle) * r);
      ctx.quadraticCurveTo(
        Math.cos(swirlAngle + 0.5) * r * 1.5,
        Math.sin(swirlAngle + 0.5) * r * 1.5,
        Math.cos(swirlAngle + 1) * r * 2,
        Math.sin(swirlAngle + 1) * r * 2
      );
      ctx.strokeStyle = `rgba(200, 150, 255, ${0.2 + Math.sin(chimPhase * 2 + i) * 0.15})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  const isEating = creature.animation?.state === 'eating';
  let eatScale = 1;
  if (isEating && !opts.motion) {
    const eatPhase = (worldTime - (creature.animation.lastEat || 0)) * 8;
    eatScale = 1 + Math.sin(eatPhase) * 0.15;
  }

  const zoom = Math.max(0.01, opts.zoom || 1);
  // One shared render-size formula (see getCreatureRenderSize) so the detailed
  // path and the sprite/LOD path draw a creature at the same scale.
  const renderSize = getCreatureRenderSize(creature, { zoom, isSelected, isPinned }) * eatScale;
  // The cache bucket has to be chosen in *device* pixels. Passing world units
  // picked a 32px sprite for a creature covering 60 device pixels, so the
  // sheet was upscaled even when a sharp 64px frame was available.
  const spriteFrame = getCachedSpriteFrame(
    creature,
    worldTime,
    renderSize * zoom * renderResolution.getScale(),
    opts.motion
  );
  if (spriteFrame) {
    // Contact shadow. The sprite sheets carry their own soft drop shadow, but
    // it is far too light to separate a creature from dark ground cover — a
    // green herbivore standing in grass simply disappeared. A hard elliptical
    // shadow under the body reads at every zoom and against every biome, and
    // grounds the creature instead of leaving it floating.
    ctx.save();
    // Drawn after ctx.rotate(creature.dir); undo it so the shadow stays on the
    // ground below the creature instead of orbiting it as it turns.
    ctx.rotate(-creature.dir);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, renderSize * 0.19, renderSize * 0.28, renderSize * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A dark outer glow separates the silhouette from ground of a similar
    // value — without it a green herbivore standing on green cover reads as
    // texture, while a red predator on the same ground reads instantly. The
    // blur is only worth its cost once the creature is big enough to have a
    // silhouette at all.
    if (renderSize * zoom >= 12) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = Math.min(10, renderSize * zoom * 0.22);
    }
    // Side-view art: swap the full heading rotation for a mirror + tilt.
    ctx.save();
    ctx.rotate(-creature.dir);
    applySpriteFacing(ctx, creature.dir, opts.motion);
    ctx.drawImage(
      spriteFrame,
      -renderSize * (opts.motion?.anchorX ?? 0.5),
      -renderSize * (opts.motion?.anchorY ?? 0.5),
      renderSize,
      renderSize
    );
    ctx.restore();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  } else if (creature._cachedCanvas) {
    ctx.drawImage(creature._cachedCanvas, -renderSize / 2, -renderSize / 2, renderSize, renderSize);
  } else {
    ctx.save();
    ctx.scale(eatScale, 2 - eatScale);
    const bodyScale = 0.8 + (2 - g.metabolism) * 0.3;
    ctx.scale(1, bodyScale);
    const procSize = r * 1.2;
    ctx.beginPath();
    ctx.moveTo(procSize, 0);
    ctx.lineTo(-procSize * 0.7, procSize * 0.6);
    ctx.lineTo(-procSize * 0.7, -procSize * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (isEating) {
      ctx.save();
      const mouthPhase = (worldTime - (creature.animation.lastEat || 0)) * 12;
      const mouthOpen = Math.abs(Math.sin(mouthPhase)) * 2;
      ctx.beginPath();
      ctx.arc(6, 0, mouthOpen, 0, TAU);
      ctx.fillStyle = 'rgba(100, 200, 100, 0.6)';
      ctx.fill();
      ctx.restore();
    }

    const debugFlags = getDebugFlags();
    if (debugFlags.spawnDebug) {
      ctx.save();
      ctx.font = '9px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      const label = creature.id ? `id:${creature.id}` : 'spawn';
      ctx.fillText(label, -r, -r - 6);
      ctx.restore();
    }
  }

  const isHunting = g.predator && creature.target?.creatureId !== undefined;
  if (isHunting) {
    ctx.save();
    const huntPulse = (worldTime * 6) % TAU;
    ctx.strokeStyle = `rgba(255, 80, 80, ${0.3 + Math.sin(huntPulse) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.8, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (creature.personality?.isPackHunting && g.predator) {
    const zoom = opts.zoom ?? 1;
    // Perf: the pack query is O(n) per predator per frame. Only the
    // inspected subject needs link lines; others keep the aura-free body.
    const packDetail = !!(opts.forceDetail || isSelected || isPinned);
    if (zoom > 0.6 && packDetail && allowRareFx) {
      ctx.save();
      const packPulse = (worldTime * 4) % TAU;
      const cosDir = Math.cos(-creature.dir);
      const sinDir = Math.sin(-creature.dir);
      ctx.rotate(-creature.dir);

      if (opts.world?.creatureManager) {
        const packMembers = opts.world.creatureManager
          .queryCreaturesFast(creature.x, creature.y, 150, _packQueryScratch)
          .filter(
            c =>
              c !== creature &&
              c.alive &&
              c.genes.predator &&
              c.genes.packInstinct > 0.5 &&
              Math.abs((c.genes.hue || 0) - (g.hue || 0)) < 0.2
          );

        if (packMembers.length > 0) {
          ctx.strokeStyle = `rgba(255, 120, 80, ${0.25 + Math.sin(packPulse) * 0.15})`;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);

          for (const member of packMembers) {
            const dx = member.x - creature.x;
            const dy = member.y - creature.y;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(dx * cosDir - dy * sinDir, dx * sinDir + dy * cosDir);
            ctx.stroke();
          }

          ctx.setLineDash([]);

          const relPositions = packMembers.map(m => {
            const dx = m.x - creature.x;
            const dy = m.y - creature.y;
            return { rx: dx * cosDir - dy * sinDir, ry: dx * sinDir + dy * cosDir };
          });
          const packCenterLocalX = relPositions.reduce((s, p) => s + p.rx, 0) / (packMembers.length + 1);
          const packCenterLocalY = relPositions.reduce((s, p) => s + p.ry, 0) / (packMembers.length + 1);
          const auraRadius = r * (2 + packMembers.length * 0.5);
          const packAura = ctx.createRadialGradient(
            packCenterLocalX,
            packCenterLocalY,
            r * 0.5,
            packCenterLocalX,
            packCenterLocalY,
            auraRadius
          );
          packAura.addColorStop(0, `rgba(255, 80, 40, ${0.12 + Math.sin(packPulse) * 0.05})`);
          packAura.addColorStop(0.5, `rgba(200, 60, 30, ${0.06 + Math.sin(packPulse) * 0.03})`);
          packAura.addColorStop(1, 'rgba(150, 30, 20, 0)');
          ctx.fillStyle = packAura;
          ctx.beginPath();
          ctx.arc(packCenterLocalX, packCenterLocalY, auraRadius, 0, TAU);
          ctx.fill();

          const prey =
            creature.target?.creatureId !== undefined
              ? opts.world.getAnyCreatureById?.(creature.target.creatureId)
              : null;
          if (prey && prey.alive) {
            const targetX = prey.x + (prey.vx || 0) * 5 - creature.x;
            const targetY = prey.y + (prey.vy || 0) * 5 - creature.y;
            const localTargetX = targetX * cosDir - targetY * sinDir;
            const localTargetY = targetX * sinDir + targetY * cosDir;
            ctx.strokeStyle = `rgba(255, 200, 150, ${0.3 + Math.sin(packPulse * 1.5) * 0.15})`;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(localTargetX, localTargetY);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = `rgba(255, 200, 150, ${0.5 + Math.sin(packPulse) * 0.2})`;
            ctx.beginPath();
            ctx.arc(localTargetX, localTargetY, 3, 0, TAU);
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }
  }

  ctx.strokeStyle = colorCache.cssHsla(displayHue, 90, 80, 0.65 + flash * 0.4);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();

  if (showTraitDetails) {
    drawTraits(creature, ctx, g, displayHue, r);
  }

  if (isAlphaCreature(creature, opts.world)) {
    const crownPhase = worldTime * 2;
    const crownY = -r - 5;

    ctx.save();
    ctx.shadowColor = 'rgba(255, 215, 50, 0.8)';
    ctx.shadowBlur = 6;

    ctx.fillStyle = `rgba(255, 215, 50, ${0.85 + Math.sin(crownPhase) * 0.15})`;
    ctx.beginPath();
    ctx.moveTo(-5, crownY + 3);
    ctx.lineTo(-5, crownY - 1);
    ctx.lineTo(-2.5, crownY - 3);
    ctx.lineTo(0, crownY - 1);
    ctx.lineTo(2.5, crownY - 3);
    ctx.lineTo(5, crownY - 1);
    ctx.lineTo(5, crownY + 3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Phase 2: the alpha crown above is a cheap gameplay signal and always
    // draws; only the multi-stop aura gradient is gated like other rare FX.
    if (allowRareFx) {
      const alphaAura = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 2);
      alphaAura.addColorStop(0, 'rgba(255, 215, 50, 0.12)');
      alphaAura.addColorStop(0.5, 'rgba(255, 200, 50, 0.06)');
      alphaAura.addColorStop(1, 'rgba(255, 180, 0, 0)');
      ctx.fillStyle = alphaAura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2, 0, TAU);
      ctx.fill();
    }
  }

  if (isPinned) {
    ctx.strokeStyle = 'rgba(140,200,255,0.9)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(0, 0, renderSize * 0.5 + 3, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (isSelected) {
    ctx.strokeStyle = 'rgba(255,255,220,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, renderSize * 0.5 + 5.5, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();

  if (creature.maxHealth > 0) {
    const hpRatio = clamp(creature.health / creature.maxHealth, 0, 1);
    const barWidth = clamp(renderSize * 0.42, 12, 44);
    const barHeight = 2;
    const x = creature.x - barWidth / 2;
    const y = creature.y - renderSize * 0.55 - 6;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, y, barWidth, barHeight);
    ctx.fillStyle = creature.genes.predator ? 'rgba(255,120,120,0.85)' : 'rgba(120,255,160,0.85)';
    ctx.fillRect(x, y, barWidth * hpRatio, barHeight);
  }

  if (opts.showBehaviorState !== false && (isSelected || isPinned || (opts.zoom && opts.zoom > 0.8))) {
    drawBehaviorState(creature, ctx);
  }
}

/**
 * Trail color for a creature. Mirrors the inline logic in drawCreature's
 * trail block.
 * @param {object} creature
 * @param {object} opts - Render options (inLineage, isSelected, isPinned, worldTime)
 * @returns {{ r: number, g: number, b: number, shadow: { color: string, blur: number } | null }}
 */
function _getTrailColor(creature, opts) {
  const g = creature.genes;
  if (opts.inLineage) {
    return { r: 123, g: 198, b: 255, shadow: null };
  }
  if (opts.isSelected || opts.isPinned) {
    return { r: 255, g: 240, b: 180, shadow: null };
  }
  if (g?.bioluminescent) {
    const glowHue = ((opts.worldTime || 0) * 20) % 360;
    return {
      r: 0,
      g: 255,
      b: 200,
      shadow: { color: colorCache.cssHsl(glowHue, 100, 70), blur: 8 }
    };
  }
  if (g?.elementalAffinity) {
    switch (g.elementalAffinity) {
      case 'fire':
        return { r: 255, g: 150, b: 50, shadow: null };
      case 'ice':
        return { r: 200, g: 230, b: 255, shadow: null };
      case 'electric':
        return { r: 255, g: 255, b: 150, shadow: null };
      case 'earth':
        return { r: 139, g: 119, b: 101, shadow: null };
      default:
        return { r: 200, g: 210, b: 255, shadow: null };
    }
  }
  if (g?.predator) {
    return { r: 255, g: 180, b: 180, shadow: null };
  }
  return { r: 180, g: 220, b: 180, shadow: null };
}

/**
 * Batched trail rendering. Pass 1 collects per-color-group segments into a
 * small map; pass 2 strokes each group with a single beginPath/stroke. This
 * collapses 1000+ per-segment beginPath/stroke calls into 3 path strokes.
 *
 * Color groups: 'lineage' | 'selected' | 'default'
 *
 * Per-creature alpha fades along the trail are preserved by splitting each
 * creature's trail into a small number of stroke batches keyed by the
 * quantized alpha bucket — typically 1-3 batches per creature.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<object>} creatures - The list of creatures to consider
 * @param {object} opts - { inLineage?: Set, isSelected?: boolean (per-creature, not used here),
 *                            selectedId, pinnedId, worldTime, lineageSet }
 * @returns {{ groups: number, segments: number, creatures: number }}
 */
export function drawBatchedTrails(ctx, creatures, opts = {}) {
  if (!creatures || creatures.length === 0) {
    return { groups: 0, segments: 0, creatures: 0 };
  }
  const selectedId = opts.selectedId;
  const pinnedId = opts.pinnedId;
  const lineageSet = opts.lineageSet;
  const worldTime = opts.worldTime || 0;

  // Group key → { color: {r,g,b}, shadow, maxWidth, segments: [{x1,y1,x2,y2,alpha}] }
  const groups = new Map();

  let totalSegments = 0;
  let creaturesWithTrails = 0;

  // Pass 1: collect
  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    const trail = c?.trail;
    if (!trail || trail.length < 2) continue;
    creaturesWithTrails++;

    const inLineage = lineageSet ? lineageSet.has(c.id) : false;
    const isSelectedOrPinned = c.id === selectedId || c.id === pinnedId;
    let groupKey;
    if (inLineage) groupKey = 'lineage';
    else if (isSelectedOrPinned) groupKey = 'selected';
    else groupKey = 'default';

    const color = _getTrailColor(c, {
      inLineage,
      isSelected: c.id === selectedId,
      isPinned: c.id === pinnedId,
      worldTime
    });
    const maxWidth = inLineage ? 2.5 : 1.8;

    let group = groups.get(groupKey);
    if (!group) {
      group = { color, maxWidth, segments: [] };
      groups.set(groupKey, group);
    }

    const trailLen = trail.length;
    for (let j = 1; j < trailLen; j++) {
      const pt = trail[j];
      const prevPt = trail[j - 1];
      const fadeRatio = j / trailLen;
      const alpha = fadeRatio * (inLineage ? 0.5 : 0.3);
      // Use fade ratio as lineWidth within the group's maxWidth.
      group.segments.push({
        x1: prevPt.x,
        y1: prevPt.y,
        x2: pt.x,
        y2: pt.y,
        alpha,
        lineWidth: fadeRatio * maxWidth
      });
      totalSegments++;
    }
  }

  if (groups.size === 0) {
    return { groups: 0, segments: totalSegments, creatures: creaturesWithTrails };
  }

  // Pass 2: stroke each group. To handle per-segment lineWidth we stroke
  // each segment individually inside a single save/restore. This is still
  // cheaper than the original code because:
  //   - colorCache dedupes the strokeStyle string per (r,g,b,alpha) bucket
  //   - lineWidth and strokeStyle are set once per *alpha bucket* and
  //     many segments in the same bucket reuse them
  //   - the bioluminescent shadow is applied only once per group
  ctx.save();
  ctx.lineCap = 'round';

  for (const group of groups.values()) {
    if (group.segments.length === 0) continue;
    if (group.color.shadow) {
      ctx.shadowColor = group.color.shadow.color;
      ctx.shadowBlur = group.color.shadow.blur;
    } else {
      ctx.shadowBlur = 0;
    }
    // Bucket segments by quantized lineWidth+alpha to reduce state changes.
    // Each bucket is drawn in one beginPath/many lineTo/one stroke.
    const buckets = new Map();
    for (let k = 0; k < group.segments.length; k++) {
      const seg = group.segments[k];
      // Quantize to reduce bucket churn while keeping visual fidelity.
      const lwBucket = (Math.round(seg.lineWidth * 4) / 4).toFixed(2);
      const alphaBucket = (Math.round(seg.alpha * 16) / 16).toFixed(3);
      const bKey = `${lwBucket}|${alphaBucket}`;
      let bucket = buckets.get(bKey);
      if (!bucket) {
        bucket = { lineWidth: seg.lineWidth, alpha: seg.alpha, segs: [] };
        buckets.set(bKey, bucket);
      }
      bucket.segs.push(seg);
    }

    for (const bucket of buckets.values()) {
      ctx.lineWidth = bucket.lineWidth;
      ctx.strokeStyle = colorCache.cssRgba(group.color.r, group.color.g, group.color.b, bucket.alpha);
      ctx.beginPath();
      for (let m = 0; m < bucket.segs.length; m++) {
        const s = bucket.segs[m];
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();
    }
  }

  ctx.restore();

  return { groups: groups.size, segments: totalSegments, creatures: creaturesWithTrails };
}

export function getCachedSpriteFrame(creature, worldTime = 0, renderSize = 64, motion = null) {
  const spriteSets = creature._cachedSpriteSets;
  if (!spriteSets || Object.keys(spriteSets).length === 0) {
    return null;
  }

  let chosenSize = BASE_SPRITE_CACHE_SIZE;
  for (let i = 0; i < SPRITE_CACHE_SIZES.length; i++) {
    if (SPRITE_CACHE_SIZES[i] >= renderSize) {
      chosenSize = SPRITE_CACHE_SIZES[i];
      break;
    }
    if (i === SPRITE_CACHE_SIZES.length - 1) {
      chosenSize = SPRITE_CACHE_SIZES[i];
    }
  }

  let spriteSet = spriteSets[chosenSize];
  if (!spriteSet || !spriteSet.frames || spriteSet.frames.length === 0) {
    if (creature._cachedAssetType && creature._cachedColor && !spriteSets[`pending-${chosenSize}`]) {
      const expectedAssetType = creature._cachedAssetType;
      const expectedColor = creature._cachedColor;
      spriteSets[`pending-${chosenSize}`] = true;
      assetLoader
        .requestSpriteFrames(expectedAssetType, { color: expectedColor, size: chosenSize })
        .then(nextSet => {
          if (
            creature._cachedColor === expectedColor &&
            creature._cachedAssetType === expectedAssetType &&
            nextSet?.frames?.length
          ) {
            creature._cachedSpriteSets[chosenSize] = nextSet;
          }
        })
        .catch(error => {
          console.debug(`Failed to prepare sprite frames for ${expectedAssetType} at size ${chosenSize}:`, error);
        })
        .finally(() => {
          if (creature._cachedSpriteSets === spriteSets) {
            delete creature._cachedSpriteSets[`pending-${chosenSize}`];
          }
        });
    }
    spriteSet = spriteSets[BASE_SPRITE_CACHE_SIZE];
  }
  if (!spriteSet || !spriteSet.frames || spriteSet.frames.length === 0) {
    const firstKey = Object.keys(spriteSets)[0];
    spriteSet = firstKey ? spriteSets[firstKey] : null;
  }
  if (!spriteSet || !spriteSet.frames || spriteSet.frames.length === 0) {
    return null;
  }

  const { state, speedScale } = getCreatureAnimationDetails(creature);
  if (motion) {
    motion.anchorX = spriteSet.anchor?.x ?? 0.5;
    motion.anchorY = spriteSet.anchor?.y ?? 0.5;
  }
  const frameIndex =
    motion?.frameFor(spriteSet) ?? assetLoader.getAnimationFrameIndex(spriteSet, state, worldTime, speedScale);
  return spriteSet.frames[frameIndex] || spriteSet.frames[0] || null;
}

export function updateCachedCanvas(creature, assetType, colorStr, glowOpts = null) {
  creature._cachedColor = colorStr;
  creature._cachedAssetType = assetType;
  creature._cachedSpriteSets = {};

  // OPTIMIZATION: Pre-render the radial gradient glows as offscreen canvases
  // so the per-frame draw loop can just drawImage() them instead of allocating
  // a new createRadialGradient object for every creature on every frame.
  // The pre-rendered canvas is a fixed size; the draw call scales it to the
  // actual glow radius at render time. Cache is rebuilt whenever the color
  // key changes (i.e. in this function).
  _prerenderCreatureGlows(creature, glowOpts);

  assetLoader
    .requestSpriteFrames(assetType, { color: colorStr, size: BASE_SPRITE_CACHE_SIZE })
    .then(spriteSet => {
      if (creature._cachedColor === colorStr && creature._cachedAssetType === assetType) {
        creature._cachedSpriteSets[BASE_SPRITE_CACHE_SIZE] = spriteSet;
        creature._cachedCanvas = spriteSet?.frames?.[0] || null;
      }
    })
    .catch(error => {
      console.debug(`Failed to prepare sprite frames for ${assetType} at size ${BASE_SPRITE_CACHE_SIZE}:`, error);
    });
}

/**
 * Pre-renders the night-glow and day-aura radial gradients as offscreen
 * canvases. Falls back silently (leaves _nightGlowCanvas / _dayAuraCanvas
 * unset) if document/canvas is unavailable (e.g. in workers).
 *
 * @param {object} creature
 * @param {object | null} glowOpts - { displayHue, diet, isNocturnal, hasBioGlow, elemAffinity, bioluminescent, nightGlowIntensity }
 * @returns {void}
 */
function _prerenderCreatureGlows(creature, glowOpts) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return;
  }
  if (!glowOpts) {
    // Without gene data we can't pre-render. Leave the canvases unset so
    // the draw path falls back to the inline createRadialGradient.
    creature._nightGlowCanvas = null;
    creature._dayAuraCanvas = null;
    return;
  }
  const { displayHue, diet, isNocturnal, hasBioGlow, elemAffinity, nightGlowIntensity = 0.2 } = glowOpts;

  // ----- Night glow -----
  try {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const gctx = canvas.getContext('2d');
    if (!gctx) {
      creature._nightGlowCanvas = null;
    } else {
      let nightColor;
      if (hasBioGlow) {
        nightColor = colorCache.cssHsla(displayHue + 180, 100, 70, Math.min(0.6, nightGlowIntensity * 2));
      } else if (elemAffinity) {
        const elemColors = {
          fire: [30, 100, 50],
          ice: [200, 100, 85],
          electric: [60, 100, 70],
          earth: [30, 50, 40]
        };
        const e = elemColors[elemAffinity] || [60, 100, 70];
        nightColor = colorCache.cssHsla(e[0], e[1], e[2], nightGlowIntensity);
      } else if (isNocturnal) {
        nightColor = colorCache.cssHsla(displayHue, 80, 75, nightGlowIntensity);
      } else {
        nightColor = colorCache.cssHsla(displayHue, 60, 70, nightGlowIntensity);
      }
      const grad = gctx.createRadialGradient(size / 2, size / 2, size * 0.25, size / 2, size / 2, size / 2);
      grad.addColorStop(0, nightColor);
      grad.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, size, size);
      creature._nightGlowCanvas = canvas;
    }
  } catch {
    creature._nightGlowCanvas = null;
  }

  // ----- Day aura -----
  try {
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const gctx = canvas.getContext('2d');
    if (!gctx) {
      creature._dayAuraCanvas = null;
    } else {
      let auraColor;
      const d = diet ?? 0;
      if (d > 0.7) {
        auraColor = colorCache.cssHsla(displayHue, 70, 55, 0.12);
      } else if (d > 0.3) {
        auraColor = colorCache.cssHsla(displayHue, 65, 60, 0.1);
      } else {
        auraColor = colorCache.cssHsla(displayHue, 75, 55, 0.08);
      }
      const grad = gctx.createRadialGradient(size * 0.4, size * 0.4, size * 0.2, size / 2, size / 2, size / 2);
      grad.addColorStop(0, auraColor);
      grad.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, size, size);
      creature._dayAuraCanvas = canvas;
    }
  } catch {
    creature._dayAuraCanvas = null;
  }
}

export function drawBehaviorState(creature, ctx) {
  let stateIcon = null;
  let stateColor = 'rgba(255,255,255,0.8)';

  if (creature.target) {
    if (creature.target.creatureId !== undefined) {
      stateIcon = '🎯';
      stateColor = 'rgba(255,80,80,0.9)';
    } else if (creature.target.isCorpse) {
      stateIcon = '🦴';
      stateColor = 'rgba(180,130,80,0.9)';
    } else if (creature.target.mate) {
      stateIcon = '💞';
      stateColor = 'rgba(255,120,180,0.9)';
    } else if (creature.target.restZone) {
      stateIcon = '🛏️';
      stateColor = 'rgba(120,180,255,0.9)';
    } else if (creature.target.food) {
      stateIcon = '🌿';
      stateColor = 'rgba(120,220,120,0.9)';
    } else if (creature.target.family) {
      stateIcon = '❤️';
      stateColor = 'rgba(255,150,200,0.9)';
    } else if (creature.target.pheromone) {
      stateIcon = '👃';
      stateColor = 'rgba(200,180,255,0.9)';
    }
  }

  if (creature.hasStatus && creature.hasStatus('adrenaline')) {
    stateIcon = '⚡';
    stateColor = 'rgba(255,220,80,0.9)';
  } else if (creature.emotions && creature.emotions.fear > 0.6) {
    stateIcon = '😰';
    stateColor = 'rgba(255,200,100,0.9)';
  } else if (creature.hasStatus && creature.hasStatus('disease')) {
    stateIcon = '🤢';
    stateColor = 'rgba(100,220,100,0.9)';
  } else if (creature.lifecycle && creature.lifecycle.playTimer > 0) {
    stateIcon = '🎮';
    stateColor = 'rgba(255,255,150,0.9)';
  } else if (creature.animation && creature.animation.state === 'eating') {
    stateIcon = '😋';
    stateColor = 'rgba(255,200,100,0.9)';
  } else if (creature.animation && creature.animation.state === 'sleeping') {
    stateIcon = '💤';
    stateColor = 'rgba(150,150,220,0.9)';
  }

  if (!stateIcon && creature.mood?.icon) {
    stateIcon = creature.mood.icon;
    stateColor = 'rgba(255,220,220,0.9)';
  }

  if (!stateIcon && creature.ageStage === 'baby') {
    stateIcon = '🐣';
  } else if (!stateIcon && creature.ageStage === 'elder') {
    stateIcon = '👴';
  }

  if (stateIcon) {
    ctx.save();
    ctx.font = '8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = stateColor;
    ctx.fillText(stateIcon, creature.x, creature.y - creature.size - 10);
    ctx.restore();
  }
}

export function drawTraits(creature, ctx, g, hue, r) {
  const eyeSize = clamp((Number.isFinite(g.sense) ? g.sense : 100) / 100, 0.6, 1.5);
  const look = creature._getLookOffset();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(2, -1.5, eyeSize, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(2 + look.x, -1.5 + look.y, eyeSize * 0.5, 0, TAU);
  ctx.fill();

  const spineStrength = g.spines ?? 0;
  if (spineStrength > 0.2) {
    ctx.strokeStyle = `hsl(${hue}, 70%, 40%)`;
    ctx.lineWidth = 1.5;
    const spikeCount = Math.floor(spineStrength * 6) + 2;
    for (let i = 0; i < spikeCount; i++) {
      const angle = (i / spikeCount) * TAU;
      const spikeLength = 2 + spineStrength * 3;
      const x1 = Math.cos(angle + Math.PI * 0.5) * r;
      const y1 = Math.sin(angle + Math.PI * 0.5) * r;
      const x2 = Math.cos(angle + Math.PI * 0.5) * (r + spikeLength);
      const y2 = Math.sin(angle + Math.PI * 0.5) * (r + spikeLength);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  if (g.speed > 1.2) {
    ctx.fillStyle = `hsla(${hue}, 70%, 50%, 0.6)`;
    ctx.beginPath();
    const tailLength = (g.speed - 1) * 4;
    ctx.moveTo(-4, 0);
    ctx.lineTo(-4 - tailLength, 2);
    ctx.lineTo(-4 - tailLength, -2);
    ctx.closePath();
    ctx.fill();
  }

  if (g.predator || (g.diet && g.diet > 0.7)) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#888888';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(4 - i * 1.5, 0.5);
      ctx.lineTo(5 - i * 1.5, 2);
      ctx.lineTo(3 - i * 1.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}
