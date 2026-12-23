// A world-coordinate field-guide palette and raster, shared by the playfield
// and navigation map. This module paints presentation only; biome queries
// always come from the actual simulation and never change its environment.
export const HABITAT_COLOURS = {
  grassland: [64, 91, 48],
  meadow: [84, 111, 57],
  forest: [43, 72, 48],
  jungle: [38, 80, 54],
  swamp: [56, 79, 57],
  wetland: [61, 93, 81],
  water: [45, 92, 110],
  ocean: [35, 67, 91],
  mountain: [105, 102, 84],
  tundra: [102, 121, 115],
  desert: [139, 118, 77],
  savanna: [111, 106, 60]
};
const MAP_COLOURS = {
  grassland: [105, 139, 78],
  meadow: [139, 160, 81],
  forest: [54, 92, 59],
  jungle: [42, 107, 76],
  swamp: [72, 99, 80],
  wetland: [81, 132, 120],
  water: [60, 113, 147],
  ocean: [42, 77, 116],
  mountain: [146, 139, 115],
  tundra: [157, 174, 166],
  desert: [201, 168, 108],
  savanna: [165, 151, 85]
};
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export function habitatSeed(world) {
  return String(world?.biomeGenerator?.seed ?? 'world');
}
export function habitatGeometryKey(world) {
  return [
    Math.round(world.width),
    Math.round(world.height),
    habitatSeed(world),
    world.biomeGenerator?.waterBoost ?? 'default'
  ].join('|');
}
export function habitatLayoutKey(world) {
  const patches = world.ecosystem?.foodPatches || [];
  return [
    habitatGeometryKey(world),
    ...patches.map(p =>
      [Math.round(p.x), Math.round(p.y), Math.round(p.radius ?? 90), Math.round((p.fertility ?? 1) * 100)].join(',')
    )
  ].join('|');
}
function hash(x, y, seed = 0) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function hashHabitatSeed(value) {
  let seed = 2166136261;
  for (const char of String(value)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return seed >>> 0;
}
function noise(x, y, seed) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let tx = x - ix,
    ty = y - iy;
  tx = tx * tx * (3 - 2 * tx);
  ty = ty * ty * (3 - 2 * ty);
  const a = hash(ix, iy, seed),
    b = hash(ix + 1, iy, seed),
    c = hash(ix, iy + 1, seed),
    d = hash(ix + 1, iy + 1, seed);
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
}
function wet(type) {
  return type === 'water' || type === 'ocean';
}

/** Paint the real biome/elevation raster, with bounded world-space grain.
 * Returns water sample locations for a sparse readable ripple layer. */
export function paintHabitatRaster(ctx, world, width, height, { map = false } = {}) {
  const pw = Math.max(1, Math.round(width)),
    ph = Math.max(1, Math.round(height));
  const cols = clamp(Math.ceil(world.width / 52), 2, 96),
    rows = clamp(Math.ceil(world.height / 52), 2, 72);
  const small = document.createElement('canvas');
  small.width = cols;
  small.height = rows;
  const s = small.getContext('2d'),
    data = s.createImageData(cols, rows);
  const cells = [],
    water = [];
  const palette = map ? MAP_COLOURS : HABITAT_COLOURS;
  const seed = hashHabitatSeed(habitatSeed(world));
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const wx = ((x + 0.5) / cols) * world.width,
        wy = ((y + 0.5) / rows) * world.height;
      const biome = world.getBiomeAt?.(wx, wy) || {};
      const type = biome.type || 'grassland',
        elevation = Number(biome.elevation ?? 0.5);
      const depth = Number(biome.depth ?? 0.5);
      const rgb = palette[type] || palette.grassland;
      const light = (Number.isFinite(elevation) ? elevation - 0.5 : 0) * (map ? 55 : 52);
      const waterLight = wet(type) ? (0.5 - clamp(depth, 0, 1)) * 32 : 0;
      const offset = (y * cols + x) * 4;
      for (let k = 0; k < 3; k++) data.data[offset + k] = rgb[k] + light + waterLight;
      data.data[offset + 3] = 255;
      cells.push(type);
      if (wet(type) && hash(x, y, seed) > 0.5)
        water.push({
          x: wx,
          y: wy,
          size: Math.min(world.width / cols, world.height / rows),
          phase: hash(x, y, seed + 1) * 6.283
        });
    }
  s.putImageData(data, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(small, 0, 0, pw, ph);
  // Grain is baked once, not a screen-sized translucent overlay every frame.
  // The broad coherent texture reads as drifts, soil and worn paths.
  const img = ctx.getImageData(0, 0, pw, ph),
    p = img.data;
  const dx = world.width / pw,
    dy = world.height / ph;
  for (let y = 0; y < ph; y++)
    for (let x = 0; x < pw; x++) {
      const wx = x * dx,
        wy = y * dy;
      const ix = clamp(Math.floor((wx / world.width) * cols), 0, cols - 1),
        iy = clamp(Math.floor((wy / world.height) * rows), 0, rows - 1);
      const type = cells[iy * cols + ix],
        i = (y * pw + x) * 4;
      const broad = (noise(wx / 175, wy / 175, seed) - 0.5) * (map ? 18 : 25);
      const fine = (noise(wx / 21, wy / 21, seed + 17) - 0.5) * (map ? 5 : 12);
      const fleck = (hash(x, y, seed + 30) - 0.5) * (map ? 4 : 10);
      const soil =
        type === 'grassland' || type === 'meadow' ? Math.max(0, noise(wx / 70, wy / 70, seed + 91) - 0.68) * 21 : 0;
      const n = broad + fine + fleck;
      p[i] += n + soil * 1.6;
      p[i + 1] += n - soil * 0.4;
      p[i + 2] += n - soil * 0.6;
    }
  ctx.putImageData(img, 0, 0);
  // Fertile drifts are naturally brighter earth/moss, never neon halos.
  for (const patch of world.ecosystem?.foodPatches || []) {
    if (!Number.isFinite(patch.x) || !Number.isFinite(patch.y)) continue;
    const px = (patch.x / world.width) * pw,
      py = (patch.y / world.height) * ph;
    const rr = Math.max(1, (((patch.radius || 90) * pw) / world.width) * 1.16);
    const g = ctx.createRadialGradient(px, py, rr * 0.12, px, py, rr);
    const a = clamp(Number(patch.fertility ?? 1), 0.5, 1.4);
    g.addColorStop(0, `rgba(165,178,94,${0.16 * a})`);
    g.addColorStop(0.56, `rgba(136,163,83,${0.095 * a})`);
    g.addColorStop(1, 'rgba(136,163,83,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
  }
  if (!map) {
    // Fine stippling and short curved ground marks emphasize each habitat
    // without pretending they are edible resources. No live canvas work.
    const marks = Math.min(10000, Math.round((world.width * world.height) / 1700));
    ctx.lineWidth = 0.65;
    for (let k = 0; k < marks; k++) {
      const wx = hash(k, 13, seed) * world.width,
        wy = hash(k, 37, seed) * world.height;
      const type =
        cells[
          clamp(Math.floor((wy / world.height) * rows), 0, rows - 1) * cols +
            clamp(Math.floor((wx / world.width) * cols), 0, cols - 1)
        ];
      const x = (wx / world.width) * pw,
        y = (wy / world.height) * ph;
      if (wet(type)) {
        ctx.strokeStyle = 'rgba(159,200,196,.13)';
        ctx.beginPath();
        ctx.moveTo(x - 2, y);
        ctx.quadraticCurveTo(x, y - 0.8, x + 3, y);
        ctx.stroke();
      } else {
        ctx.fillStyle = hash(k, 89, seed) > 0.5 ? 'rgba(198,196,133,.12)' : 'rgba(22,49,32,.18)';
        ctx.fillRect(x, y, 1.2 + hash(k, 73, seed) * 1.5, 0.7);
      }
    }
  }
  return water;
}
