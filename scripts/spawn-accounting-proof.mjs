import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:15414/');
for (const [label, engine, viewport, touch, worker] of [
  ['desktop-main', chromium, { width: 1280, height: 800 }, false, false],
  ['desktop-worker', chromium, { width: 1280, height: 800 }, false, true],
  ['touch-main', webkit, { width: 390, height: 844 }, true, false],
  ['touch-worker', webkit, { width: 390, height: 844 }, true, true]
]) {
  if (process.env.CREATURE_SPAWN_PROFILE && process.env.CREATURE_SPAWN_PROFILE !== label) continue;
  const browser = await engine.launch();
  try {
    const p = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch, acceptDownloads: true });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const act = selector => (touch ? p.locator(selector).tap() : p.locator(selector).click());
    const read = () =>
      p.evaluate(() => ({
        paused: gameState.paused,
        workerMode: world.isWorker === true,
        animals: world.creatures.length,
        ids: world.creatures.map(c => c.id),
        placed: gameDirector.sessionGoals.serialize().counters.manualSpawns
      }));
    const pause = async () => {
      if (!(await read()).paused) await act('#ctrl-pause');
      await p.waitForFunction(() => gameState.paused);
    };
    const place = async (index, before, type = 'herbivore') => {
      if (await p.evaluate(value => tools.mode !== 'spawn' || gameState.selectedCreatureType !== value, type)) {
        await act('#ctrl-spawn');
        await act('#spawn-drawer [data-creature=' + type + ']');
        await act('#spawn-drawer-confirm');
      }
      const points = await p.evaluate(() => {
        const canvas = document.getElementById('view');
        const result = [];
        for (let row = 0; row < 4; row++)
          for (let col = 0; col < 5; col++) {
            const x = Math.round(innerWidth * (0.19 + col * 0.13));
            const y = Math.round(innerHeight * (0.29 + row * 0.1));
            if (document.elementFromPoint(x, y) === canvas) result.push([x, y]);
          }
        return result;
      });
      assert.ok(points.length >= 3, 'at least three real habitat points available');
      if (touch) await p.touchscreen.tap(...points[index]);
      else await p.mouse.click(...points[index]);
      await p.waitForFunction(n => world.creatures.length === n, before.animals + 1);
      const after = await read();
      assert.equal(after.placed - before.placed, 1, 'one actual placement must count once');
      const created = await p.evaluate(ids => {
        const creature = world.creatures.find(c => !ids.includes(c.id));
        const gene = value => Number(value?.expressed ?? value ?? 0);
        return { predator: !!gene(creature?.genes.predator), aquatic: gene(creature?.genes.aquatic) };
      }, before.ids);
      assert.equal(created.predator, type === 'predator', 'the selected diet role must match the actual animal');
      assert.equal(created.aquatic > 0.5, type === 'aquatic', 'the selected aquatic role must match the actual animal');
      return after;
    };

    const url = new URL(base);
    url.searchParams.set('devtools', '1');
    if (!worker) url.searchParams.set('worker', '0');
    await p.goto(url.toString(), { waitUntil: 'domcontentloaded' });
    await act('#btn-new-game');
    const skipTutorial = p.locator('#tutorial-skip');
    if (await skipTutorial.waitFor({ state: 'visible', timeout: 2200 }).then(() => true, () => false))
      await act('#tutorial-skip');
    await p.waitForFunction(() => world.t > 0.45 && world.creatures.length > 30);
    await pause();
    const untouched = await read();
    assert.equal(untouched.workerMode, worker);
    assert.equal(untouched.placed, 0, 'an untouched Sandbox has no player placements');

    const one = await place(0, untouched, 'predator');
    const two = await place(1, one, 'aquatic');
    assert.equal(two.placed, 2);
    await act('#ctrl-inspect');
    await act('#ctrl-more');
    await act('[data-station-section="4"]');
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      act('#overflow-drawer [data-action="save"]')
    ]);
    const savedAt = await read();
    const savePath = await download.path();
    const wire = await readFile(savePath, 'utf8');
    assert.ok(wire.length > 1000);

    const extra = await place(2, savedAt);
    assert.equal(extra.placed, 3);
    await act('#ctrl-more');
    await act('[data-station-section="4"]');
    const [chooser] = await Promise.all([
      p.waitForEvent('filechooser'),
      act('#overflow-drawer [data-action="load"]')
    ]);
    await chooser.setFiles(savePath);
    await p.waitForFunction(
      expected =>
        world.creatures.length === expected.animals &&
        gameDirector.sessionGoals.serialize().counters.manualSpawns === expected.placed,
      savedAt
    );
    const loaded = await read();
    assert.equal(loaded.placed, 2, 'file restore rewinds placement progress');
    assert.equal((await place(2, loaded)).placed, 3, 'a new placement after load increments once');

    // Continue uses the actual downloaded bytes in a fresh page. Founder
    // setup and any pending worker startup messages must not alter the save.
    await p.evaluate(raw => localStorage.setItem('creature-sim-autosave', raw), wire);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await act('#btn-continue');
    await p.waitForFunction(
      n => world.creatures.length >= n && gameDirector.sessionGoals.serialize().counters.manualSpawns === 2,
      savedAt.animals
    );
    await pause();
    assert.equal((await read()).placed, 2, 'Continue keeps the exact saved count');
    assert.deepEqual(errors, []);
    console.log(label, 'untouched 0; real predator, aquatic and grazer counted 1/2/3; file and Continue restored exactly');
  } finally {
    await browser.close();
  }
}
