import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium, webkit } from 'playwright';

const host = (process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:15426').replace(/\/$/, '');
const evidence = process.env.CREATURE_STATION_EVIDENCE || 'output/station-interface';
await mkdir(evidence, { recursive: true });
const profiles = [
  { name: 'desktop', engine: chromium, width: 1280, height: 800, touch: false },
  { name: 'compact', engine: webkit, width: 320, height: 568, touch: true },
  { name: 'phone', engine: webkit, width: 390, height: 844, touch: true },
  { name: 'landscape', engine: webkit, width: 844, height: 390, touch: true }
];
const failures = [];
for (const { name, engine, width, height, touch } of profiles) {
  if (process.env.CREATURE_STATION_PROFILE && process.env.CREATURE_STATION_PROFILE !== name) continue;
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: touch ? 2 : 1
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const check = async (label, fn) => {
      try {
        await fn();
      } catch (error) {
        failures.push(name + ' ' + label + ': ' + error.message.split('\n')[0]);
      }
    };
    const press = selector =>
      touch ? page.locator(selector).tap({ timeout: 5000 }) : page.locator(selector).click({ timeout: 5000 });
    const point = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    const shot = state =>
      page.screenshot({ path: path.join(evidence, name + '-' + state + '.png'), animations: 'disabled' });
    await page.addInitScript(() => {
      window.titleCanvasRepaints = 0;
      const realClearRect = CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect = function (...args) {
        if (this.canvas.id === 'home-bg') window.titleCanvasRepaints++;
        return realClearRect.apply(this, args);
      };
    });
    // Dev exports expose outcomes for test assertions without changing the entry,
    // controls, simulation engine or the actual pointer sequences.
    await page.goto(host + '/?devtools=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.querySelector('#btn-guided-run').disabled);
    const firstVisible = await page.locator('#btn-guided-run').boundingBox();
    assert.ok(
      firstVisible && firstVisible.y + firstVisible.height <= height,
      'home action is visible without scrolling'
    );
    const homeStart = await page.evaluate(() => window.titleCanvasRepaints);
    await page.waitForTimeout(1000); // deliberate measurement window, not state synchronization
    const homeRepaints = await page.evaluate(start => window.titleCanvasRepaints - start, homeStart);
    await shot('launch');
    await check('static title canvas', () =>
      assert.equal(homeRepaints, 0, 'idle launch screen should not repaint a full-screen canvas')
    );

    await press('#btn-guided-run');
    await page.waitForFunction(() => gameState.gameStarted && world.creatures.length > 0);
    await page.waitForFunction(() => world.t > 0.5);
    await press('#ctrl-pause');
    await page.waitForFunction(() => gameState.paused);
    await shot('field');
    const controls = await page.locator('#control-strip .ctrl-btn').evaluateAll(buttons =>
      buttons.map(button => {
        const r = button.getBoundingClientRect(),
          label = button.querySelector('.ctrl-label');
        const textBox = label.getBoundingClientRect();
        const atCenter = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return {
          id: button.id,
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          label: label.textContent.trim(),
          readable: textBox.width > 0 && textBox.height > 0,
          hit: button.contains(atCenter)
        };
      })
    );
    await check('pause action', () => assert.equal(controls.find(x => x.id === 'ctrl-pause').label, 'Resume'));
    await check('usable control strip', () => {
      assert.equal(controls.length, 7);
      for (const b of controls) {
        assert.ok(b.readable && b.hit, b.id + ' has a visible label and real hit target');
        assert.ok(b.width >= 43.9 && b.height >= 44, b.id + ' is at least 44px in both dimensions');
        assert.ok(
          b.x >= 0 && b.y >= 0 && b.x + b.width <= width + 0.1 && b.y + b.height <= height + 0.1,
          b.id + ' fits in the viewport'
        );
      }
    });

    await press('#ctrl-more');
    const drawer = page.locator('#overflow-drawer .drawer-content');
    await drawer.waitFor({ state: 'visible' });
    await press('[data-station-section="0"]');
    await shot('index');
    const indexBox = await drawer.boundingBox();
    await check('compact index', () =>
      assert.ok(
        indexBox.height <= Math.min(440, height * 0.88),
        'Station Index should fit its content, not fill the field'
      )
    );
    await check('habitat map', async () => {
      const old = await page.evaluate(() => Boolean(gameLoop.renderer.enableMiniMap));
      const mapAction = page.locator('#menu-minimap');
      assert.equal(await mapAction.count(), 1, 'Habitat menu provides an actual mouse/touch map toggle');
      assert.equal(await mapAction.getAttribute('aria-pressed'), String(old));
      if (old) {
        await press('#menu-minimap');
        await page.waitForFunction(() => !gameLoop.renderer.lastMiniMap);
        await press('#ctrl-more');
        await press('[data-station-section="0"]');
      }
      await press('#menu-minimap');
      await page.waitForFunction(
        () =>
          gameLoop.renderer.lastMiniMap?.width > 0 &&
          gameLoop.renderer.miniMapOpacity > 0.98 &&
          !document.body.classList.contains('drawer-open')
      );
      const { target, hit, sample } = await page.evaluate(() => {
        const m = gameLoop.renderer.lastMiniMap,
          frac = camera.x < world.width / 2 ? 0.65 : 0.35;
        // WebKit issues real touch pointer coordinates at whole CSS pixels.
        // A fraction of a screen pixel can move a world target by 15+ units.
        const x = Math.floor(m.x + m.width * frac),
          y = Math.floor(m.y + m.height * 0.68);
        const hit = document.elementFromPoint(x, y)?.id;
        return {
          target: [x, y],
          hit,
          sample: {
            x: ((x - m.x) / m.width) * m.worldWidth,
            y: ((y - m.y) / m.height) * m.worldHeight,
            food: world.food.length,
            id: gameState.selectedId
          }
        };
      });
      assert.equal(hit, 'view', 'the map does not overlap a DOM control');
      await point(...target);
      await page.waitForFunction(({ x, y }) => Math.hypot(camera.targetX - x, camera.targetY - y) < 5, sample);
      assert.deepEqual(
        await page.evaluate(() => ({ food: world.food.length, id: gameState.selectedId })),
        { food: sample.food, id: sample.id },
        'map tap travels without tool fall-through'
      );
      await page.waitForFunction(() => !camera.isMoving && gameLoop.renderer.lastMiniMap);
      await shot('map');
      if (!touch) {
        // The real desktop right-side Inspector covers the map at this viewport.
        const bounds = await page.evaluate(() => gameLoop.renderer.lastMiniMap);
        await press('#ctrl-more');
        await press('[data-station-section="3"]');
        await press('#menu-inspector');
        await page.waitForFunction(m => {
          const panel = document.querySelector('#inspector:not(.hidden)');
          const r = panel?.getBoundingClientRect();
          return r && r.left < m.x + m.width && r.right > m.x && r.top < m.y + m.height && r.bottom > m.y;
        }, bounds);
        try {
          await page.waitForFunction(() => !gameLoop.renderer.lastMiniMap);
          const flickered = await page.evaluate(
            () =>
              new Promise(resolve => {
                const start = performance.now();
                const step = now => {
                  if (gameLoop.renderer.lastMiniMap) return resolve(true);
                  if (now - start >= 650) return resolve(false); // at least two coverage polls
                  requestAnimationFrame(step);
                };
                requestAnimationFrame(step);
              })
          );
          assert.equal(flickered, false, 'covered map cannot briefly paint or become clickable');
        } finally {
          await press('#btn-close-inspector');
        }
        await page.waitForFunction(() => gameLoop.renderer.lastMiniMap?.width > 0);
      }
      const invisible = await page.evaluate(() => {
        const renderer = gameLoop.renderer,
          ctx = renderer.ctx;
        const before = renderer.lastMiniMap;
        renderer.miniMapOpacity = 0.005;
        renderer.drawMiniMap(world, {
          cameraMoving: true,
          viewportWidth: camera.viewportWidth,
          viewportHeight: camera.viewportHeight
        });
        return {
          hadMap: !!before,
          hasInvisibleTarget: !!renderer.lastMiniMap,
          backing: [ctx.canvas.width, ctx.canvas.height]
        };
      });
      assert.ok(invisible.hadMap, 'test has genuinely visible map before fade');
      assert.equal(invisible.hasInvisibleTarget, false, 'fully faded map cannot still intercept a field tap');
    });
    if ((await page.locator('#overflow-drawer').getAttribute('aria-hidden')) === 'false')
      await press('#overflow-drawer-close');
    await check('existing notebook', async () => {
      await press('#field-notes-open');
      await page.locator('#field-notes[open]').waitFor({ state: 'visible' });
      await shot('notes');
      await press('#field-close');
      await page.locator('#field-notes').waitFor({ state: 'hidden' });
    });
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        name,
        titleCanvasRepaints: homeRepaints,
        playButtons: controls,
        indexHeight: indexBox.height,
        pageErrors: errors
      })
    );
  } finally {
    await browser.close();
  }
}
assert.deepEqual(failures, []);
