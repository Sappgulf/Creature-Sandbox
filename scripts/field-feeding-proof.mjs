import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch();
try {
  const page = await b.newPage();
  await page.goto((process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14915/') + '?worker=0&devtools=1');
  await page.locator('#btn-guided-run').click();
  await page.locator('#field-subject:visible').click();
  const id = await page.evaluate(() => {
    window.gameState.paused = true;
    const c = window.world.creatures.find(c => c.alive && !c.genes.predator && (Number(c.genes.diet) || 0) < 0.3);
    window.gameState.selectCreature(c.id);
    return c.id;
  });
  await page.locator('#field-notes-open').click();
  await page.locator('#field-feed').click();
  const result = await page.evaluate(id => {
    const w = window.world,
      c = w.getAnyCreatureById(id);
    c.needs.hunger = 98;
    c.needs.lastEatAt = -100;
    c.energy = 8;
    c._eatTimer = 4;
    c.vx = 0;
    c.vy = 0;
    const patch = w.food
      .filter(f => f.type === 'grass')
      .sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    c.x = patch.x;
    c.y = patch.y;
    const at = c.stats.food;
    for (let i = 0; i < 180 && c.stats.food === at; i++) w.step(1 / 30);
    return { id: c.id, ate: c.stats.food - at, pose: c.animation.state };
  }, id);
  await page.waitForFunction(
    () =>
      /seen eating nearby/.test(document.getElementById('field-observation').textContent) &&
      !document.getElementById('field-observation').textContent.includes('No hungry')
  );
  console.log(result, await page.locator('#field-observation').innerText());
  assert.ok(result.ate > 0);
} finally {
  await b.close();
}
