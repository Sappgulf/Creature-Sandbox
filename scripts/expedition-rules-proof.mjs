import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:15414/');
for (const [label, engine, viewport, touch, worker] of [
  ['desktop', chromium, { width: 1280, height: 800 }, false, '0'],
  ['phone', webkit, { width: 390, height: 844 }, true, '1']
]) {
  if (process.env.CREATURE_RULES_PROFILE && process.env.CREATURE_RULES_PROFILE !== label) continue;
  const browser = await engine.launch();
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = selector => (touch ? page.locator(selector).tap() : page.locator(selector).click());
  const readings = () =>
    page.evaluate(() => ({
      foodRate: world.environment.foodRateMultiplier,
      autobalance: world.autoBalanceSettings.enabled,
      ids: gameDirector.getSnapshot().objectives.cards.map(goal => goal.id)
    }));
  try {
    const url = new URL(base);
    url.searchParams.set('worker', worker);
    url.searchParams.set('devtools', '1');
    await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
    await press('[data-field-route=drought_rescue]');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).playable.scenario?.id === 'drought_rescue');
    await press('#ctrl-pause');
    await press('#ctrl-more');
    await press('[data-station-section="1"]');
    await press('#menu-mode');
    const mode = page.locator('#mode-cycle');
    await mode.waitFor({ state: 'visible' });
    const before = await readings();
    assert.equal(before.autobalance, false);
    assert.equal(before.foodRate, 0.22);
    assert.ok(before.ids.length > 2 && before.ids.every(id => id.startsWith('drought_rescue')));
    if (await mode.isEnabled()) await press('#mode-cycle');
    const reroll = page.locator('#refresh-goals');
    if ((await reroll.isVisible()) && (await reroll.isEnabled())) await press('#refresh-goals');
    assert.deepEqual(
      await readings(),
      before,
      'sandbox preset and quick goals must not replace the active expedition rules'
    );
    assert.equal(await mode.isDisabled(), true, 'mode control explains that the expedition owns its rules');
    assert.equal(
      await page.locator('#session-goals-card').isVisible(),
      false,
      'show real expedition goals, not a duplicate rolling list'
    );
    await press('#playable-scenario-leave');
    await page.waitForFunction(() => !JSON.parse(render_game_to_text()).playable.active);
    assert.equal(await mode.isEnabled(), true, 'sandbox preset is available again after explicitly leaving');
    assert.equal((await readings()).autobalance, true, 'remaining sandbox should use its own balance rules');
    assert.equal((await readings()).foodRate, 1, 'remaining sandbox uses its own food rules');
    assert.ok((await readings()).ids.every(id => !id.startsWith('drought_rescue')));
    assert.deepEqual(errors, []);
    console.log(`${label}: authored Drought rules stayed in charge; Leave reopened sandbox setup and goals`);
  } finally {
    await browser.close();
  }
}
