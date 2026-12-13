// Browser tests for the Assemble a computer sim: every choice path, done by hand on the bench
// (real pointer drags and taps on the canvas) and with the keyboard controls.
// Build first, then run from the project root:
//   node build.js assemble-computer && node simulations/ict/assemble-computer/tests/browser.test.js
// Needs Playwright (require('playwright')) with Chromium. Set SHOTS=dir to save screenshots,
// ONLY=text to run only the tests whose name has that text.

const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.resolve(__dirname, '../../../../dist/assemble-computer.html');
const SHOTS = process.env.SHOTS || '';
const ONLY = process.env.ONLY || '';
let passed = 0, failed = 0;

const SLOT = { cpu: 'socket', paste: 'socket', cooler: 'socket', ram: 'ram', ssd: 'm2', psu: 'psu', plug: 'power' };

// ---------- Helpers: the bench, by hand ----------

// Where things are on the canvas, in page coordinates
async function where(page) {
  return page.evaluate(() => {
    const r = document.getElementById('canvas').getBoundingClientRect();
    const L = window.SKUU_SIM._debug.layout(r.width, r.height);
    const off = (b) => b && ({ x: b.x + r.left, y: b.y + r.top, w: b.w, h: b.h, cx: b.x + r.left + b.w / 2, cy: b.y + r.top + b.h / 2 });
    const out = { canvas: { x: r.left, y: r.top, w: r.width, h: r.height }, land: L.land };
    ['monitor', 'caseBox', 'mat', 'button', 'clip', 'plugRest'].forEach((k) => { out[k] = off(L[k]); });
    out.cells = {}; Object.keys(L.cells).forEach((k) => { out.cells[k] = off(L.cells[k]); });
    out.areas = {}; Object.keys(L.areas).forEach((k) => { out.areas[k] = off(L.areas[k]); });
    out.zones = L.zones.map((z) => ({ id: z.id, x0: z.x0 + r.left, x1: z.x1 + r.left, y0: z.y0 + r.top, y1: z.y1 + r.top }));
    return out;
  });
}

const st = (page) => page.evaluate(() => window.SKUU_SIM._debug.getState());
const build = async (page) => (await st(page)).build;
const step = async (page) => (await page.evaluate(() => window.SKUU_SIM._debug.step())).step;
const screen = (page) => page.evaluate(() => window.SKUU_SIM._debug.screen());
const card = (page) => page.locator('#step');
const cardTitle = (page) => card(page).locator('.step-title').textContent();
const message = (page) => page.locator('#controls .message').textContent();
const lastMessage = async (page) => { const s = await st(page); return s.message && s.message.key; };
async function cardClick(page, name) {
  try { await card(page).getByRole('button', { name, exact: true }).click({ timeout: 4000 }); } catch (e) {
    throw new Error('no "' + name + '" in the card; step: ' + await step(page));
  }
}

// Press on a point, move to another in steps, let go
async function dragTo(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 8;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
  await page.mouse.up();
}
async function tapAt(page, pt) { await page.mouse.click(pt.x, pt.y); }

// The middle of a drop area (an area of the case, or the mat)
async function areaPoint(page, id) {
  const w = await where(page);
  const z = w.zones.find((q) => q.id === id);
  assert.ok(z, 'no ' + id + ' area');
  return { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 };
}
const cellPoint = async (page, kind) => { const w = await where(page); return { x: w.cells[kind].cx, y: w.cells[kind].cy }; };

// A part from the mat into an area (its own, unless given)
async function fitByHand(page, kind, area) {
  await dragTo(page, await cellPoint(page, kind), await areaPoint(page, area || SLOT[kind]));
}
// A fitted part dragged from its area onto the mat
async function outByHand(page, kind) {
  await dragTo(page, await areaPoint(page, SLOT[kind]), await areaPoint(page, 'mat'));
}
// The loose plug into the power connector
async function plugByHand(page) {
  const w = await where(page);
  await dragTo(page, { x: w.plugRest.cx, y: w.plugRest.cy }, await areaPoint(page, 'power'));
}
async function power(page) { const w = await where(page); await tapAt(page, { x: w.button.cx, y: w.button.cy }); }
// Turn the processor (tap) until it lines up, and the RAM stick round
async function lineUpCpu(page) { while ((await build(page)).turn !== 0) await tapAt(page, await cellPoint(page, 'cpu')); }
async function lineUpRam(page) { if ((await build(page)).ramFlipped) await tapAt(page, await cellPoint(page, 'ram')); }

// The whole build, by hand, done well (opts change parts of it)
async function wholeBuild(page, opts) {
  opts = opts || {};
  if (opts.strap !== false) await tapAt(page, await cellPoint(page, 'strap'));
  await lineUpCpu(page);
  await fitByHand(page, 'cpu');
  if (opts.paste !== false) await fitByHand(page, 'paste');
  await fitByHand(page, 'cooler');
  await lineUpRam(page);
  await fitByHand(page, 'ram');
  if (opts.ssd !== false) await fitByHand(page, 'ssd');
  await fitByHand(page, 'psu');
  await plugByHand(page);
}

// The keyboard controls
async function openKeys(page) {
  const d = page.locator('#controls details.keys');
  if (!(await d.evaluate((e) => e.open))) await d.locator('summary').click();
}
const key = (page, k) => page.locator('button[data-key="' + k + '"]').click();
async function keyBuild(page, opts) {
  opts = opts || {};
  await openKeys(page);
  if (opts.strap !== false) await key(page, 'strap');
  while ((await build(page)).turn !== 0) await key(page, 'cpuTurn');
  if (opts.cpu !== false) await key(page, 'cpuFit');
  if (opts.paste !== false) await key(page, 'pasteFit');
  if (opts.cooler !== false) await key(page, 'coolerFit');
  if ((await build(page)).ramFlipped) await key(page, 'ramTurn');
  if (opts.ram !== false) await key(page, 'ramFit');
  if (opts.ssd !== false) await key(page, 'ssdFit');
  if (opts.psu !== false) await key(page, 'psuFit');
  if (opts.plug !== false) await key(page, 'plugFit');
}

async function answerAll(page, answers) {
  const a = Object.assign({ cpu: 'process', ram: 'working', ssd: 'store', psu: 'power', cooler: 'cool' }, answers || {});
  for (const q of ['cpu', 'ram', 'ssd', 'psu', 'cooler']) await card(page).locator('button[data-answer="' + a[q] + '"]:visible').click();
}
const review = (page) => page.locator('#controls .group').filter({ hasText: 'Review' });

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
const PHONE = { width: 390, height: 844 };
const LAND = { width: 900, height: 480 };

async function shot(page, name, full) {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full });
}

(async () => {
  const browser = await chromium.launch();

  // ---------- Layout ----------

  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [name, vp] of [['desktop 1280×800', DESK], ['phone 390×844', PHONE], ['short landscape 900×480', LAND]]) {
    await test(browser, 'layout ' + name + ': nothing overlaps, nothing is cut off, the card covers no equipment', vp, async (p) => {
      const w = await where(p);
      const things = [['monitor', w.monitor], ['case', w.caseBox], ['mat', w.mat]];
      for (const [k, b] of things) {
        assert.ok(b.x >= w.canvas.x - 1 && b.x + b.w <= w.canvas.x + w.canvas.w + 1 && b.y >= w.canvas.y - 1 && b.y + b.h <= w.canvas.y + w.canvas.h + 1, k + ' is cut off: ' + JSON.stringify(b));
      }
      for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) {
        assert.ok(!overlap(things[i][1], things[j][1]), things[i][0] + ' overlaps ' + things[j][0]);
      }
      assert.ok(w.monitor.w >= 100, 'monitor only ' + w.monitor.w + 'px wide');
      assert.ok(w.caseBox.w >= 150, 'case only ' + w.caseBox.w + 'px wide');
      const c = await card(p).boundingBox();
      const pos = await card(p).evaluate((e) => getComputedStyle(e).position);
      if (pos === 'absolute') for (const [k, b] of things) assert.ok(!overlap(c, b), 'the card covers ' + k);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(sw <= vp.width, 'no sideways scroll: ' + sw);
      await shot(p, 'layout-' + vp.width + 'x' + vp.height, vp !== DESK);
    });

    await test(browser, 'layout ' + name + ': the drop areas are large, aligned in a grid that fills the case, and the mat is one', vp, async (p) => {
      const w = await where(p);
      for (const z of w.zones) {
        assert.ok(z.x1 - z.x0 >= 44, z.id + ' only ' + (z.x1 - z.x0) + 'px wide');
        assert.ok(z.y1 - z.y0 >= 60, z.id + ' only ' + (z.y1 - z.y0) + 'px tall');
      }
      const z = Object.fromEntries(w.zones.map((q) => [q.id, q]));
      const near = (a, b) => Math.abs(a - b) < 0.6;
      // The top row: power | ram | socket, the same height, meeting with no gap
      assert.ok(near(z.power.x1, z.ram.x0) && near(z.ram.x1, z.socket.x0), 'top row meets');
      assert.ok(near(z.power.y0, z.ram.y0) && near(z.ram.y0, z.socket.y0) && near(z.power.y1, z.socket.y1), 'top row aligned');
      // Then the M.2 band and the bay, full width, stacked with no gap
      assert.ok(near(z.socket.y1, z.m2.y0) && near(z.m2.y1, z.psu.y0), 'bands stack');
      for (const id of ['m2', 'psu']) assert.ok(near(z[id].x0, z.power.x0) && near(z[id].x1, z.socket.x1), id + ' spans the case');
      // The case's areas cover the case exactly
      assert.ok(near(z.power.x0, w.caseBox.x) && near(z.socket.x1, w.caseBox.x + w.caseBox.w) && near(z.power.y0, w.caseBox.y) && near(z.psu.y1, w.caseBox.y + w.caseBox.h), 'the grid is the case');
      // The mat is apart from the case
      for (const id of ['power', 'ram', 'socket', 'm2', 'psu']) {
        const a = z[id], m = z.mat;
        assert.ok(a.x1 <= m.x0 || m.x1 <= a.x0 || a.y1 <= m.y0 || m.y1 <= a.y0, id + ' overlaps the mat');
      }
      // Each loose part is a big place to press
      for (const k of Object.keys(w.cells)) assert.ok(w.cells[k].w >= 44 && w.cells[k].h >= 44, k + ' place too small: ' + JSON.stringify(w.cells[k]));
    });
  }

  // ---------- The whole build, by hand ----------

  await test(browser, 'by hand: the whole build as the card says, done well: it works, all answers right, all good', DESK, async (p) => {
    assert.strictEqual(await step(p), 'fit_cpu');
    assert.strictEqual(await cardTitle(p), 'Fit the processor (CPU)');
    await tapAt(p, await cellPoint(p, 'strap'));
    let b = await build(p);
    assert.ok(b.strap, 'strap on');
    assert.strictEqual(await lastMessage(p), 'strapOn');
    assert.strictEqual(b.turn, 2, 'the processor starts turned half round');
    await lineUpCpu(p);
    assert.strictEqual(await lastMessage(p), 'cpuLinedUp');
    await fitByHand(p, 'cpu');
    assert.ok((await build(p)).cpu, 'cpu in');
    assert.strictEqual(await step(p), 'fit_cooler');
    await fitByHand(p, 'paste');
    assert.strictEqual((await build(p)).paste, 1, 'a dot of paste');
    assert.strictEqual(await step(p), 'fit_cooler', 'the card never mentions the paste');
    await fitByHand(p, 'cooler');
    assert.strictEqual(await step(p), 'fit_ram');
    await lineUpRam(p);
    await fitByHand(p, 'ram');
    assert.deepStrictEqual((await build(p)).ram, [true, false]);
    assert.strictEqual(await step(p), 'fit_ssd');
    await fitByHand(p, 'ssd');
    assert.strictEqual(await step(p), 'fit_psu');
    await fitByHand(p, 'psu');
    assert.strictEqual(await step(p), 'fit_plug');
    await plugByHand(p);
    assert.ok((await build(p)).plug, 'plugged in');
    assert.strictEqual(await step(p), 'test');
    await shot(p, 'desk-built');
    await power(p);
    let s = await st(p);
    assert.deepStrictEqual(s.tests, ['ok']);
    assert.ok(s.build.on);
    assert.strictEqual(await lastMessage(p), 'result_ok');
    assert.ok(/8 GB of RAM/.test(await message(p)));
    assert.strictEqual((await screen(p)).screen, 'bios', 'the start-up screen first');
    await p.waitForTimeout(1700);
    assert.strictEqual((await screen(p)).screen, 'desktop', 'then the desktop');
    assert.strictEqual(await step(p), 'tested');
    assert.ok(/Worked/.test(await p.locator('#controls .tests li').textContent()));
    await shot(p, 'desk-working');
    await cardClick(p, 'Answer the questions');
    assert.strictEqual(await step(p), 'q_cpu');
    await answerAll(p);
    assert.strictEqual(await step(p), 'done');
    const r = await review(p).textContent();
    assert.ok(/You wore the strap, used paste/.test(r), r);
    assert.ok(/Well done/.test(r));
    assert.strictEqual((await r.match(/Right:/g)).length, 5);
    assert.strictEqual(await p.locator('tr.row-ok').count(), 5);
    assert.strictEqual(await p.locator('tr[data-part="ram"] td').nth(1).textContent(), 'Holds the programs and data in use');
    await review(p).scrollIntoViewIfNeeded();
    await shot(p, 'desk-review');
  });

  await test(browser, 'phone by hand: the whole build with a finger-sized bench, and it works', PHONE, async (p) => {
    await wholeBuild(p);
    const b = await build(p);
    assert.ok(b.cpu && b.paste && b.cooler && b.ram[0] && b.ssd && b.psu && b.plug && b.strap, JSON.stringify(b));
    await power(p);
    await p.waitForTimeout(1700);
    assert.strictEqual((await screen(p)).screen, 'desktop');
    await shot(p, 'phone-working', true);
  });

  await test(browser, 'short landscape by hand: the whole build, and it works', LAND, async (p) => {
    await wholeBuild(p);
    await power(p);
    assert.deepStrictEqual((await st(p)).tests, ['ok']);
    await shot(p, 'land-working');
  });

  // ---------- Refused, with the reason ----------

  await test(browser, 'refused: the processor turned wrong, a part in the wrong area, RAM the wrong way round', DESK, async (p) => {
    await fitByHand(p, 'cpu');
    assert.ok(!(await build(p)).cpu);
    assert.strictEqual(await lastMessage(p), 'cpuTurn');
    assert.ok(/gold triangle/.test(await message(p)));
    await lineUpCpu(p);
    await fitByHand(p, 'cpu', 'ram');
    assert.strictEqual(await lastMessage(p), 'wrong_cpu');
    await fitByHand(p, 'ram', 'socket');
    assert.strictEqual(await lastMessage(p), 'wrong_ram');
    await fitByHand(p, 'ssd', 'psu');
    assert.strictEqual(await lastMessage(p), 'wrong_ssd');
    await fitByHand(p, 'psu', 'm2');
    assert.strictEqual(await lastMessage(p), 'wrong_psu');
    await fitByHand(p, 'ram');
    assert.strictEqual(await lastMessage(p), 'ramNotch');
    assert.ok(!(await build(p)).ram[0]);
    await shot(p, 'desk-refused');
    // Dropped on the mat or nowhere: back in its place
    await dragTo(p, await cellPoint(p, 'ssd'), await cellPoint(p, 'paste'));
    assert.ok(!(await build(p)).ssd);
  });

  await test(browser, 'refused: cooler or paste with no processor, paste on the cooler, twice, the processor under the cooler', DESK, async (p) => {
    await fitByHand(p, 'cooler');
    assert.strictEqual(await lastMessage(p), 'coolerNoCpu');
    await fitByHand(p, 'paste');
    assert.strictEqual(await lastMessage(p), 'pasteNoCpu');
    await lineUpCpu(p);
    await fitByHand(p, 'cpu');
    await fitByHand(p, 'paste');
    await fitByHand(p, 'paste');
    assert.strictEqual(await lastMessage(p), 'pasteAgain');
    await fitByHand(p, 'cooler');
    await fitByHand(p, 'paste');
    assert.strictEqual(await lastMessage(p), 'pasteCooler');
    // Dragging from the socket takes the cooler (on top) first; the processor cannot come out under it
    await openKeys(p);
    await key(p, 'cpuOut');
    assert.strictEqual(await lastMessage(p), 'cpuUnderCooler');
    assert.ok((await build(p)).cpu);
    await tapAt(p, await cellPoint(p, 'cpu')).catch(() => {});
  });

  await test(browser, 'refused: the plug with no power supply; the power supply out while plugged in; both RAM slots full', DESK, async (p) => {
    await openKeys(p);
    await key(p, 'plugFit');
    assert.strictEqual(await lastMessage(p), 'plugNoPsu');
    await fitByHand(p, 'psu');
    await plugByHand(p);
    await outByHand(p, 'psu').catch(() => {});
    await key(p, 'psuOut');
    assert.strictEqual(await lastMessage(p), 'psuPlugged');
    assert.ok((await build(p)).psu);
    // The plug dragged anywhere but the connector: refused while loose, unplugged while in
    const w = await where(p);
    await dragTo(p, await areaPoint(p, 'power'), await areaPoint(p, 'm2'));
    assert.ok(!(await build(p)).plug, 'dragged out: unplugged');
    await dragTo(p, { x: w.plugRest.cx, y: w.plugRest.cy }, await areaPoint(p, 'socket'));
    assert.strictEqual(await lastMessage(p), 'wrong_plug');
    await lineUpRam(p);
    await fitByHand(p, 'ram');
    await fitByHand(p, 'ram');
    assert.deepStrictEqual((await build(p)).ram, [true, true], 'two sticks');
    assert.strictEqual(await p.locator('tr[data-part="ram"] td').first().textContent(), 'Yes (2)');
    await key(p, 'ramFit');
    assert.strictEqual(await lastMessage(p), 'ramFull');
  });

  // ---------- Taps and taking parts out ----------

  await test(browser, 'taps: paste and other parts say how; a fitted part says how to take it out; the strap clip takes it off', DESK, async (p) => {
    await tapAt(p, await cellPoint(p, 'paste'));
    assert.strictEqual(await lastMessage(p), 'pasteHow');
    await tapAt(p, await cellPoint(p, 'psu'));
    assert.strictEqual(await lastMessage(p), 'dragHow');
    await fitByHand(p, 'psu');
    await tapAt(p, await areaPoint(p, 'psu'));
    assert.strictEqual(await lastMessage(p), 'takeOutHow');
    await tapAt(p, await cellPoint(p, 'strap'));
    assert.ok((await build(p)).strap);
    const w = await where(p);
    await tapAt(p, { x: w.clip.cx, y: w.clip.cy });
    assert.ok(!(await build(p)).strap, 'tapped off');
    assert.strictEqual(await lastMessage(p), 'strapOff');
    // The strap dragged onto the case puts it on too
    await fitByHand(p, 'strap', 'm2');
    assert.ok((await build(p)).strap, 'dragged on');
  });

  await test(browser, 'taking out: by hand back onto the mat; the cooler leaves its paste spread; the processor takes it off', DESK, async (p) => {
    await lineUpCpu(p);
    await fitByHand(p, 'cpu');
    await fitByHand(p, 'paste');
    await fitByHand(p, 'cooler');
    await outByHand(p, 'cooler');
    let b = await build(p);
    assert.ok(!b.cooler && b.paste === 2, 'spread paste left');
    await outByHand(p, 'cpu');
    b = await build(p);
    assert.ok(!b.cpu && b.paste === 0, 'cpu out, paste gone with it');
    for (const k of ['ssd', 'psu']) { await fitByHand(p, k); await outByHand(p, k); assert.ok(!(await build(p))[k], k + ' out'); }
    await lineUpRam(p);
    await fitByHand(p, 'ram');
    await outByHand(p, 'ram');
    assert.deepStrictEqual((await build(p)).ram, [false, false]);
    // A fitted part dragged to the wrong area stays where it is
    await fitByHand(p, 'ssd');
    await dragTo(p, await areaPoint(p, 'm2'), await areaPoint(p, 'socket'));
    assert.strictEqual(await lastMessage(p), 'wrong_ssd');
    assert.ok((await build(p)).ssd);
  });

  // ---------- Every power-on result ----------

  const results = [
    ['no power supply: nothing happens', { psu: false, plug: false }, 'noPsu', 'off'],
    ['power supply not connected: nothing happens', { plug: false }, 'noPlug', 'off'],
    ['no processor: fans but no picture', { cpu: false, paste: false, cooler: false }, 'noCpu', 'nosignal'],
    ['no memory: long beeps, no picture', { ram: false }, 'noRam', 'nosignal'],
    ['no storage: no boot device', { ssd: false }, 'noBoot', 'bios']
  ];
  for (const [name, opts, result, scr] of results) {
    await test(browser, 'switch on, ' + name, DESK, async (p) => {
      await keyBuild(p, opts);
      await key(p, 'power');
      const s = await st(p);
      assert.deepStrictEqual(s.tests, [result]);
      assert.strictEqual(await lastMessage(p), 'result_' + result);
      assert.strictEqual((await screen(p)).screen, scr);
      assert.strictEqual(s.build.on, scr !== 'off');
      if (result === 'noBoot') assert.ok(/No boot device/.test(JSON.stringify(await screen(p))));
      if (s.build.on) { await key(p, 'power'); assert.ok(!(await build(p)).on, 'switched off again'); assert.strictEqual(await lastMessage(p), 'switchedOff'); }
      await shot(p, 'result-' + result);
    });
  }

  await test(browser, 'switch on, no cooler: it starts, overheats and switches itself off', DESK, async (p) => {
    await keyBuild(p, { paste: false, cooler: false });
    await key(p, 'power');
    assert.strictEqual(await lastMessage(p), 'starting');
    assert.ok((await build(p)).on);
    await p.waitForTimeout(1500);
    await shot(p, 'result-noCooler');
    await p.waitForTimeout(1500);
    assert.ok(!(await build(p)).on, 'switched itself off');
    assert.strictEqual(await lastMessage(p), 'result_noCooler');
    assert.strictEqual(await step(p), 'fit_cooler', 'the procedure goes on: fit the cooler');
  });

  await test(browser, 'switch on, no paste: it gets hotter and switches off; the card offers a fix or the questions', DESK, async (p) => {
    await keyBuild(p, { paste: false });
    await key(p, 'power');
    await p.waitForTimeout(3000);
    const sc = await screen(p);
    assert.strictEqual(sc.screen, 'bios');
    assert.ok(sc.lines.some((l) => l.warn && /CPU temperature: 9\d/.test(l.text)), JSON.stringify(sc));
    await shot(p, 'result-noPaste');
    await p.waitForTimeout(1500);
    assert.ok(!(await build(p)).on);
    assert.strictEqual(await lastMessage(p), 'result_noPaste');
    assert.strictEqual(await step(p), 'fix');
    assert.ok(/did not start properly/.test(await cardTitle(p)));
    // Fixed: cooler off, paste on, cooler back, switched on again: it works
    await key(p, 'coolerOut');
    assert.strictEqual(await step(p), 'fit_cooler');
    await key(p, 'pasteFit');
    await key(p, 'coolerFit');
    assert.strictEqual(await step(p), 'test');
    await key(p, 'power');
    assert.deepStrictEqual((await st(p)).tests, ['noPaste', 'ok']);
    await cardClick(p, 'Answer the questions');
    await answerAll(p);
    const r = await review(p).textContent();
    assert.ok(/but you put paste on and fitted it again/.test(r), r);
    assert.ok(/Well done/.test(r), 'fixed: still well done');
  });

  // ---------- Technique, reviewed after (never during) ----------

  await test(browser, 'no strap, no paste, and left like that: the review explains each, the build can be changed after', DESK, async (p) => {
    await wholeBuild(p, { strap: false, paste: false });
    assert.strictEqual((await st(p)).message, null, 'nothing said during the build');
    await power(p);
    await p.waitForTimeout(4500);
    await cardClick(p, 'Answer the questions');
    await answerAll(p);
    const r = await review(p).textContent();
    assert.ok(/You fitted the Processor \(CPU\), CPU cooler, Memory \(RAM\), Solid-state drive \(SSD\), Power supply \(PSU\), power cable without the antistatic wrist strap/.test(r), r);
    assert.ok(/The cooler went on with no thermal paste/.test(r));
    assert.ok(/The computer does not work yet: with no thermal paste/.test(r));
    assert.ok(/go back to the build/.test(r), 'changing it is offered');
    assert.ok(!/Well done/.test(r));
    await review(p).scrollIntoViewIfNeeded();
    await shot(p, 'desk-review-mistakes');
    // Offered, never forced: back to the build, fix, test, the answers are kept
    await cardClick(p, 'Back to the build');
    assert.strictEqual(await step(p), 'fix');
    await outByHand(p, 'cooler');
    await fitByHand(p, 'paste');
    await fitByHand(p, 'cooler');
    await power(p);
    await cardClick(p, 'Answer the questions');
    assert.strictEqual(await step(p), 'done', 'answers kept');
    const r2 = await review(p).textContent();
    assert.ok(/but you put paste on and fitted it again/.test(r2));
    assert.ok(/without the antistatic wrist strap/.test(r2), 'the strap note stays');
  });

  await test(browser, 'a part changed with the power on: it switches off, and the review says why not to', DESK, async (p) => {
    await keyBuild(p, { ssd: false });
    await key(p, 'power');
    assert.ok((await build(p)).on);
    await fitByHand(p, 'ssd');
    assert.ok(!(await build(p)).on, 'switched off');
    assert.strictEqual(await lastMessage(p), 'cutOff');
    await key(p, 'power');
    await cardClick(p, 'Answer the questions');
    await answerAll(p);
    const r = await review(p).textContent();
    assert.ok(/You changed the Solid-state drive \(SSD\) while the computer was switched on/.test(r), r);
  });

  await test(browser, 'changed after the last test (in the review): it says it was not tested again', DESK, async (p) => {
    await keyBuild(p);
    await key(p, 'power');
    await key(p, 'power');
    await cardClick(p, 'Answer the questions');
    await answerAll(p);
    await key(p, 'coolerOut');
    await key(p, 'coolerFit');
    const r = await review(p).textContent();
    assert.ok(/did not switch on again/.test(r), r);
  });

  await test(browser, 'wrong answers: marked, with the reason; the table shows them; the answers can be changed', DESK, async (p) => {
    await keyBuild(p);
    await key(p, 'power');
    await cardClick(p, 'Answer the questions');
    await answerAll(p, { cpu: 'working', ram: 'store', ssd: 'power', psu: 'connect', cooler: 'store' });
    const r = await review(p).textContent();
    assert.strictEqual(r.match(/Not quite:/g).length, 5, r);
    assert.ok(/That is not the job of the Memory \(RAM\) \(Keeps files with the power off\)/.test(r));
    assert.ok(/volatile/.test(r));
    assert.strictEqual(await p.locator('tr.row-bad').count(), 5);
    assert.ok(!/Well done/.test(r));
    await cardClick(p, 'Change my answers');
    assert.strictEqual(await step(p), 'q_cpu');
    await answerAll(p);
    assert.strictEqual(await p.locator('tr.row-ok').count(), 5);
  });

  // ---------- The keyboard alone ----------

  await test(browser, 'keyboard alone: the whole build and the questions with the buttons', DESK, async (p) => {
    await keyBuild(p);
    const b = await build(p);
    assert.ok(b.strap && b.cpu && b.paste && b.cooler && b.ram[0] && b.ssd && b.psu && b.plug);
    await key(p, 'power');
    await card(p).getByRole('button', { name: 'Answer the questions' }).focus();
    await p.keyboard.press('Enter');
    assert.strictEqual(await step(p), 'q_cpu');
    assert.ok(await p.evaluate(() => document.getElementById('step').contains(document.activeElement)), 'the focus moves to the next step');
    await answerAll(p);
    assert.ok(/Well done/.test(await review(p).textContent()));
    // Every visible button has words and a tooltip
    const bad = await p.evaluate(() => Array.from(document.querySelectorAll('#controls button, #step button')).filter((b) => b.offsetParent && (!b.textContent.trim() || !b.title)).length);
    assert.strictEqual(bad, 0);
    // The strap button changes its words
    assert.strictEqual(await p.locator('button[data-key="strap"]').textContent(), 'Take off the strap');
    await key(p, 'strap');
    assert.strictEqual(await p.locator('button[data-key="strap"]').textContent(), 'Put on the strap');
  });

  // ---------- Sounds ----------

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
    await p.waitForTimeout(ms || 400);
    return p.evaluate(() => window.__heard.slice());
  };
  await test(browser, 'sounds: every action on the bench is heard; none with sound off', DESK, async (p) => {
    await listen(p);
    let h = await heard(p, async () => tapAt(p, await cellPoint(p, 'strap')));
    assert.ok(h.some((x) => x.startsWith('burst')), 'strap clip: ' + h);
    h = await heard(p, () => lineUpCpu(p));
    assert.ok(h.length >= 2, 'turning the processor: ' + h);
    h = await heard(p, () => fitByHand(p, 'cpu'));
    assert.ok(h.includes('tone:triangle'), 'the processor seats: ' + h);
    h = await heard(p, () => fitByHand(p, 'paste'));
    assert.ok(h.filter((x) => x.startsWith('burst')).length >= 2, 'picked up and squeezed: ' + h);
    h = await heard(p, () => fitByHand(p, 'cooler'));
    assert.ok(h.filter((x) => x.startsWith('burst')).length >= 3, 'screws: ' + h);
    h = await heard(p, () => fitByHand(p, 'ram'));
    assert.ok(h.length >= 2, 'refused, with a sound: ' + h);
    await lineUpRam(p);
    h = await heard(p, () => fitByHand(p, 'ram'));
    assert.ok(h.includes('tone:square'), 'the RAM clicks in: ' + h);
    h = await heard(p, () => fitByHand(p, 'ssd'));
    assert.ok(h.includes('tone:square') && h.filter((x) => x.startsWith('burst')).length >= 3, 'the SSD clicks and is screwed: ' + h);
    await fitByHand(p, 'psu');
    h = await heard(p, () => plugByHand(p));
    assert.ok(h.includes('tone:triangle'), 'the plug pushed home: ' + h);
    h = await heard(p, () => power(p), 1000);
    assert.ok(h.includes('loop:pcFan') && h.includes('tone:square'), 'the button, the fans and the beep: ' + h);
    h = await heard(p, () => power(p));
    assert.ok(h.some((x) => x.startsWith('burst')), 'off: the button: ' + h);
    h = await heard(p, () => outByHand(p, 'ssd'));
    assert.ok(h.length >= 2, 'taken out: ' + h);
    // Sound off (the header button): nothing plays
    await p.locator('#sound').click();
    h = await heard(p, () => fitByHand(p, 'ssd'));
    assert.deepStrictEqual(h, [], 'heard with sound off');
    await p.locator('#sound').click();
  });

  await test(browser, 'sounds: the keyboard buttons make the same sounds; no memory gives long beeps', DESK, async (p) => {
    await listen(p);
    await openKeys(p);
    let h = await heard(p, () => key(p, 'psuFit'));
    assert.ok(h.filter((x) => x.startsWith('burst')).length >= 3, 'screws: ' + h);
    await keyBuild(p, { ram: false, psu: false });
    h = await heard(p, () => key(p, 'power'), 2700);
    assert.ok(h.filter((x) => x === 'tone:square').length >= 4, 'button and three long beeps: ' + h);
  });

  // ---------- Words, settings, restart ----------

  await test(browser, 'French: everything switches, no missing key or hole shows', DESK, async (p) => {
    await p.locator('button[data-lang="fr"]').click();
    assert.strictEqual(await cardTitle(p), 'Montez le processeur (CPU)');
    await keyBuild(p, { paste: false });
    await key(p, 'power');
    await p.waitForTimeout(4500);
    await cardClick(p, 'Répondre aux questions');
    await answerAll(p, { ram: 'store' });
    await p.locator('#instructions summary').click();
    const text = await p.evaluate(() => document.body.innerText + ' ' + Array.from(document.querySelectorAll('[title]')).map((e) => e.title).join(' ') + ' ' + document.getElementById('canvas').getAttribute('aria-description'));
    assert.ok(!/\b[a-z]+_[a-zA-Z_]+\b/.test(text), 'a key shows: ' + (text.match(/\b[a-z]+_[a-zA-Z_]+\b/) || [])[0]);
    assert.ok(!/\{\w+\}/.test(text), 'a hole shows');
    assert.ok(/Bilan/.test(text) && /bracelet antistatique/.test(text) && /pâte thermique/.test(text));
    await shot(p, 'desk-french');
  }, PAGE + '?lang=fr');

  await test(browser, 'English: no missing key or hole shows anywhere, the scene is described', DESK, async (p) => {
    await keyBuild(p);
    await key(p, 'power');
    const d = await p.locator('#canvas').getAttribute('aria-description');
    assert.ok(/The computer is on/.test(d) && /In the case: Processor \(CPU\)/.test(d), d);
    await cardClick(p, 'Answer the questions');
    await answerAll(p);
    await p.locator('#instructions summary').click();
    const text = await p.evaluate(() => document.body.innerText + ' ' + Array.from(document.querySelectorAll('[title]')).map((e) => e.title).join(' '));
    assert.ok(!/\b[a-z]+_[a-zA-Z_]+\b/.test(text), 'a key shows');
    assert.ok(!/\{\w+\}/.test(text), 'a hole shows');
  });

  await test(browser, 'restore defaults: everything back on the mat, no tests, no answers; ?locked=1 shows the note', DESK, async (p) => {
    assert.ok(await p.locator('#controls p.hint', { hasText: 'teacher' }).isVisible());
    await keyBuild(p);
    await key(p, 'power');
    await p.locator('#restore').click();
    const s = await st(p);
    assert.ok(!s.build.cpu && !s.build.on && !s.build.strap && s.tests.length === 0 && s.phase === 'build');
    assert.strictEqual(await step(p), 'fit_cpu');
  }, PAGE + '?locked=1');

  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
