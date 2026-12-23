import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
const url = (process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14914').replace(/\/$/, '');
await mkdir('output/field-patch', { recursive: true });
for (const [label, engine, width, height, worker, touch] of [
  ['desktop', chromium, 1280, 800, 0, false],
  ['touch', webkit, 390, 844, 1, true]
]) {
  const b = await engine.launch();
  try {
    const page = await b.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    const err = [];
    page.on('pageerror', e => err.push(e.message));
    const press = s => (touch ? page.locator(s).tap() : page.locator(s).click());
    await page.goto(url + '/?worker=' + worker + '&devtools=1');
    await press('#btn-guided-run');
    await page.waitForFunction(() => window.world?.creatures?.length > 0);
    await press('#ctrl-pause');
    await page.waitForFunction(() => gameState.paused);
    if (!touch) {
      await press('#ctrl-food');
      const before = await page.evaluate(() => world.food.length);
      const m = await page.evaluate(() => {
        const m = gameLoop.renderer.lastMiniMap;
        return { x: m.x + m.width * 0.18, y: m.y + m.height * 0.5 };
      });
      await page.mouse.click(m.x, m.y);
      await press('#field-subject'); // Done; do not trigger an intervention.
      await press('#field-notes-open');
      assert.equal(await page.evaluate(() => world.food.length), before, 'map travel must not place food');
      assert.match(
        await page.locator('#field-observation').innerText(),
        /No intervention yet/,
        'map travel must not invent a feeding patch'
      );
      await press('#field-close');
    }
    await press('#field-subject');
    const steps = await page.evaluate(() => JSON.parse(render_game_to_text()).playable.guidedSteps);
    assert.ok(steps.includes('observe'), 'a real paused Inspect must credit Observe without waiting for a simulation tick');
    await press('#field-notes-open');
    await press('#field-feed');
    await page.waitForFunction(() => /Food patch/.test(document.querySelector('#field-observation').textContent));
    const origin = await page.evaluate(() => {
      const c = world.creatures.find(c => c.id === gameState.selectedId);
      return { x: c.x, y: c.y };
    });
    await page.locator('#field-revisit').scrollIntoViewIfNeeded();
    const dimensions = await page.locator('#field-revisit').boundingBox();
    assert.ok(dimensions.height >= 44 && dimensions.width >= 44);
    await page.screenshot({ path: 'output/field-patch/' + label + '-notes.png' });
    const pop = await page.evaluate(() => world.creatures.length);
    await press('#field-close');
    await page.evaluate(() => {
      camera.followMode = 'free';
      camera.followTarget = null;
      camera.jumpTo(50, 50);
    });
    await press('#field-notes-open');
    await press('#field-revisit');
    await page.waitForFunction(
      o => !document.querySelector('#field-notes').open && Math.hypot(camera.x - o.x, camera.y - o.y) < 32,
      origin
    );
    await page.waitForFunction(
      () => gameState.fieldSite?.kind === 'food' && gameState.fieldSite.spotlightUntil > performance.now()
    );
    assert.equal(await page.evaluate(() => world.creatures.length), pop, 'scouting does not change the simulation');
    assert.equal(await page.evaluate(() => gameState.paused), true, 'scouting preserves game pace');
    await page.screenshot({ path: 'output/field-patch/' + label + '-revisit.png' });
    assert.deepEqual(err, []);
    console.log(
      label,
      'field site: travel without a false intervention; patch revisit and marker, paused simulation preserved'
    );
  } finally {
    await b.close();
  }
}
