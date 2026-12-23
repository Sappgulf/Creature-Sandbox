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
  const feedOne = id =>
    page.evaluate(id => {
      const w = window.world,
        c = w.getAnyCreatureById(id);
      // Move the fixture grazer to the *existing* planted patch. The world steps
      // and real foraging event (not a synthetic journal notification) decide the result.
      const site = gameState.fieldSite;
      c.x = site.x;
      c.y = site.y;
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
  const result = await feedOne(id);
  await page.waitForFunction(
    () =>
      /seen eating nearby/.test(document.getElementById('field-observation').textContent) &&
      !document.getElementById('field-observation').textContent.includes('No hungry')
  );
  console.log(result, await page.locator('#field-observation').innerText());
  assert.ok(result.ate > 0);
  const other = await page.evaluate(
    id =>
      world.creatures.find(c => c.id !== id && c.alive && !c.genes.predator && (Number(c.genes.diet) || 0) < 0.3)?.id,
    id
  );
  assert.ok(other != null);
  const second = await feedOne(other);
  assert.ok(second.ate > 0, 'second real grazer ate');
  await page.waitForFunction(() =>
    /Two different animals spotted/.test(document.getElementById('field-trail').textContent)
  );
  assert.equal(await page.locator('#field-last-visitor').innerText(), 'See visitor #' + other);
  await page.locator('#field-last-visitor').click();
  await page.waitForFunction(
    id => gameState.selectedId === id && camera.followTarget === id && !document.querySelector('#field-notes').open,
    other
  );
  console.log('Real two-visitor challenge and jump to the last living visitor passed', id, other);
} finally {
  await b.close();
}

// Shipping worker: thaw two hungry grazers in an isolated saved habitat. We
// don't send an eat event or increment a counter: only native foraging can
// finish the watch and unlock the last-visitor button.
const { webkit } = await import('playwright');
const phone = await webkit.launch();
try {
  const page = await phone.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const base = (process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14915').replace(/\/$/, '');
  const tap = s => page.locator(s).tap();
  await page.goto(base + '/?worker=1&devtools=1');
  await tap('#btn-guided-run');
  await page.waitForFunction(() => world.isWorker && world.creatures.length === 30 && world.t > 0);
  await tap('#ctrl-pause');
  await page.waitForFunction(() => gameState.paused);
  const ids = await page.evaluate(async () => {
    const snapshot = await new Promise(resolve => {
      const listener = e => {
        if (e.data.type === 'FIELD_CAPTURED') {
          world.worker.removeEventListener('message', listener);
          resolve(e.data.data);
        }
      };
      world.worker.addEventListener('message', listener);
      world.worker.postMessage({ type: 'FIELD_CAPTURE' });
    });
    const save = snapshot.state;
    const pair = save.creatures
      .filter(c => c.alive && !c.genes?.predator && (Number(c.genes?.diet) || 0) < 0.3)
      .slice(0, 2);
    if (pair.length !== 2) throw new Error('Fixture needs two living grazers');
    save.creatures = pair;
    save.food = [];
    for (let i = 0; i < 2; i++) {
      const c = pair[i];
      c.x = save.width / 2 + (i === 0 ? 0 : 8);
      c.y = save.height / 2;
      c.vx = 0;
      c.vy = 0;
      c.energy = 8;
      c.needs = { ...c.needs, hunger: 98, lastEatAt: -100 };
      c.target = null;
    }
    world.importState(save, snapshot.version);
    return pair.map(c => c.id);
  });
  await page.waitForFunction(() => world.creatures.length === 2 && world.food.length === 0);
  await page.evaluate(id => gameState.selectCreature(id), ids[0]);
  await tap('#field-notes-open');
  await tap('#field-feed');
  await page.waitForFunction(() => world.food.length >= 16);
  await tap('#field-close');
  await tap('#ctrl-pause');
  await page.waitForFunction(() => gameState.fieldSite?.feeders.size === 2, null, { timeout: 30000 });
  await tap('#field-notes-open');
  await page.waitForFunction(() =>
    document.querySelector('#field-trail').textContent.includes('Two different animals spotted')
  );
  const observed = await page.evaluate(() => [...gameState.fieldSite.feeders]);
  assert.deepEqual(
    [...observed].sort((a, b) => a - b),
    [...ids].sort((a, b) => a - b)
  );
  await tap('#field-last-visitor');
  await page.waitForFunction(
    () => gameState.selectedId === gameState.fieldSite.last && camera.followTarget === gameState.fieldSite.last
  );
  console.log('Touch WebKit / native Worker: both hungry grazers really visited; followed last visitor', observed);
} finally {
  await phone.close();
}
