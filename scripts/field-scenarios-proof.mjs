import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { PLAYABLE_SCENARIOS } from '../creature-sim/src/playable-scenarios.js';
const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14915/';
for (const [name, engine, width, height, touch] of [
  ['desktop', chromium, 1200, 760, false],
  ['phone', webkit, 390, 844, true]
]) {
  const browser = await engine.launch();
  try {
    for (const [selector, expected] of [
      ['#btn-guided-run', 'first_ecosystem'],
      ['[data-field-route=drought_rescue]', 'drought_rescue'],
      ['[data-field-route=lineage_guardian]', 'lineage_guardian']
    ]) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
      const page = await ctx.newPage();
      await page.goto(base + '?devtools=1');
      const choice = page.locator(selector);
      if (touch) await choice.tap();
      else await choice.click();
      await page.locator('#field-subject:visible').waitFor();
      const inspect = await page.evaluate(() => ({
        id: window.gameDirector.playableScenarios.activeRun.id,
        alive: window.world.creatures.length,
        visible: window.world.creatures.filter(
          c =>
            Math.abs(c.x - camera.x) * camera.zoom < innerWidth / 2 &&
            Math.abs(c.y - camera.y) * camera.zoom < innerHeight / 2
        ).length
      }));
      assert.equal(inspect.id, expected);
      assert.ok(inspect.visible > 0);
      console.log(name, 'starter', expected, inspect);
      await ctx.close();
    }
    const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    await page.goto(base + '?worker=0&devtools=1');
    await page.locator('#btn-new-game').click();
    await page.waitForFunction(() => window.world?.creatureManager && window.gameDirector?.playableScenarios);
    const results = await page.evaluate(
      async ids => {
        const r = [];
        for (const id of ids) {
          const ps = window.gameDirector.playableScenarios;
          window.gameDirector.startScenario(id, { announce: false });
          for (let n = 0; n < 60; n++) window.world.step(1 / 30);
          const run = ps.activeRun;
          r.push({ id: run.id, animals: window.world.creatures.filter(c => c.alive).length });
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        return r;
      },
      PLAYABLE_SCENARIOS.map(x => x.id)
    );
    assert.deepEqual(
      results.map(x => x.id),
      PLAYABLE_SCENARIOS.map(x => x.id)
    );
    assert.ok(results.every(r => r.animals > 0));
    console.log(name, '18 native scenario starts:', results.map(r => r.id + '=' + r.animals).join(' '));
  } finally {
    await browser.close();
  }
}
