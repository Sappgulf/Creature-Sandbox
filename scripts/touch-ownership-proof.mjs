import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14949';
const runtime = process.env.CREATURE_TOUCH_WORKER === '1' ? 'worker' : 'main';
const browser = await chromium.launch({ executablePath: process.env.CREATURE_CHROMIUM_BINARY });
const failures = [];
try {
  for (const [w, h] of [
    [390, 844],
    [844, 390]
  ]) {
    const p = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const s = await p.context().newCDPSession(p);
    const touch = (type, points) =>
      s.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
    const tap = q => p.locator(q).tap({ timeout: 12000 });
    const stats = () =>
      p.evaluate(() => ({
        count: world.creatures.length,
        food: world.food.length,
        props: world.sandbox.props.length,
        x: camera.targetX,
        y: camera.targetY,
        zoom: camera.targetZoom,
        selected: gameState.selectedId,
        mode: tools.mode,
        pinch: gameState.pinchActive,
        active: inputManager._activePointerId,
        painting: gameState.painting,
        grabbed: world.creatures.filter(c => c.isGrabbed).length
      }));
    await p.goto(base + '/?worker=' + (runtime === 'worker' ? '1' : '0') + '&devtools=1');
    await tap('#btn-guided-run');
    await p.locator('#field-subject:visible').waitFor();
    await p.evaluate(() => {
      gameState.paused = true;
      camera.jumpTo(world.width / 2, world.height / 2, { zoom: 0.9 });
    });
    await p.waitForTimeout(300);
    await tap('#ctrl-spawn');
    await tap('#spawn-drawer [data-creature=herbivore]');
    await tap('#spawn-drawer-confirm');
    const pts = await p.evaluate(() => {
      const r = inputManager.canvas.getBoundingClientRect();
      return { x: r.x + r.width * 0.37, y: r.y + r.height * 0.43, x2: r.x + r.width * 0.62, y2: r.y + r.height * 0.48 };
    });
    const { x, y, x2, y2 } = pts;
    const record = async (name, before) => {
      const after = await stats();
      console.log(runtime, w, h, name, JSON.stringify({ before, after }));
      return after;
    };
    let before = await stats();
    await touch('touchStart', [[x, y, 1]]);
    await touch('touchStart', [
      [x, y, 1],
      [x2, y2, 2]
    ]);
    await touch('touchMove', [
      [x - 20, y - 15, 1],
      [x2 + 30, y2 + 20, 2]
    ]);
    await touch('touchEnd', []);
    await p.waitForTimeout(200);
    let after = await record('spawn tool: pinch must not spawn', before);
    if (after.count !== before.count) failures.push('Pinch added a creature');
    if (after.zoom <= before.zoom) failures.push('Pinch failed to zoom');
    if (after.active != null || after.painting || after.pinch || after.grabbed)
      failures.push('Pinch left active gesture');
    before = after;
    await touch('touchStart', [[x, y, 1]]);
    await touch('touchCancel', []);
    await p.waitForTimeout(150);
    after = await record('spawn tool: system cancellation', before);
    if (after.count !== before.count) failures.push('Canceled tap spawned a creature');
    before = after;
    await p.touchscreen.tap(x, y);
    await p.waitForTimeout(80);
    await p.touchscreen.tap(x, y);
    await p.waitForTimeout(150);
    after = await record('spawn tool: two quick taps', before);
    if (after.count !== before.count + 2) failures.push('Two intended spawns not exactly two');
    if (after.zoom !== before.zoom) failures.push('Double-tap in spawn mode changed zoom');
    await tap('#ctrl-food');
    await p.evaluate(() => {
      camera.jumpTo(world.width / 2, world.height / 2, { zoom: 0.9 });
    });
    before = await stats();
    await touch('touchStart', [[x, y, 1]]);
    for (let i = 1; i <= 5; i++) {
      await touch('touchMove', [[x + i * 10, y + i * 5, 1]]);
      await p.waitForTimeout(60);
    }
    await touch('touchEnd', []);
    await p.waitForTimeout(180);
    after = await record('paint stroke keeps camera still', before);
    if (after.food <= before.food) failures.push('Food paint did not place food');
    if (Math.hypot(after.x - before.x, after.y - before.y) > 1) failures.push('Camera drifted during paint');
    await tap('#ctrl-inspect');
    await p.evaluate(() => {
      camera.jumpTo(1000, 800, { zoom: 0.9 });
      gameState.selectedId = null;
    });
    before = await stats();
    await touch('touchStart', [[x, y, 1]]);
    for (let i = 1; i <= 5; i++) {
      await touch('touchMove', [[x + i * 10, y + i * 5, 1]]);
      await p.waitForTimeout(50);
    }
    await touch('touchEnd', []);
    await p.waitForTimeout(250);
    after = await record('observe swipe follows the finger, not release point', before);
    if (after.x >= before.x - 15 || after.selected != null)
      failures.push('Observe swipe recentered or selected instead of panning');
    before = await stats();
    await p.touchscreen.tap(x, y);
    await p.waitForTimeout(60);
    await p.touchscreen.tap(x, y);
    await p.waitForTimeout(180);
    after = await record('Observe double-tap zooms only in Observe', before);
    if (after.zoom <= before.zoom) failures.push('Observe double tap did not zoom');
    // Reset the selected subject for the independent highlighted-inspect probe.
    await p.evaluate(() => {
      gameState.selectedId = null;
    });
    // Fresh selection and an intentional Family follow must reclaim camera
    // ownership after the player's manual pan.
    const fieldAction = await p.locator('#field-subject').innerText();
    assert.match(fieldAction, /^(Inspect #\d+|Follow family)$/);
    await tap('#field-subject');
    await p.waitForTimeout(150);
    const inspected = await p.evaluate(() => {
      const c = world.creatures.find(c => c.id === gameState.selectedId);
      return { id: c?.id, dist: Math.hypot(c.x - camera.targetX, c.y - camera.targetY) };
    });
    console.log(w, h, 'inspect camera', JSON.stringify(inspected));
    if (inspected.dist > 15) failures.push('Inspect highlighted animal did not center camera');
    await tap('#field-notes-open');
    await tap('[data-field-tab=family]');
    // The earlier real food stroke can already satisfy "Plant food". In
    // that case the field action deliberately follows the family directly.
    if (fieldAction !== 'Follow family') await tap('#field-pin');
    assert.match(await p.locator('#field-family-info').innerText(), /Family #\d+.*Watching #\d+/);
    const following = await p.evaluate(() => ({
      mode: camera.followMode,
      target: camera.followTarget,
      auto: camera.canAutoMove()
    }));
    console.log(w, h, 'explicit family follow', JSON.stringify(following));
    if (!following.auto || following.target !== inspected.id) failures.push('Family follow did not reclaim the camera');
    await tap('#field-close');
    const creaturePoint = await p.evaluate(() => {
      const c = world.creatures.find(c => c.id === gameState.selectedId);
      camera.jumpTo(c.x, c.y, { zoom: 1.1 });
      const r = inputManager.canvas.getBoundingClientRect();
      const q = camera.worldToScreen(c.x, c.y);
      return { x: q.x + r.left + r.width / 2, y: q.y + r.top + r.height / 2 };
    });
    const { x: gx, y: gy } = creaturePoint;
    before = await stats();
    await touch('touchStart', [[gx, gy, 1]]);
    await touch('touchMove', [[gx + 18, gy + 2, 1]]);
    await p.waitForTimeout(150);
    const grabbed = await p.evaluate(() => inputManager.dragState.active);
    if (!grabbed) failures.push('Intentional creature drag did not start');
    await touch('touchStart', [
      [gx + 18, gy + 2, 1],
      [gx + 60, gy + 20, 2]
    ]);
    await touch('touchMove', [
      [gx - 12, gy, 1],
      [gx + 80, gy + 30, 2]
    ]);
    await touch('touchEnd', []);
    await p.waitForTimeout(200);
    after = await record('Pinch supersedes active creature grab gently', before);
    if (after.active != null || after.grabbed || after.painting || after.pinch || after.count !== before.count)
      failures.push('Pinch left a creature grabbed or an active stroke');
    await p.screenshot({ path: `output/gesture-${runtime}-${w}x${h}.png` });
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
