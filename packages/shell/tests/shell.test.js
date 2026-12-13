// Browser tests for the shell's side panel and Instructions box, in every sim.
// Build first, then run from the project root:
//   node build.js --all && node packages/shell/tests/shell.test.js
// Needs Playwright (require('playwright')) with Chromium.

const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const SIMS = {
  density: { first: '#controls .group', task: /Drag the object/ },
  titration: { first: 'table.results', task: /Find the concentration of FA 1/ },
  'food-tests': { first: 'table.results', task: /Test each one for starch/ },
  pendulum: { first: 'table.results', task: /Find g/ },
  'rates-of-reaction': { first: 'table.results', task: /Find how the temperature changes the rate/ },
  osmosis: { first: 'table.results', task: /same water potential as potato cells/ },
  'assemble-computer': { first: 'table.results', task: /Build a working computer/ },
  probability: { first: 'table.results', task: /compare with its probability/ }
};
const page = (sim) => 'file://' + path.resolve(__dirname, '../../../dist/' + sim + '.html');
let passed = 0, failed = 0;

async function test(browser, name, viewport, url, fn) {
  const p = await browser.newPage({ viewport });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto(url);
    await p.waitForTimeout(150);
    await fn(p);
    assert.deepStrictEqual(errors, [], 'page errors');
    passed++;
    console.log('ok    ' + name);
  } catch (err) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(err.message).split('\n').slice(0, 4).join('\n      '));
  }
  await p.close();
}

const toggle = (p) => p.locator('#panel-toggle');
const canvasWidth = (p) => p.evaluate(() => document.getElementById('canvas').getBoundingClientRect().width);

(async () => {
  const browser = await chromium.launch();
  const desk = { width: 1280, height: 800 };
  for (const sim of Object.keys(SIMS)) {
    const spec = SIMS[sim];

    await test(browser, sim + ': the instructions are kept, closed at first, below the controls and results', desk, page(sim), async (p) => {
      const box = p.locator('#instructions');
      assert.ok(await box.isVisible(), 'the Instructions box shows');
      assert.strictEqual(await box.evaluate((d) => d.open), false, 'closed at first');
      assert.strictEqual((await box.locator('summary').textContent()).trim(), 'Instructions');
      const body = p.locator('#instructions-body');
      assert.ok((await body.locator('p').count()) >= 1, 'it holds the sim\'s text');
      assert.ok(!(await body.isVisible()), 'its text is hidden at first');
      const y = await p.evaluate((sel) => ({
        first: document.querySelector(sel).getBoundingClientRect().top,
        box: document.getElementById('instructions').getBoundingClientRect().top
      }), spec.first);
      assert.ok(y.first < y.box, 'controls and results first: ' + JSON.stringify(y));
      await box.locator('summary').click();
      assert.ok(await body.isVisible(), 'opened, the text shows');
      assert.ok(spec.task.test(await body.textContent()), 'the task is in it');
      await box.locator('summary').click();
      assert.ok(!(await body.isVisible()), 'and closes again');
    });

    await test(browser, sim + ': the side panel folds away, the bench widens, and it comes back', desk, page(sim), async (p) => {
      assert.strictEqual(await toggle(p).getAttribute('aria-pressed'), 'true');
      assert.ok(await toggle(p).getAttribute('title'), 'it has a tooltip');
      const before = await canvasWidth(p);
      await toggle(p).click();
      await p.waitForTimeout(80);
      assert.ok(!(await p.locator('#panel').isVisible()), 'folded away');
      assert.strictEqual(await toggle(p).getAttribute('aria-pressed'), 'false');
      assert.ok((await canvasWidth(p)) > before + 250, 'the bench takes the width');
      await toggle(p).click();
      await p.waitForTimeout(80);
      assert.ok(await p.locator('#panel').isVisible(), 'back');
      assert.ok(Math.abs((await canvasWidth(p)) - before) < 1, 'the bench back to its size');
    });

    await test(browser, sim + ': ?panel=closed starts with the panel folded away', desk, page(sim) + '?panel=closed', async (p) => {
      assert.ok(!(await p.locator('#panel').isVisible()));
      assert.strictEqual(await toggle(p).getAttribute('aria-pressed'), 'false');
      await toggle(p).click();
      assert.ok(await p.locator('#panel').isVisible());
    });

    await test(browser, sim + ': French: the box and the button are in French', desk, page(sim) + '?lang=fr', async (p) => {
      assert.strictEqual((await p.locator('#instructions summary').textContent()).trim(), 'Consignes');
      assert.strictEqual(await toggle(p).getAttribute('title'), 'Afficher ou masquer le panneau latéral');
    });

    for (const [name, vp] of [['phone 390×844', { width: 390, height: 844 }], ['short landscape 900×480', { width: 900, height: 480 }]]) {
      await test(browser, sim + ' ' + name + ': no sideways scroll; the panel button works', vp, page(sim), async (p) => {
        const w = await p.evaluate(() => document.documentElement.scrollWidth);
        assert.ok(w <= vp.width, 'page width ' + w);
        const b = await toggle(p).boundingBox();
        assert.ok(b.width >= 36 && b.height >= 36, 'big enough to press');
        await toggle(p).click();
        assert.ok(!(await p.locator('#panel').isVisible()));
      });
    }
  }
  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
