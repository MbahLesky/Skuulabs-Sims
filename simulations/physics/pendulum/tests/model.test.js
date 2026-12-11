// Tests for the Simple pendulum model. Run from the project root with:
//   node simulations/physics/pendulum/tests/model.test.js
// No dependencies: it only uses Node's built-in assert.

const assert = require('assert');
const model = require('../model.js');
const L = model.LIMITS;

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok    ' + name);
  } catch (err) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + err.message);
  }
}

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, (what || '') + ' ' + a + ' is not within ' + tol + ' of ' + b);

// A row timed properly: n oscillations of a pendulum of true length lTrue, let go from angle
function row(lTyped, n, lTrue, angle, opts) {
  opts = opts || {};
  const T = model.period(lTrue, angle || 0.1);
  const timings = opts.timings || 1;
  const times = [], periods = [];
  for (let i = 0; i < timings; i++) { times.push((opts.realCount || n) * T + (opts.error || 0)); periods.push(T); }
  return { l: lTyped, n: n, lTrue: lTrue, angle: angle || 0.1, times: times, periods: periods };
}

// ---------- The period ----------

check('a 1 m pendulum has a period of about 2.006 s', () => {
  near(model.period(100, 0), 2 * Math.PI * Math.sqrt(1 / 9.81), 1e-9);
  near(model.period(100, 0), 2.006, 0.001);
});

check('the period grows as √l: four times the length, twice the period', () => {
  near(model.period(80, 0) / model.period(20, 0), 2, 1e-9);
});

check('a big swing is a little slower: 30° adds about 1.7 %', () => {
  const r = model.period(50, 30 * Math.PI / 180) / model.period(50, 0);
  near(r, 1.0174, 0.0005);
  assert.ok(model.period(50, 0.05) / model.period(50, 0) < 1.0002, 'a small swing hardly changes it');
});

check('the swing starts at the angle it was let go from and dies away slowly', () => {
  const T = model.period(50, 0.2);
  near(model.angleAt(0, 0.2, T), 0.2, 1e-12);
  near(model.angleAt(T / 2, 0.2, T), -0.2, 0.002);
  assert.ok(Math.abs(model.angleAt(60 * T, 0.2, T)) < 0.2 * 0.8, 'smaller after a minute');
});

// ---------- Checking the length ----------

check('a length read to the centre of the bob is right', () => {
  assert.strictEqual(model.checkLength(50.0, 50.0), 'ok');
  assert.strictEqual(model.checkLength(50.2, 50.0), 'ok');
});

check('a length read to the top or the bottom of the bob is spotted', () => {
  assert.strictEqual(model.checkLength(49.0, 50.0), 'top');
  assert.strictEqual(model.checkLength(51.0, 50.0), 'bottom');
});

check('any other length is a misreading, and no length is none', () => {
  assert.strictEqual(model.checkLength(45, 50), 'misread');
  assert.strictEqual(model.checkLength(null, 50), 'none');
});

// ---------- Typed numbers ----------

check('numbers can be typed with a point or a comma', () => {
  assert.strictEqual(model.parseNumber('50.3'), 50.3);
  assert.strictEqual(model.parseNumber('50,3'), 50.3);
  assert.strictEqual(model.parseNumber(' 40 '), 40);
  assert.strictEqual(model.parseNumber('abc'), null);
  assert.strictEqual(model.parseNumber(''), null);
  assert.strictEqual(model.parseNumber('-3'), null);
});

check('a count must be a whole number, at least 1', () => {
  assert.strictEqual(model.parseCount('20'), 20);
  assert.strictEqual(model.parseCount('20.5'), null);
  assert.strictEqual(model.parseCount('0'), null);
});

// ---------- The mistakes in a row ----------

check('path: a row done properly has no mistakes', () => {
  assert.deepStrictEqual(model.rowMistakes(row(50, 20, 50)), []);
});

check('path: the length to the top of the bob is the lengthTop mistake', () => {
  assert.deepStrictEqual(model.rowMistakes(row(49, 20, 50)), ['lengthTop']);
});

check('path: the length to the bottom of the bob is the lengthBottom mistake', () => {
  assert.deepStrictEqual(model.rowMistakes(row(51, 20, 50)), ['lengthBottom']);
});

check('path: a length far from the true one is a misreading', () => {
  assert.deepStrictEqual(model.rowMistakes(row(44, 20, 50)), ['lengthMisread']);
});

check('path: counting 21 for 20 oscillations is a miscount', () => {
  assert.deepStrictEqual(model.rowMistakes(row(50, 21, 50, 0.1, { realCount: 20 })), ['miscount']);
});

check('a reaction-time error of 0.2 s is not a miscount', () => {
  assert.deepStrictEqual(model.rowMistakes(row(50, 20, 50, 0.1, { error: 0.2 })), []);
});

check('path: timing only 5 oscillations is the fewSwings mistake', () => {
  assert.deepStrictEqual(model.rowMistakes(row(50, 5, 50)), ['fewSwings']);
});

check('path: letting go from 25° is the bigAngle mistake', () => {
  assert.deepStrictEqual(model.rowMistakes(row(50, 20, 50, 25 * Math.PI / 180)), ['bigAngle']);
});

check('path: a second timing that was miscounted makes the row a miscount', () => {
  const r = row(50, 20, 50, 0.1, { timings: 2 });
  r.times[1] = 19 * r.periods[1];
  assert.deepStrictEqual(model.rowMistakes(r), ['miscount']);
});

// ---------- The table and the graph ----------

check('the period of a row is its mean time over n', () => {
  const r = { l: 50, n: 20, lTrue: 50, angle: 0.1, times: [28.0, 28.4], periods: [1.42, 1.42] };
  near(model.meanTime(r), 28.2, 1e-9);
  near(model.rowPeriod(r), 1.41, 1e-9);
});

check('only complete rows make points', () => {
  const rows = [row(50, 20, 50), { l: 40, n: null, lTrue: 40, angle: 0.1, times: [25], periods: [1.27] }, row(null, 20, 30)];
  assert.strictEqual(model.points(rows).length, 1);
});

check('good data gives a straight line through the origin of gradient 4π²/g', () => {
  const pts = model.points([30, 40, 50, 60, 70].map((l) => row(l, 20, l, 0.05)));
  const fit = model.bestFit(pts);
  near(model.gFromGradient(fit.m), 9.81, 0.02, 'g');
  near(fit.c, 0, 0.01, 'intercept');
});

check('lengths all to the top of the bob: the line moves, g does not', () => {
  const pts = model.points([30, 40, 50, 60, 70].map((l) => row(l - 1, 20, l, 0.05)));
  const fit = model.bestFit(pts);
  near(model.gFromGradient(fit.m), 9.81, 0.02, 'g');
  assert.ok(fit.c > 0.03, 'the line crosses the T² axis above the origin: ' + fit.c);
});

check('a line through two points, and a fair line is close to the best fit', () => {
  const pts = model.points([30, 40, 50, 60, 70].map((l) => row(l, 20, l, 0.05)));
  const fit = model.bestFit(pts);
  const good = model.lineThrough({ x: 0, y: fit.c }, { x: 80, y: fit.c + fit.m * 80 });
  near(good.m, fit.m, 1e-12);
  assert.strictEqual(model.lineFair(good, pts), true);
  const steep = model.lineThrough({ x: 0, y: 0 }, { x: 80, y: fit.m * 80 * 1.2 });
  assert.strictEqual(model.lineFair(steep, pts), false);
  assert.strictEqual(model.lineThrough({ x: 5, y: 1 }, { x: 5, y: 2 }), null);
});

check('g from a gradient in s² per cm', () => {
  near(model.gFromGradient(0.04024), 9.81, 0.01);
  assert.strictEqual(model.gFromGradient(0), null);
  assert.strictEqual(model.gFromGradient(-0.04), null);
});

// ---------- The card's suggestions and the parameters ----------

check('the next suggested length is the first one not yet used', () => {
  assert.strictEqual(model.nextTarget([]), 30);
  assert.strictEqual(model.nextTarget([30.4, 41]), 50);
  assert.strictEqual(model.nextTarget(model.TARGETS), null);
});

check('parameters: readings from 5 to 8, locked, and bad values warned about', () => {
  assert.strictEqual(model.normaliseParams({}).readings, 5);
  assert.strictEqual(model.normaliseParams({ readings: '6' }).readings, 6);
  const bad = model.normaliseParams({ readings: '3' });
  assert.strictEqual(bad.readings, 5);
  assert.strictEqual(bad.warnings.length, 1);
  assert.strictEqual(model.normaliseParams({ locked: '1' }).locked, true);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
