import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const base = (process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14982').replace(/\/$/, '');
const output = process.env.CREATURE_HABITAT_EVIDENCE || 'output/habitat-visual';
await mkdir(output, { recursive: true });
for (const profile of [
  { label: 'desktop-running', browser: chromium, width: 1280, height: 800, touch: false, worker: 0 },
  { label: 'phone-running', browser: webkit, width: 390, height: 844, touch: true, worker: 1 }
]) {
  const browser = await profile.browser.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: profile.width, height: profile.height },
      hasTouch: profile.touch,
      isMobile: profile.touch,
      deviceScaleFactor: 1
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const press = q => (profile.touch ? page.locator(q).tap() : page.locator(q).click());
    await page.goto(base + '/?worker=' + profile.worker + '&devtools=1');
    await press('#btn-guided-run');
    await page.waitForFunction(() => {
      const r = gameLoop.renderer;
      return (
        gameState.gameStarted &&
        world.creatures.length &&
        r._habitatScenery.decorations?.length > 0 &&
        r._habitatScenery.tiles.size > 0 &&
        r._habitatFood.atlas.frames?.grass
      );
    });
    const sample = await page.evaluate(async () => {
      const start = world.t;
      const intervals = [];
      await new Promise(resolve => {
        const time = performance.now();
        let last;
        function frame(t) {
          if (last !== undefined) intervals.push(t - last);
          last = t;
          if (performance.now() - time < 4200) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
      return {
        start,
        end: world.t,
        population: world.creatures.length,
        food: world.food.length,
        scenery: gameLoop.renderer._habitatScenery.decorations.length,
        tiles: gameLoop.renderer._habitatScenery.tiles.size,
        frames: intervals.length,
        meanMs: intervals.reduce((a, b) => a + b, 0) / Math.max(1, intervals.length)
      };
    });
    assert.ok(sample.end > sample.start + 1, 'normal onscreen simulation actually advances');
    assert.ok(sample.population > 0 && sample.food > 0);
    await page.screenshot({ path: output + '/' + profile.label + '.png' });
    await press('#ctrl-pause');
    await page.waitForFunction(() => gameState.paused);
    if (!profile.touch) {
      // The map is not enabled by default. Open it as a player would,
      // wait for the real hitbox, then validate world-space navigation.
      if (!(await page.evaluate(() => gameLoop.renderer.enableMiniMap))) {
        await press('#ctrl-more');
        await press('[data-station-section="0"]');
        await press('#menu-minimap');
      }
      await page.waitForFunction(() => gameLoop.renderer.lastMiniMap && gameLoop.renderer.miniMapOpacity > 0.98);
      const map = await page.evaluate(() => {
        const m = gameLoop.renderer.lastMiniMap;
        return (
          m && { x: m.x + m.width * 0.22, y: m.y + m.height * 0.73, wx: m.worldWidth * 0.22, wy: m.worldHeight * 0.73 }
        );
      });
      assert.ok(map, 'desktop map shown');
      await page.mouse.click(map.x, map.y);
      await page.waitForFunction(({ wx, wy }) => Math.hypot(camera.x - wx, camera.y - wy) < 55, map);
      await page.waitForFunction(() => gameLoop.renderer._habitatScenery.tiles.size > 0);
      await page.screenshot({ path: output + '/desktop-map-travel.png' });
    }
    await press('#ctrl-food');
    const before = await page.evaluate(() => world.food.length);
    const x = Math.round(profile.width * 0.46),
      y = Math.round(profile.height * 0.45);
    if (profile.touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await page.waitForFunction(n => world.food.length > n, before);
    // Check every new food item is actually spatially queryable while paused.
    // In the worker path queryRect reads the latest real worker snapshot.
    await page.waitForFunction(
      n => world.food.slice(n).every(f => world.foodGrid.queryRect(f.x - 1, f.y - 1, f.x + 1, f.y + 1).includes(f)),
      before
    );
    await press('#field-subject');
    await page.waitForFunction(() => tools.mode === 'inspect');
    assert.deepEqual(errors, []);
    console.log(profile.label, JSON.stringify(sample), 'actual food input indexed while paused; no page errors');
  } finally {
    await browser.close();
  }
}
