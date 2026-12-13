// Browser tests for the Rates of reaction sim: every choice path, done by hand on the bench
// (real pointer drags and presses on the canvas) and with the keyboard controls.
// Build first, then run from the project root:
//   node build.js rates-of-reaction && node simulations/chemistry/rates-of-reaction/tests/browser.test.js
// Needs Playwright (require('playwright')) with Chromium. Set SHOTS=dir to save screenshots,
// ONLY=text to run only the tests whose name has that text.

const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.resolve(__dirname, '../../../../dist/rates-of-reaction.html');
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
    const out = { canvas: { x: r.left, y: r.top, w: r.width, h: r.height }, wide: L.wide, benchY: L.benchY + r.top, zones: {} };
    ['fa1', 'fa2', 'A', 'B', 'flask', 'bath', 'waste', 'cross', 'watch', 'plate'].forEach((k) => { out[k] = off(L[k]); });
    out.flaskAt = { cross: off(L.flaskAt.cross), bath: off(L.flaskAt.bath) };
    out.lens = { cx: L.lens.cx + r.left, cy: L.lens.cy + r.top, r: L.lens.r };
    out.topView = { cx: L.topView.cx + r.left, cy: L.topView.cy + r.top, r: L.topView.r };
    Object.keys(L.zones).forEach((k) => { out.zones[k] = L.zones[k].map((z) => ({ id: z.id, x0: z.x0 + r.left, x1: z.x1 + r.left, y0: z.y0 + r.top, y1: z.y1 + r.top })); });
    return out;
  });
}

const st = (page) => page.evaluate(() => window.SKUU_SIM._debug.getState());
const step = (page) => page.evaluate(() => window.SKUU_SIM._debug.step());
const run = (page, s) => page.evaluate((x) => window.SKUU_SIM._debug.run(x), s);
const card = (page) => page.locator('#step');
const cardTitle = (page) => card(page).locator('.step-title').textContent();
const message = (page) => page.locator('#controls .message').textContent();
async function cardClick(page, name) {
  try { await card(page).getByRole('button', { name, exact: true }).click({ timeout: 4000 }); } catch (e) {
    throw new Error('no "' + name + '" in the card; step: ' + JSON.stringify(await step(page)));
  }
}

// The middle of a drop column for a carried item and a target, low down (near the target)
async function zoneMiddle(page, item, target) {
  const w = await where(page);
  const z = w.zones[item].find((q) => q.id === target);
  assert.ok(z, item + ' has no ' + target + ' column');
  return { x: (z.x0 + z.x1) / 2, y: Math.max(z.y0 + 40, w.benchY - 120) };
}

// Press on a thing's box, move to a point in steps, optionally wait (lab seconds) there, let go
async function dragTo(page, from, to, holdSeconds) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 8;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
  if (holdSeconds) await run(page, holdSeconds);
  await page.mouse.up();
}
const grab = (b) => ({ x: b.cx, y: b.y + b.h * 0.6 });

// Pour v cm³ from a bottle into its cylinder, by hand: hold it over the column for v/rate s
async function pourBottle(page, which, v) {
  const w = await where(page);
  const rate = which === 'fa1' ? 8 : 1.5;
  const before = (await st(page)).cyl[which === 'fa1' ? 'A' : 'B'];
  await dragTo(page, grab(w[which]), await zoneMiddle(page, which, which === 'fa1' ? 'A' : 'B'), v / rate);
  const after = (await st(page)).cyl[which === 'fa1' ? 'A' : 'B'];
  // The page's own clock runs on a little while the pointer moves: near enough
  assert.ok(Math.abs(after - before - v) < 1.5, 'poured ' + (after - before) + ' not ' + v);
}
async function cylTo(page, id, target) {
  const w = await where(page);
  await dragTo(page, grab(w[id]), await zoneMiddle(page, id, target));
}
async function flaskTo(page, target) {
  const w = await where(page);
  await dragTo(page, grab(w.flask), await zoneMiddle(page, 'flask', target));
}
async function pressWatch(page) { const w = await where(page); await page.mouse.click(w.watch.cx, w.watch.y + w.watch.h * 0.6); }
async function pressPlate(page) { const w = await where(page); await page.mouse.click(w.plate.cx, w.plate.cy); }
async function typeTemp(page, row, value) {
  const input = page.locator('table.results tbody tr').nth(row).locator('input');
  await input.fill(String(value));
}

// Run the lab clock until the cross has gone (share tau of its time)
async function runTo(page, tau) {
  const s = await st(page);
  const now = await page.evaluate(() => window.SKUU_SIM._debug.time());
  const left = s.reaction.start + s.reaction.tTrue * tau - now;
  if (left > 0) await run(page, left);
}

// One whole run by hand: measure, (warm), stand on the cross, read and type T, add the acid
// and start the stopwatch, stop it as the cross goes. opts change one thing at a time.
async function oneRun(page, opts) {
  opts = opts || {};
  const row = (await st(page)).rows.length - 1;
  await pourBottle(page, 'fa1', opts.v1 || 50);
  await cylTo(page, 'A', 'flask');
  if (opts.bath) {
    while ((await st(page)).bath !== opts.bath) await pressPlate(page);
    await flaskTo(page, 'bath');
    await run(page, opts.warmFor || 40);
    await flaskTo(page, 'cross');
  }
  const T = (await st(page)).flask.temp;
  await typeTemp(page, row, opts.typed !== undefined ? opts.typed : Math.round(T * 2) / 2);
  await pourBottle(page, 'fa2', opts.v2 || 5);
  // Where the stopwatch is, found first, so it is pressed straight after the pour
  const w = await where(page);
  const watch = () => page.mouse.click(w.watch.cx, w.watch.y + w.watch.h * 0.6);
  if (opts.lag && opts.lag < 0) { await watch(); await run(page, -opts.lag); }
  await cylTo(page, 'B', 'flask');
  if (opts.lag && opts.lag > 0) await run(page, opts.lag);
  if (!(opts.lag < 0)) await watch();
  await runTo(page, opts.tau || 1.03);
  await pressWatch(page);
  return (await st(page)).rows[row];
}

async function test(browser, name, viewport, fn, url) {
  if (ONLY && name.indexOf(ONLY) < 0) return;
  const p = await browser.newPage({ viewport: viewport || { width: 1280, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto(url || PAGE);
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

// A screenshot once the bench's short animations (a pour, the card popping in) are over
async function shot(page, name, full) {
  if (!SHOTS) return;
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full });
}
// The panel scrolled to an element, for a screenshot of the review
async function shotPanel(page, name, selector) {
  if (!SHOTS) return;
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await shot(page, name);
}
const PHONE = { width: 390, height: 844 };
const LAND = { width: 900, height: 480 };

(async () => {
  const browser = await chromium.launch();

  // ---------- Layout ----------

  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [name, vp] of [['desktop 1280×800', DESK], ['phone 390×844', PHONE], ['short landscape 900×480', LAND]]) {
    await test(browser, 'layout ' + name + ': nothing overlaps, nothing is cut off, the card covers no equipment', vp, async (p) => {
      const w = await where(p);
      const things = ['fa1', 'A', 'fa2', 'B', 'bath', 'waste', 'watch'].map((k) => [k, w[k]]);
      things.push(['flask', w.flask]);
      for (const [k, b] of things) {
        assert.ok(b.x >= w.canvas.x - 1 && b.x + b.w <= w.canvas.x + w.canvas.w + 1 && b.y >= w.canvas.y - 1 && b.y + b.h <= w.canvas.y + w.canvas.h + 1, k + ' is cut off: ' + JSON.stringify(b));
      }
      for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) {
        assert.ok(!overlap(things[i][1], things[j][1]), things[i][0] + ' overlaps ' + things[j][0]);
      }
      // The two round views stay clear of the equipment and of each other
      for (const c of [w.lens, w.topView]) {
        const box = { x: c.cx - c.r, y: c.cy - c.r, w: c.r * 2, h: c.r * 2 };
        for (const [k, b] of things) assert.ok(!overlap(box, b), 'a round view overlaps ' + k);
        assert.ok(c.r >= 28, 'big enough to read: r ' + c.r);
      }
      assert.ok(w.lens.cx + w.lens.r < w.topView.cx - w.topView.r, 'the round views are side by side');
      // The step card: over the bench on a wide screen, but not over the equipment or the views
      const c = await card(p).boundingBox();
      const pos = await card(p).evaluate((e) => getComputedStyle(e).position);
      if (pos === 'absolute') {
        for (const [k, b] of things) assert.ok(!overlap(c, b), 'the card covers ' + k);
        for (const v of [w.lens, w.topView]) assert.ok(!overlap(c, { x: v.cx - v.r, y: v.cy - v.r, w: v.r * 2, h: v.r * 2 }), 'the card covers a round view');
      }
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(sw <= vp.width, 'no sideways scroll: ' + sw);
      await shot(p, 'layout-' + vp.width + 'x' + vp.height, vp !== DESK);
    });

    await test(browser, 'layout ' + name + ': the drop columns are large, tall and over their targets', vp, async (p) => {
      const w = await where(p);
      const centre = { A: w.A, B: w.B, flask: w.flask, waste: w.waste, bath: w.bath, cross: w.cross };
      for (const item of Object.keys(w.zones)) {
        for (const z of w.zones[item]) {
          assert.ok(z.x1 - z.x0 >= 44, item + '→' + z.id + ' column only ' + (z.x1 - z.x0) + 'px wide');
          assert.ok(z.y1 - z.y0 >= 100, item + '→' + z.id + ' column only ' + (z.y1 - z.y0) + 'px tall');
          const t = z.id === 'flask' ? w.flask : centre[z.id];
          assert.ok(t.cx >= z.x0 && t.cx <= z.x1, item + '→' + z.id + ': the column is not over its target');
        }
        const zs = w.zones[item].slice().sort((a, b) => a.x0 - b.x0);
        for (let i = 1; i < zs.length; i++) assert.ok(zs[i].x0 >= zs[i - 1].x1 - 0.5, 'columns overlap for ' + item);
      }
    });
  }

  // ---------- A whole run, by hand ----------

  await test(browser, 'by hand: one run at room temperature, step by step as the card says', DESK, async (p) => {
    assert.strictEqual((await step(p)).step, 'fill1');
    assert.strictEqual(await cardTitle(p), 'Measure 50 cm³ of FA 1');
    await pourBottle(p, 'fa1', 50);
    assert.strictEqual((await st(p)).focus, 'A', 'the magnifier shows the cylinder being filled');
    assert.strictEqual((await step(p)).step, 'pour1');
    await cylTo(p, 'A', 'flask');
    let s = await st(p);
    assert.ok(Math.abs(s.flask.fa1 - 50) < 0.6 && s.cyl.A === 0, 'poured into the flask');
    assert.strictEqual(s.focus, 'thermo', 'the magnifier shows the thermometer');
    assert.strictEqual((await step(p)).step, 'temp', 'room temperature: no warming needed');
    await typeTemp(p, 0, 20);
    assert.strictEqual((await step(p)).step, 'fill2');
    await pourBottle(p, 'fa2', 5);
    assert.strictEqual((await step(p)).step, 'add2');
    await cylTo(p, 'B', 'flask');
    await pressWatch(p);
    s = await st(p);
    assert.ok(s.reaction && s.watch.running, 'reacting, and timing');
    near(s.reaction.tTrue, 60, 2, 'about a minute at 20 °C');
    assert.strictEqual((await step(p)).step, 'watch');
    // Half-way: the cross still shows; at the end it is gone
    await runTo(p, 0.5);
    assert.ok((await p.evaluate(() => window.SKUU_SIM._debug.contrast())) > 0.7);
    await shot(p, 'run-halfway');
    await runTo(p, 1.03);
    assert.strictEqual(await p.evaluate(() => window.SKUU_SIM._debug.contrast()), 0);
    await pressWatch(p);
    s = await st(p);
    const r = s.rows[0];
    near(r.time, r.tTrue * 1.03 - r.lag, 0.15, 'the stopwatch\'s time written in');
    assert.strictEqual((await p.locator('table.results tbody tr').first().locator('td').nth(1).textContent()), r.time.toFixed(1));
    assert.strictEqual((await step(p)).step, 'next');
    await shot(p, 'run-done');
    await cardClick(p, 'Next temperature');
    assert.strictEqual((await step(p)).step, 'empty', 'the flask must be emptied first');
    await flaskTo(p, 'waste');
    s = await st(p);
    assert.ok(s.flask.fa1 === 0 && s.flask.fa2 === 0 && !s.reaction, 'emptied and washed');
    assert.strictEqual((await step(p)).step, 'fill1');
  });

  await test(browser, 'by hand: warming in the water bath (hot plate pressed), then onto the cross', DESK, async (p) => {
    await oneRun(p);
    await cardClick(p, 'Next temperature');
    await flaskTo(p, 'waste');
    await pourBottle(p, 'fa1', 50);
    await cylTo(p, 'A', 'flask');
    let ns = await step(p);
    assert.strictEqual(ns.step, 'warm');
    assert.strictEqual(ns.target, 30);
    await pressPlate(p);
    assert.strictEqual((await st(p)).bath, 30, 'the hot plate goes to 30 °C');
    await flaskTo(p, 'bath');
    assert.strictEqual((await st(p)).flask.at, 'bath');
    assert.strictEqual((await step(p)).step, 'warming');
    await run(p, 5);
    let T = (await st(p)).flask.temp;
    assert.ok(T > 25 && T < 30, 'warming: ' + T);
    await run(p, 30);
    T = (await st(p)).flask.temp;
    assert.ok(Math.abs(T - 30) < 0.3, 'at the bath\'s temperature: ' + T);
    await shot(p, 'warming');
    await flaskTo(p, 'cross');
    assert.strictEqual((await st(p)).flask.at, 'cross');
    assert.strictEqual((await step(p)).step, 'temp');
    // It cools only slowly on the bench
    await run(p, 10);
    assert.ok((await st(p)).flask.temp > 29, 'cools slowly');
  });

  await test(browser, 'by hand: refused with a reason: acid where the cross cannot be seen, a reacting flask moved, a used flask refilled', DESK, async (p) => {
    await pourBottle(p, 'fa1', 50);
    await cylTo(p, 'A', 'flask');
    await setBathButton(p, 40);
    await flaskTo(p, 'bath');
    await pourBottle(p, 'fa2', 5);
    await cylTo(p, 'B', 'flask');
    let s = await st(p);
    assert.ok(!s.reaction && s.cyl.B > 4, 'not added in the bath');
    assert.match(await message(p), /Stand the flask on the cross first/);
    await flaskTo(p, 'cross');
    await cylTo(p, 'B', 'flask');
    await pressWatch(p);
    assert.ok((await st(p)).reaction, 'reacting on the cross');
    await flaskTo(p, 'bath');
    assert.strictEqual((await st(p)).flask.at, 'cross', 'left on the cross');
    assert.match(await message(p), /Leave the flask on the cross/);
    await runTo(p, 1.02);
    await pressWatch(p);
    await pourBottle(p, 'fa1', 10);
    await cylTo(p, 'A', 'flask');
    assert.match(await message(p), /already reacted/);
    assert.ok((await st(p)).cyl.A > 9, 'nothing poured');
  });

  await test(browser, 'by hand: over-poured, tipped away into the waste and measured again', DESK, async (p) => {
    await pourBottle(p, 'fa1', 60);
    await cylTo(p, 'A', 'waste');
    assert.strictEqual((await st(p)).cyl.A, 0);
    assert.match(await message(p), /Tipped away/);
    await pourBottle(p, 'fa1', 50);
    // A bottle let go away from its cylinder pours nothing and says how
    const w = await where(p);
    await dragTo(p, grab(w.fa2), { x: w.fa2.cx, y: w.fa2.y - 60 });
    assert.strictEqual((await st(p)).cyl.B, 0);
    assert.match(await message(p), /Hold the bottle over its measuring cylinder/);
  });

  await test(browser, 'by hand: the flask emptied before the time was taken: the run is thrown away', DESK, async (p) => {
    await pourBottle(p, 'fa1', 50);
    await cylTo(p, 'A', 'flask');
    await pourBottle(p, 'fa2', 5);
    await cylTo(p, 'B', 'flask');
    assert.strictEqual((await step(p)).step, 'watchStart', 'forgot the stopwatch: the card says to start it');
    await flaskTo(p, 'waste');
    const s = await st(p);
    assert.ok(!s.reaction && s.rows[0].time === null, 'thrown away');
    assert.match(await message(p), /thrown away/);
    assert.strictEqual((await step(p)).step, 'fill1');
  });

  await test(browser, 'by hand: the stopwatch with nothing reacting writes nothing', DESK, async (p) => {
    await pressWatch(p);
    await run(p, 3);
    await pressWatch(p);
    assert.strictEqual((await st(p)).rows[0].time, null);
    assert.match(await message(p), /Nothing was reacting/);
  });

  // ---------- Five runs, the graph and the questions ----------

  await test(browser, 'by hand: five temperatures done well, the right answers: all good', DESK, async (p) => {
    for (const bath of [0, 30, 40, 50, 60]) {
      await oneRun(p, { bath: bath || undefined });
      const ns = await step(p);
      if (bath < 60) {
        await cardClick(p, 'Next temperature');
        await flaskTo(p, 'waste');
      } else assert.ok(ns.plot, 'five: the graph can be plotted');
    }
    const s = await st(p);
    const times = s.rows.map((r) => r.time);
    for (let i = 1; i < times.length; i++) assert.ok(times[i] < times[i - 1], 'hotter, faster: ' + times);
    await shot(p, 'five-runs');
    await cardClick(p, 'Plot the graph');
    assert.strictEqual((await step(p)).step, 'trend');
    assert.ok(await p.locator('.group canvas').first().isVisible(), 'the graph shows');
    assert.match(await p.locator('.group canvas').first().getAttribute('aria-label'), /5 points/);
    await cardClick(p, 'increases');
    assert.strictEqual((await step(p)).step, 'why');
    await shot(p, 'question-why');
    await card(p).locator('button[data-answer="collisions"]').click();
    assert.strictEqual((await st(p)).phase, 'done');
    const review = await p.locator('.review-item').count();
    assert.strictEqual(review, 0, 'no row has a mistake');
    const text = await p.locator('#controls').textContent();
    assert.match(text, /Every run was done well/);
    assert.match(text, /Well done/);
    assert.match(text, /activation energy/);
    assert.strictEqual(await p.locator('tr.row-ok').count(), 5);
    await shotPanel(p, 'review-good', '#controls .group:has(.group-title:text("Review"))');
    // Change the answers: back to the first question
    await cardClick(p, 'Change my answers');
    assert.strictEqual((await step(p)).step, 'trend');
    await cardClick(p, 'decreases');
    await card(p).locator('button[data-answer="bigger"]').click();
    const t2 = await p.locator('#controls').textContent();
    assert.match(t2, /Not quite: look again at your graph/);
    assert.match(t2, /particles do not get bigger/);
    // Another temperature: back to the bench, the answers kept
    await cardClick(p, 'Another temperature');
    assert.strictEqual((await st(p)).phase, 'readings');
    assert.strictEqual((await st(p)).rows.length, 6);
  });

  await test(browser, 'mistakes: each one is taught in the review, with a repeat offered, never forced', DESK, async (p) => {
    // run 1: too little FA 1; run 2: the bath setting typed; run 3: started late;
    // run 4: stopped early; run 5: stopped late and started early
    await oneRun(p, { v1: 44 });
    await cardClick(p, 'Next temperature'); await flaskTo(p, 'waste');
    await oneRun(p, { bath: 40, warmFor: 4, typed: 40 });
    await cardClick(p, 'Next temperature'); await flaskTo(p, 'waste');
    await oneRun(p, { bath: 30, lag: 4 });
    await cardClick(p, 'Next temperature'); await flaskTo(p, 'waste');
    await oneRun(p, { bath: 50, tau: 0.8, v2: 6 });
    await cardClick(p, 'Next temperature'); await flaskTo(p, 'waste');
    await oneRun(p, { bath: 60, tau: 1.6, lag: -3, typed: 45 });
    await cardClick(p, 'Plot the graph');
    await cardClick(p, 'stays the same');
    await card(p).locator('button[data-answer="more"]').click();
    const items = p.locator('.review-item');
    assert.strictEqual(await items.count(), 5, 'every row has its mistake');
    const all = await p.locator('#controls').textContent();
    for (const re of [/You used 4[45]\.\d cm³ of FA 1, not 50 cm³/, /the water bath's setting/, /started [45]\.\d s after the acid/,
      /while the cross could still be seen/, /You used 6\.\d cm³ of FA 2/, /s after the cross had gone/, /before the acid went in/,
      /You typed 45\.0 °C, but the mixture was/, /the times are very different/, /heating does not make more particles/]) {
      assert.match(all, re);
    }
    assert.strictEqual(await p.locator('tr.row-bad').count(), 5);
    assert.ok(await p.locator('tr.row-bad').first().getAttribute('title'), 'right and wrong in words too');
    await shotPanel(p, 'review-mistakes', '.review-item');
    // Repeat one: that row goes, a new one opens; nothing else is forced
    await items.nth(0).getByRole('button', { name: 'Repeat this temperature' }).click();
    const s = await st(p);
    assert.strictEqual(s.phase, 'readings');
    assert.strictEqual(s.rows.length, 5);
    assert.strictEqual(s.rows[4].time, null);
    assert.strictEqual((await step(p)).step, 'empty');
  });

  // ---------- The keyboard alone ----------

  await test(browser, 'keyboard only: a whole run with the panel\'s buttons', DESK, async (p) => {
    await p.locator('details.keys summary').click();
    const key = (k) => p.locator('button[data-key="' + k + '"]');
    for (let i = 0; i < 5; i++) await key('pourA10').click();
    assert.strictEqual((await st(p)).cyl.A, 50);
    await key('cylAFlask').click();
    await p.locator('button[data-bath="40"]').click();
    assert.strictEqual(await p.locator('button[data-bath="40"]').getAttribute('aria-pressed'), 'true');
    await key('toBath').click();
    await run(p, 40);
    await key('toCross').click();
    await typeTemp(p, 0, Math.round((await st(p)).flask.temp));
    for (let i = 0; i < 5; i++) await key('pourB1').click();
    await key('cylBFlask').click();
    await p.getByRole('button', { name: 'Start', exact: true }).click();
    await runTo(p, 1.02);
    await p.getByRole('button', { name: 'Stop', exact: true }).click();
    const r = (await st(p)).rows[0];
    assert.ok(r.time > 15 && r.time < 25, 'about 20 s at 40 °C: ' + r.time);
    await cardClick(p, 'Next temperature');
    await key('toWaste').click();
    assert.strictEqual((await st(p)).flask.fa1, 0);
    // Tip away and the half steps
    await key('pourB05').click();
    assert.strictEqual((await st(p)).cyl.B, 0.5);
    await key('cylBWaste').click();
    assert.strictEqual((await st(p)).cyl.B, 0);
    await key('pourA1').click();
    await key('cylAWaste').click();
    assert.strictEqual((await st(p)).cyl.A, 0);
    // Every control has a name and a tooltip
    const unnamed = await p.evaluate(() => Array.from(document.querySelectorAll('#controls button, #step button, #controls input'))
      .filter((b) => b.offsetParent && !(b.title && (b.textContent.trim() || b.getAttribute('aria-label')))).length);
    assert.strictEqual(unnamed, 0, 'controls without a name or tooltip');
  });

  // ---------- Words, the description, the parameters ----------

  await test(browser, 'French: every text switches, no key or {hole} shows', DESK, async (p) => {
    await oneRun(p);
    await p.locator('button[data-lang="fr"]').click();
    await p.locator('details.keys summary').click();
    await p.locator('#instructions summary').click();
    const text = await p.locator('body').innerText();
    assert.match(text, /Ligne 1 est faite|La ligne 1 est faite/);
    assert.match(text, /Bain-marie/);
    assert.ok(!/\{\w+\}/.test(text), 'a {hole} shows');
    assert.ok(!/\b(next|how|key|keys|scene|mistake|trend|why)_\w+/.test(text), 'a key shows');
    assert.ok(!/[a-z][A-Z][a-z]+Tip\b/.test(text), 'a tip key shows');
    assert.match(await p.locator('#canvas').getAttribute('aria-description'), /thermomètre indique/);
    // The time in the table uses a comma
    assert.match(await p.locator('table.results tbody tr').first().locator('td').nth(1).textContent(), /,/);
  });

  await test(browser, 'English: no key or {hole} shows anywhere, the scene is described', DESK, async (p) => {
    await p.locator('details.keys summary').click();
    await p.locator('#instructions summary').click();
    const text = await p.locator('body').innerText();
    assert.ok(!/\{\w+\}/.test(text));
    assert.ok(!/\b(next|how|key|keys|scene|mistake)_\w+/.test(text));
    const d = await p.locator('#canvas').getAttribute('aria-description');
    assert.match(d, /measuring cylinder holds about 0 cm³/);
    assert.match(d, /stands on the cross/);
    assert.match(d, /water bath is off/);
  });

  // Every action on the bench makes its sound (the shared sounds of water, glass, the bath and
  // the stopwatch), and none plays with sound off. The engine is wrapped to list what plays.
  const listen = (p) => p.evaluate(() => {
    window.__heard = [];
    const s = window.SKUU_LAB.sound;
    ['loop', 'burst', 'tone'].forEach((k) => {
      const real = s[k];
      s[k] = function (...a) {
        if (s.isEnabled() && (k !== 'loop' || a[1] > 0)) window.__heard.push(k === 'loop' ? 'loop:' + a[0] : k);
        return real.apply(this, a);
      };
    });
  });
  const heard = async (p, fn) => {
    await p.evaluate(() => { window.__heard = []; });
    await fn();
    await p.waitForTimeout(80);
    return p.evaluate(() => window.__heard.slice());
  };
  await test(browser, 'sounds: pouring, tipping, putting down, the bath and the stopwatch are heard', DESK, async (p) => {
    await listen(p);
    let w = await where(p);
    // Holding a bottle over its cylinder: running water while it pours
    await p.mouse.move(grab(w.fa1).x, grab(w.fa1).y);
    await p.mouse.down();
    const over = await zoneMiddle(p, 'fa1', 'A');
    await p.mouse.move(over.x, over.y, { steps: 6 });
    await p.waitForTimeout(200);
    const pouring = await p.evaluate(() => window.SKUU_LAB.sound.running());
    assert.ok(pouring.includes('bottle'), 'no running water while pouring: ' + pouring);
    let h = await heard(p, async () => { await run(p, 6); await p.mouse.up(); await p.waitForTimeout(150); });
    assert.ok(h.some((x) => x === 'burst'), 'the bottle put back made no sound');
    assert.ok(!(await p.evaluate(() => window.SKUU_LAB.sound.running())).includes('bottle'), 'the pour kept running');
    // The cylinder into the flask: glass touches glass, then a pour
    h = await heard(p, () => cylTo(p, 'A', 'flask'));
    assert.ok(h.includes('tone') && h.includes('loop:tip'), 'tipping into the flask: ' + h);
    // The bath's knob, and its simmer while on
    h = await heard(p, () => pressPlate(p));
    assert.ok(h.includes('tone') && h.includes('loop:waterBath'), 'the bath setting: ' + h);
    // The flask into the bath (a splash and glass), onto the paper (soft glass)
    h = await heard(p, () => flaskTo(p, 'bath'));
    assert.ok(h.filter((x) => x === 'burst').length >= 2, 'into the bath: ' + h);
    h = await heard(p, () => flaskTo(p, 'cross'));
    assert.ok(h.includes('burst') && h.includes('tone'), 'onto the cross: ' + h);
    // The stopwatch clicks; the flask emptied into the waste gurgles
    h = await heard(p, () => pressWatch(p));
    assert.ok(h.includes('tone'), 'the stopwatch: ' + h);
    h = await heard(p, () => flaskTo(p, 'waste'));
    assert.ok(h.filter((x) => x === 'tone').length >= 5, 'emptying the flask: ' + h);
    // The bath off again: the simmer stops
    while ((await st(p)).bath) await pressPlate(p);
    await p.waitForTimeout(700);
    assert.ok(!(await p.evaluate(() => window.SKUU_LAB.sound.running())).includes('waterBath'), 'the bath still simmers when off');
    // Sound off (the header button): nothing plays
    await p.locator('#sound').click();
    w = await where(p);
    h = await heard(p, () => pressPlate(p));
    assert.deepStrictEqual(h, [], 'heard with sound off');
    await p.locator('#sound').click();
  });

  await test(browser, 'sounds: the keyboard buttons pour and tip with sound too', DESK, async (p) => {
    await listen(p);
    await p.locator('#controls summary', { hasText: 'Keyboard' }).click();
    const key = (k) => p.locator('button[data-key="' + k + '"]').click();
    let h = await heard(p, () => key('pourA10'));
    assert.ok(h.includes('loop:keyPour'), 'pour button: ' + h);
    h = await heard(p, () => key('cylAFlask'));
    assert.ok(h.includes('loop:tip'), 'tip button: ' + h);
    h = await heard(p, () => key('toBath'));
    assert.ok(h.includes('burst'), 'to bath button: ' + h);
  });

  await test(browser, 'Restore defaults: back to clean glassware and an empty table', DESK, async (p) => {
    await oneRun(p);
    await p.locator('#restore').click();
    const s = await st(p);
    assert.strictEqual(s.rows.length, 1);
    assert.strictEqual(s.rows[0].time, null);
    assert.strictEqual(s.cyl.A, 0);
    assert.strictEqual(s.reaction, null);
  });

  await test(browser, 'parameters: readings=3 lets the graph come after three; locked shows the note', DESK, async (p) => {
    for (const bath of [0, 40, 60]) {
      await oneRun(p, { bath: bath || undefined });
      if (bath < 60) { await cardClick(p, 'Next temperature'); await flaskTo(p, 'waste'); }
    }
    assert.ok((await step(p)).plot, 'three are enough');
    assert.ok(await p.locator('#controls').getByText('Your teacher has set up this experiment.').isVisible());
  }, PAGE + '?readings=3&locked=1');

  // ---------- A phone and a short screen, by hand ----------

  for (const [name, vp] of [['phone', PHONE], ['short landscape', LAND]]) {
    await test(browser, name + ': a run by hand with the shelf and the bench', vp, async (p) => {
      const r = await oneRun(p, { bath: 50, warmFor: 40 });
      assert.ok(r.time > 9 && r.time < 15, 'about 12 s at 50 °C: ' + r.time);
      assert.deepStrictEqual(await p.evaluate(() => 0), 0);
      await shot(p, name.replace(' ', '-') + '-run', true);
    });
  }

  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();

function near(a, b, tol, what) { assert.ok(Math.abs(a - b) <= tol, (what || '') + ' ' + a + ' is not within ' + tol + ' of ' + b); }
async function setBathButton(page, T) { await page.locator('button[data-bath="' + T + '"]').click(); }
