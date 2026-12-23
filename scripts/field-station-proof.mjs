import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
const base = process.env.CREATURE_FIELD_URL || 'http://127.0.0.1:14914';
const profiles = [
  ['desktop', chromium, 1280, 800, false],
  ['touch', webkit, 390, 844, true]
];
for (const [label, browser, w, h, touch] of profiles) {
  const b = await browser.launch();
  const page = await b.newPage({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
  page.setDefaultTimeout(7000);
  const failures = [];
  page.on('pageerror', e => failures.push(e.message));
  const click = async selector => (touch ? page.locator(selector).tap() : page.locator(selector).click());
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('#btn-guided-run').waitFor();
    assert.equal(await page.locator('[data-field-route]').count(), 2);
    await click('#btn-guided-run');
    await page.locator('#field-subject:visible').waitFor();
    assert.equal(await page.locator('#session-meta').isVisible(), false);
    assert.equal(await page.locator('#touch-onboarding').isVisible(), false);
    await click('#field-subject');
    await click('#field-notes-open');
    await page.waitForFunction(() => document.querySelector('#field-notes').open);
    const state = await page.evaluate(() => JSON.parse(window.render_game_to_text()));
    assert.equal(state.moments.summary.births, 0);
    assert.ok(state.selectedCreature?.id);
    await click('#field-feed');
    await page.waitForFunction(() => /food patch/i.test(document.querySelector('#field-observation').textContent));
    assert.equal(await page.locator('#field-refuge').isDisabled(), true);
    await click('[data-field-tab=family]');
    await click('#field-pin');
    await page.waitForFunction(() => /Watching #/.test(document.querySelector('#field-family-info').textContent));
    console.log(label, 'family', await page.locator('#field-family-info').innerText());
    await click('[data-field-tab=compare]');
    for (const treatment of ['none', 'food', 'refuge', 'winter']) {
      await page.locator('#field-duration').selectOption(treatment === 'none' ? '180' : '45');
      await page.locator('#field-treatment').selectOption(treatment);
      await click('#field-compare');
      await page.waitForFunction(
        () =>
          document.querySelector('#field-table table') ||
          /unavailable/i.test(document.querySelector('#field-result').textContent),
        {},
        { timeout: 90000 }
      );
      assert.ok(await page.locator('#field-table table').count(), await page.locator('#field-result').innerText());
      const counts = await page
        .locator('#field-table tr')
        .evaluateAll(trs =>
          trs
            .slice(1)
            .map(tr =>
              [...tr.querySelectorAll('td')].map(td =>
                Number.isNaN(Number(td.textContent)) ? td.textContent : Number(td.textContent)
              )
            )
        );
      console.log(label, treatment, JSON.stringify(counts));
      assert.equal(counts.length, 10);
      assert.match(await page.locator('#field-table thead').innerText(), treatment === 'none' ? /180 s/ : /45 s/);
      assert.deepEqual(counts[0], [0, treatment === 'food' ? 16 : 0]);
      assert.deepEqual(counts[1], [0, treatment === 'refuge' ? 1 : 0]);
      if (treatment === 'winter') assert.equal(counts.at(-1)[1], 'winter');
      if (treatment === 'none') for (const [a, b] of counts) assert.equal(a, b, 'unchanged twins must agree');
    }
    await click('#field-compare');
    await click('#field-cancel');
    assert.match(await page.locator('#field-result').innerText(), /cancelled/);
    await click('[data-field-tab=observe]');
    await click('[data-field-link=menu-moments]');
    assert.equal(await page.locator('#moments-panel').isVisible(), true);
    await click('#moments-close');
    await click('#ctrl-more');
    await click('#menu-analytics');
    await page.waitForFunction(
      () => Number(document.querySelector('#stat-fps')?.textContent) > 0,
      {},
      { timeout: 10000 }
    );
    console.log(label, 'analytics', await page.locator('#stat-fps').innerText(), 'page errors', failures);
    assert.deepEqual(failures, []);
  } catch (e) {
    console.error(
      label,
      'failed:',
      e.message,
      await page
        .locator('body')
        .innerText()
        .then(x => x.slice(-1250))
    );
    throw e;
  } finally {
    await b.close();
  }
}
