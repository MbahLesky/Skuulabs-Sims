// Tests for the Probability model. Run from the project root with:
//   node simulations/maths/probability/tests/model.test.js
// No dependencies: it only uses Node's built-in assert.

const assert = require('assert');
const model = require('../model.js');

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

// ---------- Random numbers and one trial ----------

check('the generator gives numbers from 0 to 1, the same list for the same seed', () => {
  const a = model.rng(7), b = model.rng(7), c = model.rng(8);
  const la = [], lb = [], lc = [];
  for (let i = 0; i < 50; i++) { la.push(a()); lb.push(b()); lc.push(c()); }
  assert.deepStrictEqual(la, lb);
  assert.notDeepStrictEqual(la, lc);
  assert.ok(la.every((u) => u >= 0 && u < 1));
});

check('a die: each sixth of 0 to 1 is one face', () => {
  assert.strictEqual(model.outcomeFor('die', 0), 0);
  assert.strictEqual(model.outcomeFor('die', 0.17), 1);
  assert.strictEqual(model.outcomeFor('die', 0.5), 3);
  assert.strictEqual(model.outcomeFor('die', 0.9999), 5);
});

check('the spinner: the arrow stops at any angle; red is the first half, blue and yellow a quarter each', () => {
  assert.strictEqual(model.spinStop(0.25).outcome, 0);
  assert.strictEqual(model.spinStop(0.6).outcome, 1);
  assert.strictEqual(model.spinStop(0.9).outcome, 2);
  assert.ok(Math.abs(model.spinStop(0.6).deg - 216) < 1e-9);
});

check('the spinner never stops on a line between two sectors', () => {
  for (const u of [0, 0.5, 0.75, 0.99999, 0.4999, 0.7501]) {
    const s = model.spinStop(u);
    for (const e of [0, 180, 270, 360]) assert.ok(Math.abs(s.deg - e) >= 2 - 1e-9 || Math.abs(s.deg - e) > 300, u + ' -> ' + s.deg);
  }
  assert.strictEqual(model.spinStop(0.5).outcome, 1, 'just past the red half is blue');
});

check('many trials: each face of the die comes up about a sixth of the time; red about half', () => {
  const r = model.rng(42);
  const die = model.counts('die', model.trials('die', r, 60000));
  die.forEach((c) => assert.ok(Math.abs(c / 60000 - 1 / 6) < 0.01, c));
  const sp = model.counts('spinner', model.trials('spinner', r, 40000));
  assert.ok(Math.abs(sp[0] / 40000 - 0.5) < 0.01, sp);
  assert.ok(Math.abs(sp[1] / 40000 - 0.25) < 0.01, sp);
});

// ---------- Counting ----------

check('counts, the event count and the relative frequency', () => {
  const seq = [5, 0, 5, 2, 3, 5];
  assert.deepStrictEqual(model.counts('die', seq), [1, 0, 1, 1, 0, 3]);
  assert.strictEqual(model.eventCount('die', seq), 3);
  assert.strictEqual(model.relFreq(3, 6), 0.5);
  assert.strictEqual(model.relFreq(0, 0), null);
});

check('running relative frequency: after each trial while few, at most about max points, always the last', () => {
  const run = model.running('die', [5, 0, 5, 0]);
  assert.deepStrictEqual(run, [{ n: 1, rf: 1 }, { n: 2, rf: 0.5 }, { n: 3, rf: 2 / 3 }, { n: 4, rf: 0.5 }]);
  const long = model.running('die', model.trials('die', model.rng(1), 1999), 100);
  assert.ok(long.length <= 101, long.length);
  assert.strictEqual(long[long.length - 1].n, 1999);
});

check('the relative frequency settles closer to the probability as trials grow', () => {
  let farSmall = 0, farBig = 0;
  for (let s = 1; s <= 40; s++) {
    const seq = model.trials('die', model.rng(s), 2000);
    farSmall += Math.abs(model.eventCount('die', seq.slice(0, 20)) / 20 - 1 / 6);
    farBig += Math.abs(model.eventCount('die', seq) / 2000 - 1 / 6);
  }
  assert.ok(farBig < farSmall / 4, farSmall + ' ' + farBig);
});

check('probabilities: a six 1/6, red 1/2, every outcome', () => {
  assert.ok(Math.abs(model.probability('die') - 1 / 6) < 1e-12);
  assert.strictEqual(model.probability('spinner'), 0.5);
  assert.deepStrictEqual(model.outcomeProbabilities('spinner'), [0.5, 0.25, 0.25]);
  assert.strictEqual(model.fraction('1/6'), 1 / 6);
  assert.strictEqual(model.fraction('x'), null);
});

// ---------- Answers: every choice ----------

check('the prediction: only 1/6 for a six and 1/2 for red are right', () => {
  const right = { die: '1/6', spinner: '1/2' };
  for (const kind of model.KINDS) {
    for (const c of model.EXPERIMENTS[kind].predict) assert.strictEqual(model.predictRight(kind, c), c === right[kind], kind + ' ' + c);
    assert.ok(model.EXPERIMENTS[kind].predict.includes(right[kind]));
  }
  assert.strictEqual(model.predictRight('die', null), false);
});

check('the trend: only "closer" is right', () => {
  assert.deepStrictEqual(model.TREND.map(model.trendRight), [true, false, false]);
});

check('the expected frequency: 100 sixes in 600 throws, 100 reds in 200 spins; the others are wrong', () => {
  assert.strictEqual(model.expected('die'), 100);
  assert.strictEqual(model.expected('spinner'), 100);
  for (const kind of model.KINDS) {
    const rights = model.EXPERIMENTS[kind].expect.filter((c) => model.expectRight(kind, c));
    assert.deepStrictEqual(rights, [100], kind);
  }
});

// ---------- A run, and the review ----------

check('a run: trials by hand and pooled are counted apart; questions need a prediction and enough trials', () => {
  let r = model.freshRun();
  assert.strictEqual(r.phase, 'predict');
  r = model.addTrials(r, [1, 2, 3]);
  r = model.addTrials(r, new Array(300).fill(0), true);
  assert.strictEqual(r.byHand, 3);
  assert.strictEqual(r.pooled, 300);
  assert.strictEqual(r.seq.length, 303);
  assert.ok(!model.readyForQuestions(r), 'no prediction yet');
  r.predict = '1/6';
  assert.ok(model.readyForQuestions(r));
  assert.ok(!model.readyForQuestions(model.addTrials(Object.assign(model.freshRun(), { predict: '1/6' }), [1, 2]), 30));
  assert.ok(model.readyForQuestions(model.addTrials(Object.assign(model.freshRun(), { predict: '1/6' }), [1, 2]), 2));
});

check('no more than maxTrials are kept', () => {
  const r = model.addTrials(model.freshRun(), new Array(model.LIMITS.maxTrials + 10).fill(1), true);
  assert.strictEqual(r.seq.length, model.LIMITS.maxTrials);
});

function runWith(kind, seq, answers) {
  return Object.assign(model.addTrials(model.freshRun(), seq), answers);
}

check('review: all right, many trials', () => {
  const seq = model.trials('die', model.rng(3), 600);
  const rev = model.review('die', runWith('die', seq, { predict: '1/6', trend: 'closer', expect: 100 }));
  assert.deepStrictEqual(rev.slice(0, 3).map((x) => x.right), [true, true, true]);
  assert.strictEqual(rev[3].key, 'many');
  assert.strictEqual(rev.length, 4, 'nothing pooled');
});

check('review: every wrong choice is marked wrong, with the choice kept', () => {
  for (const kind of model.KINDS) {
    const e = model.EXPERIMENTS[kind];
    for (const p of e.predict) for (const t of model.TREND) for (const x of e.expect) {
      const rev = model.review(kind, runWith(kind, [0, 1], { predict: p, trend: t, expect: x }));
      assert.strictEqual(rev[0].right, model.predictRight(kind, p));
      assert.strictEqual(rev[0].choice, p);
      assert.strictEqual(rev[1].right, t === 'closer');
      assert.strictEqual(rev[2].right, x === 100);
    }
  }
});

check('review: few trials far from P, few close to P, and the class results', () => {
  const far = model.review('die', runWith('die', [5, 5, 5, 0, 1, 2, 3, 4, 0, 1], { predict: '1/6', trend: 'closer', expect: 100 }));
  assert.strictEqual(far[3].key, 'fewFar');
  assert.strictEqual(far[3].n, 10);
  const close = model.review('spinner', runWith('spinner', [0, 1, 0, 2, 0, 1, 0, 2, 0, 1], { predict: '1/2', trend: 'closer', expect: 100 }));
  assert.strictEqual(close[3].key, 'fewClose');
  const pooled = model.addTrials(runWith('die', [1], {}), model.trials('die', model.rng(9), 300), true);
  const rev = model.review('die', pooled);
  assert.strictEqual(rev[3].key, 'many');
  assert.deepStrictEqual(rev[4], { key: 'pooled', n: 300 });
});

// ---------- Teacher settings ----------

check('parameters: defaults, good values, and bad ones warned about', () => {
  const d = model.normaliseParams({});
  assert.deepStrictEqual(d, { locked: false, seed: null, experiment: 'die', minTrials: 30, warnings: [] });
  const g = model.normaliseParams({ locked: '1', seed: '12', experiment: 'spinner', trials: '20', lang: 'fr' });
  assert.deepStrictEqual([g.locked, g.seed, g.experiment, g.minTrials, g.warnings.length], [true, 12, 'spinner', 20, 0]);
  const b = model.normaliseParams({ seed: 'x', experiment: 'coin', trials: '5', foo: '1' });
  assert.deepStrictEqual([b.seed, b.experiment, b.minTrials, b.warnings.length], [null, 'die', 30, 4]);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
