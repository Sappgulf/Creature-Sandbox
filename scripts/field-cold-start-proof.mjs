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
    console.log(name, 'cold boot: disabled while loading; first enabled input starts a populated expedition.');
  } finally {
    release();
    await browser.close();
  }
}
