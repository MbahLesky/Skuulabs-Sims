// Browser tests for the showcase page: every way to browse it (contents, search, opening
// cards, open all and close all, show boxes) on desktop and phone.
// Build first, then run from the project root:
//   node build.js --showcase && node packages/showcase/tests/browser.test.js
// Needs Playwright (require('playwright')) with Chromium. Set SHOTS=dir to save screenshots.

const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.resolve(__dirname, '../../../dist/showcase.html');
const SHOTS = process.env.SHOTS || '';
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
let passed = 0, failed = 0;

// ---------- Helpers ----------


// What the page is showing right now
async function look(page) {
  return page.evaluate(() => {
    const visible = (n) => !n.closest('[hidden]') && n.offsetParent !== null;
    const cards = Array.from(document.querySelectorAll('.card'));
    return {
      keys: Object.keys(window.SKUU_LAB),
      cards: cards.map((c) => c.id.slice(2)),
      shown: cards.filter(visible).map((c) => c.id.slice(2)),
      open: cards.filter((c) => c.querySelector('details') && c.querySelector('details').open).map((c) => c.id.slice(2)),
      sections: Array.from(document.querySelectorAll('.lib-section')).filter(visible).map((s) => s.id),
      counts: Object.fromEntries(Array.from(document.querySelectorAll('#toc-links a')).map((a) => [a.getAttribute('href').slice(1), a.querySelector('.toc-count').textContent])),
      status: document.getElementById('find-status').textContent,
      noMatch: !document.getElementById('no-match').hidden,
      swatches: Array.from(document.querySelectorAll('.swatch, .value-row')).filter(visible).length
    };
  });
}

// A canvas that was never painted keeps the browser's default 300 x 150 size.
// For one card: how many of its canvases are painted, preview and full set
async function paintedIn(page, key) {
  await page.waitForTimeout(50);             // the details toggle event comes just after the click
  return page.evaluate((key) => {
    const card = document.getElementById('c-' + key);
    const painted = (c) => c.width !== 300 || c.height !== 150;
    const all = Array.from(card.querySelectorAll('.more canvas'));
    return { preview: painted(card.querySelector('.preview canvas')), painted: all.filter(painted).length, total: all.length };
  }, key);
}

// ---------- The runner ----------

async function test(name, viewport, fn) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: viewport || DESKTOP });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto(PAGE);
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

  await test('every component in the library still has a card, in a section named after its category', null, async (page) => {
    const l = await look(page);
    assert.deepStrictEqual(l.cards.slice().sort(), l.keys.slice().sort());
    assert.ok(l.keys.length >= 20, 'only ' + l.keys.length + ' components');
    const misplaced = await page.evaluate(() => Object.keys(window.SKUU_LAB).filter((k) => {
      const c = window.SKUU_LAB[k];
      return document.getElementById('c-' + k).closest('section').id !== 'sec-' + (c.category || 'uncategorised');
    }));
    assert.deepStrictEqual(misplaced, []);
    // Components first, tokens last
    assert.strictEqual(l.sections[0], 'sec-materials');
    assert.strictEqual(l.sections[l.sections.length - 1], 'sec-tokens');
  });

  await test('cards start closed: one preview each, the other boxes not painted yet', null, async (page) => {
    const l = await look(page);
    assert.deepStrictEqual(l.open, []);
    const counts = await page.evaluate(() => {
      const painted = (c) => c.width !== 300 || c.height !== 150;
      return {
        previews: document.querySelectorAll('.preview canvas').length,
        previewsPainted: Array.from(document.querySelectorAll('.preview canvas')).filter(painted).length,
        hiddenPainted: Array.from(document.querySelectorAll('.more canvas')).filter(painted).length,
        drawable: Object.values(window.SKUU_LAB).filter((c) => typeof c.draw === 'function' && (c.specimens || []).length).length
      };
    });
    assert.strictEqual(counts.previews, counts.drawable);
    assert.strictEqual(counts.previewsPainted, counts.previews);
    assert.strictEqual(counts.hiddenPainted, 0);
  });

  await test('opening a card paints every specimen in every box and gives it the whole row; closing folds it again', null, async (page) => {
    await page.click('#c-burette summary');
    let p = await paintedIn(page, 'burette');
    assert.ok(p.total >= 4 && p.painted === p.total, p.painted + ' of ' + p.total);
    const widths = await page.evaluate(() => ({ card: document.getElementById('c-burette').offsetWidth, grid: document.getElementById('c-burette').parentElement.offsetWidth }));
    assert.strictEqual(widths.card, widths.grid);
    assert.ok(!(await page.locator('#c-burette .preview').isVisible()), 'the preview should step aside');
    await page.click('#c-burette summary');
    await page.waitForTimeout(50);
    assert.deepStrictEqual((await look(page)).open, []);
    assert.ok(await page.locator('#c-burette .preview').isVisible());
    assert.ok(!(await page.locator('#c-burette .specimen').first().isVisible()));
  });

  await test('search by name finds the card and hides the rest; counts and status follow', null, async (page) => {
    await page.fill('#find', 'flask');
    const l = await look(page);
    assert.ok(l.shown.includes('conicalFlask'), l.shown.join());
    assert.ok(!l.shown.includes('massBalance'));
    assert.ok(l.shown.length < l.cards.length);
    assert.strictEqual(l.status, l.shown.length + (l.shown.length === 1 ? ' component matches' : ' components match'));
    const inGlassware = await page.$$eval('#sec-glassware .card:not([hidden])', (cs) => cs.length);
    const total = await page.$$eval('#sec-glassware .card', (cs) => cs.length);
    assert.strictEqual(l.counts['sec-glassware'], inGlassware + '/' + total);
    // A section with nothing left disappears, and its link is greyed
    assert.ok(!l.sections.includes('sec-measurement'));
    assert.strictEqual(l.counts['sec-measurement'].split('/')[0], '0');
    assert.ok(await page.locator('a[href="#sec-measurement"].none').count() === 1);
  });

  await test('search by key, by category, and with two words in any order', null, async (page) => {
    await page.fill('#find', 'SKUU_LAB.massBalance');
    assert.deepStrictEqual((await look(page)).shown, ['massBalance']);
    await page.fill('#find', 'measurement');
    const m = await look(page);
    assert.ok(m.shown.length >= 3 && m.sections.includes('sec-measurement'));
    await page.fill('#find', 'cm³ burette');
    const b = await look(page);
    assert.ok(b.shown.includes('burette'), b.shown.join());
    await page.fill('#find', 'BURETTE');
    assert.ok((await look(page)).shown.includes('burette'), 'search ignores capitals');
  });

  await test('search finds tokens too, and the tokens section hides when none match', null, async (page) => {
    await page.fill('#find', 'waterDeep');
    let l = await look(page);
    assert.ok(l.sections.includes('sec-tokens'));
    assert.strictEqual(l.swatches, 1);
    await page.fill('#find', 'burette');
    l = await look(page);
    assert.ok(!l.sections.includes('sec-tokens'));
    // A value that is not a colour (like a font) is found too, with its heading
    await page.fill('#find', 'fontStack');
    l = await look(page);
    assert.strictEqual(l.swatches, 1);
    assert.ok(await page.locator('#token-other').evaluate((n) => !n.previousElementSibling.hidden));
  });

  await test('no match: a message says so; Escape or clearing brings everything back', null, async (page) => {
    await page.fill('#find', 'zzzz');
    let l = await look(page);
    assert.ok(l.noMatch);
    assert.deepStrictEqual(l.shown, []);
    assert.strictEqual(l.status, '0 components match');
    await page.focus('#find');
    await page.keyboard.press('Escape');
    l = await look(page);
    assert.strictEqual(await page.inputValue('#find'), '');
    assert.ok(!l.noMatch);
    assert.strictEqual(l.shown.length, l.cards.length);
    assert.strictEqual(l.status, '');
    await page.fill('#find', 'zzzz');
    await page.fill('#find', '');
    assert.strictEqual((await look(page)).shown.length, l.cards.length);
  });

  await test('Open all and Close all act on the cards the search is showing, and nothing else', null, async (page) => {
    await page.fill('#find', 'glassware');
    const shown = (await look(page)).shown;
    await page.click('#open-all');
    let l = await look(page);
    const drawable = await page.evaluate((keys) => keys.filter((k) => document.querySelector('#c-' + k + ' details')), shown);
    assert.deepStrictEqual(l.open.slice().sort(), drawable.slice().sort());
    assert.ok(!l.open.includes('massBalance'));
    for (const k of drawable) {
      const p = await paintedIn(page, k);
      assert.strictEqual(p.painted, p.total, k);
    }
    await page.fill('#find', '');
    await page.click('#close-all');
    assert.deepStrictEqual((await look(page)).open, []);
    // Open all with no search opens every card
    await page.click('#open-all');
    l = await look(page);
    assert.strictEqual(l.open.length, await page.locator('.card details').count());
  });

  await test('Show boxes repaints the previews and any open card, and leaves closed cards unpainted', null, async (page) => {
    await page.click('#c-beaker summary');
    const before = await page.evaluate(() => [document.querySelector('#c-beaker .preview canvas').toDataURL(), document.querySelector('#c-beaker .more canvas').toDataURL()]);
    await page.check('#show-boxes');
    const after = await page.evaluate(() => [document.querySelector('#c-beaker .preview canvas').toDataURL(), document.querySelector('#c-beaker .more canvas').toDataURL()]);
    assert.notStrictEqual(before[0], after[0], 'preview not repainted');
    assert.notStrictEqual(before[1], after[1], 'open card not repainted');
    assert.strictEqual((await paintedIn(page, 'burette')).painted, 0);
    // A card opened after the change gets the boxes too
    await page.click('#c-burette summary');
    const withBoxes = await page.evaluate(() => document.querySelector('#c-burette .more canvas').toDataURL());
    await page.uncheck('#show-boxes');
    assert.notStrictEqual(withBoxes, await page.evaluate(() => document.querySelector('#c-burette .more canvas').toDataURL()));
  });

  await test('sound buttons still work from a closed card', null, async (page) => {
    const button = page.locator('.sound-demo').first();
    assert.ok(await button.isVisible());
    await button.click();
  });

  // The contents on each screen size: links reach their section, below anything that stays on top
  for (const [name, vp] of [['desktop', DESKTOP], ['phone', PHONE], ['short landscape', { width: 900, height: 480 }]]) {
    await test('contents on ' + name + ': every link lands on its section, nothing spills sideways, targets are large', vp, async (page) => {
      const ids = await page.$$eval('#toc-links a', (as) => as.map((a) => a.getAttribute('href').slice(1)));
      assert.ok(ids.length >= 6);
      for (const id of ids) {
        await page.click('a[href="#' + id + '"]');
        await page.waitForTimeout(80);
        const pos = await page.evaluate((id) => {
          const s = document.getElementById(id).getBoundingClientRect();
          const toc = document.querySelector('.toc').getBoundingClientRect();
          const tocOnTop = getComputedStyle(document.querySelector('.layout')).display === 'block';
          return { top: s.top, below: tocOnTop ? toc.bottom : 0, height: innerHeight, atEnd: Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight };
        }, id);
        assert.ok(pos.top >= pos.below - 2, id + ' hidden under the bar: ' + pos.top + ' < ' + pos.below);
        assert.ok(pos.top < pos.height / 2 || pos.atEnd, id + ' not near the top: ' + pos.top);
      }
      // The contents stay in view after scrolling
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
      const toc = await page.locator('.toc').boundingBox();
      assert.ok(toc.y >= -1 && toc.y < 40, 'contents scrolled away: ' + toc.y);
      assert.ok(await page.locator('#find').isVisible());
      // No sideways scrolling, even with a card open
      await page.click('#c-burette summary');
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(sideways <= 0, 'page is ' + sideways + 'px too wide');
      // Large targets: search, links, the open toggle
      assert.ok((await page.locator('#find').boundingBox()).height >= 44);
      for (const box of await page.$$eval('#toc-links a', (as) => as.map((a) => a.getBoundingClientRect().height))) assert.ok(box >= 40, 'link ' + box);
      assert.ok((await page.locator('#c-beaker summary').boundingBox()).height >= 44);
      if (SHOTS) {
        await page.click('#c-burette summary');
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(SHOTS, name.replace(' ', '-') + '.png') });
      }
    });
  }

  await test('the page is far shorter than when every box was drawn', null, async (page) => {
    const closed = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.click('#open-all');
    const open = await page.evaluate(() => document.documentElement.scrollHeight);
    assert.ok(closed * 4 < open, 'closed ' + closed + ', open ' + open);
  });

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
