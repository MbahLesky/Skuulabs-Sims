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
      rule: { x: L.ruleBox.x + r.left, y: L.ruleBox.y + r.top, w: L.ruleBox.w, h: L.ruleBox.h }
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
    const keys = page.locator('.keys');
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

  for (const [name, vp] of [['desktop 1280×800', { width: 1280, height: 800 }], ['phone 390×844', { width: 390, height: 844 }], ['short landscape 900×480', { width: 900, height: 480 }]]) {
    await test('layout ' + name + ': the card, the magnifier and the stopwatch do not overlap, for every length', vp, async (page) => {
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
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'layout-' + vp.width + 'x' + vp.height + '.png') });
    });
  }

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
