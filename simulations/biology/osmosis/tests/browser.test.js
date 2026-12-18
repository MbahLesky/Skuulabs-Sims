// Browser tests for the Osmosis sim: every choice path, done by hand on the bench (real
// pointer drags on the canvas) and with the keyboard controls.
// Build first, then run from the project root:
//   node build.js osmosis && node simulations/biology/osmosis/tests/browser.test.js
// Needs Playwright (require('playwright')) with Chromium. Set SHOTS=dir to save screenshots,
// ONLY=text to run only the tests whose name has that text.

const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.resolve(__dirname, '../../../../dist/osmosis.html');
const SEEDED = PAGE + '?seed=7';
const SHOTS = process.env.SHOTS || '';
const ONLY = process.env.ONLY || '';
let passed = 0, failed = 0;

// ---------- Helpers: the bench, by hand ----------

// Where things are on the canvas, in page coordinates
async function where(page) {
  return page.evaluate(() => {
    const r = document.getElementById('canvas').getBoundingClientRect();
    const L = window.SKUU_SIM._debug.layout(r.width, r.height);
    const off = (b) => b && ({ x: b.x + r.left, y: b.y + r.top, w: b.w, h: b.h, cx: b.x + r.left + b.w / 2, cy: b.y + r.top + b.h / 2 });
    const out = { canvas: { x: r.left, y: r.top, w: r.width, h: r.height }, wide: L.wide, benchY: L.benchY + r.top, shelfY: L.shelfY + r.top };
    ['rack', 'tile', 'tileBox', 'towel', 'balance', 'waste', 'watch', 'balanceStrip'].forEach((k) => { out[k] = off(L[k]); });
    out.tubes = L.tubes.map(off);
    out.towelStrips = L.towelStrips.map(off);
    out.zones = L.zones.map((z) => ({ id: z.id, cx: z.cx + r.left, x0: z.x0 + r.left, x1: z.x1 + r.left, y0: z.y0 + r.top, y1: z.y1 + r.top }));
    return out;
  });
}

const st = (page) => page.evaluate(() => window.SKUU_SIM._debug.getState());
const step = (page) => page.evaluate(() => window.SKUU_SIM._debug.step());
const card = (page) => page.locator('#step');
const cardTitle = (page) => card(page).locator('.step-title').textContent();
const message = (page) => page.locator('#controls .message').textContent();
async function cardClick(page, name) {
  try { await card(page).getByRole('button', { name, exact: true }).click({ timeout: 4000 }); } catch (e) {
    throw new Error('no "' + name + '" in the card; step: ' + JSON.stringify(await step(page)));
  }
}

// A point low in a drop column (near its target)
async function zoneMiddle(page, target) {
  const w = await where(page);
  const z = w.zones.find((q) => q.id === target);
  assert.ok(z, 'no ' + target + ' column');
  return { x: (z.x0 + z.x1) / 2, y: Math.max(z.y0 + 20, z.y1 - 70) };
}

// Press on a point, move to another in steps, let go
async function dragTo(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 8;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
  await page.mouse.up();
}

// Where to grab the strip at a place: the top of the tile's pile, the last on the towel, the
// one on the balance, the one in tube k
async function grabAt(page, place) {
  const w = await where(page);
  if (place === 'tile') return { x: w.tile.cx, y: w.tile.y + 4 };
  if (place === 'towel') { const b = w.towelStrips[w.towelStrips.length - 1]; return { x: b.cx, y: b.cy }; }
  if (place === 'balance') return { x: w.balanceStrip.cx, y: w.balanceStrip.cy };
  const t = w.tubes[Number(place.slice(4))];
  return { x: t.cx, y: t.y + t.h * 0.7 };
}
async function move(page, from, to) {
  await dragTo(page, await grabAt(page, from), await zoneMiddle(page, to));
}

// What the balance shows now (the learner reads it off the screen)
const balanceShows = (page) => page.evaluate(() => {
  const s = window.SKUU_SIM._debug.getState();
  return s.balance === null ? 0 : window.SKUU_SIM._debug.reading(s.balance);
});
async function typeMass(page, k, which, value) {
  await page.locator('input[data-row="' + k + '"][data-mass="' + which + '"]').fill(String(value));
}
const waitBtn = (page, m) => page.locator('button[data-wait="' + m + '"]').click();

// Before: a strip for tube k, blotted (unless opts.blot0 is false), weighed, typed, put in
async function before(page, k, opts) {
  opts = opts || {};
  if (opts.blot0 === false) await move(page, 'tile', 'balance');
  else { await move(page, 'tile', 'towel'); await move(page, 'towel', 'balance'); }
  const read = await balanceShows(page);
  if (opts.typed0 !== null) await typeMass(page, k, 'm0', opts.typed0 !== undefined ? opts.typed0 : read.toFixed(2));
  await move(page, 'balance', 'tube' + k);
  return read;
}
// After: the strip out of tube k, blotted (unless opts.blot1 is false), weighed, typed, thrown away
async function after(page, k, opts) {
  opts = opts || {};
  if (opts.blot1 === false) await move(page, 'tube' + k, 'balance');
  else { await move(page, 'tube' + k, 'towel'); await move(page, 'towel', 'balance'); }
  const read = await balanceShows(page);
  await typeMass(page, k, 'm1', opts.typed1 !== undefined ? opts.typed1 : read.toFixed(2));
  await move(page, 'balance', 'waste');
  return read;
}
// The whole experiment by hand, with changes for some rows: opts[k] = { blot0, typed0 ... }
async function wholeRun(page, opts, soak) {
  opts = opts || {};
  for (let k = 0; k < 5; k++) await before(page, k, opts[k]);
  await waitBtn(page, soak || 30);
  for (let k = 0; k < 5; k++) await after(page, k, opts[k]);
}
async function answerAll(page, cross, why, percent) {
  await cardClick(page, 'Plot the graph');
  await page.locator('#controls .answer input').fill(String(cross));
  await cardClick(page, 'Next');
  await card(page).locator('button[data-answer="' + why + '"]').click();
  await card(page).locator('button[data-answer="' + percent + '"]').click();
}
const reviewText = (page) => page.locator('#controls .group').filter({ hasText: 'Review' }).textContent();

async function test(browser, name, viewport, fn, url) {
  if (ONLY && name.indexOf(ONLY) < 0) return;
  const p = await browser.newPage({ viewport: viewport || { width: 1280, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto(url || SEEDED);
    await p.waitForTimeout(150);
    await fn(p);
    assert.deepStrictEqual(errors, [], 'page errors');
    passed++;
    console.log('ok    ' + name);
  } catch (err) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(err.message).split('\n').slice(0, 5).join('\n      '));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'fail-' + name.replace(/[^a-z0-9]+/gi, '-').slice(0, 60) + '.png') });
  }
  await p.close();
}

const DESK = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const LAND = { width: 900, height: 480 };

// A screenshot once the bench's short animations (a wait, the card popping in) are over
async function shot(page, name, full) {
  if (!SHOTS) return;
  await page.waitForTimeout(950);
  await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full });
}
// The panel scrolled to an element, for a screenshot of the review
async function shotPanel(page, name, selector) {
  if (!SHOTS) return;
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await shot(page, name);
}

(async () => {
  const browser = await chromium.launch();

  // ---------- Layout ----------

  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [name, vp] of [['desktop 1280×800', DESK], ['phone 390×844', PHONE], ['short landscape 900×480', LAND]]) {
    await test(browser, 'layout ' + name + ': nothing overlaps, nothing is cut off, the card covers no equipment', vp, async (p) => {
      const w = await where(p);
      const things = ['rack', 'watch', 'tile', 'towel', 'balance', 'waste'].map((k) => [k, w[k]]);
      for (const [k, b] of things) {
        assert.ok(b.x >= w.canvas.x - 1 && b.x + b.w <= w.canvas.x + w.canvas.w + 1 && b.y >= w.canvas.y - 1 && b.y + b.h <= w.canvas.y + w.canvas.h + 1, k + ' is cut off: ' + JSON.stringify(b));
      }
      for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) {
        assert.ok(!overlap(things[i][1], things[j][1]), things[i][0] + ' overlaps ' + things[j][0]);
      }
      // Big enough to use: the balance's screen readable, the tubes wide enough to aim at
      assert.ok(w.balance.w >= 100, 'balance only ' + w.balance.w + 'px wide');
      assert.ok(w.tubes[0].w >= 20, 'tubes only ' + w.tubes[0].w + 'px wide');
      // The step card: over the bench on a wide screen, but not over the equipment
      const c = await card(p).boundingBox();
      const pos = await card(p).evaluate((e) => getComputedStyle(e).position);
      if (pos === 'absolute') for (const [k, b] of things) assert.ok(!overlap(c, b), 'the card covers ' + k);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(sw <= vp.width, 'no sideways scroll: ' + sw);
      await shot(p, 'layout-' + vp.width + 'x' + vp.height, vp !== DESK);
    });

    await test(browser, 'layout ' + name + ': the drop columns are large, tall, aligned and over their targets', vp, async (p) => {
      const w = await where(p);
      const centre = { tile: w.tileBox, towel: w.towel, balance: w.balance, waste: w.waste };
      w.tubes.forEach((t, k) => { centre['tube' + k] = t; });
      for (const z of w.zones) {
        assert.ok(z.x1 - z.x0 >= 44, z.id + ' column only ' + (z.x1 - z.x0) + 'px wide');
        assert.ok(z.y1 - z.y0 >= 100, z.id + ' column only ' + (z.y1 - z.y0) + 'px tall');
        const t = centre[z.id];
        assert.ok(t.cx >= z.x0 && t.cx <= z.x1, z.id + ': the column is not over its target');
      }
      // The five tube columns are the same width, side by side, and meet with no gap
      const tubes = w.zones.filter((z) => z.id.indexOf('tube') === 0);
      for (let i = 1; i < tubes.length; i++) {
        assert.ok(Math.abs((tubes[i].x1 - tubes[i].x0) - (tubes[0].x1 - tubes[0].x0)) < 1, 'tube columns differ in width');
        assert.ok(Math.abs(tubes[i].x0 - tubes[i - 1].x1) < 1, 'tube columns do not meet');
        assert.strictEqual(tubes[i].y0, tubes[0].y0);
      }
      // Columns on the same level never overlap
      for (const a of w.zones) for (const b of w.zones) {
        if (a === b || a.y1 <= b.y0 || b.y1 <= a.y0) continue;
        assert.ok(a.x1 <= b.x0 + 0.5 || b.x1 <= a.x0 + 0.5, a.id + ' and ' + b.id + ' columns overlap');
      }
    });
  }

  // ---------- The whole experiment, by hand ----------

  await test(browser, 'by hand: the whole experiment step by step as the card says, done well: all good', DESK, async (p) => {
    assert.strictEqual((await step(p)).step, 'take');
    assert.strictEqual(await cardTitle(p), 'Blot a potato strip for the 0.0 mol/dm³ tube');
    await move(p, 'tile', 'towel');
    assert.strictEqual((await step(p)).step, 'weigh0');
    assert.strictEqual((await st(p)).strips[5].wet, 0, 'blotted dry');
    await move(p, 'towel', 'balance');
    assert.strictEqual((await step(p)).step, 'type0');
    const m0 = await balanceShows(p);
    assert.ok(m0 > 1.7 && m0 < 2.7, 'a strip weighs about 2 g: ' + m0);
    assert.strictEqual(await p.locator('input[data-row="0"][data-mass="m0"]').inputValue(), '', 'the sim never types the mass');
    await typeMass(p, 0, 'm0', m0.toFixed(2));
    assert.strictEqual((await step(p)).step, 'put');
    await move(p, 'balance', 'tube0');
    let s = await st(p);
    assert.strictEqual(s.tubes[0], 5);
    assert.strictEqual(s.timerFrom, 0, 'the stopwatch starts with the first strip');
    assert.strictEqual((await step(p)).row, 1, 'on to the next tube');
    for (let k = 1; k < 5; k++) await before(p, k);
    assert.strictEqual((await step(p)).step, 'soak');
    await shot(p, 'desk-soaking');
    await waitBtn(p, 10);
    assert.strictEqual((await step(p)).left, 20, 'twenty minutes still to go');
    await waitBtn(p, 10); await waitBtn(p, 10);
    assert.strictEqual((await step(p)).step, 'out');
    assert.ok(/30 min/.test(await p.locator('#controls .bench-controls .group-title').textContent()));
    await shot(p, 'desk-after-30-min');
    for (let k = 0; k < 5; k++) {
      await move(p, 'tube' + k, 'towel');
      assert.strictEqual((await step(p)).step, 'weigh1');
      await move(p, 'towel', 'balance');
      assert.strictEqual((await step(p)).step, 'type1');
      await typeMass(p, k, 'm1', (await balanceShows(p)).toFixed(2));
      if (k < 4) assert.strictEqual((await step(p)).step, 'clear');
      await move(p, 'balance', 'waste');
    }
    assert.strictEqual((await step(p)).step, 'plot');
    // Gains in the weak solutions, losses in the strong ones
    const pcs = await p.locator('table.results tbody tr td:last-child').allTextContents();
    assert.ok(pcs[0].startsWith('+') && pcs[4].startsWith('−'), 'gain then loss: ' + pcs);
    const pot = await p.evaluate(() => window.SKUU_SIM._debug.potato());
    await cardClick(p, 'Plot the graph');
    assert.strictEqual((await step(p)).step, 'cross');
    assert.ok(await card(p).getByRole('button', { name: 'Next' }).isDisabled(), 'Next waits for a number');
    await page_fillCross(p, pot.ceq.toFixed(2));
    await cardClick(p, 'Next');
    await card(p).locator('button[data-answer="osmosis"]').click();
    await card(p).locator('button[data-answer="different"]').click();
    assert.strictEqual((await step(p)).step, 'done');
    const review = await reviewText(p);
    assert.ok(/Every strip was blotted, weighed and recorded carefully/.test(review), review);
    assert.ok(/Well done/.test(review), review);
    assert.ok(!/Not quite/.test(review), review);
    assert.strictEqual(await p.locator('tr.row-bad').count(), 0);
    await shotPanel(p, 'desk-review-all-good', 'table.results');
  });

  async function page_fillCross(p, v) { await p.locator('#controls .answer input').fill(String(v)); }

  await test(browser, 'mistakes: each one is taught in the review, with a repeat offered, never forced', DESK, async (p) => {
    // 0.0: not blotted before; 0.2: not blotted after; 0.4: misread; 0.6: never weighed before;
    // 0.8: done well, but every strip is taken out after only 10 minutes
    await before(p, 0, { blot0: false });
    await before(p, 1);
    await before(p, 2, { typed0: '9.99' });
    await move(p, 'tile', 'tube3');
    await typeMass(p, 3, 'm0', '2.20');
    await before(p, 4);
    await waitBtn(p, 10);
    await after(p, 0);
    await after(p, 1, { blot1: false });
    await after(p, 2);
    await after(p, 3);
    await after(p, 4);
    await answerAll(p, '0.30', 'osmosis', 'different');
    const review = await reviewText(p);
    for (const re of [/weighed before it was blotted/, /weighed wet from the solution/, /You typed 9\.99 g, but the balance showed/,
      /never weighed before it went in/, /in the solution for only 10 minutes, not 30/]) assert.ok(re.test(review), 'missing ' + re + ' in ' + review);
    assert.strictEqual(await p.locator('tr.row-bad').count(), 5);
    assert.strictEqual(await p.locator('button[data-repeat]').count(), 5, 'a repeat for every row');
    await shotPanel(p, 'desk-review-mistakes', 'button[data-repeat]');
    // Repeat one: the row empties and the card guides it again; the rest stays
    await p.locator('button[data-repeat="0"]').click();
    let s = await st(p);
    assert.strictEqual(s.rows[0].m0, null);
    assert.strictEqual(s.rows[1].m1 !== null, true, 'the others are kept');
    assert.deepStrictEqual([(await step(p)).step, (await step(p)).row], ['take', 0]);
    await before(p, 0);
    await waitBtn(p, 30);
    await after(p, 0);
    assert.strictEqual((await step(p)).step, 'plot');
    await cardClick(p, 'Plot the graph');
    assert.strictEqual((await step(p)).step, 'done', 'the answers are kept');
    assert.ok(!/weighed before it was blotted/.test(await reviewText(p)), 'the repeated row is fine now');
  });

  await test(browser, 'answers: wrong choices and a wrong reading are explained; answers can be changed', DESK, async (p) => {
    await wholeRun(p);
    await answerAll(p, '0.70', 'sugar', 'accurate');
    let review = await reviewText(p);
    assert.ok(/you typed 0\.70 mol\/dm³, but your line crosses 0 % at about/.test(review), review);
    assert.ok(/too big to pass through the cell membranes/.test(review), review);
    assert.ok(/reads to 0\.01 g whatever you work out/.test(review), review);
    await cardClick(p, 'Change my answers');
    assert.strictEqual((await step(p)).step, 'cross');
    await cardClick(p, 'Next');
    await card(p).locator('button[data-answer="sponge"]').click();
    await card(p).locator('button[data-answer="negative"]').click();
    review = await reviewText(p);
    assert.ok(/every strip would gain mass/.test(review), review);
    assert.ok(/can be negative too/.test(review), review);
    // Changing the reading under the graph asks for Next again
    await p.locator('#controls .answer input').fill('0.3');
    assert.strictEqual((await step(p)).step, 'cross');
  });

  await test(browser, 'answers: points that never cross 0 % are explained', DESK, async (p) => {
    // Typed masses that make every row a gain
    for (let k = 0; k < 5; k++) await before(p, k);
    await waitBtn(p, 30);
    for (let k = 0; k < 5; k++) await after(p, k, { typed1: '3.50' });
    await answerAll(p, '0.3', 'osmosis', 'different');
    assert.ok(/never go from a gain to a loss/.test(await reviewText(p)));
  });

  await test(browser, 'stopwatch: still before any strip goes in, then runs in real time; Wait jumps ahead; it stops when no strip is left in a solution', DESK, async (p) => {
    const watch = () => p.evaluate(() => window.SKUU_SIM._debug.watch());
    const w = await where(p);
    const face = { x: w.watch.x + w.watch.w / 2, y: w.watch.y + w.watch.h * 0.6 };
    // Before: it reads 0 and does not run; pressing it says it starts by itself
    await p.waitForTimeout(600);
    assert.strictEqual((await watch()).seconds, 0);
    assert.strictEqual((await watch()).running, false);
    await p.mouse.click(face.x, face.y);
    assert.match(await message(p), /starts by itself/);
    assert.match(await p.locator('#controls').textContent(), /stopwatch has not started/);
    // The first strip goes in: it runs on its own, second by second, with no Wait pressed
    await before(p, 0);
    const a = await watch();
    assert.ok(a.running && a.loop, 'the stopwatch runs once a strip is in');
    await p.waitForTimeout(1500);
    const b = await watch();
    assert.ok(b.seconds - a.seconds > 1.2 && b.seconds - a.seconds < 3, 'it counts real seconds: ' + a.seconds + ' then ' + b.seconds);
    const soaked = (await st(p)).strips.find((s) => s.at === 'tube').soak;
    assert.ok(soaked > 0 && soaked < 1, 'the strip soaks while the stopwatch runs: ' + soaked);
    // Pressing it while it runs says how to jump ahead
    await p.mouse.click(face.x, face.y);
    assert.match(await message(p), /stopwatch is running/);
    // Wait jumps 5 minutes ahead and the watch counts on from there
    await waitBtn(p, 5);
    await p.waitForTimeout(1200);
    const c = await watch();
    assert.ok(c.seconds > 5 * 60 && c.seconds < 5 * 60 + 10, 'after Wait 5 min: ' + c.seconds);
    assert.match(await p.locator('#controls').textContent(), /5 min on the stopwatch/);
    // Its face shows it running: the screen changes between two frames a second apart
    const shot1 = await p.screenshot({ clip: { x: w.watch.x, y: w.watch.y, width: w.watch.w, height: w.watch.h } });
    await p.waitForTimeout(1100);
    const shot2 = await p.screenshot({ clip: { x: w.watch.x, y: w.watch.y, width: w.watch.w, height: w.watch.h } });
    assert.ok(!shot1.equals(shot2), 'the stopwatch face changes as it runs');
    await shot(p, 'desk-stopwatch-running');
    // The strip comes out: nothing is soaking, the stopwatch stops
    await waitBtn(p, 30);
    await p.waitForTimeout(1000);   // let the count on finish
    await after(p, 0);
    await p.waitForTimeout(400);
    const d = await watch();
    await p.waitForTimeout(1000);
    const e = await watch();
    assert.strictEqual(d.running, false);
    assert.strictEqual(e.seconds, d.seconds, 'stopped: the reading stays');
    assert.strictEqual(e.loop, false, 'no frames are drawn while nothing moves');
    // Restore defaults: back to 0, not running
    await p.locator('#restore').click();
    assert.strictEqual((await watch()).seconds, 0);
  });

  await test(browser, 'by hand: refused with a reason: a busy balance, a busy tube, a used strip on the tile, a full towel, another solution', DESK, async (p) => {
    await move(p, 'tile', 'balance');
    await move(p, 'tile', 'balance');
    assert.ok(/already a strip on the balance/.test(await message(p)));
    await move(p, 'balance', 'tube0');
    await move(p, 'tile', 'tube0');
    assert.ok(/The 0\.0 tube already has a strip/.test(await message(p)));
    await move(p, 'tube0', 'tile');
    assert.ok(/Only fresh strips go back on the tile/.test(await message(p)));
    await move(p, 'tube0', 'tube1');
    assert.ok(/has been in another solution/.test(await message(p)));
    await move(p, 'tile', 'towel');
    await move(p, 'tile', 'towel');
    await move(p, 'tile', 'towel');
    assert.ok(/paper towel is full/.test(await message(p)));
    const s = await st(p);
    assert.strictEqual(s.towel.length, 2);
    assert.strictEqual(s.tubes[0], s.strips.find((x) => x.tube === 0).id, 'the strip stayed in its tube');
    // A strip let go of anywhere else goes back where it was
    const before = await st(p);
    const g = await grabAt(p, 'tile');
    await dragTo(p, g, { x: g.x, y: (await where(p)).canvas.y + 5 });
    assert.strictEqual((await st(p)).strips.filter((x) => x.at === 'tile').length, before.strips.filter((x) => x.at === 'tile').length);
    // More strips are cut when the tile runs out
    for (let i = 0; i < 6; i++) { await move(p, 'tile', 'waste'); }
    assert.ok((await st(p)).strips.filter((x) => x.at === 'tile').length > 0, 'more cut');
  });

  await test(browser, 'by hand: a strip thrown away before it is weighed, and a row with no mass at start: start again', DESK, async (p) => {
    for (let k = 0; k < 5; k++) await before(p, k, k === 1 ? { typed0: null } : undefined);
    await waitBtn(p, 30);
    await move(p, 'tube0', 'waste');
    assert.ok(/thrown away before it was weighed/.test(await message(p)));
    assert.deepStrictEqual([(await step(p)).step, (await step(p)).row], ['lost', 0]);
    await cardClick(p, 'Start this concentration again');
    assert.deepStrictEqual([(await step(p)).step, (await step(p)).row], ['take', 0]);
    await before(p, 0);
    await waitBtn(p, 30);
    for (let k = 0; k < 5; k++) await after(p, k);
    assert.deepStrictEqual([(await step(p)).step, (await step(p)).row], ['missing0', 1]);
    await cardClick(p, 'Start this concentration again');
    assert.strictEqual((await st(p)).rows[1].m1, null);
    await before(p, 1);
    await waitBtn(p, 30);
    await after(p, 1);
    assert.strictEqual((await step(p)).step, 'plot');
  });

  await test(browser, 'keyboard only: the whole experiment with the panel\'s buttons', DESK, async (p) => {
    await p.locator('#controls summary', { hasText: 'Keyboard' }).click();
    const key = (k, c) => p.locator('button[data-key="' + k + '"]' + (c === undefined ? '' : '[data-c="' + c + '"]')).click();
    for (let k = 0; k < 5; k++) {
      await key('tileTowel');
      await key('towelBalance');
      await typeMass(p, k, 'm0', (await balanceShows(p)).toFixed(2));
      await key('balanceTube', k);
    }
    await p.locator('button[data-wait="30"]').focus();
    await p.keyboard.press('Enter');
    for (let k = 0; k < 5; k++) {
      await key('tubeOut', k);
      await key('towelBalance');
      await typeMass(p, k, 'm1', (await balanceShows(p)).toFixed(2));
      await key('balanceWaste');
    }
    assert.strictEqual((await step(p)).step, 'plot');
    const pot = await p.evaluate(() => window.SKUU_SIM._debug.potato());
    await answerAll(p, pot.ceq.toFixed(2), 'osmosis', 'different');
    assert.ok(/Well done/.test(await reviewText(p)));
    // Buttons with nothing to act on say so
    await key('balanceTowel');
    assert.ok(/no strip on the balance/.test(await message(p)));
    await key('tubeBalance', 2);
    assert.ok(/no strip in the 0\.4 tube/.test(await message(p)));
  });

  await test(browser, 'keyboard only: the unblotted moves have buttons too', DESK, async (p) => {
    await p.locator('#controls summary', { hasText: 'Keyboard' }).click();
    const key = (k, c) => p.locator('button[data-key="' + k + '"]' + (c === undefined ? '' : '[data-c="' + c + '"]')).click();
    await key('tileBalance');
    assert.ok((await st(p)).strips[5].readings[0].wet, 'weighed wet');
    await key('balanceTube', 0);
    await p.locator('button[data-wait="30"]').click();
    await key('tubeBalance', 0);
    const s = await st(p);
    assert.ok(s.strips[5].readings[1].wet && s.strips[5].readings[1].stage === 1);
    await key('balanceTowel');
    await key('towelWaste');
    assert.strictEqual((await st(p)).strips[5].at, 'waste');
  });

  await test(browser, 'French: every text switches, no key or {hole} shows', DESK, async (p) => {
    await wholeRun(p);
    await p.locator('[data-lang="fr"]').click();
    await cardClick(p, 'Tracer le graphique');
    await p.locator('#controls .answer input').fill('0,3');
    await cardClick(p, 'Suivant');
    await card(p).locator('button[data-answer="osmosis"]').click();
    await card(p).locator('button[data-answer="different"]').click();
    await p.locator('#instructions summary').click();
    await p.locator('#controls summary', { hasText: 'Commandes' }).click();
    const text = await p.evaluate(() => document.body.innerText);
    assert.ok(!/\b[a-z]+_[a-zA-Z0-9]+\b|\{[a-z]+\}/.test(text), 'a key or hole shows: ' + (text.match(/\b[a-z]+_[a-zA-Z0-9]+\b|\{[a-z]+\}/) || [])[0]);
    assert.ok(/Bilan/.test(text) && /Saccharose \/ mol dm⁻³/.test(text) && /Masse au début/.test(text));
    assert.ok(/0,2/.test(await p.locator('table.results').textContent()), 'decimal commas');
    const desc = await p.locator('#canvas').getAttribute('aria-description');
    assert.ok(/balance/.test(desc) && /chronomètre/.test(desc), desc);
    await shotPanel(p, 'desk-french-review', '#controls .group-title >> text=Bilan');
  });

  await test(browser, 'English: no key or {hole} shows anywhere, the scene is described', DESK, async (p) => {
    await before(p, 0);
    await move(p, 'tile', 'balance');
    await p.locator('#instructions summary').click();
    await p.locator('#controls summary', { hasText: 'Keyboard' }).click();
    const text = await p.evaluate(() => document.body.innerText);
    assert.ok(!/\b[a-z]+_[a-zA-Z0-9]+\b|\{[a-z]+\}/.test(text), 'a key or hole shows');
    const desc = await p.locator('#canvas').getAttribute('aria-description');
    assert.ok(/wet strip on it/.test(desc) && /0\.0 mol\/dm³, 0 min/.test(desc) && /stopwatch shows 0 min/.test(desc), desc);
    // Every button has a name and a tooltip
    const bad = await p.evaluate(() => Array.from(document.querySelectorAll('#controls button, #step button')).filter((b) => b.offsetParent && (!b.textContent.trim() || !b.title)).length);
    assert.strictEqual(bad, 0);
  });

  // Every action on the bench makes its sound (the shared sounds of the potato strip, the paper
  // towel, the balance, glass, water and the stopwatch), and none plays with sound off. The
  // engine is wrapped to list what plays.
  const listen = (p) => p.evaluate(() => {
    window.__heard = [];
    const s = window.SKUU_LAB.sound;
    ['loop', 'burst', 'tone'].forEach((k) => {
      const real = s[k];
      s[k] = function (...a) {
        if (s.isEnabled() && (k !== 'loop' || a[1] > 0)) window.__heard.push(k === 'loop' ? 'loop:' + a[0] : k + ':' + (a[0].wave || a[0].freq || a[0].from));
        return real.apply(this, a);
      };
    });
  });
  const heard = async (p, fn, ms) => {
    await p.evaluate(() => { window.__heard = []; });
    await fn();
    await p.waitForTimeout(ms || 250);
    return p.evaluate(() => window.__heard.slice());
  };
  await test(browser, 'sounds: picking up, blotting, weighing, into a tube, into the waste and waiting are heard', DESK, async (p) => {
    await listen(p);
    let h = await heard(p, () => move(p, 'tile', 'towel'));
    assert.ok(h.filter((x) => x.startsWith('burst')).length >= 3, 'picked up and blotted (strip and paper): ' + h);
    h = await heard(p, () => move(p, 'towel', 'balance'));
    assert.ok(h.includes('tone:square'), 'the balance beeps: ' + h);
    h = await heard(p, () => move(p, 'balance', 'tube0'));
    assert.ok(h.filter((x) => x.startsWith('tone')).length >= 3 && h.some((x) => x.startsWith('burst')), 'glass and a splash: ' + h);
    h = await heard(p, () => waitBtn(p, 5), 1100);
    assert.ok(h.filter((x) => x.startsWith('tone')).length >= 2, 'the stopwatch clicks as the wait starts and ends: ' + h);
    h = await heard(p, () => move(p, 'tube0', 'waste'));
    assert.ok(h.filter((x) => x.startsWith('tone')).length >= 4, 'drips out of the tube, glass in the waste: ' + h);
    h = await heard(p, async () => { const w = await where(p); await p.mouse.click(w.watch.cx, w.watch.cy); });
    assert.ok(h.length >= 1, 'pressing the stopwatch clicks: ' + h);
    // Refused: it goes back, with a sound too
    await move(p, 'tile', 'balance');
    h = await heard(p, () => move(p, 'tile', 'balance'));
    assert.ok(h.length >= 2, 'refused and put back: ' + h);
    // Sound off (the header button): nothing plays
    await p.locator('#sound').click();
    h = await heard(p, () => move(p, 'balance', 'towel'));
    assert.deepStrictEqual(h, [], 'heard with sound off');
    await p.locator('#sound').click();
  });

  await test(browser, 'sounds: the keyboard buttons make the same sounds', DESK, async (p) => {
    await listen(p);
    await p.locator('#controls summary', { hasText: 'Keyboard' }).click();
    const key = (k, c) => p.locator('button[data-key="' + k + '"]' + (c === undefined ? '' : '[data-c="' + c + '"]')).click();
    let h = await heard(p, () => key('tileTowel'));
    assert.ok(h.filter((x) => x.startsWith('burst')).length >= 2, 'blot button: ' + h);
    h = await heard(p, () => key('towelBalance'));
    assert.ok(h.includes('tone:square'), 'balance button: ' + h);
    h = await heard(p, () => key('balanceTube', 2));
    assert.ok(h.some((x) => x.startsWith('burst')), 'tube button: ' + h);
  });

  await test(browser, 'the strips change: firm and bigger in water, soft and smaller in strong sucrose', DESK, async (p) => {
    for (let k = 0; k < 5; k++) await before(p, k);
    await waitBtn(p, 30);
    const s = await st(p);
    const f = (k) => s.strips[s.tubes[k]].f;
    assert.ok(f(0) > 0.1 && f(4) < -0.15, 'gained and lost: ' + f(0) + ', ' + f(4));
    for (let k = 1; k < 5; k++) assert.ok(f(k) < f(k - 1) + 0.03, 'less gain as the sucrose gets stronger');
    await move(p, 'tube0', 'towel');
    // The soft strip from 0.8 held up in the hand: it droops
    const g = await grabAt(p, 'tube4');
    await p.mouse.move(g.x, g.y);
    await p.mouse.down();
    const towel = await zoneMiddle(p, 'towel');
    await p.mouse.move(towel.x - 60, towel.y - 160, { steps: 8 });
    await shot(p, 'desk-strips-soft-and-firm');
    await p.mouse.move(towel.x, towel.y, { steps: 4 });
    await p.mouse.up();
    assert.strictEqual((await st(p)).towel.length, 2);
  });

  await test(browser, 'Restore defaults: fresh strips and an empty table, the same potato', DESK, async (p) => {
    const pot = await p.evaluate(() => window.SKUU_SIM._debug.potato());
    await before(p, 0);
    await waitBtn(p, 10);
    await p.locator('#restore').click();
    const s = await st(p);
    assert.strictEqual(s.rows[0].m0, null);
    assert.strictEqual(s.tubes[0], null);
    assert.strictEqual(s.time, 0);
    assert.strictEqual(s.strips.filter((x) => x.at === 'tile').length, 6);
    assert.strictEqual(await p.locator('input[data-row="0"][data-mass="m0"]').inputValue(), '');
    assert.deepStrictEqual(await p.evaluate(() => window.SKUU_SIM._debug.potato()), pot);
  });

  await test(browser, 'parameters: seed fixes the potato; locked shows the note; a bad seed is ignored', DESK, async (p) => {
    const pot = await p.evaluate(() => window.SKUU_SIM._debug.potato());
    assert.strictEqual(pot.seed, 7);
    assert.ok(pot.ceq >= 0.26 && pot.ceq <= 0.36);
    assert.ok(await p.locator('#controls').getByText('Your teacher has set up this experiment.').isVisible());
    const q = await browser.newPage();
    const warns = [];
    q.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text()); });
    await q.goto(PAGE + '?seed=abc');
    assert.ok(warns.some((w) => /seed must be/.test(w)), warns.join());
    await q.close();
  }, SEEDED + '&locked=1');

  // ---------- A phone and a short screen, by hand ----------

  for (const [name, vp] of [['phone', PHONE], ['short landscape', LAND]]) {
    await test(browser, name + ': the whole experiment by hand with the shelf and the bench', vp, async (p) => {
      await wholeRun(p);
      assert.strictEqual((await step(p)).step, 'plot');
      await shot(p, name.replace(' ', '-') + '-done', true);
      const pot = await p.evaluate(() => window.SKUU_SIM._debug.potato());
      await answerAll(p, pot.ceq.toFixed(2), 'osmosis', 'different');
      assert.ok(/Well done/.test(await reviewText(p)));
    });
  }

  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
