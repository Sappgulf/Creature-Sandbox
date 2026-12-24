import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:15416/';
const out = process.env.CREATURE_PROP_EVIDENCE || 'output/prop-purpose';
await mkdir(out, { recursive: true });

for (const [label, engine, viewport, touch, worker] of [
  ['desktop-main', chromium, { width: 1280, height: 800 }, false, false],
  ['compact-touch-worker', webkit, { width: 320, height: 568 }, true, true]
]) {
  if (process.env.CREATURE_PROP_PROFILE && process.env.CREATURE_PROP_PROFILE !== label) continue;
  const b = await engine.launch();
  try {
    const p = await b.newPage({ viewport, isMobile: touch, hasTouch: touch, acceptDownloads: true });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const press = selector => (touch ? p.locator(selector).tap() : p.locator(selector).click());
    const tap = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    const read = () =>
      p.evaluate(() => ({
        props: world.sandbox.props.map(({ id, type, dir, cooldown }) => ({ id, type, dir, cooldown })),
        placed: gameDirector.sessionGoals.serialize().counters.propPlacements
      }));
    const open = async () => {
      await press('#ctrl-more');
      await press('[data-station-section="0"]');
      await press('#overflow-drawer [data-action="props"]');
      await p.locator('#prop-picker-drawer:not(.hidden)').waitFor();
    };
    const group = id => press('#prop-picker-drawer [data-prop-group=' + id + ']');
    const choose = type => press('#prop-picker-drawer [data-prop=' + type + ']');
    const absolute = () =>
      p.evaluate(() => {
        const points = [];
        for (let r = 0; r < 4; r++)
          for (let c = 0; c < 6; c++) {
            const x = Math.round(innerWidth * (0.18 + c * 0.12));
            const y = Math.round(innerHeight * (0.28 + r * 0.11));
            if (document.elementFromPoint(x, y)?.id === 'view') points.push([x, y]);
          }
        return points;
      });
    const add = async (point, intended, before) => {
      await tap(...point);
      await p.waitForFunction(n => world.sandbox.props.length === n, before.props.length + 1);
      const next = await read();
      assert.equal(next.placed - before.placed, 1, 'one actual prop placement must count once');
      const added = next.props.find(prop => !before.props.some(old => old.id === prop.id));
      assert.equal(added.type, intended);
      return [next, added];
    };

    const url = new URL(base);
    url.searchParams.set('devtools', '1');
    if (!worker) url.searchParams.set('worker', '0');
    await p.goto(url.toString());
    await press('#btn-guided-run');
    await p.waitForFunction(() => world.t > .35 && world.creatures.length >= 30);
    await press('#ctrl-pause');
    const untouched = await read();
    assert.ok(untouched.props.length >= 1, 'authored world already has its own props');
    assert.equal(untouched.placed, 0, 'authored starting props do not count as player placements');

    await open();
    assert.equal(await p.locator('#prop-picker-drawer [data-prop]').count(), 11, 'all existing props still offered');
    const hitSizes = await p.locator('#prop-picker-drawer :is([data-prop-group],#prop-picker-aim)').evaluateAll(nodes =>
      nodes.map(el => {
        const { x, width, height } = el.getBoundingClientRect();
        return [x, width, height];
      })
    );
    if (process.env.CREATURE_PROP_FINAL === '1') {
      assert.ok(hitSizes.every(([x, w, h]) => x >= 0 && w >= 43.9 && h >= 44 && x + w <= viewport.width + .2));
    }
    await group('feed');
    assert.equal(await p.locator('#prop-picker-drawer .drawer-action-btn').isDisabled(), true);
    assert.deepEqual(
      await p.locator('#prop-picker-drawer [data-prop]:not([hidden])').evaluateAll(es => es.map(e => e.dataset.prop)),
      ['button']
    );
    await choose('button');
    const foodPoint = await p.evaluate(() => {
      const canvas = document.querySelector('#view');
      const r = canvas.getBoundingClientRect();
      return world.creatures.map(c => ({
        x: Math.round(r.left + r.width / 2 + (c.x - camera.x) * camera.zoom),
        y: Math.round(r.top + r.height / 2 + (c.y - camera.y) * camera.zoom)
      })).filter(q => document.elementFromPoint(q.x, q.y) === canvas).map(q => [q.x, q.y])[0] || null;
    });
    assert.ok(foodPoint, 'a real animal is visibly reachable');
    const [fed, foodProp] = await add(foodPoint, 'button', untouched);
    await press('#ctrl-inspect');
    await press('#ctrl-pause');
    await p.getByText(/^Food Button dropped 12 pieces of forage when pressed by creature #/).first().waitFor();
    await press('#ctrl-pause');
    await p.waitForFunction(id => world.sandbox.props.some(prop => prop.id === id && prop.cooldown > .1), foodProp.id);

    await open();
    await group('guide');
    assert.equal(await p.locator('#prop-picker-drawer .drawer-action-btn').isDisabled(), true);
    assert.equal(await p.locator('#prop-picker-drawer [data-prop]:not([hidden])').count(), 5);
    assert.match(await p.locator('#prop-picker-aim').getAttribute('aria-label'), /Aim east/);
    await press('#prop-picker-aim');
    assert.match(await p.locator('#prop-picker-aim').getAttribute('aria-label'), /Aim south/);
    await p.screenshot({ path: out + '/' + label + '-aim.png' });
    await choose('fan');
    await p.waitForFunction(() => document.querySelector('#field-prompt').textContent.includes('aimed south'));
    let points = await absolute();
    assert.ok(points.length >= 5);
    const [fanned, fan] = await add(points[0], 'fan', fed);
    assert.ok(Math.abs(fan.dir - Math.PI / 2) < 1e-6, 'fan uses exactly the chosen south direction');

    await press('#ctrl-inspect');
    await press('#ctrl-more');
    await press('[data-station-section="4"]');
    const [file] = await Promise.all([
      p.waitForEvent('download'),
      press('#overflow-drawer [data-action="save"]')
    ]);
    const checkpoint = await read();
    const savePath = await file.path();
    assert.ok(savePath, 'a real save was downloaded');

    await open();
    await group('guide');
    await press('#prop-picker-aim');
    assert.match(await p.locator('#prop-picker-aim').getAttribute('aria-label'), /Aim west/);
    await choose('conveyor');
    points = await absolute();
    const [played, belt] = await add(points[points.length - 1], 'conveyor', fanned);
    assert.ok(Math.abs(belt.dir - Math.PI) < 1e-6);
    assert.equal(played.placed, 3);

    await press('#ctrl-more');
    await press('[data-station-section="4"]');
    const [chooser] = await Promise.all([
      p.waitForEvent('filechooser'),
      press('#overflow-drawer [data-action="load"]')
    ]);
    await chooser.setFiles(savePath);
    await p.waitForFunction(
      state => world.sandbox.props.length === state.props.length &&
        gameDirector.sessionGoals.serialize().counters.propPlacements === state.placed,
      checkpoint
    );
    const restored = await read();
    assert.deepEqual(restored, checkpoint, 'saved headings, cooldown and exact placement goals survive rewind');
    assert.deepEqual(errors, []);
    console.log(label, '11 tools; real food delivery; chosen south fan and west belt; 1/2/3 placements; exact restore');
  } finally {
    await b.close();
  }
}
