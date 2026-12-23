// Fixture-assisted lifecycle through real simulation methods, isolated from user saves.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const b = await chromium.launch();
try {
  const page = await b.newPage({ viewport: { width: 1180, height: 760 } });
  const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14914/';
  await page.goto(base + '?worker=0&devtools=1');
  await page.locator('#btn-guided-run').click();
  await page.locator('#field-subject:visible').click();
  await page.locator('#field-notes-open').click();
  await page.locator('[data-field-tab=family]').click();
  await page.locator('#field-pin').click();
  const { root, child, birthsBefore, birthsAfter } = await page.evaluate(() => {
    const root = window.world.creatures.find(c => c.id === window.gameState.selectedId);
    const before = JSON.parse(window.render_game_to_text()).moments.summary.births;
    window.gameState.paused = true;
    const baby = window.world.creatureManager.spawnChild(root);
    return {
      root: root.id,
      child: baby.id,
      birthsBefore: before,
      birthsAfter: JSON.parse(window.render_game_to_text()).moments.summary.births
    };
  });
  assert.equal(birthsAfter, birthsBefore + 1);
  await page.waitForFunction(
    ({ root, child }) =>
      document.getElementById('field-tree').textContent.includes('Parent #' + root + ' → offspring #' + child),
    { root, child }
  );
  const tree = await page.locator('#field-tree').innerText();
  assert.match(tree, /Speed gene [\d.]+ → [\d.]+/);
  assert.match(tree, /Sensing gene [\d.]+ → [\d.]+/);
  const remove = id =>
    page.evaluate(id => {
      const w = window.world,
        c = w.getAnyCreatureById(id);
      c.alive = false;
      w.creatureManager.removeCreature(c);
    }, id);
  await remove(root);
  await page.waitForFunction(
    id => document.getElementById('field-family-info').textContent.includes('Watching #' + id),
    child
  );
  await remove(child);
  await page.waitForFunction(() =>
    document.getElementById('field-family-info').textContent.includes('No living descendant')
  );
  console.log(
    'Native lifecycle fixture passed: ' +
      tree +
      '; after parent loss tracking moved to the actual offspring, extinct only after final loss.'
  );
} finally {
  await b.close();
}
