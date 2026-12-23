import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14914';
for (const [name, engine, touch] of [['desktop', chromium, false], ['phone', webkit, true]]) {
  const browser = await engine.launch();
  let release;
  const boot = new Promise(r => (release = r));
  try {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: touch, hasTouch: touch, serviceWorkers: 'block'
    });
    const errors = [];
    const consoleModules = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (/\/debug-console(?:-[\w-]+)?\.js$/.test(new URL(request.url()).pathname)) consoleModules.push(request.url());
    });
    let held = false;
    await page.route(/\/(assets\/index-[^/]+\.js|src\/main\.js)(?:\?|$)/, async route => {
      held = true;
      await boot;
      await route.continue();
    });
    await page.goto(base, { waitUntil: 'commit' });
    const guided = page.locator('#btn-guided-run');
    await guided.waitFor({ state: 'visible' });
    assert.equal(held, true, 'test must actually hold the startup module');
    assert.equal(await page.locator('.home-actions button:disabled').count(), 5, 'all five actions wait for handlers');
    assert.equal(await page.locator('.home-actions').getAttribute('aria-busy'), 'true');
    assert.match(await page.locator('#field-route-readiness').innerText(), /preparing/i);
    release();
    if (touch) await guided.tap();
    else await guided.click();
    await page.locator('#field-subject:visible').waitFor({ timeout: 15000 });
    assert.equal(await page.locator('#home-page').isVisible(), false);
    const state = await page.evaluate(() => JSON.parse(window.render_game_to_text()));
    assert.ok(state.summary.totalCreatures > 0);
    await page.waitForFunction(() => typeof window.snapshotTools?.takeSnapshot === 'function');
    assert.deepEqual(consoleModules, [], 'ordinary boot must not fetch the optional developer console');
    const result = await page.evaluate(async () => {
      const current = await window.debug.ensure();
      current.toggle();
      const opened = current.isActive;
      current.toggle();
      const legacy = [];
      if ([...document.scripts].some(el => /\/assets\/index-[\w-]+\.js$/.test(el.src))) {
        for (const filename of ['debug-console-BawBcbRX.js', 'debug-console-B_u5YRUm.js']) {
          const module = await import('/assets/' + filename);
          legacy.push(module.DebugConsole === current.constructor);
        }
      }
      return { opened, closed: !current.isActive, legacy };
    });
    assert.ok(result.opened && result.closed, 'the real optional console still opens and closes');
    assert.ok(result.legacy.every(Boolean), 'old clients get the identical on-demand console constructor');
    assert.deepEqual(errors, []);
    console.log(name, 'cold boot: first enabled input starts the game; console is on demand, old client URLs work.');
  } finally {
    release();
    await browser.close();
  }
}
