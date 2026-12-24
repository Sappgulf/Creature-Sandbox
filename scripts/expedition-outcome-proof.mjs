import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14946';
const out = 'output/expedition-outcome';
await mkdir(out, { recursive: true });
for (const [label, engine, touch, w, h] of [
  ['desktop', chromium, false, 1280, 800],
  ['touch', webkit, true, 390, 844]
]) {
  if (process.env.CREATURE_OUTCOME_PROFILE && process.env.CREATURE_OUTCOME_PROFILE !== label) continue;
  const b = await engine.launch({
    executablePath: touch ? process.env.CREATURE_WEBKIT_BINARY : process.env.CREATURE_CHROMIUM_BINARY
  });
  const p = await b.newPage({
    viewport: { width: w, height: h },
    isMobile: touch,
    hasTouch: touch,
    acceptDownloads: true
  });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const tap = s => (touch ? p.locator(s).tap({ timeout: 15000 }) : p.locator(s).click({ timeout: 15000 }));
  const state = () => p.evaluate(() => JSON.parse(render_game_to_text()));
  const snapshot = s => p.screenshot({ path: `${out}/${label}-${s}.png` });
  const openTriageNotes = () => tap('#field-notes-open');
  const save = async () => {
    await tap('#ctrl-more');
    await tap('[data-station-section="4"]');
    const [d] = await Promise.all([p.waitForEvent('download'), tap('[data-action="save"]')]);
    return d.path();
  };
  try {
    await p.goto(base + '/?worker=0&devtools=1');
    await tap('[data-field-route=drought_rescue]');
    // Deterministic terminal conditions only; all navigation, note controls,
    // saving, retry confirmation and loading below are real browser inputs.
    await p.evaluate(() => {
      gameState.paused = true;
      world.t = 234;
      for (const c of world.creatures.filter(c => c.alive !== false)) c.needs.stress = 82;
      gameDirector.playableScenarios.update(1);
    });
    await p.waitForFunction(() => document.getElementById('field-prompt')?.textContent.includes('82 / max 58'));
    await tap('#field-notes-open');
    await p.locator('#field-goal-list').getByText('Open · Stress: 82 / max 58', { exact: true }).waitFor();
    assert.match(await p.locator('#field-guidance').innerText(), /refuge.*calm zone/);
    await snapshot('blocker');
    await tap('#field-close');
    const beforeRefuge = await p.evaluate(() => world.environment.calmZones.length);
    await p.waitForFunction(() => document.getElementById('field-subject').textContent.startsWith('Scout #'));
    const focus = Number((await p.locator('#field-subject').innerText()).split('#')[1]);
    await tap('#field-subject');
    assert.equal(await p.evaluate(() => gameState.selectedId), focus, 'scouting must focus the named animal');
    assert.equal(
      await p.evaluate(() => world.environment.calmZones.length),
      beforeRefuge,
      'scouting does not mutate the habitat'
    );
    assert.equal(await p.locator('#field-subject').innerText(), 'Place refuge');
    await tap('#field-subject');
    assert.equal(await p.evaluate(() => world.environment.calmZones.length), beforeRefuge + 1);
    await openTriageNotes();
    assert.match(await p.locator('#field-observation').innerText(), new RegExp('^Refuge active\\. #' + focus));
    await tap('#field-close');
    await p.evaluate(() => {
      world.t = 240;
      for (const c of world.creatures.filter(c => c.alive !== false).slice(4)) c.alive = false;
      gameDirector.playableScenarios.update(1);
    });
    await p.waitForFunction(() => document.getElementById('field-kicker')?.textContent.includes('Ended'));
    await p.waitForTimeout(4600);
    await tap('#field-notes-open');
    assert.match(await p.locator('#field-progress').innerText(), /Only 4.*below 10/);
    await snapshot('failure');
    await tap('#field-close');
    const file = await save();
    const bytes = await readFile(file, 'utf8');
    assert.ok(bytes.length > 1000);
    // Place the actual downloaded save in an isolated rotating-slot fixture to
    // prove pressing Retry neither clears the slots nor changes mobile prefs.
    const kept = await p.evaluate(value => {
      localStorage.setItem('creature-sim-autosave-2', value);
      localStorage.setItem('creature-mobile-battery', 'false');
      return localStorage.getItem('creature-sim-autosave-2');
    }, bytes);
    if (await p.locator('#overflow-drawer').isVisible()) await tap('#overflow-drawer-close');
    await tap('#field-notes-open');
    await tap('#field-finish');
    const result = p.locator('.scenario-result-card[data-state="failed"]');
    await result.waitFor();
    assert.match(await result.innerText(), /No medal awarded/);
    assert.match(await result.innerText(), /4\s*\/\s*30/);
    await snapshot('receipt');
    p.once('dialog', d => d.dismiss());
    await tap('.scenario-result-retry');
    assert.equal((await state()).playable.failure.scenario.id, 'drought_rescue');
    p.once('dialog', d => d.accept());
    await tap('.scenario-result-retry');
    await p.waitForFunction(() => JSON.parse(render_game_to_text()).playable.state === 'running');
    assert.equal(await p.evaluate(() => localStorage.getItem('creature-sim-autosave-2')), kept);
    assert.equal(await p.evaluate(() => localStorage.getItem('creature-mobile-battery')), 'false');
    assert.equal((await state()).playable.failure, null);
    await tap('#ctrl-more');
    await tap('[data-station-section="4"]');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), tap('[data-action="load"]')]);
    await chooser.setFiles(file);
    await p.waitForFunction(() => JSON.parse(render_game_to_text()).playable.failure?.scenario.id === 'drought_rescue');
    assert.equal((await state()).playable.active, false);
    assert.equal((await state()).playable.failure.metrics.alive, 4);
    assert.deepEqual(errors, []);
    console.log(
      label,
      'actual controls: unmet threshold, persistent fail after toast, legitimate Save file, confirmed/canceled retry, untouched saved slot/preferences, loaded failure receipt'
    );
  } finally {
    await b.close();
  }
}
