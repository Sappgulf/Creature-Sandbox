import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:15414/');
const out = process.env.CREATURE_FIELD_CONTINUITY_OUT || 'output/field-continuity';
const focus = process.env.CREATURE_FIELD_CONTINUITY_CASE || 'all';
await mkdir(out, { recursive: true });

for (const [label, engine, viewport, touch, worker] of [
  ['desktop', chromium, { width: 1280, height: 800 }, false, '0'],
  ['phone', webkit, { width: 390, height: 844 }, true, '1']
]) {
  if (process.env.CREATURE_FIELD_CONTINUITY_PROFILE && process.env.CREATURE_FIELD_CONTINUITY_PROFILE !== label)
    continue;
  const browser = await engine.launch();
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const act = selector => (touch ? page.locator(selector).tap() : page.locator(selector).click());
  const state = () => page.evaluate(() => JSON.parse(render_game_to_text()));
  const openNotes = () => act('#field-notes-open');
  const closeNotes = () => act('#field-close');
  const tab = name => act('[data-field-tab=' + name + ']');
  const start = async () => {
    const url = new URL(base);
    url.searchParams.set('worker', worker);
    await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
    await act('#btn-guided-run');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).summary.totalCreatures >= 30);
    await act('#ctrl-pause');
    await page.waitForFunction(() => JSON.parse(render_game_to_text()).ui.paused);
    assert.equal((await state()).systems.workerMode, worker === '1');
  };

  try {
    await start();
    await act('#field-subject');
    if (focus === 'guide' || focus === 'all') {
      assert.equal(
        await page.locator('#field-subject').innerText(),
        'Plant food',
        'the next first-run action is available in the habitat'
      );
      assert.equal(
        await page.locator('#field-subject').isVisible(),
        true,
        'the plant action is a real button, not a hidden label'
      );
      const count = (await state()).summary.totalFood;
      await act('#field-subject');
      await page.waitForFunction(n => JSON.parse(render_game_to_text()).summary.totalFood >= n + 16, count);
      assert.equal(await page.locator('#field-subject').innerText(), 'Follow family');
      await act('#field-subject');
      await page.waitForFunction(() =>
        ['observe', 'influence', 'discover'].every(step =>
          JSON.parse(render_game_to_text()).playable.guidedSteps.includes(step)
        )
      );
      await page.screenshot({ path: `${out}/${label}-guided.png` });
    }

    await openNotes();
    await tab('observe');
    if (focus !== 'guide' && focus !== 'all') {
      await act('#field-feed');
      await tab('family');
      await act('#field-pin');
    } else await tab('family');
    const family = await page.locator('#field-family-info').innerText();
    assert.match(family, /Family #\d+.*Watching #\d+/);
    await tab('observe');
    const observation = await page.locator('#field-observation').innerText();
    assert.match(observation, /^Food patch/);
    const kit = await page.locator('#field-kit').innerText();
    assert.match(kit, /replenishes/);
    await closeNotes();

    await act('#ctrl-more');
    await act('[data-station-section="4"]');
    const [download] = await Promise.all([page.waitForEvent('download'), act('#overflow-drawer [data-action="save"]')]);
    const raw = await readFile(await download.path(), 'utf8');
    assert.ok(raw.length > 100, 'normal Save Game downloads a world');

    if (focus === 'journal' || focus === 'all') {
      // Make a real conflicting edit before loading. This distinguishes
      // restored journal data from residual DOM or selection state.
      await openNotes();
      await tab('family');
      await act('#field-unpin');
      assert.match(await page.locator('#field-family-info').innerText(), /^Selected/);
      await closeNotes();
      await act('#ctrl-more');
      await act('[data-station-section="4"]');
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        act('#overflow-drawer [data-action="load"]')
      ]);
      await chooser.setFiles(await download.path());
      await page.waitForFunction(() => !document.querySelector('#overflow-drawer').classList.contains('open'));
      await openNotes();
      await tab('family');
      assert.equal(
        await page.locator('#field-family-info').innerText(),
        family,
        'a Save Game must restore the watched family'
      );
      await tab('observe');
      assert.equal(
        await page.locator('#field-observation').innerText(),
        observation,
        'a Save Game must restore the actual site watch'
      );
      assert.equal(
        await page.locator('#field-kit').innerText(),
        kit,
        'load must preserve the unspent supply cooldown, not refill it'
      );
      await page.screenshot({ path: `${out}/${label}-restored.png` });
      await closeNotes();
    }

    if (focus === 'checkpoint' || focus === 'all') {
      // Put the exact UI-exported file into the autosave slots. Open a new
      // expedition from a real fresh title page, then quit it before autosave.
      await page.evaluate(data => {
        localStorage.setItem('creature-sim-autosave', data);
        localStorage.setItem('creature-sim-autosave-1', data);
      }, raw);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#btn-continue:visible').waitFor();
      await act('[data-field-route=drought_rescue]');
      await page.waitForFunction(() => JSON.parse(render_game_to_text()).playable.scenario?.id === 'drought_rescue');
      assert.deepEqual(
        await page.evaluate(() =>
          [localStorage.getItem('creature-sim-autosave'), localStorage.getItem('creature-sim-autosave-1')].map(
            s => s?.length
          )
        ),
        [raw.length, raw.length],
        'opening a new habitat must not delete previous automatic checkpoints'
      );
      await page.reload({ waitUntil: 'domcontentloaded' });
      await act('#btn-continue');
      await page.waitForFunction(() => JSON.parse(render_game_to_text()).playable.scenario?.id === 'first_ecosystem');
    }
    assert.deepEqual(errors, []);
    console.log(`${label}: ${focus} passed via actual habitat controls and downloaded save`);
  } finally {
    await browser.close();
  }
}
