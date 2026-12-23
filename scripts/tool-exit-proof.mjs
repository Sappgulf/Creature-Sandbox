import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14952';
await mkdir('output/tool-exit', { recursive: true });
for (const [label, engine, touch, w, h] of [
  ['desktop', chromium, false, 1280, 800],
  ['small-phone', webkit, true, 320, 568],
  ['phone', webkit, true, 390, 844],
  ['landscape', webkit, true, 844, 390]
]) {
  if (process.env.CREATURE_TOOL_PROFILE && process.env.CREATURE_TOOL_PROFILE !== label) continue;
  const b = await engine.launch({
    executablePath: touch ? process.env.CREATURE_WEBKIT_BINARY : process.env.CREATURE_CHROMIUM_BINARY
  });
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const tap = q => (touch ? p.locator(q).tap({ timeout: 15000 }) : p.locator(q).click({ timeout: 15000 }));
  const fieldTap = () =>
    touch
      ? p.touchscreen.tap(Math.round(w * 0.48), Math.round(h * 0.42))
      : p.mouse.click(Math.round(w * 0.48), Math.round(h * 0.42));
  const snapshot = () =>
    p.evaluate(() => ({
      mode: tools.mode,
      spawn: gameState.spawnMode,
      gene: gameState.geneEditorSpawnMode,
      god: gameState.godModeActive,
      type: gameState.selectedCreatureType,
      count: world.creatures.length,
      food: world.food.length,
      props: world.sandbox.props.length,
      marked: document.getElementById('ctrl-inspect').getAttribute('aria-pressed'),
      prompt: document.getElementById('field-prompt').textContent,
      button: document.getElementById('field-subject').textContent,
      godVisible: !document.getElementById('god-mode-panel').classList.contains('hidden')
    }));
  const chooseSpawn = async type => {
    await tap('#ctrl-spawn');
    await tap('#spawn-drawer [data-creature=' + type + ']');
    await tap('#spawn-drawer-confirm');
  };
  const expectObserve = async () => {
    await p.waitForFunction(
      () =>
        tools.mode === 'inspect' && !gameState.spawnMode && !gameState.godModeActive && !gameState.geneEditorSpawnMode
    );
    const s = await snapshot();
    assert.equal(s.marked, 'true');
    assert.equal(s.godVisible, false);
  };
  try {
    await p.goto(base + '/?worker=0&devtools=1');
    await tap('#btn-guided-run');
    await p.evaluate(() => (gameState.paused = true));
    await chooseSpawn('predator');
    await p.waitForFunction(() => document.getElementById('field-prompt').textContent.includes('Spawn predator'));
    const armed = await snapshot();
    assert.equal(armed.spawn, true);
    assert.equal(armed.button, 'Done');
    if (touch) {
      assert.equal(await p.locator('#tool-indicator').isVisible(), false);
      assert.equal(await p.locator('#selected-info').isVisible(), false);
    }
    await p.screenshot({ path: `output/tool-exit/${label}-armed.png` });
    const geometry = await p.locator('#field-subject').boundingBox();
    assert.ok(geometry && geometry.height >= 44 && geometry.x >= 0 && geometry.x + geometry.width <= w);
    await fieldTap();
    await p.waitForTimeout(160);
    assert.equal((await snapshot()).count, armed.count + 1);
    await tap('#field-subject');
    await expectObserve();
    assert.equal((await snapshot()).type, 'predator');
    const count = (await snapshot()).count;
    await fieldTap();
    await p.waitForTimeout(150);
    assert.equal((await snapshot()).count, count);
    await chooseSpawn('herbivore');
    await tap('#ctrl-inspect');
    await expectObserve();
    if (!touch) {
      await chooseSpawn('herbivore');
      await p.keyboard.press('Escape');
      await expectObserve();
      await fieldTap();
      await p.waitForTimeout(160);
      assert.equal((await snapshot()).count, count);
    }
    await tap('#ctrl-more');
    await tap('#menu-god-mode');
    await tap('#god-tool-food');
    // Wait for both the actual God state and the next UI synchronization.
    await p.waitForFunction(
      () => gameState.godModeActive && document.getElementById('ctrl-inspect').getAttribute('aria-pressed') === 'false'
    );
    assert.equal((await snapshot()).marked, 'false');
    await tap('#ctrl-inspect');
    await expectObserve();
    const food = (await snapshot()).food;
    await fieldTap();
    await p.waitForTimeout(180);
    assert.equal((await snapshot()).food, food);
    await tap('#ctrl-food');
    await p.waitForFunction(() => document.getElementById('field-prompt').textContent.includes('Food brush'));
    if (touch) {
      const brush = await p.locator('#tool-indicator').boundingBox();
      const plus = await p.locator('#tool-brush-increase').boundingBox();
      assert.ok(
        brush && brush.y > h / 2 && brush.x >= 0 && brush.x + brush.width <= w,
        'brush controls must sit below the center of the habitat'
      );
      assert.ok(plus && plus.height >= 44 && plus.width >= 44);
      assert.equal(await p.locator('#selected-info').isVisible(), false);
    }
    await p.screenshot({ path: `output/tool-exit/${label}-food.png` });
    await fieldTap();
    await p.waitForTimeout(160);
    assert.ok((await snapshot()).food > food);
    // Resource painting must update the actual spatial index while paused,
    // not just increment the count while leaving the new food invisible.
    await p.waitForFunction(before => {
      if (!gameState.paused || world.food.length <= before) return false;
      return world.food
        .slice(before)
        .every(f => world.foodGrid.queryRect(f.x - 1, f.y - 1, f.x + 1, f.y + 1).includes(f));
    }, food);
    await tap('#field-subject');
    await expectObserve();
    const originalProps = (await snapshot()).props;
    await tap('#ctrl-more');
    await tap('[data-action=props]');
    await tap('#prop-picker-drawer .drawer-close');
    await expectObserve();
    await fieldTap();
    await p.waitForTimeout(150);
    assert.equal((await snapshot()).props, originalProps);
    await tap('#ctrl-more');
    await tap('[data-action=props]');
    await tap('#prop-picker-drawer [data-prop=bounce]');
    await p.waitForFunction(() => document.getElementById('field-prompt').textContent.includes('Place bounce'));
    const props = (await snapshot()).props;
    await fieldTap();
    await p.waitForTimeout(160);
    assert.equal((await snapshot()).props, props + 1);
    await tap('#field-subject');
    await expectObserve();
    await fieldTap();
    await p.waitForTimeout(150);
    assert.equal((await snapshot()).props, props + 1);
    await tap('#field-notes-open');
    await p.locator('#field-goal-list').waitFor();
    assert.ok((await p.locator('#field-goal-list li').count()) >= 2);
    await tap('#field-close');
    assert.deepEqual(errors, []);
    console.log(
      label,
      'normal controls: exact spawn/food/prop placements, Done/Observe exit, God disarmed, no extra effects, species saved, goals accessible.'
    );
  } finally {
    await b.close();
  }
}
