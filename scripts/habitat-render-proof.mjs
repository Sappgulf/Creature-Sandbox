import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
const base = process.env.CREATURE_HABITAT_URL || 'http://127.0.0.1:14980';
const out = process.env.CREATURE_HABITAT_EVIDENCE || 'output/habitat-render';
const mode = process.env.CREATURE_HABITAT_MODE || 'baseline';
await mkdir(out, { recursive: true });
const results = [];
for (const profile of [
  { id: 'desktop-guided', w: 1280, h: 800, touch: false, worker: true, fixture: false },
  { id: 'phone-guided', w: 390, h: 844, touch: true, worker: true, fixture: false },
  { id: 'desktop-dense', w: 1280, h: 800, touch: false, worker: false, fixture: true },
  { id: 'phone-dense', w: 844, h: 390, touch: true, worker: false, fixture: true }
]) {
  if (process.env.CREATURE_HABITAT_PROFILE && profile.id !== process.env.CREATURE_HABITAT_PROFILE) continue;
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: profile.w, height: profile.h },
    isMobile: profile.touch,
    hasTouch: profile.touch,
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const tap = async selector => (profile.touch ? page.locator(selector).tap() : page.locator(selector).click());
  try {
    if (profile.fixture)
      await page.addInitScript(() => {
        let seed = 87654321;
        Math.random = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
      });
    await page.goto(base + '/?worker=' + (profile.worker ? '1' : '0') + '&devtools=1');
    await tap('#btn-guided-run');
    await page.waitForFunction(() => window.world?.creatures?.length === 30 && window.gameState?.gameStarted);
    await tap('#ctrl-pause');
    await page.waitForFunction(() => gameState.paused);
    await page.waitForTimeout(350);
    // Actual browser viewport, native renderer, locked quality for comparison.
    await page.evaluate(({ touch, fixture }) => {
      gameState.autoDirectorEnabled = false;
      camera.setUserOverride(true);
      gameLoop.renderer.performance.setQualityOverride(touch ? 'medium' : 'high');
      if (fixture) {
        // Isolated deterministic native world seed; no production user data.
        let seed = 6022026;
        const rng = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        const old = Math.random;
        Math.random = rng;
        world.rng = rng;
        try {
          world.biomeGenerator = new world.biomeGenerator.constructor(0.587312);
          world.biomeMap = world.biomeGenerator.generateBiomeMap(world.width, world.height, 50);
          world.biomeCache = new Map();
          world.reset();
          world.seed(180, 20, 1200);
          const cx = world.width / 2,
            cy = world.height / 2;
          // Dense normal foraging and all authored props near the camera.
          for (let i = 0; i < 70; i++)
            world.spawnCreatureType(
              i % 11 === 0 ? 'predator' : 'herbivore',
              cx + (rng() - 0.5) * 570,
              cy + (rng() - 0.5) * 260
            );
          for (let i = 0; i < 280; i++) world.addFood(cx + (rng() - 0.5) * 660, cy + (rng() - 0.5) * 300);
          const props = [
            'bounce',
            'spring',
            'spinner',
            'seesaw',
            'conveyor',
            'slope',
            'fan',
            'sticky',
            'gravity',
            'button',
            'launch'
          ];
          props.forEach((kind, i) =>
            world.sandbox.addProp(kind, cx + ((i % 6) - 2.5) * 105, cy + Math.floor(i / 6) * 100 - 150)
          );
          world.ensureSpatial();
          // The paused fixture uses the same native resource index as a running world.
          world.foodGrid.clear();
          for (const f of world.food) world.foodGrid.add(f);
          world.foodGrid.buildIndex();
          world.foodGridDirty = false;
        } finally {
          Math.random = old;
        }
        gameState.clearSelection();
      }
      camera.followMode = 'free';
      camera.followTarget = null;
      camera.jumpTo(world.width / 2, world.height / 2, { zoom: touch ? 1.03 : 1.15 });
    }, profile);
    if (profile.fixture) {
      const geometry = await page.evaluate(() => ({
        decorations: world.decorations,
        creatures: world.creatures.map(c => ({
          id: c.id,
          x: c.x,
          y: c.y,
          genes: c.genes,
          genesRaw: c.genesRaw,
          size: c.size,
          baseSize: c.baseSize,
          energy: c.energy,
          health: c.health,
          angle: c.angle,
          age: c.age
        })),
        food: world.food.map(f => ({ ...f })),
        patches: world.ecosystem.foodPatches,
        seed: world.biomeGenerator.seed
      }));
      const file = path.join(out, profile.id + '-fixture.json');
      if (mode === 'baseline') await writeFile(file, JSON.stringify(geometry));
      else {
        const prior = JSON.parse(await readFile(file, 'utf8'));
        assert.equal(geometry.creatures.length, prior.creatures.length);
        assert.equal(geometry.food.length, prior.food.length);
        assert.equal(geometry.seed, prior.seed);
        await page.evaluate(prior => {
          // Replay the *captured* native paused render state because the
          // simulation has independent module-level RNG state before setup.
          // No production user state or engine rule is changed.
          world.decorations = prior.decorations;
          world.ecosystem.foodPatches = prior.patches;
          for (let i = 0; i < prior.creatures.length; i++) Object.assign(world.creatures[i], prior.creatures[i]);
          for (let i = 0; i < prior.food.length; i++) Object.assign(world.food[i], prior.food[i]);
          // Coordinates were restored directly by this test; mark the derived
          // creature index dirty before rebuilding it, just as a native move.
          world.creatureManager.gridDirty = true;
          world.ensureSpatial();
          world.foodGrid.clear();
          for (const f of world.food) world.foodGrid.add(f);
          world.foodGrid.buildIndex();
          world.foodGridDirty = false;
        }, prior);
        const actual = await page.evaluate(() => ({
          creatures: world.creatures.map(c => [c.id, c.x, c.y, c.size]),
          food: world.food.map(f => [f.x, f.y, f.type, f.r, f.energy]),
          decorations: world.decorations,
          seed: world.biomeGenerator.seed
        }));
        assert.deepEqual(
          actual.creatures,
          prior.creatures.map(c => [c.id, c.x, c.y, c.size])
        );
        assert.deepEqual(
          actual.food,
          prior.food.map(f => [f.x, f.y, f.type, f.r, f.energy])
        );
        assert.deepEqual(actual.decorations, prior.decorations);
        assert.equal(actual.seed, prior.seed);
      }
    }
    await page.waitForTimeout(3500); // asset readiness / idle cache warm-up
    await page.screenshot({ path: path.join(out, mode + '-' + profile.id + '.png') });
    const scene = await page.evaluate(() => ({
      worker: world.isWorker === true,
      world: [world.width, world.height],
      seed: world.biomeGenerator?.seed,
      visibleCreatures: gameLoop.renderer.renderedCount,
      visibleFood: world.foodGrid.queryRect(
        gameLoop.renderer._viewBounds.x1,
        gameLoop.renderer._viewBounds.y1,
        gameLoop.renderer._viewBounds.x2,
        gameLoop.renderer._viewBounds.y2
      ).length,
      decorated: world.decorations?.length || 0,
      renderedScenery: gameLoop.renderer._habitatScenery?.decorations?.length || 0,
      sceneryChunks: gameLoop.renderer._habitatScenery?.tiles?.size || 0,
      foodChunks: gameLoop.renderer._habitatFood?.tiles?.size || 0,
      foodAtlasReady: Boolean(gameLoop.renderer._habitatFood?.atlas?.frames?.grass),
      population: world.creatures.length,
      food: world.food.length,
      props: world.sandbox?.props?.length || 0,
      camera: [camera.x, camera.y, camera.zoom],
      quality: gameLoop.renderer.performance.getCurrentQuality(),
      backing: [gameLoop.renderer.ctx.canvas.width, gameLoop.renderer.ctx.canvas.height],
      layers: { terrain: String(document.body.dataset.readabilityMode || 'normal') }
    }));
    if (profile.fixture) {
      const counts = await page.evaluate(() => {
        const b = gameLoop.renderer._viewBounds;
        const inside = f => f.x >= b.x1 && f.x <= b.x2 && f.y >= b.y1 && f.y <= b.y2;
        return {
          creatures: world.creatures.filter(c => c.alive && inside(c)).length,
          food: world.food.filter(inside).length
        };
      });
      // The actual render query must match the independent reference on the
      // captured fixture, not accidentally exclude moved animals.
      const indexed = await page.evaluate(() => {
        const b = gameLoop.renderer._viewBounds;
        return world.creatureManager.creatureGrid.queryRect(b.x1, b.y1, b.x2, b.y2).length;
      });
      assert.equal(indexed, counts.creatures, 'creature spatial cache matches captured positions');
      assert.equal(scene.visibleFood, counts.food, 'food spatial cache matches captured positions');
    }
    if (mode === 'candidate') {
      assert.ok(scene.renderedScenery > 0, 'habitat scenery exists after scenario reset');
      assert.ok(scene.sceneryChunks > 0 && scene.sceneryChunks <= 24, 'bounded scenery tile cache');
      assert.ok(scene.foodAtlasReady && scene.foodChunks <= 38, 'loaded food art and bounded tile cache');
    }
    const moving = process.env.CREATURE_HABITAT_MOVING === '1';
    const motionStart = await page.evaluate(() => ({ time: world.t, population: world.creatures.length }));
    if (moving) {
      await tap('#ctrl-pause');
      await page.waitForFunction(() => !gameState.paused);
    }
    const sample = await page.evaluate(async () => {
      const r = gameLoop.renderer,
        ctx = r.ctx;
      const methods = ['drawWorld', 'drawBiomes', 'drawFood', 'drawSandboxProps', 'drawMiniMap', 'drawCreatures'];
      const timing = Object.fromEntries(methods.map(k => [k, []]));
      const original = new Map();
      for (const k of methods) {
        if (typeof r[k] !== 'function') continue;
        const f = r[k];
        original.set(k, f);
        r[k] = function (...args) {
          const t = performance.now();
          try {
            return f.apply(this, args);
          } finally {
            timing[k].push(performance.now() - t);
          }
        };
      }
      const counts = {};
      const canvasFns = [
        'drawImage',
        'fill',
        'stroke',
        'fillRect',
        'createRadialGradient',
        'createLinearGradient',
        'save',
        'restore',
        'arc',
        'fillText',
        'ellipse'
      ];
      const originalCanvas = new Map();
      for (const k of canvasFns) {
        const f = ctx[k];
        if (typeof f !== 'function') continue;
        originalCanvas.set(k, f);
        counts[k] = 0;
        ctx[k] = function (...args) {
          counts[k]++;
          return f.apply(this, args);
        };
      }
      const intervals = [];
      let last = null;
      const duration = 4200;
      await new Promise(resolve => {
        const start = performance.now();
        function frame(t) {
          if (last !== null) intervals.push(t - last);
          last = t;
          if (performance.now() - start < duration) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
      for (const [k, v] of original) r[k] = v;
      for (const [k, v] of originalCanvas) ctx[k] = v;
      function summary(xs) {
        const sorted = [...xs].sort((a, b) => a - b);
        const sum = xs.reduce((a, b) => a + b, 0);
        return {
          samples: xs.length,
          avg: xs.length ? sum / xs.length : 0,
          p50: sorted[Math.min(xs.length - 1, Math.floor(xs.length * 0.5))] || 0,
          p95: sorted[Math.min(xs.length - 1, Math.floor(xs.length * 0.95))] || 0,
          max: sorted.at(-1) || 0
        };
      }
      const frames = timing.drawWorld.length;
      return {
        frames,
        frameMs: summary(intervals),
        scopes: Object.fromEntries(Object.entries(timing).map(([k, v]) => [k, summary(v)])),
        callsPerFrame: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v / Math.max(1, frames)])),
        renderStats: r.getPerformanceStats()
      };
    });
    assert.ok(sample.frames > 10);
    assert.deepEqual(errors, []);
    const motionEnd = await page.evaluate(() => ({ time: world.t, population: world.creatures.length }));
    if (moving) assert.ok(motionEnd.time > motionStart.time, 'live simulation must advance during the measurement');
    results.push({ profile: profile.id, scene, sample, motion: { moving, start: motionStart, end: motionEnd } });
    console.log(
      profile.id,
      JSON.stringify({ scene, frameMs: sample.frameMs, scopes: sample.scopes, calls: sample.callsPerFrame })
    );
  } finally {
    await browser.close();
  }
}
const report = path.join(out, mode + '-metrics.json');
let previous = [];
try {
  previous = JSON.parse(await readFile(report, 'utf8'));
} catch {}
await writeFile(
  report,
  JSON.stringify([...previous.filter(item => !results.some(r => r.profile === item.profile)), ...results], null, 2)
);
