// Browser tests for the Food tests sim: every choice path, done by hand on the bench (real
// pointer drags and presses on the canvas) and with the keyboard controls.
// Build first, then run from the project root:
//   node build.js food-tests && node simulations/biology/food-tests/tests/browser.test.js
// Needs Playwright (require('playwright')) with Chromium. Set SHOTS=dir to save screenshots.

const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.resolve(__dirname, '../../../../dist/food-tests.html');
const SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;

// ---------- Helpers: the bench, by hand ----------

// Where things are on the canvas, in page coordinates
async function where(page) {
  return page.evaluate(() => {
    const r = document.getElementById('canvas').getBoundingClientRect();
    const L = window.SKUU_SIM._debug.layout(r.width, r.height);
    const st = window.SKUU_SIM._debug.getState();
    const off = (b) => ({ x: b.x + r.left, y: b.y + r.top, w: b.w, h: b.h, cx: b.x + r.left + b.w / 2, cy: b.y + r.top + b.h / 2 });
    const droppers = {};
    ['A', 'B', 'iodine', 'benedict', 'biuret', 'ethanol', 'water'].forEach((id) => { droppers[id] = off(L.dropperIn(id)); });
    const tubes = st.tubes.map((tb, i) => off(tb.at === 'bath' ? L.bath.tubes[tb.bathSlot] : L.rack.tubes[i]));
    const held = st.dropper ? (function () { const b = L.rack.tubes[st.dropper.tube]; return off({ x: b.cx - L.dw / 2, y: b.y - L.dh - 3, w: L.dw, h: L.dh }); })() : null;
    return { droppers, tubes, held, dh: L.dh, columns: L.columns.map(off), zones: { rack: off(L.zones.rack), bath: off(L.zones.bath), sink: off(L.zones.sink) } };
  });
}

async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 8;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
  await page.mouse.up();
}

// Drag a dropper from its bottle over tube i (by its column), then press it n times
async function squeezeInto(page, id, i, n) {
  let w = await where(page);
  const d = w.droppers[id], col = w.columns[i];
  // The dropper is held by its middle; its tip must land above the tube's mouth
  await drag(page, { x: d.cx, y: d.cy }, { x: col.cx, y: w.tubes[i].y - w.dh / 2 - 6 });
  for (let k = 0; k < n; k++) {
    w = await where(page);
    await page.mouse.click(w.held.cx, w.held.cy);
  }
  // Put the dropper back on the shelf
  w = await where(page);
  if (w.held) await drag(page, { x: w.held.cx, y: w.held.cy }, { x: w.held.cx, y: 20 });
}

async function shake(page, i) {
  const w = await where(page);
  await page.mouse.click(w.tubes[i].cx, w.tubes[i].y + w.tubes[i].h * 0.7);
}

async function tubeTo(page, i, zone) {
  const w = await where(page);
  const t = w.tubes[i], z = w.zones[zone];
  await drag(page, { x: t.cx, y: t.y + t.h * 0.6 }, { x: z.cx, y: z.y + z.h * 0.6 });
}

async function heat(page, seconds) { await page.evaluate((s) => window.SKUU_SIM._debug.heat(s), seconds); }

const card = (page) => page.locator('#step');
async function cardClick(page, name) { await card(page).getByRole('button', { name, exact: true }).click(); }
async function choose(page, sample, test) { await cardClick(page, sample); await cardClick(page, test); }
async function record(page, obs, concl) { await cardClick(page, obs); await cardClick(page, concl); }
const st = (page) => page.evaluate(() => window.SKUU_SIM._debug.getState());
const step = (page) => page.evaluate(() => window.SKUU_SIM._debug.step());
const seen = (page, i) => page.evaluate((k) => window.SKUU_SIM._debug.seen(k), i);
async function check(page) { await page.getByRole('button', { name: 'Check my results' }).click(); return page.evaluate(() => window.SKUU_SIM._debug.checks()); }

// The four tests, done properly, by hand, in tube i
async function doStarch(page, s, i) { await squeezeInto(page, s, i, 2); await squeezeInto(page, 'iodine', i, 2); }
async function doSugar(page, s, i, secs) {
  await squeezeInto(page, s, i, 2); await squeezeInto(page, 'benedict', i, 2);
  if (secs) { await tubeTo(page, i, 'bath'); await heat(page, secs); await tubeTo(page, i, 'rack'); }
}
async function doProtein(page, s, i) { await squeezeInto(page, s, i, 2); await squeezeInto(page, 'biuret', i, 2); }
async function doFat(page, s, i, opts) {
  opts = opts || {};
  await squeezeInto(page, s, i, 2);
  if (opts.waterFirst) await squeezeInto(page, 'water', i, 2);
  await squeezeInto(page, 'ethanol', i, 2);
  if (!opts.noShake) await shake(page, i);
  await squeezeInto(page, 'water', i, 2);
}
async function washAll(page) {
  const s = await st(page);
  for (let i = 0; i < 4; i++) if (Object.values(s.tubes[i].t.volume).some((v) => v > 0)) await tubeTo(page, i, 'sink');
}

// ---------- The runner ----------

async function test(name, viewport, fn, query) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: viewport || { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(PAGE + (query === undefined ? '?foods=milk,glucose' : query));
    await page.waitForTimeout(150);
    await fn(page);
    assert.deepStrictEqual(errors, [], 'page errors');
    passed++;
    console.log('ok    ' + name);
  } catch (err) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(err.message).split('\n').slice(0, 6).join('\n      '));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'fail-' + passed + failed + '.png') });
  }
  await browser.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

  await test('the card starts on "Choose the next test" with A chosen', null, async (page) => {
    assert.strictEqual(await card(page).locator('.step-title').textContent(), 'Choose the next test');
    assert.strictEqual((await step(page)).step, 'choose');
  });

  await test('path: all eight tests done properly by hand: every row right, the foods revealed', null, async (page) => {
    // A is milk: no starch, reducing sugar, protein, fat. B is glucose: reducing sugar only.
    await choose(page, 'A', 'Starch');
    assert.match(await card(page).locator('.step-title').textContent(), /2 cm³ of A/);
    await doStarch(page, 'A', 0);
    assert.strictEqual((await seen(page, 0)).key, 'brown');
    await record(page, 'stays yellow-brown', 'starch absent');
    await choose(page, 'A', 'Reducing sugar');
    await doSugar(page, 'A', 1, 150);
    assert.strictEqual((await seen(page, 1)).key, 'orange');
    await record(page, 'orange', 'reducing sugar present');
    await choose(page, 'A', 'Protein');
    await doProtein(page, 'A', 2);
    await record(page, 'violet (purple)', 'protein present');
    await choose(page, 'A', 'Fat');
    await doFat(page, 'A', 3);
    assert.strictEqual((await seen(page, 3)).key, 'cloudy');
    await record(page, 'milky white emulsion', 'fat present');
    await washAll(page);
    assert.ok((await st(page)).tubes.every((tb) => tb.t.order.length === 0), 'all tubes washed');
    await choose(page, 'B', 'Starch'); await doStarch(page, 'B', 0); await record(page, 'stays yellow-brown', 'starch absent');
    await choose(page, 'B', 'Reducing sugar'); await doSugar(page, 'B', 1, 150); await record(page, 'brick red', 'reducing sugar present');
    await choose(page, 'B', 'Protein'); await doProtein(page, 'B', 2); await record(page, 'stays blue', 'protein absent');
    await choose(page, 'B', 'Fat'); await doFat(page, 'B', 3); await record(page, 'stays clear', 'fat absent');
    assert.strictEqual((await step(page)).step, 'finished');
    const c = await check(page);
    assert.strictEqual(Object.keys(c).length, 8);
    assert.ok(Object.values(c).every((r) => r.obs && r.logic && r.truth), JSON.stringify(c));
    assert.match(await page.locator('.message').nth(1).textContent(), /Everything you recorded is right/);
    assert.match(await page.locator('.calc').textContent(), /A was milk\. B was glucose solution\./);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'all-right.png') });
  });

  await test('path: a test done on the bench without choosing it first becomes the card’s test', null, async (page) => {
    await squeezeInto(page, 'B', 0, 2);
    await squeezeInto(page, 'biuret', 0, 2);
    assert.deepStrictEqual((await st(page)).active, { sample: 'B', test: 'protein' });
    assert.strictEqual((await step(page)).step, 'record');
  });

  await test('path: Benedict’s not heated: recorded "stays blue", the review says why; repeat is optional and fixes it', null, async (page) => {
    await choose(page, 'B', 'Reducing sugar');
    await doSugar(page, 'B', 0, 0);
    assert.strictEqual((await seen(page, 0)).key, 'blue');
    await record(page, 'stays blue', 'reducing sugar absent');
    const c = await check(page);
    assert.deepStrictEqual(c['B.sugar'], { obs: true, logic: true, truth: false });
    const review = await page.locator('.review-item').textContent();
    assert.match(review, /not done properly: B does contain reducing sugar/);
    assert.match(review, /never heated/);
    // The repeat is offered, not forced: the learner can carry on with another test
    await choose(page, 'A', 'Starch');
    assert.strictEqual((await step(page)).step, 'sample');
    // ...or take it
    await page.getByRole('button', { name: 'Repeat this test' }).click();
    assert.deepStrictEqual((await st(page)).active, { sample: 'B', test: 'sugar' });
    assert.strictEqual((await st(page)).records['B.sugar'], undefined);
    await tubeTo(page, 0, 'sink');
    await doSugar(page, 'B', 0, 150);
    await record(page, 'brick red', 'reducing sugar present');
    const c2 = await check(page);
    assert.deepStrictEqual(c2['B.sugar'], { obs: true, logic: true, truth: true });
  });

  await test('path: Benedict’s heated too short: green instead of brick red, "heatShort" in the review', null, async (page) => {
    await choose(page, 'B', 'Reducing sugar');
    await doSugar(page, 'B', 0, 10);
    const k = (await seen(page, 0)).key;
    assert.ok(k === 'green' || k === 'yellow', k);
    await record(page, k === 'green' ? 'green' : 'yellow', 'reducing sugar present');
    const c = await check(page);
    assert.ok(c['B.sugar'].truth, 'the conclusion is still true');
    assert.deepStrictEqual((await st(page)).records['B.sugar'].mistakes, ['heatShort']);
    // A right row is not reviewed, even with a mistake in it
    assert.strictEqual(await page.locator('.review-item').count(), 0);
  });

  await test('path: fat test not shaken: no emulsion, the review says why', null, async (page) => {
    await choose(page, 'A', 'Fat');
    await doFat(page, 'A', 0, { noShake: true });
    assert.strictEqual((await seen(page, 0)).key, 'clear');
    await record(page, 'stays clear', 'fat absent');
    await check(page);
    const review = await page.locator('.review-item').textContent();
    assert.match(review, /A does contain fat/);
    assert.match(review, /not shaken with the ethanol/);
  });

  await test('path: water before the ethanol: the card asks for water again; waterFirst in the review', null, async (page) => {
    await choose(page, 'A', 'Fat');
    await squeezeInto(page, 'A', 0, 2);
    await squeezeInto(page, 'water', 0, 2);
    assert.strictEqual((await step(page)).step, 'reagent');
    await squeezeInto(page, 'ethanol', 0, 2);
    await shake(page, 0);
    assert.strictEqual((await step(page)).step, 'water');
    await squeezeInto(page, 'water', 0, 2);
    const s = await seen(page, 0);
    await record(page, s.key === 'cloudy' ? 'milky white emulsion' : 'stays clear', s.key === 'cloudy' ? 'fat present' : 'fat absent');
    assert.ok((await st(page)).records['A.fat'].mistakes.indexOf('waterFirst') >= 0);
  });

  await test('path: a misread colour: the review says what the tube really was', null, async (page) => {
    await choose(page, 'A', 'Protein');
    await doProtein(page, 'A', 0);
    await record(page, 'stays blue', 'protein absent');
    const c = await check(page);
    assert.strictEqual(c['A.protein'].obs, false);
    assert.match(await page.locator('.review-item').textContent(), /Tube 1 was violet \(purple\), but you wrote stays blue/);
  });

  await test('path: a conclusion that does not follow from the colour', null, async (page) => {
    await choose(page, 'A', 'Starch');
    await doStarch(page, 'A', 0);
    await record(page, 'stays yellow-brown', 'starch present');
    const c = await check(page);
    assert.deepStrictEqual(c['A.starch'], { obs: true, logic: false, truth: false });
    assert.match(await page.locator('.review-item').textContent(), /Stays yellow-brown means starch absent/);
  });

  await test('path: two reagents in one tube, and both foods in one tube', null, async (page) => {
    await choose(page, 'A', 'Starch');
    await squeezeInto(page, 'A', 0, 2);
    await squeezeInto(page, 'B', 0, 1);
    await squeezeInto(page, 'iodine', 0, 1);
    await squeezeInto(page, 'benedict', 0, 1);
    assert.strictEqual((await seen(page, 0)).test, 'mixed');
    await record(page, 'stays yellow-brown', 'starch absent');
    const rec = (await st(page)).records['A.starch'];
    assert.deepStrictEqual(rec.mistakes, ['mixedSamples', 'mixedReagents']);
    await check(page);
    const review = await page.locator('.review-item').textContent();
    assert.match(review, /two test reagents/);
    assert.match(review, /Both A and B/);
  });

  await test('path: a wrong row kept (no repeat): the foods are still revealed once all are recorded and checked', null, async (page) => {
    for (const [s, test, fn, obs, concl] of [
      ['A', 'Starch', doStarch, 'stays yellow-brown', 'starch absent'],
      ['A', 'Reducing sugar', (p, x, i) => doSugar(p, x, i, 0), 'stays blue', 'reducing sugar absent'],
      ['A', 'Protein', doProtein, 'violet (purple)', 'protein present'],
      ['A', 'Fat', doFat, 'milky white emulsion', 'fat present'],
      ['B', 'Starch', doStarch, 'stays yellow-brown', 'starch absent'],
      ['B', 'Reducing sugar', (p, x, i) => doSugar(p, x, i, 150), 'brick red', 'reducing sugar present'],
      ['B', 'Protein', doProtein, 'stays blue', 'protein absent'],
      ['B', 'Fat', doFat, 'stays clear', 'fat absent']
    ]) {
      await washAll(page);
      await choose(page, s, test);
      await fn(page, s, 0);
      await record(page, obs, concl);
    }
    const c = await check(page);
    assert.strictEqual(Object.values(c).filter((r) => !(r.obs && r.logic && r.truth)).length, 1);
    assert.strictEqual(await page.locator('.review-item').count(), 1);
    assert.match(await page.locator('.calc').textContent(), /A was milk/);
    assert.match(await page.locator('.message').nth(1).textContent(), /7 of 8 rows right/);
  });

  await test('path: "Choose another test" leaves the test, and done tests are ticked and disabled', null, async (page) => {
    await choose(page, 'A', 'Starch');
    await cardClick(page, 'Choose another test');
    assert.strictEqual((await st(page)).active, null);
    await choose(page, 'A', 'Protein');
    await doProtein(page, 'A', 0);
    await record(page, 'violet (purple)', 'protein present');
    await cardClick(page, 'A');
    const done = card(page).getByRole('button', { name: '✓ Protein' });
    assert.strictEqual(await done.isDisabled(), true);
  });

  await test('path: the colour first, then the meaning; "Change what I saw" goes back', null, async (page) => {
    await choose(page, 'A', 'Starch');
    await doStarch(page, 'A', 0);
    assert.strictEqual((await step(page)).step, 'record');
    await cardClick(page, 'blue-black');
    assert.strictEqual((await step(page)).step, 'conclude');
    assert.match(await card(page).locator('.step-title').textContent(), /You saw: blue-black/);
    await cardClick(page, 'Change what I saw');
    assert.strictEqual((await step(page)).step, 'record');
    await cardClick(page, 'stays yellow-brown');
    await cardClick(page, 'starch absent');
    assert.deepStrictEqual((await st(page)).records['A.starch'].obs, 'brown');
    assert.strictEqual((await step(page)).step, 'choose');
  });

  await test('refusals: a full bath, a full tube, an empty tube to the bath, a dropper over a tube in the bath', null, async (page) => {
    await squeezeInto(page, 'A', 0, 1);
    await squeezeInto(page, 'A', 1, 1);
    await squeezeInto(page, 'A', 2, 1);
    await tubeTo(page, 0, 'bath');
    await tubeTo(page, 1, 'bath');
    await tubeTo(page, 2, 'bath');
    let s = await st(page);
    assert.deepStrictEqual(s.tubes.map((t) => t.at), ['bath', 'bath', 'rack', 'rack']);
    assert.strictEqual(s.message.key, 'bathFull');
    await tubeTo(page, 3, 'bath');
    assert.strictEqual((await st(page)).message.key, 'emptyNoBath');
    // A dropper aimed at tube 1's (now empty) hole: refused, the tube is in the bath
    const w = await where(page);
    await drag(page, { x: w.droppers.B.cx, y: w.droppers.B.cy }, { x: w.columns[0].cx, y: w.zones.rack.y + 40 });
    assert.strictEqual((await st(page)).message.key, 'inBathNo');
    await squeezeInto(page, 'water', 3, 16);
    assert.strictEqual((await st(page)).message.key, 'tubeFull');
  });

  await test('the keyboard controls do a whole test, and the card follows', null, async (page) => {
    await page.locator('summary', { hasText: 'Keyboard controls' }).click();
    const keys = page.locator('details.keys');
    await keys.getByRole('button', { name: 'Tube 2' }).click();
    for (let k = 0; k < 2; k++) await keys.getByRole('button', { name: 'B', exact: true }).click();
    for (let k = 0; k < 2; k++) await keys.getByRole('button', { name: 'Benedict’s' }).click();
    assert.deepStrictEqual((await st(page)).active, { sample: 'B', test: 'sugar' });
    await keys.getByRole('button', { name: 'Put it in the water bath' }).click();
    assert.strictEqual((await st(page)).tubes[1].at, 'bath');
    await heat(page, 150);
    await keys.getByRole('button', { name: 'Take it out of the water bath' }).click();
    await record(page, 'brick red', 'reducing sugar present');
    await keys.getByRole('button', { name: 'Shake the tube' }).click();
    await keys.getByRole('button', { name: 'Empty and wash the tube' }).click();
    assert.strictEqual((await st(page)).tubes[1].t.order.length, 0);
    const c = await check(page);
    assert.deepStrictEqual(c['B.sugar'], { obs: true, logic: true, truth: true });
  });

  await test('the water bath’s timer runs by itself in real time', null, async (page) => {
    await squeezeInto(page, 'B', 0, 2);
    await squeezeInto(page, 'benedict', 0, 2);
    await tubeTo(page, 0, 'bath');
    await page.waitForTimeout(1200);
    const h = (await st(page)).tubes[0].t.heat;
    assert.ok(h > 10 && h < 30, 'heat ' + h);
  });

  await test('French: every text switches, no key or {hole} shows', null, async (page) => {
    await page.getByRole('button', { name: 'FR' }).click();
    await choose(page, 'A', 'Amidon');
    await doStarch(page, 'A', 0);
    await page.locator('summary').first().click();
    const text = await page.locator('body').innerText();
    assert.ok(!/\{\w+\}/.test(text), 'a {hole} shows');
    assert.ok(!/\b(next|how|obs|concl|test|why|food|name|add|sub)_\w+/.test(text), 'a key shows');
    assert.match(text, /Que voyez-vous dans le tube 1/);
    await cardClick(page, 'reste brun-jaune');
    await cardClick(page, 'amidon absent');
    await page.getByRole('button', { name: 'Vérifier mes résultats' }).click();
    assert.match(await page.locator('body').innerText(), /lignes justes|Tout ce que vous avez noté est juste/);
  });

  await test('parameters: fixed foods and locked; a seed gives the same foods each time', null, async (page) => {
    assert.deepStrictEqual(await page.evaluate(() => window.SKUU_SIM._debug.foods()), { A: 'eggWhite', B: 'sucrose' });
    assert.strictEqual(await page.getByText('Your teacher has chosen the foods.').isVisible(), true);
    await page.goto(PAGE + '?seed=7');
    const a = await page.evaluate(() => window.SKUU_SIM._debug.foods());
    await page.goto(PAGE + '?seed=7');
    assert.deepStrictEqual(await page.evaluate(() => window.SKUU_SIM._debug.foods()), a);
    await page.locator('#restore').click();
    assert.deepStrictEqual(await page.evaluate(() => window.SKUU_SIM._debug.foods()), a);
  }, '?foods=eggWhite,sucrose&locked=1');

  // Drop targets: large and lined up, at every screen size
  for (const [name, vp] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }], ['short landscape', { width: 900, height: 480 }]]) {
    await test('drop targets on ' + name + ': rack columns edge to edge, at least 44px wide; zones cover the bench', vp, async (page) => {
      const w = await where(page);
      w.columns.forEach((c, i) => {
        assert.ok(c.w >= 44, 'column ' + i + ' is ' + c.w.toFixed(1) + 'px');
        if (i) assert.ok(Math.abs(c.x - (w.columns[i - 1].x + w.columns[i - 1].w)) < 0.5, 'gap before column ' + i);
      });
      assert.ok(Math.abs(w.zones.rack.x + w.zones.rack.w - w.zones.bath.x) < 0.5 && Math.abs(w.zones.bath.x + w.zones.bath.w - w.zones.sink.x) < 0.5);
      assert.ok(w.zones.bath.w >= 60 && w.zones.sink.w >= 44, 'bath ' + w.zones.bath.w + ' sink ' + w.zones.sink.w);
      // Nothing is cut off: everything stays inside the canvas
      const r = await page.locator('#canvas').boundingBox();
      w.tubes.concat(Object.values(w.droppers)).forEach((b) => assert.ok(b.x >= r.x - 1 && b.x + b.w <= r.x + r.width + 1 && b.y >= r.y - 1, 'cut off'));
      // A whole test by hand at this size
      await doSugar(page, 'B', 1, 150);
      assert.strictEqual((await seen(page, 1)).key, 'brickRed');
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name.replace(' ', '-') + '.png') });
    });
  }

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
