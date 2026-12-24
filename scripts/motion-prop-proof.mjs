import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:15436';
const output = process.env.CREATURE_MOTION_EVIDENCE || 'output/motion-props';
await mkdir(output, { recursive: true });
for (const [name, engine, width, height, touch, worker] of [
  ['desktop-main', chromium, 1280, 800, false, false],
  ['phone-worker', webkit, 390, 844, true, true]
]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 1
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const press = q => (touch ? page.locator(q).tap() : page.locator(q).click());
    await page.goto(base + '/?devtools=1&worker=' + (worker ? 1 : 0), { waitUntil: 'domcontentloaded' });
    await press('#btn-guided-run');
    await page.waitForFunction(() => gameLoop.renderer._creatureMotion?.poses.size > 2 && world.t > 0.2);
    assert.equal(await page.evaluate(() => Boolean(world.isWorker)), worker);
    const sample = await page.evaluate(
      () =>
        new Promise(resolve => {
          const clock = gameLoop.renderer._creatureMotion;
          const seen = new Map(),
            observed = new Set();
          const start = performance.now();
          const loop = now => {
            for (const [id, p] of clock.poses) {
              if (p.group !== 'gait') continue;
              const old = seen.get(id);
              if (old && Math.hypot(old.x - p.x, old.y - p.y) > 0.05 && old.phase !== p.phase) observed.add(id);
              seen.set(id, { x: p.x, y: p.y, phase: p.phase });
            }
            if (now - start >= 1000 && observed.size > 0)
              resolve({ movers: observed.size, observed: seen.size, time: world.t });
            else if (now - start >= 3000) resolve({ movers: observed.size, observed: seen.size, time: world.t });
            else requestAnimationFrame(loop);
          };
          requestAnimationFrame(loop);
        })
    );
    assert.ok(sample.movers > 0, 'real moving animals update gait in live renderer');
    await press('#ctrl-pause');
    await page.waitForFunction(() => gameState.paused);
    // Wait for last worker snapshot before checking pause, not a simulated freeze.
    await page.waitForTimeout(200);
    const frozen = () =>
      page.evaluate(() => [world.t, Array.from(gameLoop.renderer._creatureMotion.poses, ([id, p]) => [id, p.phase])]);
    const before = await frozen();
    await page.waitForTimeout(220);
    assert.deepEqual(await frozen(), before, 'no gait phase advances while paused');
    // The existing picker actually arms and places a prop from menu to field.
    await press('#ctrl-more');
    await press('[data-station-section="0"]');
    await press('[data-action="props"]');
    await page.locator('#prop-picker-drawer [data-prop="conveyor"]').waitFor({ state: 'visible' });
    await press('#prop-picker-drawer [data-prop="conveyor"]');
    await page.waitForFunction(() => tools.mode === 'prop');
    const beforeIds = await page.evaluate(() => world.sandbox.props.map(p => p.id));
    const point = await page.evaluate(() => {
      for (const fy of [0.4, 0.48, 0.55, 0.62])
        for (const fx of [0.48, 0.34, 0.62, 0.78]) {
          const x = Math.floor(innerWidth * fx),
            y = Math.floor(innerHeight * fy);
          if (document.elementFromPoint(x, y)?.id === 'view') return [x, y];
        }
      return null;
    });
    assert.ok(point, 'real uncovered field point');
    if (touch) await page.touchscreen.tap(...point);
    else await page.mouse.click(...point);
    await page.waitForFunction(
      ids => world.sandbox.props.some(p => !ids.includes(p.id) && p.type === 'conveyor'),
      beforeIds
    );
    const prop = await page.evaluate(
      ids => world.sandbox.props.find(p => !ids.includes(p.id) && p.type === 'conveyor'),
      beforeIds
    );
    const footprint = await page.evaluate(
      radius =>
        new Promise(resolve => {
          const orig = CanvasRenderingContext2D.prototype.drawImage;
          let draws = 0;
          CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
            if (
              this.canvas.id === 'view' &&
              img.width === 192 &&
              img.height === 192 &&
              args.length === 4 &&
              args[2] === 2 * radius &&
              args[3] === 2 * radius
            )
              draws++;
            return orig.call(this, img, ...args);
          };
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              CanvasRenderingContext2D.prototype.drawImage = orig;
              resolve(draws);
            })
          );
        }),
      prop.radius
    );
    assert.ok(footprint > 0, 'canvas actually paints the measured prop diameter');
    await press('#field-subject'); // Done; return to actual inspection mode.
    await page.waitForFunction(() => tools.mode === 'inspect');
    await page.screenshot({ path: output + '/' + name + '.png' });
    assert.deepEqual(errors, []);
    console.log(
      name,
      JSON.stringify({ sample, prop: prop.type, radius: prop.radius, fieldStampDraws: footprint, errors })
    );
  } finally {
    await browser.close();
  }
}
