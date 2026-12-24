// Browser tests for the Probability sim: every choice path, done by hand on the bench (real
// pointer drags and taps on the canvas) and with the keyboard controls.
// Build first, then run from the project root:
//   node build.js probability && node simulations/maths/probability/tests/browser.test.js
// Needs Playwright (require('playwright')) with Chromium. Set SHOTS=dir to save screenshots,
// ONLY=text to run only the tests whose name has that text.

const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.resolve(__dirname, '../../../../dist/probability.html');
const SHOTS = process.env.SHOTS || '';
const ONLY = process.env.ONLY || '';
let passed = 0, failed = 0;

// ---------- Helpers ----------

// Where things are on the canvas, in page coordinates
async function where(page) {
  return page.evaluate(() => {
    const r = document.getElementById('canvas').getBoundingClientRect();
    const L = window.SKUU_SIM._debug.layout(r.width, r.height);
    const off = (b) => b && ({ x: b.x + r.left, y: b.y + r.top, w: b.w, h: b.h, cx: b.x + r.left + b.w / 2, cy: b.y + r.top + b.h / 2 });
    const out = { canvas: { x: r.left, y: r.top, w: r.width, h: r.height }, land: L.land, card: L.card };
    ['trayBox', 'felt', 'dieCell', 'cupCell', 'restDie', 'cupBox', 'spinnerBox', 'dieInTray'].forEach((k) => { out[k] = off(L[k]); });
    if (L.spin) out.spin = { cx: L.spin.cx + r.left, cy: L.spin.cy + r.top, r: L.spin.r };
    return out;
  });
}

const st = (page) => page.evaluate(() => window.SKUU_SIM._debug.getState());
const runOf = async (page, kind) => { const s = await st(page); return s.runs[kind || s.exp]; };
const step = async (page) => (await page.evaluate(() => window.SKUU_SIM._debug.step())).step;
const card = (page) => page.locator('#step');
const cardTitle = (page) => card(page).locator('.step-title').textContent();
const lastMessage = async (page) => { const s = await st(page); return s.message && s.message.key; };
const settle = (page) => page.waitForFunction(() => !window.SKUU_SIM._debug.rolling(), null, { timeout: 6000 });
async function cardClick(page, name) {
  try { await card(page).getByRole('button', { name, exact: true }).click({ timeout: 4000 }); } catch (e) {
    throw new Error('no "' + name + '" in the card; step: ' + await step(page));
  }
}
const act = (page, a) => card(page).locator('button[data-act="' + a + '"]').click();
const cardAnswer = (page, value) => card(page).locator('button[data-answer="' + value + '"]:visible').click();

// Press on a point, move to another in steps, let go
async function dragTo(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 8;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
  await page.mouse.up();
}
async function tapAt(page, pt) { await page.mouse.click(pt.x, pt.y); }
const mid = (b) => ({ x: b.cx, y: b.cy });

// By hand: the die (from its place or the tray) into the tray; the cup over the tray; the spinner
async function dieByHand(page) {
  const w = await where(page);
  const from = w.dieInTray ? mid(w.dieInTray) : mid(w.dieCell);
  const to = { x: w.trayBox.x + w.trayBox.w * 0.7, y: w.trayBox.y + w.trayBox.h * 0.3 };
  await dragTo(page, from, Math.hypot(to.x - from.x, to.y - from.y) < 40 ? { x: w.trayBox.x + w.trayBox.w * 0.3, y: w.trayBox.cy } : to);
  await settle(page);
}
async function cupByHand(page) {
  const w = await where(page);
  await dragTo(page, mid(w.cupCell), mid(w.trayBox));
  await settle(page);
}
async function spinByHand(page, flick) {
  const w = await where(page);
  if (flick) await dragTo(page, { x: w.spin.cx, y: w.spin.cy - w.spin.r * 0.7 }, { x: w.spin.cx + w.spin.r * 0.6, y: w.spin.cy - w.spin.r * 0.3 });
  else await tapAt(page, { x: w.spin.cx + w.spin.r * 0.3, y: w.spin.cy + w.spin.r * 0.3 });
  await settle(page);
}

// The keyboard controls
async function openKeys(page) {
  const d = page.locator('#controls details.keys');
  if (!(await d.evaluate((e) => e.open))) await d.locator('summary').click();
}
async function key(page, k) { await openKeys(page); await page.locator('button[data-key="' + k + '"]').click(); await settle(page); }
// At least n trials with the keyboard (the cup while 10 or more are needed)
async function trialsByKeys(page, n) {
  const kind = (await st(page)).exp;
  while ((await runOf(page)).seq.length < n) {
    const left = n - (await runOf(page)).seq.length;
    await key(page, kind === 'spinner' ? 'spin' : left >= 10 ? 'cup' : 'throw');
  }
}

// The whole experiment with the keyboard and the card: predict, trials, answers
async function whole(page, a) {
  await cardAnswer(page, a.predict);
  await trialsByKeys(page, a.trials || 30);
  if (a.pool) await act(page, 'pool');
  await act(page, 'questions');
  await cardAnswer(page, a.trend);
  await cardAnswer(page, a.expect);
}

const review = (page) => page.locator('#controls .review');
const note = (page, k) => review(page).locator('[data-note="' + k + '"]');

// Count the sounds made: every call of the sound engine's bursts and tones
async function countSounds(page) {
  await page.evaluate(() => {
    const s = window.SKUU_LAB.sound;
    window.__sounds = 0;
    ['burst', 'tone', 'loop'].forEach((k) => { const f = s[k]; s[k] = function () { window.__sounds++; return f.apply(this, arguments); }; });
  });
}
const sounds = (page) => page.evaluate(() => window.__sounds);

async function test(browser, name, viewport, fn, url, motion) {
  if (ONLY && name.indexOf(ONLY) < 0) return;
  const p = await browser.newPage({ viewport: viewport || DESK, reducedMotion: motion || 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto(url || PAGE + '?seed=5');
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

async function shot(page, name, full) {
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.scrollTo(0, 0); });
  await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full });
}

// Two boxes overlap?
const overlap = (a, b) => a && b && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
async function cardBox(page) {
  const r = await card(page).boundingBox();
  return r && { x: r.x, y: r.y, w: r.width, h: r.height };
}
// Nothing on the bench under the card, everything inside the canvas
async function checkLayout(page) {
  const w = await where(page), c = await cardBox(page);
  const things = (await st(page)).exp === 'spinner' ? [w.spinnerBox] : [w.trayBox, w.dieCell, w.cupCell];
  things.forEach((b) => {
    assert.ok(b.x >= w.canvas.x - 1 && b.y >= w.canvas.y - 1 && b.x + b.w <= w.canvas.x + w.canvas.w + 1 && b.y + b.h <= w.canvas.y + w.canvas.h + 1, 'inside the canvas: ' + JSON.stringify(b));
    assert.ok(!overlap(b, c), 'under the card: ' + JSON.stringify(b) + ' card ' + JSON.stringify(c));
  });
  if (w.trayBox) {
    assert.ok(!overlap(w.trayBox, w.dieCell) && !overlap(w.trayBox, w.cupCell), 'the places are off the tray');
    assert.ok(w.trayBox.w >= 150 && w.trayBox.h >= 120, 'a big tray to drop on: ' + w.trayBox.w + 'x' + w.trayBox.h);
  }
  return w;
}

(async () => {
  const browser = await chromium.launch();

  // ---------- The die, by hand ----------

  await test(browser, 'die by hand: predict, drag and tap the die, drag and tap the cup, all right, the review', DESK, async (p) => {
    assert.strictEqual(await step(p), 'predict');
    assert.strictEqual(await cardTitle(p), 'Predict: what is the probability of throwing a six?');
    await shot(p, 'desk-start');
    await cardAnswer(p, '1/6');
    assert.strictEqual(await step(p), 'trials');
    assert.strictEqual(await cardTitle(p), 'Throw the die: 0 of 30 throws');
    await dieByHand(p);
    let r = await runOf(p);
    assert.deepStrictEqual([r.seq.length, r.byHand], [1, 1]);
    assert.strictEqual(await lastMessage(p), 'res_one');
    assert.ok((await st(p)).bench.dieIn, 'the die lies in the tray');
    // Tap the die in the tray: it is thrown again
    const w = await where(p);
    await tapAt(p, mid(w.dieInTray));
    await settle(p);
    assert.strictEqual((await runOf(p)).seq.length, 2);
    await cupByHand(p);
    r = await runOf(p);
    assert.strictEqual(r.seq.length, 12);
    assert.strictEqual(await lastMessage(p), 'res_cup');
    assert.strictEqual((await st(p)).bench.cup.faces.length, 10);
    const w2 = await where(p);
    await tapAt(p, mid(w2.cupCell));
    await settle(p);
    await tapAt(p, mid(w2.cupCell));
    await settle(p);
    await tapAt(p, mid(w2.dieCell));
    await settle(p);
    assert.strictEqual((await runOf(p)).seq.length, 33);
    // The table: a row each, the tally, frequencies that add up, relative frequencies
    const rows = await p.locator('table.results tbody tr').count();
    assert.strictEqual(rows, 7);
    const total = await p.locator('table.results tr[data-outcome="total"] td').nth(1).textContent();
    assert.strictEqual(total, '33');
    const freqs = await p.locator('table.results tbody tr:not([data-outcome="total"]) td:nth-child(3)').allTextContents();
    assert.strictEqual(freqs.map(Number).reduce((a, b) => a + b, 0), 33);
    assert.ok(!(await p.locator('table.results th').nth(4).isVisible()), 'no probability column yet');
    assert.strictEqual(await step(p), 'enough');
    await shot(p, 'desk-die-results');
    await cardClick(p, 'Answer the questions');
    assert.strictEqual(await step(p), 'q_trend');
    await cardAnswer(p, 'closer');
    assert.strictEqual(await step(p), 'q_expect');
    await cardAnswer(p, '100');
    assert.strictEqual(await step(p), 'done');
    assert.ok(await review(p).isVisible());
    for (const k of ['predict', 'trend', 'expect']) assert.strictEqual(await note(p, k).getAttribute('data-right'), 'true', k);
    assert.ok(await note(p, 'fewFar').count() + await note(p, 'fewClose').count() === 1, 'a note on the few trials');
    assert.ok(/Well done/.test(await review(p).textContent()));
    assert.ok(await p.locator('table.results th').nth(4).isVisible(), 'the probability column in the review');
    assert.strictEqual(await p.locator('table.results tr[data-outcome="6"] td').nth(3).textContent(), '1/6');
    await shot(p, 'desk-die-review');
  });

  await test(browser, 'die by hand: let go off the tray puts it back with no throw; a throw while rolling waits', DESK, async (p) => {
    await cardAnswer(p, '1/6');
    const w = await where(p);
    await dragTo(p, mid(w.dieCell), { x: w.dieCell.cx, y: w.dieCell.y + w.dieCell.h + 10 });
    await dragTo(p, mid(w.cupCell), mid(w.dieCell));
    assert.strictEqual((await runOf(p)).seq.length, 0);
    assert.ok(!(await st(p)).roll);
    // A real (slow) throw, then a second one before it lands
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await tapAt(p, mid(w.cupCell));
    assert.ok(await p.evaluate(() => window.SKUU_SIM._debug.rolling()), 'the dice roll');
    await tapAt(p, mid(w.dieCell));
    assert.strictEqual(await lastMessage(p), 'wait');
    await settle(p);
    assert.strictEqual((await runOf(p)).seq.length, 10, 'only the cup counted');
  });

  await test(browser, 'every bench action and declaration makes a sound', DESK, async (p) => {
    await countSounds(p);
    const w = await where(p);
    let n = await sounds(p);
    const more = async (what) => { const m = await sounds(p); assert.ok(m > n, what + ' made no sound'); n = m; };
    await p.mouse.move(w.dieCell.cx, w.dieCell.cy); await p.mouse.down(); await more('picking up the die');
    await p.mouse.move(w.trayBox.cx, w.trayBox.cy, { steps: 4 }); await p.mouse.up(); await more('throwing the die');
    await settle(p); await more('the die landing');
    await p.mouse.move(w.cupCell.cx, w.cupCell.cy); await p.mouse.down(); await more('picking up the cup');
    await p.mouse.move(w.trayBox.cx, w.trayBox.cy, { steps: 6 }); await more('shaking the cup');
    await p.mouse.up(); await settle(p); await more('tipping the cup');
    await p.mouse.move(w.cupCell.cx, w.cupCell.cy); await p.mouse.down();
    await p.mouse.move(w.cupCell.cx + 4, w.cupCell.y - 30, { steps: 4 }); await p.mouse.up(); await more('putting the cup back');
    await cardAnswer(p, '1/6');
    await trialsByKeys(p, 30);
    n = await sounds(p);
    await card(p).locator('button', { hasText: /class/ }).click(); await more('adding the class results');
    await p.locator('button[data-exp="spinner"]').click(); await more('switching to the spinner');
    const w2 = await where(p);
    await tapAt(p, { x: w2.spin.cx, y: w2.spin.cy + 20 }); await more('flicking the arrow');
  });

  // ---------- Every choice of the die ----------

  const DIE_PATHS = [
    { predict: '1/2', trend: 'exact', expect: '300' },
    { predict: '1/5', trend: 'wilder', expect: '120' },
    { predict: '1/6', trend: 'closer', expect: '100' }
  ];
  for (const a of DIE_PATHS) {
    await test(browser, 'die with the keys: predict ' + a.predict + ', trend ' + a.trend + ', expect ' + a.expect, DESK, async (p) => {
      await whole(p, a);
      const right = { predict: a.predict === '1/6', trend: a.trend === 'closer', expect: a.expect === '100' };
      for (const k of Object.keys(right)) assert.strictEqual(await note(p, k).getAttribute('data-right'), String(right[k]), k);
      const text = await review(p).textContent();
      if (a.predict === '1/2') assert.ok(/not equally likely: “not a six” covers five/.test(text), text);
      if (a.predict === '1/5') assert.ok(/six faces, not five/.test(text));
      if (a.trend === 'exact') assert.ok(/does not have to land on the probability/.test(text));
      if (a.trend === 'wilder') assert.ok(/gets steadier/.test(text));
      if (a.expect !== '100') assert.ok(new RegExp('You chose ' + a.expect + '\\. Expected frequency = number of trials × probability = 600 × 1/6 = 100').test(text), text);
      assert.strictEqual(/Well done/.test(text), a.predict === '1/6');
      // The graph shows the prediction as a dashed line, and the probability after the questions
      const label = await p.locator('#controls canvas').getAttribute('aria-label');
      assert.ok(label.includes('Your prediction, ' + a.predict), label);
      assert.ok(/Probability \(1\/6\)/.test(await p.locator('#controls .group').filter({ hasText: 'Relative frequency of a six' }).textContent()));
    });
  }

  // ---------- The spinner ----------

  await test(browser, 'spinner by hand: tap and flick, predict 1/3 (wrong), add the class, the review explains', DESK, async (p) => {
    await p.locator('button[data-exp="spinner"]').click();
    assert.strictEqual(await cardTitle(p), 'Predict: what is the probability that the arrow stops on red?');
    await cardAnswer(p, '1/3');
    await spinByHand(p);
    await spinByHand(p, true);
    let r = await runOf(p, 'spinner');
    assert.strictEqual(r.seq.length, 2);
    assert.strictEqual(await lastMessage(p), 'res_spin');
    const angle = (await st(p)).bench.angle;
    assert.ok(angle >= 0 && angle < Math.PI * 2);
    // The arrow points into the sector that was counted
    const sector = await p.evaluate((a) => window.SKUU_LAB.spinner.sectorAt([{ size: 180 }, { size: 90 }, { size: 90 }], a), angle);
    assert.strictEqual(sector, r.seq[r.seq.length - 1]);
    await trialsByKeys(p, 30);
    assert.strictEqual(await step(p), 'enough');
    await card(p).getByRole('button', { name: 'Add the class’s 300 spins' }).click();
    r = await runOf(p, 'spinner');
    assert.deepStrictEqual([r.seq.length, r.pooled], [330, 300]);
    assert.ok(!(await card(p).getByRole('button', { name: /class/ }).isVisible()), 'added once');
    await shot(p, 'desk-spinner-pooled');
    await cardClick(p, 'Answer the questions');
    await cardAnswer(p, 'closer');
    await cardAnswer(p, '100');
    assert.strictEqual(await note(p, 'predict').getAttribute('data-right'), 'false');
    const text = await review(p).textContent();
    assert.ok(/three colours, but they are not equally likely/.test(text));
    assert.ok(/180\/360 = 1\/2/.test(text));
    assert.ok(await note(p, 'many').count() === 1 && await note(p, 'pooled').count() === 1);
    assert.strictEqual(await p.locator('table.results tr[data-outcome="red"] td').nth(3).textContent(), '1/2');
    assert.strictEqual(await p.locator('table.results tr[data-outcome="blue"] td').nth(3).textContent(), '1/4');
    const tallyTip = await p.locator('table.results tr[data-outcome="red"] td').first().getAttribute('title');
    assert.ok(/Too many to tally/.test(tallyTip), 'too many to tally: ' + tallyTip);
    assert.ok(!(await p.locator('table.results th').nth(1).isVisible()), 'the tally makes room for the probability in the review');
    await shot(p, 'desk-spinner-review');
  });

  const SPIN_PATHS = [
    { predict: '1/3', trend: 'wilder', expect: '67' },
    { predict: '1/2', trend: 'closer', expect: '100' },
    { predict: '1/4', trend: 'exact', expect: '50' }
  ];
  for (const a of SPIN_PATHS) {
    await test(browser, 'spinner with the keys: predict ' + a.predict + ', trend ' + a.trend + ', expect ' + a.expect, DESK, async (p) => {
      await whole(p, a);
      const right = { predict: a.predict === '1/2', trend: a.trend === 'closer', expect: a.expect === '100' };
      for (const k of Object.keys(right)) assert.strictEqual(await note(p, k).getAttribute('data-right'), String(right[k]), k);
      const text = await review(p).textContent();
      if (a.predict === '1/4') assert.ok(/probability of blue, or of yellow/.test(text));
      if (a.expect !== '100') assert.ok(/200 × 1\/2 = 100/.test(text));
    }, PAGE + '?seed=8&experiment=spinner');
  }

  // ---------- The card's other choices ----------

  await test(browser, 'change my answers, do more throws, try the other experiment: each keeps its own results', DESK, async (p) => {
    await whole(p, { predict: '1/2', trend: 'closer', expect: '100' });
    await cardClick(p, 'Do more throws');
    assert.strictEqual(await step(p), 'enough');
    await key(p, 'cup');
    assert.strictEqual((await runOf(p)).seq.length, 40);
    await cardClick(p, 'Answer the questions');
    assert.strictEqual(await step(p), 'done', 'answers kept');
    await cardClick(p, 'Change my answers');
    assert.strictEqual(await step(p), 'predict');
    const r = await runOf(p);
    assert.deepStrictEqual([r.predict, r.trend, r.expect, r.seq.length], [null, null, null, 40]);
    await whole(p, { predict: '1/6', trend: 'closer', expect: '100' });
    await cardClick(p, 'Try the spinner');
    assert.strictEqual((await st(p)).exp, 'spinner');
    assert.strictEqual(await step(p), 'predict');
    assert.strictEqual(await p.locator('table.results tr[data-outcome="total"] td').nth(1).textContent(), '0');
    await p.locator('button[data-exp="die"]').click();
    assert.strictEqual(await step(p), 'done');
    assert.strictEqual(await p.locator('table.results tr[data-outcome="total"] td').nth(1).textContent(), '40');
  });

  await test(browser, 'throwing before predicting is allowed; the questions wait for a prediction and the trials', DESK, async (p) => {
    await trialsByKeys(p, 30);
    assert.strictEqual(await step(p), 'predict');
    await cardAnswer(p, '1/6');
    assert.strictEqual(await step(p), 'enough');
  });

  await test(browser, 'a teacher\'s ?trials=10: questions after 10 throws, and the review talks about few trials', DESK, async (p) => {
    await cardAnswer(p, '1/6');
    await key(p, 'cup');
    assert.strictEqual(await step(p), 'enough');
    assert.strictEqual(await cardTitle(p), '10 throws done');
    await cardClick(p, 'Answer the questions');
    await cardAnswer(p, 'closer');
    await cardAnswer(p, '100');
    const n = (await note(p, 'fewFar').count()) + (await note(p, 'fewClose').count());
    assert.strictEqual(n, 1);
    assert.ok(/You did 10 trials/.test(await review(p).textContent()));
  }, PAGE + '?seed=2&trials=10');

  await test(browser, 'the same seed gives the same throws', DESK, async (p) => {
    await key(p, 'cup');
    const a = (await runOf(p)).seq;
    await p.reload();
    await p.waitForTimeout(150);
    await key(p, 'cup');
    assert.deepStrictEqual((await runOf(p)).seq, a);
  });

  // ---------- Phone and short screens ----------

  await test(browser, 'phone: the card under the bench; the die and the cup above a big tray; by hand works', PHONE, async (p) => {
    await checkLayout(p);
    const w = await where(p);
    assert.ok(w.dieCell.y + w.dieCell.h <= w.trayBox.y, 'the places above the tray');
    await cardAnswer(p, '1/6');
    await dieByHand(p);
    await cupByHand(p);
    assert.strictEqual((await runOf(p)).seq.length, 11);
    await shot(p, 'phone-die');
    await p.locator('button[data-exp="spinner"]').click();
    await checkLayout(p);
    await cardAnswer(p, '1/2');
    await spinByHand(p);
    assert.strictEqual((await runOf(p, 'spinner')).seq.length, 1);
    await shot(p, 'phone-spinner');
  });

  await test(browser, 'short landscape (900x480): nothing under the card, both experiments', LAND, async (p) => {
    await checkLayout(p);
    await cardAnswer(p, '1/6');
    await cupByHand(p);
    await dieByHand(p);
    await checkLayout(p);
    await shot(p, 'land-die');
    await p.locator('button[data-exp="spinner"]').click();
    await checkLayout(p);
    await cardAnswer(p, '1/2');
    await spinByHand(p);
    await shot(p, 'land-spinner');
  });

  await test(browser, 'desktop with the panel folded: the bench widens and nothing goes under the card', DESK, async (p) => {
    await p.locator('#panel-toggle').click();
    await p.waitForTimeout(100);
    await checkLayout(p);
    await p.locator('#panel-toggle').click();
    await p.waitForTimeout(100);
    await checkLayout(p);
  });

  // ---------- Words ----------

  await test(browser, 'French: every text switches, no missing key or hole', DESK, async (p) => {
    assert.strictEqual(await cardTitle(p), 'Prévoyez : quelle est la probabilité d’obtenir un six ?');
    await whole(p, { predict: '1/2', trend: 'exact', expect: '300' });
    await p.locator('#instructions summary').click();
    const text = await p.evaluate(() => document.body.innerText + ' ' + Array.from(document.querySelectorAll('[title]')).map((e) => e.title).join(' ') + ' ' + document.getElementById('canvas').getAttribute('aria-description') + ' ' + Array.from(document.querySelectorAll('canvas[aria-label]')).map((c) => c.getAttribute('aria-label')).join(' '));
    assert.ok(!/\b[a-z]+_[a-zA-Z_]+\b/.test(text), 'a key shows: ' + (text.match(/\b[a-z]+_[a-zA-Z_]+\b/) || [])[0]);
    assert.ok(!/\{\w+\}/.test(text), 'a hole shows');
    assert.ok(/Bilan/.test(text) && /Effectif/.test(text) && /Fréquence/.test(text) && /équiprobables/.test(text));
    assert.ok(/0,\d\d/.test(await p.locator('table.results').textContent()), 'decimal commas');
    await shot(p, 'desk-french');
  }, PAGE + '?seed=5&lang=fr');

  await test(browser, 'English: no missing key or hole anywhere, the scene and the graph are described', DESK, async (p) => {
    await key(p, 'cup');
    const d = await p.locator('#canvas').getAttribute('aria-description');
    assert.ok(/Ten dice lie in the tray/.test(d) && /10 trials so far/.test(d), d);
    await p.locator('button[data-exp="spinner"]').click();
    await whole(p, { predict: '1/2', trend: 'closer', expect: '100' });
    const g = await p.locator('#controls canvas').getAttribute('aria-label');
    assert.ok(/Relative frequency of red\. After 30 trials/.test(g), g);
    await p.locator('#instructions summary').click();
    const text = await p.evaluate(() => document.body.innerText + ' ' + Array.from(document.querySelectorAll('[title]')).map((e) => e.title).join(' ') + ' ' + document.getElementById('canvas').getAttribute('aria-description'));
    assert.ok(!/\b[a-z]+_[a-zA-Z_]+\b/.test(text), 'a key shows');
    assert.ok(!/\{\w+\}/.test(text), 'a hole shows');
  });

  await test(browser, 'restore defaults: no trials, no answers; ?locked=1 shows the note; ?experiment=spinner starts there', DESK, async (p) => {
    assert.ok(await p.locator('#controls p.hint', { hasText: 'teacher' }).isVisible());
    assert.strictEqual((await st(p)).exp, 'spinner');
    await whole(p, { predict: '1/2', trend: 'closer', expect: '100' });
    await p.locator('#restore').click();
    const s = await st(p);
    assert.ok(s.runs.spinner.seq.length === 0 && s.runs.spinner.predict === null && s.exp === 'spinner');
    assert.strictEqual(await step(p), 'predict');
  }, PAGE + '?locked=1&experiment=spinner');

  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
