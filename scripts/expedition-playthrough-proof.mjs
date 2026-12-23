import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium, webkit } from 'playwright';

const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14914/';
const out = process.env.CREATURE_EXPEDITION_OUT || 'output/expedition-playthrough';
const testing = process.env.CREATURE_EXPEDITION_PROFILE || 'all';
const profiles = [
  ['desktop', chromium, 1280, 800, false, true],
  ['phone', webkit, 390, 844, true, false]
];
await mkdir(out, { recursive: true });
for (const [label, engine, width, height, touch, worker] of profiles) {
  if (testing !== 'all' && testing !== label) continue;
  const b = await engine.launch({
    executablePath: touch ? process.env.CREATURE_WEBKIT_BINARY : process.env.CREATURE_CHROMIUM_BINARY
  });
  const page = await b.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    acceptDownloads: true
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const click = selector => (touch ? page.locator(selector).tap() : page.locator(selector).click());
  const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
  const tapHabitat = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const wait = (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { polling: 100, timeout });
  const notes = async () => {
    await click('#field-notes-open');
    await page.locator('#field-notes[open]').waitFor();
  };
  const menu = () => click('#ctrl-more');
  const shot = name => page.screenshot({ path: path.join(out, label + '-' + name + '.png') });

  try {
    const url = new URL(base);
    if (!worker) url.searchParams.set('worker', '0');
    await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
    await click('#btn-guided-run');
    await page.locator('#field-subject:visible').waitFor();
    assert.equal((await state()).systems.workerMode, worker);
    assert.match(await page.locator('#field-kicker').innerText(), /HERD RESCUE.*2:00/);
    await shot('habitat');
    await click('#field-subject');
    await notes();
    assert.match(await page.locator('#field-goals').innerText(), /25 creatures/);
    await click('#field-feed');
    assert.match(await page.locator('#field-observation').innerText(), /Food patch/);
    await click('[data-field-tab=family]');
    await click('#field-pin');
    assert.match(await page.locator('#field-family-info').innerText(), /Watching #/);
    await shot('family');
    await click('#field-close');
    await wait(() => JSON.parse(render_game_to_text()).playable.guidedSteps.includes('discover'));
    assert.deepEqual(new Set((await state()).playable.guidedSteps), new Set(['observe', 'influence', 'discover']));

    // A compact phone defaults to Battery Saver; change it through the real
    // Settings button, not through storage or a test-only simulation API.
    await menu();
    if ((await page.locator('#menu-mobile-battery').getAttribute('aria-pressed')) === 'true') {
      await click('#station-nav button:nth-child(5)');
      await click('#menu-mobile-battery');
      if (await page.locator('#overflow-drawer').isVisible()) await click('#overflow-drawer-close');
      await menu();
    }
    // Save/Load is exercised below with an actual file.
    if (!(await page.locator('#overflow-drawer').isVisible())) await menu();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      click('#overflow-drawer [data-action="save"]')
    ]);
    const file = await download.path();
    assert.ok(file, 'received an actual save file');
    const savedState = await state();
    assert.equal(savedState.playable.scenario.id, 'first_ecosystem');
    // Move on before loading so a no-op upload cannot pass by reading
    // the same still-active run and checklist from before the load.
    await wait(
      seconds => JSON.parse(render_game_to_text()).summary.worldTime >= seconds,
      savedState.summary.worldTime + 4
    );
    await click('#ctrl-pause');
    await page.waitForTimeout(350);
    const stopped = (await state()).summary.worldTime;
    await page.waitForTimeout(500);
    assert.equal((await state()).summary.worldTime, stopped, 'paused simulation must not drift');
    if (!(await page.locator('#overflow-drawer').isVisible())) await menu();
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      click('#overflow-drawer [data-action="load"]')
    ]);
    await chooser.setFiles(file);
    await wait(maximum => {
      const x = JSON.parse(render_game_to_text());
      return x.summary.worldTime <= maximum && x.playable.guidedSteps.includes('discover');
    }, stopped - 2);
    assert.ok(Math.abs((await state()).summary.worldTime - savedState.summary.worldTime) < 3);
    assert.deepEqual(new Set((await state()).playable.guidedSteps), new Set(['observe', 'influence', 'discover']));
    if ((await state()).ui.paused) await click('#ctrl-pause');

    // Use the player-visible pace control. The clock must still be real time
    // in the simulation, not a smoke step, mocked clock or forced completion.
    await notes();
    await click('[data-field-tab=observe]');
    await click('#field-pace');
    assert.equal((await state()).ui.speed, 4);
    await click('#field-close');

    const startedAt = (await state()).summary.worldTime;
    const realStart = Date.now();
    // Feed the visible herd with the regular brush in addition to the
    // special field kit. These are pointer/touch inputs, never sim writes.
    let reinforcements = 0;
    // Keep monitoring the actual goals after the minimum time. A surviving
    // but stressed herd may still need care rather than a long idle wait.
    for (const target of [12, 26, 40, 54, 68, 82, 96, 110, 125, 140, 160, 180, 200, 220, 240, 260, 280, 300]) {
      await wait(
        seconds => {
          const x = JSON.parse(render_game_to_text());
          return x.summary.worldTime >= seconds || x.playable.state !== 'running';
        },
        target,
        95000
      );
      const reading = await state();
      assert.ok(reading.playable.active, 'Herd Rescue must not silently revert to sandbox');
      if (reading.playable.state === 'complete') break;
      const pts = reading.visibleCreatures
        .filter(c => c.diet < 0.7)
        .sort((a, b) => a.energy - b.energy)
        .map(c => [
          (c.x - reading.camera.x) * reading.camera.zoom + width / 2,
          (c.y - reading.camera.y) * reading.camera.zoom + height / 2
        ])
        .filter(([x, y]) => x > 30 && x < width - 30 && y > 110 && y < height - 150)
        .slice(0, 4);
      if (reading.ui.tool !== 'food') await click('#ctrl-food');
      for (const [x, y] of pts.length ? pts : [[width / 2, height / 2]]) await tapHabitat(x, y);

      // Only count a real player placement. A fixed phone coordinate can sit
      // under the dossier or a control; counting the attempted taps hid that.
      if (target >= 54 && reading.playable.metrics.alive < 35 && reinforcements < 65) {
        await click('#ctrl-pause');
        await wait(() => JSON.parse(render_game_to_text()).ui.paused);
        const before = await state();
        const add = Math.min(16, 38 - before.playable.metrics.alive, 65 - reinforcements);
        if (add > 0 && before.playable.state === 'running') {
          await click('#ctrl-spawn');
          await click('#spawn-drawer [data-creature="herbivore"]');
          await click('#spawn-drawer-confirm');
          const open = await page.evaluate(() => {
            const canvas = document.querySelector('#view'),
              points = [];
            for (let row = 0; row < 5; row++)
              for (let col = 0; col < 7; col++) {
                const x = Math.round(innerWidth * (0.2 + 0.09 * col)),
                  y = Math.round(innerHeight * (0.28 + 0.055 * row));
                if (document.elementFromPoint(x, y) === canvas) points.push([x, y]);
              }
            return points;
          });
          assert.ok(open.length >= 3, 'uncovered habitat must remain available to touch');
          for (let i = 0; i < add; i++) await tapHabitat(...open[Math.floor((i * open.length) / add)]);
          // The paused world cannot grow through ordinary reproduction. Check
          // the actual count so a tap eaten by an overlay cannot pass.
          await wait(
            n => JSON.parse(render_game_to_text()).summary.totalCreatures >= n,
            before.summary.totalCreatures + add,
            8000
          );
          reinforcements += add;
          await click('#ctrl-inspect');
        }
        await click('#ctrl-pause');
      }
      if (target >= 96 && reading.playable.metrics.averageStress > 55) {
        await notes();
        await click('[data-field-tab=observe]');
        if (await page.locator('#field-refuge').isEnabled()) await click('#field-refuge');
        await click('#field-close');
      }
    }
    await wait(() => JSON.parse(render_game_to_text()).playable.state === 'complete', null, 95000);
    const result = (await state()).playable;
    assert.ok(result.elapsed >= 120 && result.metrics.alive >= 25);
    assert.ok(result.guidedSteps.includes('preserve'));
    assert.ok(result.result?.score > 0);
    await page.locator('.scenario-result-card[data-state="complete"]').waitFor({ timeout: 15000 });
    assert.match(
      await page.locator('.scenario-result-card').innerText(),
      new RegExp(result.result.medal + '.*' + result.result.score)
    );
    await shot('result');
    await wait(seconds => JSON.parse(render_game_to_text()).summary.worldTime >= seconds, result.elapsed + 5, 25000);
    const continued = await state();
    assert.ok(continued.summary.worldTime > result.elapsed);
    assert.deepEqual(continued.playable.result, result.result);
    assert.equal(continued.playable.elapsed, result.elapsed);
    assert.equal(continued.playable.metrics.alive, result.metrics.alive);
    assert.deepEqual(errors, []);
    console.log(
      label,
      worker ? 'worker' : 'main-thread',
      'finished with',
      result.metrics.alive,
      'at',
      result.elapsed.toFixed(1),
      'simulation seconds,',
      result.result.medal,
      result.result.score,
      '|',
      Math.round(Date.now() - realStart),
      'ms wall from',
      startedAt,
      'sim s | verified player spawns:',
      reinforcements,
      '| actual save/load rewind, pause, 4×, frozen result, zero page errors'
    );
  } catch (error) {
    const x = await state().catch(() => null);
    console.error(label, 'at failure:', x && JSON.stringify({ ui: x.ui, summary: x.summary, playable: x.playable }));
    await shot('failure').catch(() => {});
    throw error;
  } finally {
    await b.close();
  }
}
