// Browser tests for the Simple pendulum sim: every choice path, done by hand on the bench
// (real pointer drags and presses on the canvas and the graph) and with the keyboard controls.
// Build first, then run from the project root:
//   node build.js pendulum && node simulations/physics/pendulum/tests/browser.test.js
// Needs Playwright (require('playwright')) with Chromium. Set SHOTS=dir to save screenshots.

const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.resolve(__dirname, '../../../../dist/pendulum.html');
const SHOTS = process.env.SHOTS || '';
const ONLY = process.env.ONLY || '';
let passed = 0, failed = 0;
const DEG = Math.PI / 180;

// ---------- Helpers: the bench, by hand ----------

// Where things are on the canvas, in page coordinates
async function where(page) {
  return page.evaluate(() => {
    const r = document.getElementById('canvas').getBoundingClientRect();
    const L = window.SKUU_SIM._debug.layout(r.width, r.height);
    const b = window.SKUU_SIM._debug.bob(r.width, r.height);
    return {
      pivot: { x: L.pivot.x + r.left, y: L.pivot.y + r.top }, pxPerCm: L.pxPerCm,
      bob: { x: b.x + r.left, y: b.y + r.top },
      watch: { x: L.watch.x + r.left + L.watch.w / 2, y: L.watch.y + r.top + L.watch.h * 0.6 },
      canvas: { x: r.left, y: r.top, w: r.width, h: r.height },
      lens: { x: L.lens.x + r.left, y: L.lens.y + r.top, w: L.lens.w, h: L.lens.h },
      watchBox: { x: L.watch.x + r.left, y: L.watch.y + r.top, w: L.watch.w, h: L.watch.h },
      rule: { x: L.ruleBox.x + r.left, y: L.ruleBox.y + r.top, w: L.ruleBox.w, h: L.ruleBox.h },
      release: { x: L.release.x + r.left, y: L.release.y + r.top, w: L.release.w, h: L.release.h },
      auto: { x: L.auto.x + r.left, y: L.auto.y + r.top, w: L.auto.w, h: L.auto.h },
      counterToggle: { x: L.counterToggle.x + r.left, y: L.counterToggle.y + r.top, w: L.counterToggle.w, h: L.counterToggle.h },
      counter: { x: L.counter.x + r.left, y: L.counter.y + r.top, w: L.counter.w, h: L.counter.h, inline: !!L.counter.inline }
    };
  });
}

async function drag(page, from, to, steps) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  steps = steps || 10;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
  await page.mouse.up();
}

const st = (page) => page.evaluate(() => window.SKUU_SIM._debug.getState());
const step = (page) => page.evaluate(() => window.SKUU_SIM._debug.step());
const run = (page, s) => page.evaluate((x) => window.SKUU_SIM._debug.run(x), s);
const period = (page) => page.evaluate(() => window.SKUU_SIM._debug.period());
const card = (page) => page.locator('#step');
const cardTitle = (page) => card(page).locator('.step-title').textContent();
async function cardClick(page, name) {
  try { await card(page).getByRole('button', { name, exact: true }).click({ timeout: 4000 }); } catch (e) {
    throw new Error('no "' + name + '" in the card; step: ' + JSON.stringify(await step(page)) + '; rows: ' + JSON.stringify((await st(page)).rows));
  }
}

// Drag the bob up or down to a length (cm); returns the true length it ended at
async function setLength(page, cm) {
  const w = await where(page);
  await drag(page, { x: w.bob.x, y: w.bob.y }, { x: w.bob.x, y: w.pivot.y + cm * w.pxPerCm });
  return (await st(page)).length;
}

// Drag the bob aside to an angle and let it go
async function letGo(page, angle) {
  const w = await where(page);
  const len = Math.hypot(w.bob.x - w.pivot.x, w.bob.y - w.pivot.y);
  await drag(page, { x: w.bob.x, y: w.bob.y }, { x: w.pivot.x + Math.sin(angle) * len, y: w.pivot.y + Math.cos(angle) * len });
}

const middle = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
async function pressRelease(page) { const w = await where(page); await page.mouse.click(middle(w.release).x, middle(w.release).y); }
async function pressCounter(page) { const w = await where(page); await page.mouse.click(middle(w.counterToggle).x, middle(w.counterToggle).y); }
async function pressAuto(page) { const w = await where(page); await page.mouse.click(middle(w.auto).x, middle(w.auto).y); }

async function pressWatch(page) { const w = await where(page); await page.mouse.click(w.watch.x, w.watch.y); }

// Time n oscillations with the stopwatch (the lab clock is run on, not waited for)
async function timeSwings(page, n) {
  const T = await period(page);
  await pressWatch(page);
  await run(page, n * T);
  await pressWatch(page);
}

// Type into row k (from 1) of the table
async function typeL(page, k, text) { await page.locator('table.results tbody tr').nth(k - 1).locator('input').nth(0).fill(text); }
async function typeN(page, k, text) { await page.locator('table.results tbody tr').nth(k - 1).locator('input').nth(1).fill(text); }

// One whole length, by hand: set it, measure it (offset: what is added to the true length when
// typing it), let go, time n swings, type the count
async function doLength(page, k, cm, opts) {
  opts = opts || {};
  const l = await setLength(page, cm);
  await typeL(page, k, (Math.round((l + (opts.offset || 0)) * 10) / 10).toFixed(1));
  await letGo(page, opts.angle || 8 * DEG);
  await timeSwings(page, opts.swings || 20);
  await typeN(page, k, String(opts.count || opts.swings || 20));
  return l;
}

async function fiveLengths(page, opts, lengths, nextName) {
  lengths = lengths || [30, 40, 50, 60, 70];
  for (let i = 0; i < lengths.length; i++) {
    await doLength(page, i + 1, lengths[i], typeof opts === 'function' ? opts(i) : opts);
    if (i < lengths.length - 1) await cardClick(page, nextName || 'Next length');
  }
}

// The graph: drag the line's ends to (x cm, y s²)
async function graphFrame(page) {
  await page.locator('.group canvas').scrollIntoViewIfNeeded();
  return page.evaluate(() => window.SKUU_SIM._debug.graphFrame());
}
function toPx(f, x, y) {
  return { x: f.x + f.left + x / f.xMax * (f.right - f.left), y: f.y + f.bottom - y / f.yMax * (f.bottom - f.top) };
}
async function moveLine(page, a, b) {
  let s = await st(page), f = await graphFrame(page);
  await drag(page, toPx(f, s.line.a.x, s.line.a.y), toPx(f, a.x, a.y));
  s = await st(page); f = await graphFrame(page);
  await drag(page, toPx(f, s.line.b.x, s.line.b.y), toPx(f, b.x, b.y));
}
// The least-squares line through the learner's points, from the page's own model
async function bestLine(page) {
  return page.evaluate(() => {
    const m = window.SKUU_MODEL, s = window.SKUU_SIM._debug.getState();
    return m.bestFit(m.points(s.rows));
  });
}
async function lineOnBestFit(page) {
  const fit = await bestLine(page);
  await moveLine(page, { x: 10, y: fit.c + fit.m * 10 }, { x: 80, y: fit.c + fit.m * 80 });
}

// ---------- The runner ----------

async function test(name, viewport, fn, query) {
  if (ONLY && name.indexOf(ONLY) < 0) return;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: viewport || { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(PAGE + (query || ''));
    await page.waitForTimeout(150);
    await fn(page);
    assert.deepStrictEqual(errors, [], 'page errors');
    passed++;
    console.log('ok    ' + name);
  } catch (err) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(err.message).split('\n').slice(0, 6).join('\n      '));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'fail-' + (passed + failed) + '.png'), fullPage: true });
  }
  await browser.close();
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

  await test('the card starts on "Set the length to about 30 cm"', null, async (page) => {
    assert.strictEqual(await cardTitle(page), 'Set the length to about 30 cm');
    assert.strictEqual((await step(page)).step, 'length');
  });

  await test('path: five lengths done properly by hand, a good line: g close to 9.81, nothing to change', null, async (page) => {
    const l = await setLength(page, 30);
    assert.ok(Math.abs(l - 30) < 0.6, 'the drag set the length: ' + l);
    assert.strictEqual(await cardTitle(page), 'Measure the length l of the pendulum');
    await typeL(page, 1, l.toFixed(1));
    assert.strictEqual(await cardTitle(page), 'Set the pendulum swinging');
    await letGo(page, 8 * DEG);
    let s = await st(page);
    assert.ok(s.swing && Math.abs(s.swing.theta0 - 8 * DEG) < 1.5 * DEG, 'let go from about 8°');
    assert.strictEqual(await cardTitle(page), 'Time a number of complete oscillations');
    const T = await period(page);
    await pressWatch(page);
    assert.strictEqual(await cardTitle(page), 'Count the complete oscillations');
    await run(page, 20 * T);
    await pressWatch(page);
    assert.strictEqual(await cardTitle(page), 'How many oscillations did you time?');
    s = await st(page);
    assert.ok(Math.abs(s.rows[0].times[0] - 20 * T) < 0.4, 'the stopwatch time went into the table');
    await typeN(page, 1, '20');
    assert.strictEqual(await cardTitle(page), 'Length 1 is done');
    const row = page.locator('table.results tbody tr').nth(0);
    assert.strictEqual((await row.locator('td').nth(3).textContent()), (s.rows[0].times[0] / 20).toFixed(3), 'T = t ÷ n');
    await cardClick(page, 'Next length');
    assert.strictEqual(await cardTitle(page), 'Set the length to about 40 cm');
    for (let i = 1; i < 5; i++) {
      await doLength(page, i + 1, [30, 40, 50, 60, 70][i]);
      if (i < 4) await cardClick(page, 'Next length');
    }
    assert.strictEqual(await cardTitle(page), 'You have enough readings');
    await cardClick(page, 'Plot the graph');
    assert.strictEqual(await cardTitle(page), 'Draw the line of best fit');
    await lineOnBestFit(page);
    await cardClick(page, 'Find g from my line');
    s = await st(page);
    assert.ok(Math.abs(s.result.g - 9.81) < 0.25, 'g = ' + s.result.g);
    assert.strictEqual(s.result.fair, true);
    assert.match(await cardTitle(page), /^g = \d\.\d\d m\/s²$/);
    assert.ok(await page.getByText('Your readings and your line are good: nothing to change.').isVisible());
    assert.strictEqual(await page.locator('tr.row-bad').count(), 0);
    assert.strictEqual(await page.locator('tr.row-ok').count(), 5);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'path-good.png'), fullPage: true });
  });

  await test('path: every length to the top of the bob: the line misses the origin, g is still good, and the review says why', null, async (page) => {
    await fiveLengths(page, { offset: -1 });
    await cardClick(page, 'Plot the graph');
    await lineOnBestFit(page);
    await cardClick(page, 'Find g from my line');
    const s = await st(page);
    assert.ok(Math.abs(s.result.g - 9.81) < 0.3, 'g is still good: ' + s.result.g);
    assert.ok(s.result.fit.c > 0.025, 'the line crosses the T² axis above the origin');
    assert.strictEqual(await page.locator('tr.row-bad').count(), 5);
    assert.ok(await page.getByText(/crosses the T² axis above the origin/).isVisible());
    assert.strictEqual(await page.getByText(/You measured l to the top of the bob/).count(), 5);
    assert.ok(await page.getByText(/a close result is not proof of good technique/).isVisible());
  });

  await test('path: lengths to the bottom of the bob: the line crosses below the origin', null, async (page) => {
    await fiveLengths(page, { offset: 1 });
    await cardClick(page, 'Plot the graph');
    await lineOnBestFit(page);
    await cardClick(page, 'Find g from my line');
    assert.ok((await st(page)).result.fit.c < -0.025);
    assert.ok(await page.getByText(/crosses the T² axis below the origin/).isVisible());
    assert.strictEqual(await page.getByText(/You measured l to the bottom of the bob/).count(), 5);
  });

  await test('path: a length misread, too few swings, a miscount and a big swing: each one in the review', null, async (page) => {
    await fiveLengths(page, (i) => [
      { offset: 4 },                    // misread
      { swings: 5 },                    // too few oscillations
      { swings: 20, count: 21 },        // miscounted
      { angle: 30 * DEG },              // a big swing
      {}
    ][i]);
    await cardClick(page, 'Plot the graph');
    await lineOnBestFit(page);
    await cardClick(page, 'Find g from my line');
    assert.strictEqual(await page.locator('tr.row-bad').count(), 4);
    assert.ok(await page.getByText(/Read the rule beside the centre of the bob/).isVisible());
    assert.ok(await page.getByText(/Only 5 oscillations were timed/).isVisible());
    assert.ok(await page.getByText(/You wrote 21 oscillations, but the stopwatch timed about 20/).isVisible());
    assert.ok(await page.getByText(/The bob was let go from about 30°/).isVisible());
    // Repeats are offered, never forced: one button per wrong row
    assert.strictEqual(await page.getByRole('button', { name: 'Repeat this length' }).count(), 4);
  });

  await test('path: a poor line: the review says so and shows the best-fit line', null, async (page) => {
    await fiveLengths(page, {});
    await cardClick(page, 'Plot the graph');
    const fit = await bestLine(page);
    await moveLine(page, { x: 10, y: fit.c + fit.m * 10 }, { x: 80, y: (fit.c + fit.m * 80) * 1.25 });
    await cardClick(page, 'Find g from my line');
    const s = await st(page);
    assert.strictEqual(s.result.fair, false);
    assert.ok(s.result.g < 9, 'a steeper line gives a smaller g: ' + s.result.g);
    assert.ok(await page.getByText(/Your line does not follow your points well/).isVisible());
    // Moving the line again un-finds g: the learner can try again
    await moveLine(page, { x: 10, y: fit.c + fit.m * 10 }, { x: 80, y: fit.c + fit.m * 80 });
    assert.strictEqual((await st(page)).phase, 'graph');
    await cardClick(page, 'Find g from my line');
    assert.strictEqual((await st(page)).result.fair, true);
  });

  await test('path: a line going down is refused with a reason', null, async (page) => {
    await fiveLengths(page, {});
    await cardClick(page, 'Plot the graph');
    await moveLine(page, { x: 10, y: 3 }, { x: 80, y: 1 });
    await cardClick(page, 'Find g from my line');
    assert.strictEqual((await st(page)).phase, 'graph');
    assert.match(await page.locator('.panel .message').first().textContent(), /should go up to the right/);
  });

  await test('path: an optional second timing is averaged; "Repeat this length" opens a fresh row', null, async (page) => {
    await doLength(page, 1, 30);
    assert.strictEqual(await cardTitle(page), 'Length 1 is done');
    // Time it again: one press starts the stopwatch from zero
    await pressWatch(page);
    let w0 = await st(page);
    assert.ok(w0.watch.running && w0.watch.time === 0, 'one press starts a new timing from zero');
    await run(page, 20 * (await period(page)));
    await pressWatch(page);
    let s = await st(page);
    assert.strictEqual(s.rows[0].times.length, 2);
    assert.match(await page.locator('table.results tbody tr').nth(0).locator('td').nth(2).textContent(), / \/ /);
    // A third timing of the same length is not taken
    await timeSwings(page, 20);
    assert.strictEqual((await st(page)).rows[0].times.length, 2);
    assert.match(await page.locator('.panel .message').first().textContent(), /Two timings/);
    await cardClick(page, 'Next length');
    for (let i = 1; i < 5; i++) {
      await doLength(page, i + 1, [30, 40, 50, 60, 70][i], i === 2 ? { swings: 5 } : {});
      if (i < 4) await cardClick(page, 'Next length');
    }
    await cardClick(page, 'Plot the graph');
    await lineOnBestFit(page);
    await cardClick(page, 'Find g from my line');
    await page.getByRole('button', { name: 'Repeat this length' }).click();
    s = await st(page);
    assert.strictEqual(s.phase, 'readings');
    assert.strictEqual(s.rows.length, 5, 'the wrong row went and a fresh one opened');
    assert.strictEqual(s.rows[4].times.length, 0);
    assert.strictEqual(await cardTitle(page), 'Set the length to about 50 cm');
  });

  await test('path: changing the length after timing starts a new row; a timing with no swing is spotted', null, async (page) => {
    await doLength(page, 1, 30);
    await page.evaluate(() => document.querySelector('.keys').open = true);
    await page.getByRole('button', { name: 'Stop the bob' }).click();
    await setLength(page, 45);
    let s = await st(page);
    assert.strictEqual(s.rows.length, 2, 'a new length gets a new row');
    await typeL(page, 2, s.length.toFixed(1));
    // The bob is not swinging: the timing measures nothing
    await pressWatch(page);
    await run(page, 10);
    await pressWatch(page);
    assert.match(await page.locator('.panel .message').first().textContent(), /not swinging/);
    await typeN(page, 2, '7');
    s = await st(page);
    assert.strictEqual(s.rows[1].periods[0], 0);
  });

  await test('letting go is easy: the thread can be caught, and a slanting drag on the bob swings it (never changes the length)', null, async (page) => {
    await setLength(page, 60);
    let w = await where(page);
    // Catch the thread half-way down, a little to its side, and pull it aside
    const tx = w.pivot.x + 10, ty = w.pivot.y + 0.6 * 60 * w.pxPerCm;
    await drag(page, { x: tx, y: ty }, { x: tx + 40, y: ty });
    let s = await st(page);
    assert.ok(s.swing && s.swing.theta0 > 0.05, 'swinging after a drag on the thread');
    assert.strictEqual(s.length, (await st(page)).length);
    // Catch it, then a drag down and to the side (not clearly vertical) pulls it aside too
    await page.evaluate(() => document.querySelector('.keys').open = true);
    await page.getByRole('button', { name: 'Stop the bob' }).click();
    const before = (await st(page)).length;
    w = await where(page);
    await drag(page, { x: w.bob.x, y: w.bob.y }, { x: w.bob.x - 40, y: w.bob.y + 30 });
    s = await st(page);
    assert.strictEqual(s.length, before, 'the length did not change');
    assert.ok(s.swing && s.swing.theta0 < -0.03, 'swinging the other way');
    // A press near (not on) the small bob still catches it
    await run(page, 0.05);
    w = await where(page);
    await page.mouse.click(w.bob.x + 22, w.bob.y);
    assert.strictEqual((await st(page)).swing, null, 'caught by a press 22 px away');
  });

  await test('on a phone-sized screen, the bob is let go and the stopwatch started with one press', { width: 390, height: 844 }, async (page) => {
    await setLength(page, 40);
    await letGo(page, 8 * DEG);
    assert.ok((await st(page)).swing, 'swinging');
    await pressWatch(page);
    assert.ok((await st(page)).watch.running, 'the stopwatch started with one press');
  });

  await test('the swinging bob is caught by a press, and the length cannot change while it swings', null, async (page) => {
    await setLength(page, 50);
    await letGo(page, 10 * DEG);
    await page.evaluate(() => document.querySelector('.keys').open = true);
    assert.ok(await page.getByRole('button', { name: '+1 cm' }).isDisabled());
    await run(page, 0.3);
    const w = await where(page);
    await page.mouse.click(w.bob.x, w.bob.y);
    const s = await st(page);
    assert.strictEqual(s.swing, null, 'caught');
    assert.ok(await page.getByRole('button', { name: '+1 cm' }).isEnabled());
  });

  await test('path: the whole experiment with the keyboard controls only', null, async (page) => {
    await page.evaluate(() => document.querySelector('.keys').open = true);
    const keys = page.locator('#panel');   // the length and stopwatch buttons, and the closed group's
    for (let i = 0; i < 5; i++) {
      // From 25 cm: +5, +15, ... cm with the +1 cm button
      const clicks = i === 0 ? 5 : 10;
      for (let c = 0; c < clicks; c++) await keys.getByRole('button', { name: '+1 cm' }).click();
      const s = await st(page);
      await typeL(page, i + 1, s.length.toFixed(1));
      await keys.getByRole('button', { name: '10°' }).click();
      const T = await period(page);
      await keys.getByRole('button', { name: 'Start the stopwatch' }).click();
      await run(page, 20 * T);
      await keys.getByRole('button', { name: 'Stop the stopwatch' }).click();
      await typeN(page, i + 1, '20');
      await keys.getByRole('button', { name: 'Stop the bob' }).click();
      if (i < 4) await cardClick(page, 'Next length');
    }
    await cardClick(page, 'Plot the graph');
    // Nudge the flat line's ends until it slopes like the points
    const fit = await bestLine(page);
    let s = await st(page);
    const nudges = (k, x) => Math.round(((fit.c + fit.m * x) - s.line[k].y) / 0.05);
    const na = nudges('a', s.line.a.x), nb = nudges('b', s.line.b.x);
    for (let i = 0; i < Math.abs(na); i++) await keys.getByRole('button', { name: na > 0 ? 'Left end up' : 'Left end down' }).click();
    for (let i = 0; i < Math.abs(nb); i++) await keys.getByRole('button', { name: nb > 0 ? 'Right end up' : 'Right end down' }).click();
    await cardClick(page, 'Find g from my line');
    s = await st(page);
    assert.ok(Math.abs(s.result.g - 9.81) < 0.4, 'g = ' + s.result.g);
  });

  await test('"Another length" from the graph adds a row; the table holds 8 at most', null, async (page) => {
    await fiveLengths(page, {});
    await cardClick(page, 'Plot the graph');
    await cardClick(page, 'Another length');
    assert.strictEqual((await st(page)).rows.length, 6);
    assert.strictEqual(await cardTitle(page), 'Set the length to about 80 cm');
    await doLength(page, 6, 80);
    await cardClick(page, 'Next length');
    await doLength(page, 7, 20);
    await cardClick(page, 'Next length');
    await doLength(page, 8, 35);
    assert.strictEqual(await card(page).getByRole('button', { name: 'Next length' }).count(), 0, 'no "Next length" once the table is full');
    await cardClick(page, 'Plot the graph');
    assert.strictEqual((await st(page)).rows.length, 8);
  });

  await test('a typed value that is not a number is marked, and not plotted', null, async (page) => {
    await doLength(page, 1, 30);
    await typeL(page, 1, '3o');
    assert.strictEqual(await page.locator('table.results tbody tr input.bad').count(), 1);
    const s = await st(page);
    assert.strictEqual(s.rows[0].l, null);
    assert.strictEqual(await cardTitle(page), 'Measure the length l of the pendulum');
  });

  await test('the readings parameter asks for more lengths before the graph', null, async (page) => {
    assert.match(await page.locator('.panel .hint').first().textContent(), /at least 6 lengths/);
    await fiveLengths(page, {});
    assert.strictEqual(await cardTitle(page), 'Length 5 is done');
    assert.strictEqual(await card(page).getByRole('button', { name: 'Plot the graph' }).count(), 0);
  }, '?readings=6');

  await test('French: every text switches and no key or {hole} shows', null, async (page) => {
    await page.getByRole('button', { name: /Français|French|FR/ }).first().click();
    await fiveLengths(page, (i) => (i === 1 ? { swings: 5 } : {}), [30, 40, 50, 60, 70], 'Longueur suivante');
    await cardClick(page, 'Tracer le graphique');
    await lineOnBestFit(page);
    await cardClick(page, 'Calculer g avec ma droite');
    await page.evaluate(() => document.querySelector('.keys').open = true);
    const text = await page.locator('body').innerText();
    assert.ok(!/\{\w+\}/.test(text), 'a {hole} shows');
    assert.ok(!/\b[a-z]+_[a-zA-Z_]+\b/.test(text), 'a key shows: ' + (text.match(/\b[a-z]+_[a-zA-Z_]+\b/) || [])[0]);
    assert.ok(/Seulement 5 oscillations/.test(text));
    assert.ok(/m\/s²/.test(await cardTitle(page)));
  });

  await test('English and French have the same keys', null, async (page) => {
    const diff = await page.evaluate(() => {
      const s = window.SKUU_SIM.strings, en = Object.keys(s.en), fr = Object.keys(s.fr);
      return en.filter((k) => !(k in s.fr)).concat(fr.filter((k) => !(k in s.en)));
    });
    assert.deepStrictEqual(diff, []);
  });


  // ---------- Release, the swing counter and Auto-start ----------

  await test('Release lets the bob go from 8° at rest; pressed while it swings, it lets go from 8° again', null, async (page) => {
    await pressRelease(page);
    let s = await st(page);
    assert.ok(s.swing && Math.abs(s.swing.theta0 - 8 * DEG) < 1e-6, 'let go from 8°: ' + JSON.stringify(s.swing));
    assert.strictEqual(s.watch.running, false, 'Auto-start is off by default: the stopwatch did not start');
    await letGo(page, 30 * DEG);   // a big swing by hand
    s = await st(page);
    assert.ok(Math.abs(s.swing.theta0) > 20 * DEG, 'the drag let go from a big angle');
    await run(page, 0.3);
    await pressRelease(page);
    s = await st(page);
    assert.ok(Math.abs(s.swing.theta0 - 8 * DEG) < 1e-6, 'Release caught it and let go from 8°');
  });

  await test('the counter counts the passes through the middle while the stopwatch runs, and starts from 0 each timing', null, async (page) => {
    await pressRelease(page);
    const T = await period(page);
    await run(page, 3 * T);
    assert.strictEqual((await st(page)).watch.passes, 0, 'nothing counted before the stopwatch starts');
    await pressWatch(page);
    await run(page, 5 * T);
    let s = await st(page);
    assert.strictEqual(s.watch.passes, 10, 'two passes an oscillation: ' + s.watch.passes);
    // counted in small steps too (frame by frame)
    for (let i = 0; i < 20; i++) await run(page, T / 10);
    s = await st(page);
    assert.strictEqual(s.watch.passes, 14, 'two more oscillations: ' + s.watch.passes);
    await pressWatch(page);
    await run(page, 2 * T);
    assert.strictEqual((await st(page)).watch.passes, 14, 'the count stays when the stopwatch stops');
    await pressWatch(page);
    assert.strictEqual((await st(page)).watch.passes, 0, 'a new timing counts from 0');
    await run(page, T / 2);
    assert.strictEqual((await st(page)).watch.passes, 1);
    await pressWatch(page);
    // At rest: nothing to count
    await page.mouse.click((await where(page)).bob.x, (await where(page)).bob.y);
    await pressWatch(page);
    await run(page, 3);
    assert.strictEqual((await st(page)).watch.passes, 0, 'a bob at rest does not pass the middle');
  });

  await test('Auto-start: off, letting go leaves the stopwatch; on, Release and a drag both start it from 0; off again, they do not', null, async (page) => {
    assert.strictEqual((await st(page)).autoStart, false);
    await pressAuto(page);
    let s = await st(page);
    assert.strictEqual(s.autoStart, true, 'the toggle turned it on');
    assert.ok(/Auto-start is on/.test(await page.locator('.message').textContent()), 'a message says what it does');
    assert.strictEqual(s.watch.running, false, 'turning it on does not start the stopwatch');
    // Release starts it, from zero, timing that swing
    await pressRelease(page);
    s = await st(page);
    assert.ok(s.watch.running && s.watch.passes === 0, 'Release started the stopwatch');
    assert.ok(Math.abs(s.watch.startAt - s.swing.t0) < 1e-9, 'it started as the bob went');
    assert.ok(Math.abs(s.watch.T - s.swing.T) < 1e-9);
    const T = await period(page);
    await run(page, 10 * T);
    await pressWatch(page);
    s = await st(page);
    assert.strictEqual(s.watch.running, false);
    assert.strictEqual(s.rows[0].times.length, 1, 'the timing went into the table');
    assert.ok(Math.abs(s.rows[0].times[0] - 10 * T) < 0.3, 'about 10 T: ' + s.rows[0].times[0]);
    assert.ok(s.watch.passes >= 20 && s.watch.passes <= 21, 'about 20 passes: ' + s.watch.passes);
    // A drag and let go starts it too
    await letGo(page, 10 * DEG);
    s = await st(page);
    assert.ok(s.watch.running, 'letting go by hand started the stopwatch');
    // Letting go again while it runs does not restart it
    await run(page, 2);
    await pressRelease(page);
    s = await st(page);
    assert.ok(s.watch.running && s.watch.startAt < s.swing.t0 - 1.9, 'the running stopwatch was not restarted');
    await pressWatch(page);
    // Off again
    await pressAuto(page);
    assert.strictEqual((await st(page)).autoStart, false);
    await pressRelease(page);
    assert.strictEqual((await st(page)).watch.running, false, 'off: Release leaves the stopwatch alone');
  });

  await test('Release and Auto-start from the panel; the reaction-time note is in the instructions', null, async (page) => {
    const auto = page.getByRole('button', { name: 'Auto-start: off' });
    assert.strictEqual(await auto.getAttribute('aria-pressed'), 'false');
    await auto.click();
    const on = page.getByRole('button', { name: 'Auto-start: on' });
    assert.strictEqual(await on.getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Release (8°)' }).click();
    const s = await st(page);
    assert.ok(s.swing && s.watch.running, 'the keyboard Release let go and Auto-start started the stopwatch');
    const text = await page.locator('#instructions').textContent();
    assert.ok(/reaction time/.test(text), 'the note on reaction time');
  });

  await test('phone: Release and Auto-start by touch-sized presses; the counter runs along the bench', { width: 390, height: 844 }, async (page) => {
    await pressCounter(page);
    const w = await where(page);
    assert.ok(w.release.h >= 36 && w.auto.h >= 36 && w.release.w >= 64, 'big enough for a finger');
    assert.ok(w.counter.inline, 'the counter is on the front of the bench');
    await pressAuto(page);
    await pressRelease(page);
    const s = await st(page);
    assert.ok(s.swing && s.watch.running);
    if (SHOTS) { await run(page, 4.3); await page.screenshot({ path: path.join(SHOTS, 'phone-auto-start.png') }); }
  });

  // ---------- The Counter toggle, the side panel and the instructions ----------

  await test('the counter is hidden at first; the bench switch and the panel button show and hide it, and it still counts', null, async (page) => {
    let s = await st(page);
    assert.strictEqual(s.showCounter, false, 'hidden at first: counting is the learner\'s');
    const off = page.getByRole('button', { name: 'Counter: off' });
    assert.strictEqual(await off.getAttribute('aria-pressed'), 'false');
    // On the bench
    await pressCounter(page);
    assert.strictEqual((await st(page)).showCounter, true, 'the bench switch shows it');
    assert.ok(/Two passes make one oscillation/.test(await page.locator('.message').textContent()));
    assert.strictEqual(await page.getByRole('button', { name: 'Counter: on' }).getAttribute('aria-pressed'), 'true');
    await pressCounter(page);
    assert.strictEqual((await st(page)).showCounter, false, 'and hides it again');
    assert.ok(/count the oscillations yourself/.test(await page.locator('.message').textContent()));
    // Hidden, it still counts, so showing it mid-timing gives the right number
    await pressRelease(page);
    const T = await period(page);
    await pressWatch(page);
    await run(page, 3 * T);
    assert.strictEqual((await st(page)).watch.passes, 6);
    assert.ok(!/passed the middle/.test(await page.locator('#canvas').getAttribute('aria-description')), 'not described while hidden');
    // From the panel
    await page.getByRole('button', { name: 'Counter: off' }).click();
    s = await st(page);
    assert.strictEqual(s.showCounter, true);
    assert.ok(/passed the middle 6 times/.test(await page.locator('#canvas').getAttribute('aria-description')), 'described once shown');
    // Pressing the counter itself does nothing
    const w = await where(page);
    await page.mouse.click(middle(w.counter).x, middle(w.counter).y);
    s = await st(page);
    assert.ok(s.showCounter && s.watch.running && s.swing, 'nothing changed');
  });

  await test('the length and stopwatch controls are in view: the length shows and follows the buttons and the bench; Release, Stop and the stopwatch work', null, async (page) => {
    const panel = page.locator('#panel');
    assert.ok(await panel.isVisible());
    assert.ok(await panel.getByRole('button', { name: '+1 cm' }).isVisible(), 'not in a closed group');
    await panel.getByRole('button', { name: '+1 cm' }).click();
    await panel.getByRole('button', { name: '+0.1 cm' }).click();
    assert.ok(Math.abs((await st(page)).length - 26.1) < 1e-9);
    await panel.getByRole('button', { name: '−0.1 cm' }).click();
    await panel.getByRole('button', { name: '−1 cm' }).click();
    assert.ok(Math.abs((await st(page)).length - 25) < 1e-9);
    const title = panel.locator('.bench-controls .group-title').first();
    assert.strictEqual(await title.textContent(), 'Length of the thread: 25.0 cm');
    assert.ok(await title.isVisible());
    await panel.getByRole('button', { name: '+1 cm' }).click();
    assert.strictEqual(await title.textContent(), 'Length of the thread: 26.0 cm', 'follows the buttons');
    await setLength(page, 40);
    assert.ok(/Length of the thread: 4\d[.]\d cm/.test(await title.textContent()), 'follows a drag on the bench: ' + await title.textContent());
    await page.locator('[data-lang=fr]').click();
    assert.ok(/^Longueur du fil : 4\d,\d cm$/.test(await title.textContent()), 'French, with a comma: ' + await title.textContent());
    await page.locator('[data-lang=en]').click();
    await page.locator('#restore').click();
    await panel.getByRole('button', { name: 'Release (8°)' }).click();
    assert.ok((await st(page)).swing);
    await panel.getByRole('button', { name: 'Start the stopwatch' }).click();
    assert.ok((await st(page)).watch.running);
    await panel.getByRole('button', { name: 'Stop the stopwatch' }).click();
    assert.ok(!(await st(page)).watch.running);
    await panel.getByRole('button', { name: 'Stop the bob' }).click();
    assert.ok(!(await st(page)).swing);
  });

  await test('the instructions are kept but closed at first, after the controls and the table', null, async (page) => {
    const box = page.locator('#instructions');
    assert.ok(await box.isVisible(), 'the box shows');
    assert.strictEqual(await box.evaluate((d) => d.open), false, 'closed at first');
    assert.ok(!(await page.getByText(/Find g, the acceleration/).isVisible()), 'the task is hidden');
    const order = await page.evaluate(() => {
      const y = (sel) => document.querySelector(sel).getBoundingClientRect().top;
      return { controls: y('.bench-controls'), table: y('table.results'), instructions: y('#instructions') };
    });
    assert.ok(order.controls < order.table && order.table < order.instructions, JSON.stringify(order));
    await box.locator('summary').click();
    assert.ok(await page.getByText(/Find g, the acceleration/).isVisible(), 'opened, the task shows');
    assert.ok(await page.getByText(/reaction time/).isVisible());
  });

  await test('the side panel folds away and comes back; the bench takes the width', null, async (page) => {
    const toggle = page.getByRole('button', { name: 'Show or hide the side panel' });
    assert.strictEqual(await toggle.getAttribute('aria-pressed'), 'true');
    const before = (await where(page)).canvas.w;
    await toggle.click();
    await page.waitForTimeout(100);
    assert.ok(!(await page.locator('#panel').isVisible()), 'hidden');
    assert.strictEqual(await toggle.getAttribute('aria-pressed'), 'false');
    const after = (await where(page)).canvas.w;
    assert.ok(after > before + 250, 'the bench is wider: ' + before + ' → ' + after);
    // The bench still works without the panel
    await pressRelease(page);
    assert.ok((await st(page)).swing);
    await toggle.click();
    assert.ok(await page.locator('#panel').isVisible(), 'back');
  });

  await test('?panel=closed starts with the side panel folded away', null, async (page) => {
    assert.ok(!(await page.locator('#panel').isVisible()));
    assert.strictEqual(await page.getByRole('button', { name: 'Show or hide the side panel' }).getAttribute('aria-pressed'), 'false');
  }, '?panel=closed');

  await test('phone: the side panel button folds the panel away too, and the header fits', { width: 390, height: 844 }, async (page) => {
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, 'no sideways scroll: ' + width);
    await page.getByRole('button', { name: 'Show or hide the side panel' }).click();
    assert.ok(!(await page.locator('#panel').isVisible()));
  });

  for (const [name, vp] of [['desktop 1280×800', { width: 1280, height: 800 }], ['phone 390×844', { width: 390, height: 844 }], ['short landscape 900×480', { width: 900, height: 480 }]]) {
    await test('layout ' + name + ': the card, the magnifier and the stopwatch do not overlap, for every length', vp, async (page) => {
      await pressCounter(page);   // with the counter showing, the fullest bench
      for (const cm of [15, 30, 50, 80]) {
        await setLength(page, cm);
        const w = await where(page);
        const c = await card(page).boundingBox();
        assert.ok(!boxesOverlap(w.lens, c), 'magnifier under the card at ' + cm + ' cm');
        assert.ok(!boxesOverlap(w.watchBox, c), 'stopwatch under the card at ' + cm + ' cm');
        assert.ok(!boxesOverlap(w.watchBox, w.lens), 'magnifier over the stopwatch at ' + cm + ' cm');
        assert.ok(w.lens.x + w.lens.w <= w.canvas.x + w.canvas.w && w.lens.y >= w.canvas.y, 'magnifier on the canvas');
        assert.ok(w.watch.y < w.canvas.y + w.canvas.h, 'stopwatch on the canvas');
      }
      // Drop targets stay big enough for a finger: the stopwatch is at least 64 px wide
      const w = await where(page);
      assert.ok(w.watchBox.w >= 64);
      // The counter, Release and Auto-start: on the canvas, clear of the card, the magnifier,
      // the stopwatch, the rule and each other, at least 36 px tall
      const c = await card(page).boundingBox();
      const tools = { counter: w.counter, release: w.release, auto: w.auto, counterToggle: w.counterToggle };
      for (const k in tools) {
        const b = tools[k];
        assert.ok(b.x >= w.canvas.x && b.y >= w.canvas.y && b.x + b.w <= w.canvas.x + w.canvas.w && b.y + b.h <= w.canvas.y + w.canvas.h, k + ' on the canvas');
        assert.ok(!boxesOverlap(b, c), k + ' under the card');
        assert.ok(!boxesOverlap(b, w.lens) && !boxesOverlap(b, w.watchBox) && !boxesOverlap(b, w.rule), k + ' over the bench things');
        assert.ok(b.h >= 20, k + ' tall enough');
      }
      assert.ok(w.release.h >= 36 && w.auto.h >= 36 && w.counterToggle.h >= 36, 'the buttons are at least 36 px tall');
      const names = Object.keys(tools);
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++)
        assert.ok(!boxesOverlap(tools[names[i]], tools[names[j]]), names[i] + ' and ' + names[j] + ' overlap');
      // The panel's controls come first: the length, the stopwatch and the table are in view
      for (const sel of ['.bench-controls', 'table.results']) {
        const b = await page.locator(sel).first().boundingBox();
        assert.ok(b && b.height > 0, sel + ' shows');
      }
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'layout-' + vp.width + 'x' + vp.height + '.png') });
    });
  }

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
