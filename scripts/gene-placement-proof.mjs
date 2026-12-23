import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14958';
await mkdir('output/gene-placement', { recursive: true });
for (const [label, engine, touch, worker, w, h] of [
  ['desktop-main', chromium, false, false, 1280, 800],
  ['phone-worker', webkit, true, true, 390, 844],
  ['landscape-worker', chromium, true, true, 844, 390]
]) {
  if (process.env.CREATURE_GENE_PROFILE && process.env.CREATURE_GENE_PROFILE !== label) continue;
  const b = await engine.launch({
    executablePath:
      touch && engine === webkit ? process.env.CREATURE_WEBKIT_BINARY : process.env.CREATURE_CHROMIUM_BINARY
  });
  const p = await b.newPage({
    viewport: { width: w, height: h },
    isMobile: touch,
    hasTouch: touch,
    acceptDownloads: true
  });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const tap = q => (touch ? p.locator(q).tap({ timeout: 15000 }) : p.locator(q).click({ timeout: 15000 }));
  const fieldTap = () =>
    touch
      ? p.touchscreen.tap(Math.round(w * 0.48), Math.round(h * 0.46))
      : p.mouse.click(Math.round(w * 0.48), Math.round(h * 0.46));
  const openGene = async () => {
    await tap('#ctrl-more');
    await tap('[data-station-section="2"]');
    await tap('#menu-gene-editor');
    await p.locator('#gene-editor-panel:not(.hidden)').waitFor();
  };
  const checkDisarmed = async () =>
    p.waitForFunction(() => tools.mode === 'inspect' && !gameState.geneEditorSpawnMode && !gameState.spawnMode);
  const inspect = () =>
    p.evaluate(() => ({
      worker: !!world.isWorker,
      count: world.creatures.length,
      births: JSON.parse(render_game_to_text()).moments.summary.births,
      animals: world.creatures.map(c => ({
        id: c.id,
        age: c.lifeStage ?? c.ageStage,
        speed: c.genes.speed?.expressed ?? c.genes.speed,
        rawSpeed: c.genesRaw?.speed?.allele1,
        sex: c.sex ?? c.genes.sex,
        diet: c.genes.diet?.expressed ?? c.genes.diet,
        predator: c.genes.predator?.expressed ?? c.genes.predator,
        x: c.x,
        y: c.y
      }))
    }));
  async function range(id, value, steps) {
    const r = p.locator(id);
    await r.scrollIntoViewIfNeeded();
    await r.press(value);
    for (const key of steps) await r.press(key);
    return Number(await r.inputValue());
  }
  try {
    await p.goto(base + '/?worker=' + (worker ? '1' : '0') + '&devtools=1');
    await tap('#btn-guided-run');
    await p.locator('#field-subject:visible').waitFor();
    await p.waitForFunction(
      () =>
        world.creatures.length === 30 && gameDirector.playableScenarios.getSnapshot().scenario?.id === 'first_ecosystem'
    );
    await p.evaluate(() => (gameState.paused = true));
    await p.waitForTimeout(350);
    const start = await inspect();
    assert.equal(start.worker, worker);
    const originalIds = start.animals.map(c => c.id);
    await openGene();
    await p.locator('#gene-preset-select').selectOption('Pack Hunter');
    const speed = await range('#gene-speed', 'End', Array(5).fill('ArrowLeft'));
    assert.equal(speed, 1.75);
    const count = await range('#gene-spawn-count', 'Home', ['ArrowRight', 'ArrowRight']);
    assert.equal(count, 3);
    const spread = await range('#gene-spawn-spread', 'Home', []);
    assert.equal(spread, 0);
    const diet = Number(await p.locator('#gene-diet').inputValue());
    await tap('#btn-gene-spawn');
    await p.waitForFunction(
      () =>
        gameState.geneEditorSpawnMode &&
        tools.mode === 'spawn' &&
        !gameState.spawnMode &&
        document.querySelector('#gene-editor-panel').classList.contains('hidden') &&
        !document.body.classList.contains('panel-open')
    );
    await p.waitForFunction(() => document.getElementById('field-prompt').textContent.includes('Custom genes'));
    await p.screenshot({ path: `output/gene-placement/${label}-armed.png` });
    await tap('#field-subject');
    await checkDisarmed();
    await fieldTap();
    await p.waitForTimeout(250);
    assert.equal((await inspect()).count, start.count, 'cancel cannot place');
    await openGene();
    assert.equal(Number(await p.locator('#gene-speed').inputValue()), speed);
    assert.equal(Number(await p.locator('#gene-spawn-count').inputValue()), count);
    await tap('#btn-gene-spawn');
    await p.waitForFunction(() => gameState.geneEditorSpawnMode && tools.mode === 'spawn');
    await fieldTap();
    await p.waitForFunction(n => world.creatures.length === n, start.count + count, { timeout: 15000 });
    await checkDisarmed();
    const submitted = await inspect();
    const added = submitted.animals.filter(a => !originalIds.includes(a.id));
    assert.equal(added.length, count);
    for (const a of added) {
      if (!worker) assert.equal(a.rawSpeed, speed, 'chosen allele');
      // Existing intentional biology applies a 10% male speed phenotype
      // multiplier. Worker packed snapshots expose the phenotype, not alleles.
      const expectedSpeeds = worker ? [speed, speed * 1.1] : [a.sex === 'male' ? speed * 1.1 : speed];
      assert.ok(
        expectedSpeeds.some(v => Math.abs(a.speed - v) < 0.01),
        JSON.stringify(a)
      );
      assert.ok(Math.abs(a.diet - diet) < 0.01, JSON.stringify(a));
      assert.ok(a.predator, JSON.stringify(a));
      assert.equal(a.age, 'adult');
    }
    assert.equal(submitted.births, start.births, 'manual custom founders are not offspring');
    assert.ok(
      added.every(a => Math.hypot(a.x - added[0].x, a.y - added[0].y) < 0.01),
      'zero spread places together'
    );
    await fieldTap();
    await p.waitForTimeout(200);
    assert.equal((await inspect()).count, start.count + count, 'one-shot placement must disarm');
    // Actual save download and file selection, not direct fixture injection.
    await tap('#ctrl-more');
    await tap('[data-station-section="4"]');
    const [file] = await Promise.all([p.waitForEvent('download'), tap('[data-action="save"]')]);
    const filename = await file.path();
    assert.ok(filename);
    if (await p.locator('#overflow-drawer:not(.hidden)').isVisible()) await tap('#overflow-drawer-close');
    // Prove load truly restores the recorded habitat, rather than merely
    // checking the same count before its asynchronous import has completed.
    await tap('#ctrl-spawn');
    await tap('#spawn-drawer [data-creature=herbivore]');
    await tap('#spawn-drawer-confirm');
    await fieldTap();
    await p.waitForFunction(n => world.creatures.length === n, start.count + count + 1);
    await tap('#field-subject');
    await tap('#ctrl-more');
    await tap('[data-station-section="4"]');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), tap('[data-action="load"]')]);
    await chooser.setFiles(filename);
    await p.waitForFunction(n => world.creatures.length === n, start.count + count, { timeout: 15000 });
    await p.waitForTimeout(300);
    const restored = await inspect();
    for (const a of added) {
      const r = restored.animals.find(c => c.id === a.id);
      assert.ok(r);
      assert.ok(Math.abs(r.speed - a.speed) < 0.01);
      assert.ok(Math.abs(r.diet - diet) < 0.01);
    }
    await p.screenshot({ path: `output/gene-placement/${label}-placed.png` });
    assert.deepEqual(errors, []);
    console.log(label, 'actual form and one-shot map placement, restored genes', JSON.stringify(added));
  } finally {
    await b.close();
  }
}
