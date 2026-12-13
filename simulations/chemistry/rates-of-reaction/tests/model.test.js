// Tests for the Rates of reaction model. Run from the project root with:
//   node simulations/chemistry/rates-of-reaction/tests/model.test.js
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

// A row done properly at T °C, with changes from opts
function row(T, opts) {
  opts = opts || {};
  const v1 = opts.v1 || 50, v2 = opts.v2 || 5;
  const tTrue = model.crossTime(T, v1, v2);
  const tau = opts.tau || 1;
  const lag = opts.lag || 0;
  return {
    temp: opts.typed === undefined ? Math.round(T) : opts.typed, T0: T, T1: model.cooled(T, tTrue),
    v1, v2, tTrue, lag, tau, bath: opts.bath === undefined ? 0 : opts.bath,
    time: Math.round((tTrue * tau - lag) * 10) / 10
  };
}

// ---------- The reaction ----------

check('at room temperature the cross goes in about a minute', () => {
  near(model.crossTime(20, 50, 5), 60, 1e-9);
});

check('the rate about doubles for every 10 °C near room temperature', () => {
  const f = model.speedUp(30) / model.speedUp(20);
  assert.ok(f > 1.6 && f < 2.1, 'factor ' + f);
});

check('the hotter, the sooner the cross goes (20 to 60 °C)', () => {
  let last = Infinity;
  for (let T = 20; T <= 60; T += 10) {
    const t = model.crossTime(T, 50, 5);
    assert.ok(t < last, T + ' °C: ' + t);
    last = t;
  }
  assert.ok(model.crossTime(60, 50, 5) > 5, 'at 60 °C still long enough to time');
});

check('more thiosulfate or more acid: sooner; none of either: no reaction', () => {
  assert.ok(model.crossTime(20, 60, 5) < model.crossTime(20, 50, 5));
  assert.ok(model.crossTime(20, 50, 7) < model.crossTime(20, 50, 5));
  assert.strictEqual(model.crossTime(20, 0, 5), Infinity);
  assert.strictEqual(model.crossTime(20, 50, 0), Infinity);
});

check('the cross fades to nothing at the time, and the mixture gets cloudy', () => {
  assert.strictEqual(model.crossContrast(0), 1);
  assert.ok(model.crossContrast(0.5) > 0.7, 'still clear half-way');
  assert.ok(model.crossContrast(0.9) > 0.15 && model.crossContrast(0.9) < 0.3, 'faint near the end');
  assert.strictEqual(model.crossContrast(1), 0);
  assert.strictEqual(model.crossContrast(2), 0);
  assert.strictEqual(model.cloudiness(0), 0);
  assert.ok(model.cloudiness(1) > 0.8 && model.cloudiness(5) <= 0.95);
});

check('the flask warms in the bath and cools slowly on the bench', () => {
  let T = 20;
  for (let i = 0; i < 300; i++) T = model.approach(T, 50, 0.1, L.warmTau);
  near(T, 50, 0.25, 'after 30 s in a 50 °C bath');
  const c = model.cooled(60, 10);
  assert.ok(c < 60 && c > 58.5, 'a 60 °C mixture cools only a little in 10 s: ' + c);
});

// ---------- What the learner typed ----------

check('numbers typed with a comma or a point', () => {
  assert.strictEqual(model.parseNumber('42,5'), 42.5);
  assert.strictEqual(model.parseNumber(' 40 '), 40);
  assert.strictEqual(model.parseNumber('4o'), null);
  assert.strictEqual(model.parseNumber(''), null);
});

check('the temperature: right within 1 °C of the mixture, the bath setting, or misread', () => {
  assert.strictEqual(model.checkTemp(41, 41.3, 40.8, 50), 'ok');
  assert.strictEqual(model.checkTemp(42, 41.3, 40.8, 50), 'ok');
  assert.strictEqual(model.checkTemp(50, 41.3, 40.8, 50), 'bath');
  assert.strictEqual(model.checkTemp(35, 41.3, 40.8, 50), 'misread');
  assert.strictEqual(model.checkTemp(null, 41.3, 40.8, 50), 'none');
  // At 50 °C in a 50 °C bath, the setting is also right
  assert.strictEqual(model.checkTemp(50, 49.8, 49.5, 50), 'ok');
});

// ---------- Mistakes: every path ----------

check('a run done properly has no mistakes', () => {
  [20, 30, 40, 50, 60].forEach((T) => assert.deepStrictEqual(model.rowMistakes(row(T)), [], T + ' °C'));
});

check('an untimed row has no mistakes yet', () => {
  assert.deepStrictEqual(model.rowMistakes({ temp: 40, time: null }), []);
});

check('wrong volumes: not a fair test', () => {
  assert.deepStrictEqual(model.rowMistakes(row(30, { v1: 45 })), ['fa1Volume']);
  assert.deepStrictEqual(model.rowMistakes(row(30, { v1: 52 })), [], 'within the cylinder\'s accuracy');
  assert.deepStrictEqual(model.rowMistakes(row(30, { v2: 6 })), ['fa2Volume']);
  assert.deepStrictEqual(model.rowMistakes(row(30, { v2: 5.4 })), []);
});

check('the temperature: the bath setting typed, or misread', () => {
  assert.deepStrictEqual(model.rowMistakes(row(37, { typed: 40, bath: 40 })), ['tempBath']);
  assert.deepStrictEqual(model.rowMistakes(row(37, { typed: 33, bath: 40 })), ['tempMisread']);
});

check('the stopwatch started late or early', () => {
  assert.deepStrictEqual(model.rowMistakes(row(30, { lag: 3 })), ['startLate']);
  assert.deepStrictEqual(model.rowMistakes(row(30, { lag: -3 })), ['startEarly']);
  assert.deepStrictEqual(model.rowMistakes(row(30, { lag: 1 })), [], 'a second is a fair reaction');
});

check('the stopwatch stopped too early or too late', () => {
  assert.deepStrictEqual(model.rowMistakes(row(30, { tau: 0.8 })), ['stopEarly']);
  assert.deepStrictEqual(model.rowMistakes(row(30, { tau: 1.3 })), ['stopLate']);
  assert.deepStrictEqual(model.rowMistakes(row(30, { tau: 1.05 })), [], 'just after it goes');
  // At 60 °C, 20 % late is only about 1.5 s: not counted
  assert.deepStrictEqual(model.rowMistakes(row(60, { tau: 1.18 })), []);
});

check('several mistakes in one row are all listed', () => {
  assert.deepStrictEqual(model.rowMistakes(row(40, { v1: 40, typed: 50, bath: 50, lag: 4, tau: 0.7 })),
    ['fa1Volume', 'tempBath', 'startLate', 'stopEarly']);
});

// ---------- The graph and the conclusion ----------

check('points: temperature against 1/t, from complete rows only', () => {
  const rows = [row(20), row(40), { temp: null, time: 12 }, { temp: 50, time: null }];
  const pts = model.points(rows);
  assert.strictEqual(pts.length, 2);
  near(pts[1].y, 1 / rows[1].time, 1e-12);
  assert.strictEqual(model.rate({ time: 20 }), 0.05);
});

check('the trend of the points', () => {
  assert.strictEqual(model.trend(model.points([row(20), row(30), row(40), row(50), row(60)])), 'up');
  assert.strictEqual(model.trend([{ x: 20, y: 0.05 }, { x: 40, y: 0.02 }]), 'down');
  assert.strictEqual(model.trend([{ x: 20, y: 0.05 }, { x: 30, y: 0.02 }, { x: 40, y: 0.08 }]), 'mixed');
});

check('the answers: faster, because of more collisions with enough energy', () => {
  assert.ok(model.answerRight('trend', 'faster'));
  assert.ok(!model.answerRight('trend', 'slower') && !model.answerRight('trend', 'same'));
  assert.ok(model.answerRight('why', 'collisions'));
  assert.ok(!model.answerRight('why', 'bigger') && !model.answerRight('why', 'more'));
  assert.deepStrictEqual(model.ANSWERS.trend.length, 3);
});

check('the card suggests the temperatures not yet used', () => {
  assert.strictEqual(model.nextTarget([]), 20);
  assert.strictEqual(model.nextTarget([21, 31.5]), 40);
  assert.strictEqual(model.nextTarget([20, 30, 40, 50, 60]), null);
});

check('teacher parameters are checked', () => {
  assert.deepStrictEqual(model.normaliseParams({}), { readings: 5, locked: false, warnings: [] });
  assert.strictEqual(model.normaliseParams({ readings: '6', locked: '1' }).readings, 6);
  assert.strictEqual(model.normaliseParams({ locked: '1' }).locked, true);
  const bad = model.normaliseParams({ readings: '20' });
  assert.strictEqual(bad.readings, 5);
  assert.strictEqual(bad.warnings.length, 1);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
