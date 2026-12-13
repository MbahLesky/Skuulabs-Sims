// Tests for the Osmosis model. Run from the project root with:
//   node simulations/biology/osmosis/tests/model.test.js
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

// A strip soaked properly for `soak` minutes in c mol/dm³, and its readings
function soaked(potato, i, c, soak, opts) {
  opts = opts || {};
  const s = potato.strip(i);
  const f = model.soakStep(0, model.equilibrium(c, potato.ceq, s.dev), soak);
  const r0 = model.reading(s.m0, opts.wet0 ? L.wetFresh : 0);
  const r1 = model.reading(model.tissueMass(s.m0, f), opts.wet1 ? L.wetSoaked : 0);
  return {
    c, m0: r0, m1: r1,
    readings: [{ v: r0, wet: !!opts.wet0, stage: 0, soak: 0 }, { v: r1, wet: !!opts.wet1, stage: 1, soak }]
  };
}

// ---------- The potato ----------

check('the same seed gives the same potato; another seed another one', () => {
  const a = model.potato(42), b = model.potato(42), c = model.potato(43);
  assert.strictEqual(a.ceq, b.ceq);
  assert.deepStrictEqual(a.strip(3), b.strip(3));
  assert.notDeepStrictEqual(a.strip(0), c.strip(0));
});

check('the cells\' concentration and the strips\' masses stay in their ranges', () => {
  for (let seed = 1; seed < 300; seed++) {
    const p = model.potato(seed);
    assert.ok(p.ceq >= L.ceqMin && p.ceq <= L.ceqMax, 'ceq ' + p.ceq);
    for (let i = 0; i < 8; i++) {
      const s = p.strip(i);
      assert.ok(s.m0 >= L.massMin && s.m0 <= L.massMax, 'mass ' + s.m0);
      assert.ok(Math.abs(s.dev) <= 0.012 + 1e-9, 'dev ' + s.dev);
    }
  }
});

check('the strips are not all the same mass (cut by hand)', () => {
  const p = model.potato(5);
  const ms = [0, 1, 2, 3, 4].map((i) => p.strip(i).m0);
  assert.ok(Math.max(...ms) - Math.min(...ms) > 0.1, ms.join());
});

// ---------- Osmosis ----------

check('a gain in water, a loss in strong sucrose, nothing at the cells\' concentration', () => {
  assert.ok(model.equilibrium(0, 0.3) > 0.15, 'gains in water');
  assert.ok(model.equilibrium(0.8, 0.3) < -0.2, 'loses in 0.8');
  near(model.equilibrium(0.3, 0.3), 0, 1e-12);
});

check('the stronger the solution, the less it gains (or the more it loses)', () => {
  let last = Infinity;
  for (const c of L.concs) {
    const f = model.equilibrium(c, 0.31);
    assert.ok(f < last, c + ': ' + f);
    last = f;
  }
});

check('the change levels off: never more than the most a strip can gain or lose', () => {
  for (let c = 0; c <= 2; c += 0.1) assert.ok(Math.abs(model.equilibrium(c, 0.3)) <= L.maxChange);
});

check('soaking: most of the change in 30 minutes, little in 5, and none without time', () => {
  near(model.soakStep(0, 0.2, 0), 0, 1e-12);
  assert.ok(model.soakStep(0, 0.2, 30) > 0.19, 'nearly all after 30 min');
  assert.ok(model.soakStep(0, 0.2, 5) < 0.11, 'about half after 5 min');
  // Waiting in steps is the same as waiting all at once
  let f = 0;
  for (let i = 0; i < 6; i++) f = model.soakStep(f, 0.2, 5);
  near(f, model.soakStep(0, 0.2, 30), 1e-12);
});

check('the balance reads to 0.01 g, with the liquid on the strip', () => {
  assert.strictEqual(model.reading(2.3456, 0), 2.35);
  assert.strictEqual(model.reading(2.3456, 0.15), 2.5);
});

check('percentage change from the masses typed', () => {
  near(model.percentChange(2.00, 2.30), 15, 1e-9);
  near(model.percentChange(2.00, 1.60), -20, 1e-9);
  assert.strictEqual(model.percentChange(0, 2), null);
  assert.strictEqual(model.percentChange(2, null), null);
});

check('typed numbers: a point or a comma; anything else is not a number', () => {
  assert.strictEqual(model.parseNumber('2.34'), 2.34);
  assert.strictEqual(model.parseNumber('2,34'), 2.34);
  assert.strictEqual(model.parseNumber(' .5 '), 0.5);
  assert.strictEqual(model.parseNumber('2.'), 2);
  ['', 'abc', '2.3.4', '-1', null, undefined].forEach((t) => assert.strictEqual(model.parseNumber(t), null, String(t)));
});

// ---------- The check ----------

check('a row done well has no mistakes', () => {
  const p = model.potato(9);
  L.concs.forEach((c, i) => assert.deepStrictEqual(model.rowMistakes(soaked(p, i, c, 30)), [], 'row ' + c));
});

check('weighed without blotting, before or after: wet0, wet1', () => {
  const p = model.potato(9);
  assert.deepStrictEqual(model.rowMistakes(soaked(p, 0, 0, 30, { wet0: true })), ['wet0']);
  assert.deepStrictEqual(model.rowMistakes(soaked(p, 0, 0, 30, { wet1: true })), ['wet1']);
});

check('a mass that matches no reading: misread; no reading at all: noWeigh', () => {
  const p = model.potato(9);
  const r = soaked(p, 0, 0.2, 30);
  assert.deepStrictEqual(model.rowMistakes(Object.assign({}, r, { m0: r.m0 + 0.1 })), ['misread0']);
  assert.deepStrictEqual(model.rowMistakes(Object.assign({}, r, { m1: r.m1 - 0.03 })), ['misread1']);
  assert.deepStrictEqual(model.rowMistakes(Object.assign({}, r, { readings: [] })), ['noWeigh0', 'noWeigh1']);
  assert.deepStrictEqual(model.rowMistakes(Object.assign({}, r, { readings: r.readings.slice(0, 1) })), ['noWeigh1']);
});

check('a strip weighed twice: the typed mass is the reading it matches (blotted, then wet: fine)', () => {
  const p = model.potato(9);
  const r = soaked(p, 0, 0.2, 30);
  r.readings.splice(1, 0, { v: r.m0 + 0.04, wet: true, stage: 0, soak: 0 });
  assert.deepStrictEqual(model.rowMistakes(r), []);
  r.m0 = r.m0 + 0.04;
  assert.deepStrictEqual(model.rowMistakes(r), ['wet0']);
});

check('taken out too soon: short (also when the mass was misread)', () => {
  const p = model.potato(9);
  assert.deepStrictEqual(model.rowMistakes(soaked(p, 0, 0, 10)), ['short']);
  assert.deepStrictEqual(model.rowMistakes(soaked(p, 0, 0, L.soakShort)), []);
  const r = soaked(p, 0, 0, 10);
  r.m1 += 0.2;
  assert.deepStrictEqual(model.rowMistakes(r), ['misread1', 'short']);
});

check('a row is complete with both masses; the points are % against concentration', () => {
  const p = model.potato(9);
  const rows = L.concs.map((c, i) => soaked(p, i, c, 30));
  assert.ok(rows.every(model.rowComplete));
  assert.ok(!model.rowComplete({ m0: 2, m1: null }));
  const pts = model.points(rows);
  assert.strictEqual(pts.length, 5);
  assert.ok(pts[0].y > 10 && pts[4].y < -15, pts.map((q) => q.y.toFixed(1)).join());
});

check('the crossing of 0 %: between the last gain and the first loss, close to the cells\' value', () => {
  for (const seed of [1, 7, 9, 21, 77]) {
    const p = model.potato(seed);
    const pts = model.points(L.concs.map((c, i) => soaked(p, i, c, 30)));
    const x = model.crossing(pts);
    near(x, p.ceq, 0.04, 'seed ' + seed);
  }
  near(model.crossing([{ x: 0.2, y: 10 }, { x: 0.4, y: -10 }]), 0.3, 1e-12);
  assert.strictEqual(model.crossing([{ x: 0.2, y: 0 }]), 0.2);
  assert.strictEqual(model.crossing([{ x: 0.2, y: 5 }, { x: 0.4, y: 3 }]), null);
});

check('the reading of the crossing: ok, off, noCross, none', () => {
  const pts = [{ x: 0.2, y: 10 }, { x: 0.4, y: -10 }];
  assert.strictEqual(model.checkCross(0.31, pts), 'ok');
  assert.strictEqual(model.checkCross(0.5, pts), 'off');
  assert.strictEqual(model.checkCross(0.3, [{ x: 0.2, y: 5 }]), 'noCross');
  assert.strictEqual(model.checkCross(null, pts), 'none');
});

check('the questions: one right answer each', () => {
  assert.ok(model.answerRight('why', 'osmosis'));
  assert.ok(!model.answerRight('why', 'sugar') && !model.answerRight('why', 'sponge'));
  assert.ok(model.answerRight('percent', 'different'));
  assert.ok(!model.answerRight('percent', 'accurate') && !model.answerRight('percent', 'negative'));
});

// ---------- Parameters ----------

check('parameters: a good seed is kept, a bad one warns; locked', () => {
  assert.strictEqual(model.normaliseParams({ seed: '12' }, 5).seed, 12);
  const bad = model.normaliseParams({ seed: 'x' }, 5);
  assert.strictEqual(bad.seed, 5);
  assert.strictEqual(bad.warnings.length, 1);
  assert.strictEqual(model.normaliseParams({ seed: '0' }, 5).warnings.length, 1);
  assert.strictEqual(model.normaliseParams({}, 5).seed, 5);
  assert.ok(model.normaliseParams({ locked: '1' }).locked);
  assert.ok(!model.normaliseParams({}).locked);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
