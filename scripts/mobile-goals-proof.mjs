import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
const url = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14941';
const root = process.env.CREATURE_MOBILE_PROOF_MODE || 'diagnostic';
const b = process.env.CREATURE_MOBILE_ENGINE === 'webkit' ? webkit : chromium;
const browser = await b.launch({ executablePath: process.env.CREATURE_MOBILE_BINARY });
const shapes = [
  [320, 568],
  [390, 844],
  [844, 390]
];
const failures = [];
const require = (ok, message) => {
  if (!ok) failures.push(message);
};
try {
  for (const [width, height] of shapes) {
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    const tag = `${root}-${width}x${height}`;
    const tap = selector => p.locator(selector).tap({ timeout: 12000 });
    const state = () => p.evaluate(() => JSON.parse(render_game_to_text()));
    const geometries = () =>
      p.evaluate(() => {
        const rect = node => {
          const r = node.getBoundingClientRect();
          return {
            x: r.x,
            y: r.y,
            w: r.width,
            h: r.height,
            right: r.right,
            bottom: r.bottom,
            name: node.getAttribute('aria-label') || node.id
          };
        };
        const shown = n =>
          n.getClientRects().length > 0 &&
          n.getBoundingClientRect().width > 0 &&
          getComputedStyle(n).visibility !== 'hidden';
        return {
          screen: { w: innerWidth, h: innerHeight },
          coarse: matchMedia('(pointer:coarse)').matches,
          buttons: [...document.querySelectorAll('#control-strip button:not([disabled]), #field-banner button')]
            .filter(shown)
            .map(rect),
          field: rect(document.querySelector('#field-banner')),
          strip: rect(document.querySelector('#control-strip')),
          stats: rect(document.querySelector('#hud-bottom-right')),
          dialog: rect(document.querySelector('#field-notes')),
          selected: rect(document.querySelector('#selected-info')),
          close: rect(document.querySelector('#field-close')),
          tabs: [...document.querySelectorAll('#station-nav button')].map(rect),
          scroll: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }
        };
      });
    const capture = async name => {
      const data = await geometries();
      console.log(tag, name, JSON.stringify(data));
      await p.screenshot({ path: `output/mobile-proof/${tag}-${name}.png` });
      return data;
    };
    await p.goto(url + '/?worker=0');
    await tap('#btn-guided-run');
    await p.locator('#field-subject:visible').waitFor();
    const entry = await capture('entry');
    if (width === 320) require(entry.field.h <= 96, `${tag} opening HUD ${entry.field.h}px >96px`);
    await tap('#field-subject');
    await p.locator('#selected-info:not(.hidden)').waitFor();
    const inspected = await capture('inspect');
    if (width > height)
      require(inspected.selected.y >= 0 &&
        inspected.selected.h <=
          152, `${tag} offscreen oversized selection y=${inspected.selected.y}, h=${inspected.selected.h}`);
    await tap('#field-notes-open');
    await capture('notes');
    await tap('#field-feed');
    assert.match(await p.locator('#field-observation').innerText(), /Food patch/);
    const scrolled = await geometries();
    require(scrolled.close.y >= scrolled.dialog.y - 1 &&
      scrolled.close.bottom <= scrolled.dialog.bottom + 1, `${tag} Close disappeared after scrolling`);
    await tap('[data-field-tab=family]');
    await tap('#field-pin');
    assert.match(await p.locator('#field-family-info').innerText(), /Watching #/);
    await tap('#field-close');
    await tap('#ctrl-more');
    const index = await capture('index');
    if (width === 320)
      require(index.tabs.every(
        t => t.x >= 0 && t.right <= width && t.h >= 44
      ), `${tag} Station navigation clips categories or undersizes them`);
    await tap('[data-station-section="4"]');
    await capture('settings');
    await tap('#overflow-drawer-close');
    await tap('#ctrl-spawn');
    await capture('spawn');
    await tap('#spawn-drawer [data-creature=herbivore]');
    await tap('#spawn-drawer-confirm');
    const before = (await state()).summary.totalCreatures;
    await p.touchscreen.tap(width * 0.42, height * 0.48);
    await p.waitForTimeout(450);
    const after = (await state()).summary.totalCreatures;
    assert.equal(after, before + 1, `${tag} touch placement must add exactly one creature`);
    console.log(tag, 'PLACEMENT', before, after);
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log('Layout failures', failures);
assert.deepEqual(failures, []);
