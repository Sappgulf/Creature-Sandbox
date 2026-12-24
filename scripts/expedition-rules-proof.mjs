import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { fileURLToPath } from 'node:url';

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
    await page.reload({ waitUntil: 'domcontentloaded' });
    await press('[data-field-route=drought_rescue]');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).playable.scenario?.id === 'drought_rescue');
    await press('#ctrl-pause');
    await press('#field-subject');
    await page.waitForFunction(() => gameState.selectedId != null);
    await press('#ctrl-more');
    await press('[data-station-section="4"]');
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      press('#overflow-drawer [data-action="load"]')
    ]);
    await chooser.setFiles(fileURLToPath(new URL('./fixtures/save-v2.json', import.meta.url)));
    // The v2 fixture contains one dead animal; migrations can preserve it as
    // a historic corpse rather than count it as a live creature.
    await page.waitForFunction(() => world.width === 100 && world.height === 100);
    const state = await page.evaluate(() => ({
      expedition: JSON.parse(render_game_to_text()).playable.active,
      selected: gameState.selectedId,
      pinned: gameState.pinnedId
    }));
    assert.deepEqual(
      state,
      { expedition: false, selected: null, pinned: null },
      'a true v2 import has no Drought objective or old selection'
    );
    await page.waitForFunction(() => document.querySelector('#field-kicker').textContent.includes('LIVING HABITAT'));
    assert.equal(await mode.isEnabled(), true, 'the inapplicable expedition lock is gone');
    assert.deepEqual(errors, []);
    console.log(`${label}: Drought rules, Leave and v2 sandbox import passed without stale expedition or selection`);
  } finally {
    await browser.close();
  }
}
