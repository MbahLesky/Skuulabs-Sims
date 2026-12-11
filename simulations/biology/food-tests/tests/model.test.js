// Tests for the Food tests model. Run from the project root with:
//   node simulations/biology/food-tests/tests/model.test.js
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

// A tube made by a list of steps: ['A', 2] adds 2 cm3 of A, 'shake' shakes, ['heat', 60] heats
function tube(steps) {
  let t = model.emptyTube();
  steps.forEach((s) => {
    if (s === 'shake') t = model.shake(t);
    else if (s[0] === 'heat') t = model.heat(t, s[1]);
    else t = model.add(t, s[0], s[1]);
  });
  return t;
}
const seeOf = (steps, foods) => model.observe(tube(steps), foods);

// ---------- The foods ----------

check('every food has an amount for each of the four tests', () => {
  model.FOOD_IDS.forEach((id) => model.TESTS.forEach((k) => assert.ok(typeof model.FOODS[id][k] === 'number', id + ' ' + k)));
});

check('sucrose is a sugar but not a reducing sugar: no reducing sugar present', () => {
  assert.strictEqual(model.contains('sucrose', 'sugar'), false);
});

check('milk has reducing sugar, protein and fat, but no starch', () => {
  assert.deepStrictEqual(model.TESTS.map((k) => model.contains('milk', k)), [false, true, true, true]);
});

check('pickFoods gives two different foods, the same ones for the same seed', () => {
  for (let s = 1; s < 200; s++) {
    const a = model.pickFoods(model.rng(s)), b = model.pickFoods(model.rng(s));
    assert.notStrictEqual(a.A, a.B);
    assert.deepStrictEqual(a, b);
    assert.ok(model.FOODS[a.A] && model.FOODS[a.B]);
  }
});

// ---------- Filling a tube ----------

check('add returns a new tube and leaves the old one alone', () => {
  const t0 = model.emptyTube();
  const t1 = model.add(t0, 'A', 2);
  assert.strictEqual(t0.volume.A, 0);
  assert.strictEqual(t1.volume.A, 2);
  assert.deepStrictEqual(t1.order, ['A']);
});

check('a tube cannot be filled past its capacity', () => {
  let t = model.emptyTube();
  for (let i = 0; i < L.tubeCapacity; i++) t = model.add(t, 'water', 1);
  assert.strictEqual(model.add(t, 'water', 1), null);
});

check('isEmpty, samplesIn and testReagentsIn', () => {
  const t = tube([['A', 2], ['B', 1], ['iodine', 0.1], ['water', 1]]);
  assert.strictEqual(model.isEmpty(model.emptyTube()), true);
  assert.strictEqual(model.isEmpty(t), false);
  assert.deepStrictEqual(model.samplesIn(t), ['A', 'B']);
  assert.deepStrictEqual(model.testReagentsIn(t), ['iodine']);
});

// ---------- Starch: iodine ----------

check('iodine with starch: blue-black; without: stays yellow-brown', () => {
  assert.strictEqual(seeOf([['A', 2], ['iodine', 0.1]], { A: 'starch' }).key, 'blueBlack');
  assert.strictEqual(seeOf([['A', 2], ['iodine', 0.1]], { A: 'potato' }).key, 'blueBlack');
  assert.strictEqual(seeOf([['A', 2], ['iodine', 0.1]], { A: 'glucose' }).key, 'brown');
  assert.strictEqual(seeOf([['A', 2], ['iodine', 0.1]], { A: 'glucose' }).test, 'starch');
});

// ---------- Reducing sugar: Benedict's ----------

check('Benedict’s stays blue until heated, even with glucose', () => {
  assert.strictEqual(seeOf([['A', 2], ['benedict', 2]], { A: 'glucose' }).key, 'blue');
});

check('heated long enough: brick red (glucose), orange (milk), yellow-orange (onion), green (potato), blue (sucrose)', () => {
  const heated = (food) => seeOf([['A', 2], ['benedict', 2], ['heat', 180]], { A: food }).key;
  assert.strictEqual(heated('glucose'), 'brickRed');
  assert.strictEqual(heated('milk'), 'orange');
  assert.strictEqual(heated('onion'), 'orange');
  assert.strictEqual(heated('potato'), 'green');
  assert.strictEqual(heated('sucrose'), 'blue');
  assert.strictEqual(heated('starch'), 'blue');
});

check('benedictStage follows the amount of reducing sugar', () => {
  assert.deepStrictEqual([0, 0.1, 0.3, 0.5, 0.9].map(model.benedictStage), [0, 1, 2, 3, 4]);
});

check('the colour changes step by step while it heats', () => {
  const at = (s) => seeOf([['A', 2], ['benedict', 2], ['heat', s]], { A: 'glucose' }).value;
  assert.ok(at(10) < at(30) && at(30) < at(60) && at(60) < at(120));
  assert.ok(at(L.heatEnough) > 3.5, 'nearly brick red by heatEnough');
});

check('heating is added up over several visits to the bath', () => {
  const t = model.heat(model.heat(tube([['A', 2], ['benedict', 2]]), 40), 50);
  assert.strictEqual(t.heat, 90);
});

// ---------- Protein: biuret ----------

check('biuret with protein: violet; without: stays blue', () => {
  assert.strictEqual(seeOf([['A', 2], ['biuret', 2]], { A: 'eggWhite' }).key, 'violet');
  assert.strictEqual(seeOf([['A', 2], ['biuret', 2]], { A: 'milk' }).key, 'violet');
  assert.strictEqual(seeOf([['A', 2], ['biuret', 2]], { A: 'glucose' }).key, 'blue');
});

// ---------- Fat: the emulsion test ----------

check('fat: ethanol, shake, then water gives a milky emulsion', () => {
  const s = seeOf([['A', 2], ['ethanol', 2], 'shake', ['water', 2]], { A: 'oil' });
  assert.strictEqual(s.key, 'cloudy');
  assert.ok(s.cloudy > 0.8);
});

check('no fat: it stays clear', () => {
  assert.strictEqual(seeOf([['A', 2], ['ethanol', 2], 'shake', ['water', 2]], { A: 'glucose' }).key, 'clear');
});

check('not shaken with the ethanol: hardly any emulsion, it looks clear', () => {
  assert.strictEqual(seeOf([['A', 2], ['ethanol', 2], ['water', 2]], { A: 'oil' }).key, 'clear');
});

check('shaken only after the water: that does not count as shaken with ethanol', () => {
  const t = tube([['A', 2], ['ethanol', 2], ['water', 2], 'shake']);
  assert.strictEqual(t.shakenWithEthanol, false);
});

check('water before the ethanol: weak emulsion, and the mistake is recorded', () => {
  const t = tube([['A', 2], ['water', 2], ['ethanol', 2], 'shake', ['water', 2]]);
  assert.strictEqual(t.waterFirst, true);
  assert.ok(model.observe(t, { A: 'oil' }).cloudy < model.observe(tube([['A', 2], ['ethanol', 2], 'shake', ['water', 2]]), { A: 'oil' }).cloudy);
  assert.ok(model.mistakes('fat', 'A', t, { A: 'oil' }).indexOf('waterFirst') >= 0);
});

check('no water yet: no emulsion', () => {
  assert.strictEqual(seeOf([['A', 2], ['ethanol', 2], 'shake'], { A: 'oil' }).key, 'clear');
});

// ---------- Mixtures ----------

check('two test reagents in one tube: test is mixed, no observation to record', () => {
  const s = seeOf([['A', 2], ['iodine', 0.1], ['benedict', 2]], { A: 'starch' });
  assert.strictEqual(s.test, 'mixed');
  assert.strictEqual(s.key, null);
});

check('A and B in one tube: the foods are averaged', () => {
  const f = model.foodIn(tube([['A', 1], ['B', 1]]), { A: 'glucose', B: 'starch' });
  assert.strictEqual(f.sugar, 0.5);
  assert.strictEqual(f.starch, 0.5);
});

check('a sample alone shows the food solution, and an empty tube shows nothing', () => {
  assert.strictEqual(seeOf([['A', 2]], { A: 'milk' }).tint.id, 'sample');
  assert.strictEqual(model.observe(model.emptyTube(), { A: 'milk' }).tint, null);
});

// ---------- Mistakes ----------

check('Benedict’s never heated: notHeated', () => {
  assert.deepStrictEqual(model.mistakes('sugar', 'A', tube([['A', 2], ['benedict', 2]]), { A: 'glucose' }), ['notHeated']);
});

check('Benedict’s heated too short, colour not finished: heatShort', () => {
  assert.deepStrictEqual(model.mistakes('sugar', 'A', tube([['A', 2], ['benedict', 2], ['heat', 20]]), { A: 'glucose' }), ['heatShort']);
});

check('heated a short time but with no reducing sugar: not a mistake (it would stay blue anyway)', () => {
  assert.deepStrictEqual(model.mistakes('sugar', 'A', tube([['A', 2], ['benedict', 2], ['heat', 20]]), { A: 'sucrose' }), []);
});

check('heated long enough: no mistakes', () => {
  assert.deepStrictEqual(model.mistakes('sugar', 'A', tube([['A', 2], ['benedict', 2], ['heat', 120]]), { A: 'milk' }), []);
});

check('fat test not shaken: notShaken', () => {
  assert.deepStrictEqual(model.mistakes('fat', 'A', tube([['A', 2], ['ethanol', 2], ['water', 2]]), { A: 'oil' }), ['notShaken']);
});

check('mixed samples, mixed reagents and too little sample are mistakes in any test', () => {
  const m = model.mistakes('starch', 'A', tube([['A', 0.5], ['B', 1], ['iodine', 0.1], ['biuret', 1]]), { A: 'starch', B: 'milk' });
  assert.deepStrictEqual(m, ['mixedSamples', 'mixedReagents', 'littleSample']);
});

check('a careful starch or protein test has no mistakes', () => {
  assert.deepStrictEqual(model.mistakes('starch', 'B', tube([['B', 2], ['iodine', 0.2]]), { B: 'starch' }), []);
  assert.deepStrictEqual(model.mistakes('protein', 'B', tube([['B', 2], ['biuret', 2]]), { B: 'eggWhite' }), []);
});

// ---------- Conclusions and checking ----------

check('conclusionFor: what each observation means', () => {
  assert.strictEqual(model.conclusionFor('starch', 'blueBlack'), 'present');
  assert.strictEqual(model.conclusionFor('starch', 'brown'), 'absent');
  assert.strictEqual(model.conclusionFor('sugar', 'blue'), 'absent');
  ['green', 'yellow', 'orange', 'brickRed'].forEach((k) => assert.strictEqual(model.conclusionFor('sugar', k), 'present'));
  assert.strictEqual(model.conclusionFor('protein', 'violet'), 'present');
  assert.strictEqual(model.conclusionFor('fat', 'clear'), 'absent');
  assert.strictEqual(model.conclusionFor('fat', 'cloudy'), 'present');
});

check('checkRow: all right', () => {
  assert.deepStrictEqual(model.checkRow('sugar', { obs: 'brickRed', concl: 'present' }, 'brickRed', 'glucose'), { obs: true, logic: true, truth: true });
});

check('checkRow: the colour misread', () => {
  assert.strictEqual(model.checkRow('sugar', { obs: 'green', concl: 'present' }, 'brickRed', 'glucose').obs, false);
});

check('checkRow: the conclusion does not follow from the colour', () => {
  const r = model.checkRow('starch', { obs: 'blueBlack', concl: 'absent' }, 'blueBlack', 'starch');
  assert.strictEqual(r.logic, false);
  assert.strictEqual(r.truth, false);
});

check('checkRow: right reasoning, but the test was not done properly (not heated)', () => {
  assert.deepStrictEqual(model.checkRow('sugar', { obs: 'blue', concl: 'absent' }, 'blue', 'glucose'), { obs: true, logic: true, truth: false });
});

// ---------- Parameters ----------

check('normaliseParams: defaults', () => {
  const p = model.normaliseParams({});
  assert.strictEqual(p.foods, null);
  assert.strictEqual(p.locked, false);
  assert.strictEqual(p.seed, null);
});

check('normaliseParams: foods, seed and locked', () => {
  const p = model.normaliseParams({ foods: 'milk, glucose', seed: '12', locked: '1' });
  assert.deepStrictEqual(p.foods, { A: 'milk', B: 'glucose' });
  assert.strictEqual(p.seed, 12);
  assert.strictEqual(p.locked, true);
});

check('normaliseParams: bad values are refused with a warning', () => {
  const p = model.normaliseParams({ foods: 'milk,cake', seed: '-3' });
  assert.strictEqual(p.foods, null);
  assert.strictEqual(p.seed, null);
  assert.strictEqual(p.warnings.length, 2);
  assert.strictEqual(model.normaliseParams({ foods: 'milk,milk' }).foods, null);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
