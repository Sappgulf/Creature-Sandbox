import { assetLoader } from './asset-loader.js';
import { habitatGeometryKey, hashHabitatSeed } from './habitat-terrain.js';
import { drawDecorationFallback } from './renderer-biome.js';

const SCENE_CELL = 512,
  SCENE_PAD = 100,
  FOOD_CELL = 320,
  FOOD_PAD = 48;
const sceneryKeys = { tree: 'env_trees', rock: 'env_rocks', flower: 'env_flowers', grass: 'env_grass' };
const foodKeys = {
  grass: 'food_grass',
  berries: 'food_berries',
  fruit: 'food_fruit',
  golden_fruit: 'food_golden_fruit'
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fullFoodEnergy = { grass: 8, berries: 16, fruit: 26, golden_fruit: 60 };
const cellKey = (x, y) => x + ':' + y;

function tileCanvas(cell, pad, scale) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil((cell + pad * 2) * scale);
  return c;
}
function paintTile(ctx, tile, cell, pad) {
  const n = cell + pad * 2;
  ctx.drawImage(tile.canvas, tile.x * cell - pad, tile.y * cell - pad, n, n);
}
function remember(cache, key, value, limit) {
  cache.delete(key);
  cache.set(key, value);
  while (cache.size > limit) cache.delete(cache.keys().next().value);
}
class ArtAtlas {
  constructor(keys, size) {
    this.keys = keys;
    this.size = size;
    this.frames = null;
    this.pending = null;
  }
  load() {
    if (this.frames) return this.frames;
    if (!this.pending) {
      this.pending = Promise.all(
        Object.entries(this.keys).map(async ([kind, name]) => [
          kind,
          await assetLoader.requestSpriteFrames(name, { size: this.size })
        ])
      )
        .then(pairs => {
          this.frames = Object.fromEntries(pairs);
        })
        .catch(() => {
          this.frames = {};
        });
    }
    return null;
  }
}

/** Scenario reset clears the model's optional decorative array. Fill that
 * empty presentation layer deterministically from the real biome and meadows.
 * This consumes no simulation RNG, creates no food and changes no save data. */
export function createHabitatScenery(world) {
  let seed = hashHabitatSeed(habitatGeometryKey(world));
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const templates = {
    grassland: [
      ['grass', 6, 26, 43],
      ['grass', 7, 26, 44],
      ['grass', 3, 20, 34],
      ['flower', 5, 19, 29],
      ['rock', 1, 20, 32],
      ['tree', 3, 38, 57]
    ],
    meadow: [
      ['grass', 2, 25, 40],
      ['grass', 7, 28, 45],
      ['flower', 0, 24, 35],
      ['flower', 3, 21, 31],
      ['flower', 5, 19, 30],
      ['tree', 3, 38, 55]
    ],
    forest: [
      ['tree', 0, 53, 87],
      ['tree', 1, 60, 95],
      ['tree', 3, 36, 54],
      ['grass', 7, 32, 48],
      ['rock', 4, 27, 43],
      ['flower', 4, 19, 30]
    ],
    jungle: [
      ['tree', 0, 58, 90],
      ['tree', 5, 54, 85],
      ['grass', 7, 42, 61],
      ['grass', 3, 38, 58],
      ['rock', 4, 27, 43],
      ['flower', 2, 23, 33]
    ],
    swamp: [
      ['tree', 7, 50, 85],
      ['grass', 1, 38, 54],
      ['grass', 6, 35, 50],
      ['rock', 4, 26, 42],
      ['flower', 4, 18, 28]
    ],
    wetland: [
      ['tree', 7, 48, 80],
      ['grass', 1, 35, 52],
      ['grass', 7, 31, 48],
      ['rock', 4, 26, 42],
      ['flower', 3, 19, 28]
    ],
    desert: [
      ['rock', 2, 28, 43],
      ['rock', 3, 28, 55],
      ['grass', 4, 18, 27]
    ],
    savanna: [
      ['grass', 6, 27, 46],
      ['grass', 2, 26, 41],
      ['tree', 2, 45, 72],
      ['rock', 3, 24, 42]
    ],
    mountain: [
      ['rock', 0, 35, 54],
      ['rock', 7, 40, 59],
      ['tree', 4, 44, 70],
      ['grass', 4, 20, 30]
    ],
    tundra: [
      ['rock', 0, 30, 49],
      ['rock', 7, 35, 56],
      ['grass', 0, 18, 28],
      ['tree', 4, 40, 66]
    ]
  };
  // Stable groves are part of the landscape, not of the food inventory.
  // A new food patch must not regenerate every tree around a player.
  const centres = [];
  // Sparse stands across the map, with open habitat between them.
  for (let i = 0; i < Math.max(8, Math.round((world.width * world.height) / 360000)); i++)
    centres.push({ x: rand() * world.width, y: rand() * world.height, r: 180 + rand() * 370 });
  const out = [],
    trees = new Set();
  const count = Math.min(8000, Math.floor(world.width * world.height * 0.00029));
  for (let i = 0; i < count; i++) {
    let x = rand() * world.width,
      y = rand() * world.height;
    if (centres.length && rand() < 0.73) {
      const c = centres[Math.floor(rand() * centres.length)],
        angle = rand() * Math.PI * 2,
        dist = Math.sqrt(rand()) * c.r;
      x = clamp(c.x + Math.cos(angle) * dist, 0, world.width);
      y = clamp(c.y + Math.sin(angle) * dist, 0, world.height);
    }
    const type = world.getBiomeAt?.(x, y)?.type || 'grassland';
    if (type === 'water' || type === 'ocean') continue;
    const options = templates[type] || templates.grassland;
    let item = options[Math.floor(rand() * options.length)];
    if (item[0] === 'tree') {
      const tx = Math.floor(x / 94),
        ty = Math.floor(y / 94);
      let crowded = false;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) if (trees.has(cellKey(tx + dx, ty + dy))) crowded = true;
      if (crowded)
        item = options.find(d => d[0] === 'grass') || options.find(d => d[0] === 'rock') || templates.grassland[0];
      else trees.add(cellKey(tx, ty));
    }
    out.push({
      x,
      y,
      type: item[0],
      sprite: item[1],
      size: item[2] + rand() * (item[3] - item[2]),
      hue: 95,
      flipX: rand() > 0.5,
      rotation: item[0] === 'tree' ? 0 : (rand() - 0.5) * 0.32
    });
  }
  return out;
}

export class HabitatSceneryLayer {
  constructor() {
    this.atlas = new ArtAtlas(sceneryKeys, 96);
    this.tiles = new Map();
    this.source = null;
    this.layout = null;
    this.buckets = new Map();
    this.seasonKey = '';
    this.ready = false;
  }
  _updateSource(world) {
    const authored = world.decorations?.length ? world.decorations : null;
    const layout = authored ? null : habitatGeometryKey(world);
    if (this.source === authored && this.layout === layout) return;
    this.source = authored;
    this.layout = layout;
    this.decorations = authored || createHabitatScenery(world);
    this.buckets.clear();
    this.tiles.clear();
    for (const d of this.decorations) {
      const key = cellKey(Math.floor(d.x / SCENE_CELL), Math.floor(d.y / SCENE_CELL));
      if (!this.buckets.has(key)) this.buckets.set(key, []);
      this.buckets.get(key).push(d);
    }
    for (const list of this.buckets.values()) list.sort((a, b) => a.y - b.y);
  }
  _build(renderer, x, y, items, frames, season, phase, terrain, world) {
    const pad = terrain ? 0 : SCENE_PAD;
    const canvas = tileCanvas(SCENE_CELL, pad, renderer.isMobile ? 0.72 : 0.9),
      ctx = canvas.getContext('2d', { alpha: !terrain });
    const scale = canvas.width / (SCENE_CELL + pad * 2);
    ctx.scale(scale, scale);
    ctx.translate(pad - x * SCENE_CELL, pad - y * SCENE_CELL);
    if (terrain) {
      const wx = x * SCENE_CELL,
        wy = y * SCENE_CELL;
      ctx.fillStyle = '#3f5b35';
      ctx.fillRect(wx, wy, SCENE_CELL, SCENE_CELL);
      const sx = terrain.width / world.width,
        sy = terrain.height / world.height;
      const a = Math.max(0, wx),
        b = Math.max(0, wy);
      const w = Math.min(world.width, wx + SCENE_CELL) - a;
      const h = Math.min(world.height, wy + SCENE_CELL) - b;
      if (w > 0 && h > 0) ctx.drawImage(terrain, a * sx, b * sy, w * sx, h * sy, a, b, w, h);
    }
    for (const d of items) {
      const sprite = frames[d.type];
      if (!sprite?.frames?.length) {
        drawDecorationFallback(renderer, ctx, d, { currentSeason: season, seasonPhase: phase });
        continue;
      }
      let index = d.sprite || 0;
      if (season === 'winter' && d.type === 'tree') {
        if (index === 0 || index === 2 || index === 5) index = 6;
        else if (index === 1) index = 4;
      } else if (season === 'autumn' && d.type === 'tree' && index === 0 && phase > 0.3) index = 2;
      const frame = sprite.frames[index % sprite.frames.length] || sprite.frames[0];
      const size = d.size || 36;
      const alpha = d.type === 'grass' || d.type === 'flower' ? 0.92 : 1;
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.rotation) ctx.rotate(d.rotation);
      if (d.flipX ?? Math.round(d.x + d.y) % 2 === 0) ctx.scale(-1, 1);
      ctx.globalAlpha =
        alpha *
        (season === 'winter'
          ? d.type === 'flower'
            ? 0.36
            : d.type === 'grass'
              ? 0.63
              : 1
          : season === 'autumn' && d.type === 'flower'
            ? 0.72
            : 1);
      ctx.drawImage(frame, -size * (sprite.anchor?.x ?? 0.5), -size * (sprite.anchor?.y ?? 0.9), size, size);
      ctx.restore();
    }
    return { canvas, x, y, pad };
  }
  draw(renderer, ctx, world, terrain = null) {
    this._updateSource(world);
    const frames = this.atlas.load();
    if (!frames || renderer.camera.zoom < 0.34) return false;
    const season = world.currentSeason || 'spring',
      phase = clamp(Math.floor((world.seasonPhase || 0) * 4) / 4, 0, 1);
    const key = season + '|' + phase;
    if (key !== this.seasonKey || terrain !== this.terrain) {
      this.terrain = terrain;
      this.seasonKey = key;
      this.tiles.clear();
    }
    const b = renderer._viewBounds,
      pad = terrain ? 0 : SCENE_PAD;
    let built = 0;
    const limit = renderer.isMobile ? 18 : 24;
    const cols = Math.floor((b.x2 + pad) / SCENE_CELL) - Math.floor((b.x1 - pad) / SCENE_CELL) + 1;
    const rows = Math.floor((b.y2 + pad) / SCENE_CELL) - Math.floor((b.y1 - pad) / SCENE_CELL) + 1;
    // At atlas zoom the terrain conveys the whole region; don't thrash tiles.
    if (cols * rows > limit) return false;
    for (let y = Math.floor((b.y1 - pad) / SCENE_CELL); y <= Math.floor((b.y2 + pad) / SCENE_CELL); y++) {
      for (let x = Math.floor((b.x1 - pad) / SCENE_CELL); x <= Math.floor((b.x2 + pad) / SCENE_CELL); x++) {
        const k = cellKey(x, y);
        let items = this.buckets.get(k);
        if (!terrain && !items?.length) continue;
        let tile = this.tiles.get(k);
        if (!tile) {
          // Camera travel never triggers an unbounded multi-megabyte bake.
          if (built >= 2) {
            if (terrain) {
              const a = Math.max(0, x * SCENE_CELL),
                b = Math.max(0, y * SCENE_CELL);
              const w = Math.min(world.width, (x + 1) * SCENE_CELL) - a,
                h = Math.min(world.height, (y + 1) * SCENE_CELL) - b;
              if (w > 0 && h > 0)
                ctx.drawImage(
                  terrain,
                  (a * terrain.width) / world.width,
                  (b * terrain.height) / world.height,
                  (w * terrain.width) / world.width,
                  (h * terrain.height) / world.height,
                  a,
                  b,
                  w,
                  h
                );
            }
            continue;
          }
          if (terrain) {
            items = [];
            for (let j = y - 1; j <= y + 1; j++)
              for (let i = x - 1; i <= x + 1; i++) {
                const adjacent = this.buckets.get(cellKey(i, j)) || [];
                for (const d of adjacent) {
                  const r = d.size || 36;
                  if (
                    d.x + r >= x * SCENE_CELL &&
                    d.x - r <= (x + 1) * SCENE_CELL &&
                    d.y + r >= y * SCENE_CELL &&
                    d.y - r <= (y + 1) * SCENE_CELL
                  )
                    items.push(d);
                }
              }
            items.sort((a, b) => a.y - b.y);
          }
          tile = this._build(renderer, x, y, items || [], frames, season, phase, terrain, world);
          built++;
        }
        remember(this.tiles, k, tile, limit);
        paintTile(ctx, tile, SCENE_CELL, tile.pad);
      }
    }
    this.ready = true;
    return Boolean(terrain);
  }
}

function sameValues(a, b) {
  if (!a || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
export class HabitatFoodLayer {
  constructor() {
    this.atlas = new ArtAtlas(foodKeys, 48);
    this.tiles = new Map();
    this.buckets = new Map();
  }
  draw(renderer, ctx, visibleFood) {
    const frames = this.atlas.load();
    if (
      !frames ||
      renderer.camera.zoom < 0.4 ||
      Object.values(foodKeys).length !== Object.values(frames).filter(Boolean).length
    )
      return false;
    const buckets = this.buckets;
    buckets.clear();
    for (const f of visibleFood) {
      const x = Math.floor(f.x / FOOD_CELL),
        y = Math.floor(f.y / FOOD_CELL),
        key = cellKey(x, y);
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { x, y, values: [] };
        buckets.set(key, bucket);
      }
      const type = foodKeys[f.type] ? f.type : 'grass',
        sprite = frames[type];
      const n = sprite.frames.length,
        stock = Number.isFinite(f.energy) ? clamp(f.energy / fullFoodEnergy[type], 0, 1) : 1;
      const index = clamp(Math.floor((1 - stock) * (n - 1)), 0, n - 1);
      const size = clamp(Math.max(24, (f.r || 2) * 11), 24, 64);
      bucket.values.push(f.x, f.y, type, index, size);
    }
    const limit = renderer.isMobile ? 26 : 38;
    for (const [key, b] of buckets) {
      if (b.values.length < 15 * 5) {
        for (let i = 0; i < b.values.length; i += 5) {
          const x = b.values[i],
            y = b.values[i + 1],
            sprite = frames[b.values[i + 2]],
            frame = sprite.frames[b.values[i + 3]] || sprite.frames[0],
            size = b.values[i + 4];
          ctx.drawImage(frame, x - size * (sprite.anchor?.x ?? 0.5), y - size * (sprite.anchor?.y ?? 0.72), size, size);
        }
        continue;
      }
      let tile = this.tiles.get(key);
      if (!sameValues(tile?.values, b.values)) {
        const canvas = tile?.canvas || tileCanvas(FOOD_CELL, FOOD_PAD, 0.91),
          fx = canvas.getContext('2d');
        fx.setTransform(1, 0, 0, 1, 0, 0);
        fx.clearRect(0, 0, canvas.width, canvas.height);
        const scale = canvas.width / (FOOD_CELL + FOOD_PAD * 2);
        fx.scale(scale, scale);
        fx.translate(FOOD_PAD - b.x * FOOD_CELL, FOOD_PAD - b.y * FOOD_CELL);
        for (let i = 0; i < b.values.length; i += 5) {
          const x = b.values[i],
            y = b.values[i + 1],
            type = b.values[i + 2],
            index = b.values[i + 3],
            size = b.values[i + 4],
            sprite = frames[type],
            frame = sprite.frames[index] || sprite.frames[0];
          fx.drawImage(frame, x - size * (sprite.anchor?.x ?? 0.5), y - size * (sprite.anchor?.y ?? 0.72), size, size);
        }
        tile = { canvas, x: b.x, y: b.y, values: b.values };
      }
      remember(this.tiles, key, tile, limit);
      paintTile(ctx, tile, FOOD_CELL, FOOD_PAD);
    }
    return true;
  }
}
