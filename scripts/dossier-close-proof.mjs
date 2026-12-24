import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
const base = (process.env.CREATURE_FIELD_URL || process.env.CREATURE_SMOKE_URL || 'http://127.0.0.1:14914').replace(
  /\/$/,
  ''
);
await mkdir('output/dossier-close', { recursive: true });
for (const [label, browserType, touch, worker, width, height] of [
  ['desktop-main', chromium, false, false, 1280, 800],
  ['portrait-worker', chromium, true, true, 390, 844],
  ['landscape-worker', chromium, true, true, 844, 390],
  ['compact-webkit-worker', webkit, true, true, 320, 568]
]) {
  if (process.env.CREATURE_DOSSIER_PROFILE && process.env.CREATURE_DOSSIER_PROFILE !== label) continue;
  const browser = await browserType.launch({
    executablePath: browserType === webkit ? process.env.CREATURE_WEBKIT_BINARY : process.env.CREATURE_CHROMIUM_BINARY
  });
  const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const cdp = touch && browserType === chromium ? await p.context().newCDPSession(p) : null;
  const tap = q => (touch ? p.locator(q).tap({ timeout: 15000 }) : p.locator(q).click({ timeout: 15000 }));
  const at = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  const selector = '#selected-info .selected-close';
  const state = () =>
    p.evaluate(() => ({
      id: gameState.selectedId,
      pin: gameState.pinnedId,
      follow: camera.followTarget,
      mode: camera.followMode,
      t: world.t,
      visible: !document.querySelector('#selected-info').classList.contains('hidden'),
      inspector: gameState.inspectorVisible
    }));
  const findAnimal = async (id = null, avoid = null) => {
    let point;
    await p.waitForFunction(
      ({ id, avoid, width, height }) => {
        const view = document.querySelector('#view');
        const map = gameLoop.renderer.lastMiniMap;
        const onMap = c => map && c.x >= map.x && c.x <= map.x + map.width && c.y >= map.y && c.y <= map.y + map.height;
        const candidates = world.creatures
          .filter(c => c.alive !== false && c.id !== avoid && (id === null || c.id === id))
          .map(c => ({
            id: c.id,
            x: Math.round((c.x - camera.x) * camera.zoom + width / 2),
            y: Math.round((c.y - camera.y) * camera.zoom + height / 2)
          }))
          .filter(
            c =>
              c.x > 16 &&
              c.x < width - 16 &&
              c.y > 16 &&
              c.y < height - 16 &&
              document.elementFromPoint(c.x, c.y) === view &&
              !onMap(c)
          );
        return candidates.length > 0;
      },
      { id, avoid, width, height }
    );
    point = await p.evaluate(
      ({ id, avoid, width, height }) => {
        const map = gameLoop.renderer.lastMiniMap;
        const onMap = c => map && c.x >= map.x && c.x <= map.x + map.width && c.y >= map.y && c.y <= map.y + map.height;
        return world.creatures
          .filter(c => c.alive !== false && c.id !== avoid && (id === null || c.id === id))
          .map(c => ({
            id: c.id,
            x: Math.round((c.x - camera.x) * camera.zoom + width / 2),
            y: Math.round((c.y - camera.y) * camera.zoom + height / 2)
          }))
          .find(
            c =>
              c.x > 16 &&
              c.x < width - 16 &&
              c.y > 16 &&
              c.y < height - 16 &&
              document.elementFromPoint(c.x, c.y) === document.querySelector('#view') &&
              !onMap(c)
          );
      },
      { id, avoid, width, height }
    );
    assert.ok(point);
    return point;
  };
  const select = async (id = null, avoid = null) => {
    // The visible world/camera is continuously moving even while the UI is
    // rendered. Sample each attempted hit afresh; never use a programmatic
    // selection fallback. In pause, wait for the camera easing to settle.
    if (await p.evaluate(() => gameState.paused)) {
      await p.waitForFunction(
        () =>
          Math.hypot(camera.targetX - camera.x, camera.targetY - camera.y) < 1 &&
          Math.abs(camera.targetZoom - camera.zoom) < 0.005
      );
    }
    for (let i = 0; i < 5; i++) {
      const point = await findAnimal(id, avoid);
      await at(point.x, point.y);
      try {
        await p.waitForFunction(
          ({ id, avoid }) =>
            gameState.selectedId !== null &&
            gameState.selectedId !== avoid &&
            (id === null || gameState.selectedId === id) &&
            document.querySelector('#selected-info.selected-dossier:not(.hidden)'),
          { id, avoid },
          { timeout: 1400 }
        );
        return (await state()).id;
      } catch (err) {
        if (i === 4) throw err;
        // A miss or overlapping moving animal is not a simulated click.
        // Try the actual current animal position again.
      }
    }
  };
  const close = async (hold = false) => {
    const control = p.locator(selector);
    await control.waitFor({ state: 'visible' });
    const box = await p.evaluate(() => {
      const r = document.querySelector('#selected-info .selected-close')?.getBoundingClientRect();
      return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
    });
    assert.ok(box && box.width >= (touch ? 44 : 28) && box.height >= (touch ? 44 : 28), JSON.stringify(box));
    const center = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    assert.ok(
      await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.selected-close'), center),
      'close control must be hit-testable'
    );
    const before = await state();
    if (hold && (cdp || !touch)) {
      const original = await control.elementHandle();
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
      else {
        await p.mouse.move(center.x, center.y);
        await p.mouse.down();
      }
      await p.waitForTimeout(650);
      const stillConnected = await original.evaluate(el => el.isConnected);
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await p.mouse.up();
      await p.waitForTimeout(350);
      console.log(label, 'held input', JSON.stringify({ before, after: await state(), stillConnected, box }));
      assert.ok(stillConnected, 'live refresh must not detach the pressed control');
    } else await at(center.x, center.y);
    await p.waitForFunction(
      () =>
        !document.querySelector('#selected-info').matches('.selected-dossier:not(.hidden)') &&
        gameState.selectedId === null
    );
    await p.waitForTimeout(600);
    const after = await state();
    assert.equal(after.id, null);
    assert.equal(after.pin, null);
    assert.equal(after.follow, null);
    assert.equal(after.mode, 'free');
    assert.equal(after.visible, false);
    assert.equal(after.inspector, false);
  };
  try {
    await p.goto(base + '/?worker=' + (worker ? '1' : '0') + '&devtools=1');
    await tap('#btn-guided-run');
    await p.locator('#field-subject:visible').waitFor();
    await p.waitForFunction(() => world.creatures.length === 30 && gameState.gameStarted);
    const id = await select();
    await p.screenshot({ path: 'output/dossier-close/' + label + '-opened.png' });
    // A click on the readout itself must not select or poke the animal
    // behind it. Observe actual canvas events without altering game state.
    await p.evaluate(() => {
      window.__dossierCanvasPresses = 0;
      document.querySelector('#view').addEventListener('pointerdown', () => window.__dossierCanvasPresses++);
    });
    const bodyPoint = await p.evaluate(() => {
      const r = document.querySelector('#selected-info .subline')?.getBoundingClientRect();
      return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
    });
    assert.ok(bodyPoint);
    await at(Math.round(bodyPoint.x + bodyPoint.width / 2), Math.round(bodyPoint.y + bodyPoint.height / 2));
    assert.equal((await state()).id, id);
    await close(true);
    assert.equal(
      await p.evaluate(() => window.__dossierCanvasPresses),
      0,
      'card click and close cannot leak a press to the field'
    );

    await p.screenshot({ path: 'output/dossier-close/' + label + '-closed.png' });
    // A normal UI pause makes exact same/different animal retaps reproducible
    // without mutating model state or relying on the animal staying on screen.
    await tap('#ctrl-pause');
    await p.waitForFunction(() => gameState.paused);
    // The original animal may have wandered after the running close. Use a
    // freshly visible subject for the exact same-animal retap while paused.
    const pausedId = await select();
    await p.waitForFunction(() => Math.hypot(camera.targetX - camera.x, camera.targetY - camera.y) < 20);
    await close();
    const reopened = await select(pausedId);
    assert.equal(reopened, pausedId);
    await close();
    // Paused focus can leave a single creature in view on a narrow phone.
    // If so, use the real Habitat Map to travel to another living animal,
    // rather than wait for an impossible spontaneous movement while paused.
    const toggleMap = async () => {
      await tap('#ctrl-more');
      await tap('[data-station-section="0"]');
      await tap('#menu-minimap');
    };
    if (await p.evaluate(() => gameLoop.renderer.enableMiniMap)) {
      await toggleMap();
      await p.waitForFunction(() => !gameLoop.renderer.lastMiniMap);
    }
    const needsTravel = await p.evaluate(previous => {
      const view = document.getElementById('view');
      return !world.creatures.some(c => {
        if (c.id === previous || c.alive === false) return false;
        const x = Math.round((c.x - camera.x) * camera.zoom + innerWidth / 2);
        const y = Math.round((c.y - camera.y) * camera.zoom + innerHeight / 2);
        return (
          x > 16 && x < innerWidth - 16 && y > 16 && y < innerHeight - 16 && document.elementFromPoint(x, y) === view
        );
      });
    }, pausedId);
    if (needsTravel) {
      await toggleMap();
      await p.waitForFunction(() => gameLoop.renderer.lastMiniMap && gameLoop.renderer.miniMapOpacity > 0.98);
      const destination = await p.evaluate(previous => {
        const m = gameLoop.renderer.lastMiniMap;
        const c = world.creatures.find(
          c =>
            c.id !== previous &&
            c.alive !== false &&
            document.elementFromPoint(Math.floor(m.x + c.x * m.scaleX), Math.floor(m.y + c.y * m.scaleY)) ===
              document.getElementById('view')
        );
        if (!c) return null;
        const x = Math.floor(m.x + c.x * m.scaleX),
          y = Math.floor(m.y + c.y * m.scaleY);
        return { x, y, wx: (x - m.x) / m.scaleX, wy: (y - m.y) / m.scaleY };
      }, pausedId);
      assert.ok(destination, 'map destination is another living animal');
      await at(destination.x, destination.y);
      await p.waitForFunction(({ wx, wy }) => Math.hypot(camera.targetX - wx, camera.targetY - wy) < 6, destination);
      await p.waitForFunction(() => Math.hypot(camera.targetX - camera.x, camera.targetY - camera.y) < 1);
      // Map no longer catches a click intended for a creature near the corner.
      await toggleMap();
      await p.waitForFunction(() => !gameLoop.renderer.lastMiniMap);
    }
    const other = await select(null, pausedId);
    assert.notEqual(other, pausedId);
    // Explicit inspector panel: its own close must not leave a duplicate open.
    // The dossier close is the dismissal of the selected animal, not only of a label.
    if (touch) {
      await tap('#ctrl-more');
      await tap('[data-station-section="3"]');
      await tap('#menu-inspector');
    } else await tap('#btn-show-inspector');
    await p.waitForFunction(() => gameState.inspectorVisible);
    await p.screenshot({ path: 'output/dossier-close/' + label + '-inspector.png' });
    // Use a real scroll gesture to test the fixed header separated from the scrollable body.
    if (!touch) {
      const r = await p.locator('#inspector-scroll').boundingBox();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await p.mouse.wheel(0, 600);
    } else if (cdp) {
      const r = await p.locator('#inspector-scroll').boundingBox();
      const x = Math.round(r.x + r.width / 2),
        y = Math.round(r.y + r.height * 0.72);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 5; i++) {
        await p.waitForTimeout(60);
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y: y - i * Math.round(r.height * 0.1) }]
        });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    // A native touch fling consumes the first tap while momentum continues.
    // Confirm the user-visible scroll has actually settled before the next tap.
    if (!touch || cdp) {
      let lastOffset = -1,
        stable = 0;
      for (let i = 0; i < 30 && stable < 3; i++) {
        await p.waitForTimeout(100);
        const offset = await p.evaluate(() => document.querySelector('#inspector-scroll').scrollTop);
        stable = Math.abs(offset - lastOffset) < 1 ? stable + 1 : 0;
        lastOffset = offset;
      }
      assert.equal(stable, 3, 'native scrolling must have settled');
      const scroll = await p.evaluate(() => ({
        offset: document.querySelector('#inspector-scroll').scrollTop,
        height: document.querySelector('#inspector-scroll').clientHeight,
        extent: document.querySelector('#inspector-scroll').scrollHeight
      }));
      assert.ok(scroll.extent > scroll.height && scroll.offset > 0, JSON.stringify(scroll));
    }
    const closeBox = await p.locator('#btn-close-inspector').boundingBox();
    assert.ok(closeBox && closeBox.y >= 0 && closeBox.y + closeBox.height <= height);
    assert.ok(
      await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id === 'btn-close-inspector', {
        x: closeBox.x + closeBox.width / 2,
        y: closeBox.y + closeBox.height / 2
      })
    );
    await p.evaluate(() => {
      window.__inspectorCloseEvents = [];
      const button = document.querySelector('#btn-close-inspector');
      for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click'])
        button.addEventListener(type, e => window.__inspectorCloseEvents.push(e.type));
    });
    await tap('#btn-close-inspector');
    console.log(
      label,
      'detailed dismissal',
      JSON.stringify(await state()),
      await p.evaluate(() => window.__inspectorCloseEvents)
    );
    await p.waitForFunction(
      () =>
        !document.querySelector('#selected-info').matches('.selected-dossier:not(.hidden)') &&
        !gameState.inspectorVisible &&
        gameState.selectedId === null
    );
    assert.deepEqual(errors, []);
    console.log(label, 'PASS', JSON.stringify({ firstId: id, pausedId, reopened, other, final: await state() }));
  } finally {
    await browser.close();
  }
}
