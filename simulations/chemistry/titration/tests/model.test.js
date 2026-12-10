// Tests for the Titration model. Run from the project root with:
//   node simulations/chemistry/titration/tests/model.test.js
// No dependencies: it only uses Node's built-in assert.

const assert = require('assert');
const model = require('../model.js');
const L = model.LIMITS;

let passed = 0;
let failed = 0;

function near(actual, expected, tolerance) {
  const tol = tolerance === undefined ? 1e-9 : tolerance;
  assert.ok(Math.abs(actual - expected) <= tol, 'expected ' + expected + ' but got ' + actual);
}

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

// ---------- End point ----------

check('HCl + NaOH 1:1: 0.100 mol/dm3 acid needs 25.00 cm3', () => {
  near(model.endPoint('hclNaoh', 0.100), 25);
});

check('H2SO4 + 2NaOH: half the moles of acid, so 0.050 mol/dm3 needs 25.00 cm3', () => {
  near(model.endPoint('h2so4Naoh', 0.050), 25);
});

check('2HCl + Na2CO3: 25.0 cm3 of 0.050 Na2CO3 needs 0.0025 mol HCl', () => {
  near(model.endPoint('hclNa2co3', 0.100), 25);
});

check('concForEndPoint is endPoint turned round', () => {
  model.REACTION_IDS.forEach((id) => near(model.endPoint(id, model.concForEndPoint(id, 22.4)), 22.4));
});

check('random unknowns: titre always between 19 and 27 cm3 (with rounding slack)', () => {
  const rand = model.rng(7);
  for (let i = 0; i < 500; i++) {
    model.REACTION_IDS.forEach((id) => {
      const u = model.makeUnknown(id, rand);
      assert.ok(u.endPoint > L.endPoint.min - 0.05 && u.endPoint < L.endPoint.max + 0.05, id + ' ' + u.endPoint);
      near(u.endPoint, model.endPoint(id, u.acidConc));
    });
  }
});

check('the concentration is labelled to 4 decimal places', () => {
  const u = model.makeUnknown('hclNaoh', model.rng(3));
  near(u.acidConc * 10000, Math.round(u.acidConc * 10000), 1e-6);
});

check('the same seed gives the same unknown; another seed does not', () => {
  const a = model.makeUnknown('hclNaoh', model.rng(42));
  const b = model.makeUnknown('hclNaoh', model.rng(42));
  const c = model.makeUnknown('hclNaoh', model.rng(43));
  assert.strictEqual(a.acidConc, b.acidConc);
  assert.notStrictEqual(a.acidConc, c.acidConc);
});

check('initial reading: a multiple of 0.05 between 0.00 and 1.50', () => {
  const rand = model.rng(11);
  for (let i = 0; i < 300; i++) {
    const r = model.initialReading(rand);
    assert.ok(r >= 0 && r <= 1.5 + 1e-9, r);
    near(r * 20, Math.round(r * 20), 1e-9);
  }
});

// ---------- Indicator ----------

check('strong base, phenolphthalein: pink one drop before, colourless one drop after', () => {
  const Ve = 23.4;
  assert.ok(model.indicatorAcid('hclNaoh', 'phenolphthalein', Ve - 0.1, Ve) < 0.05);
  assert.ok(model.indicatorAcid('hclNaoh', 'phenolphthalein', Ve + 0.05, Ve) > 0.95);
});

check('strong base, methyl orange: yellow before, orange just after, red two drops past', () => {
  const Ve = 23.4;
  assert.ok(model.indicatorAcid('hclNaoh', 'methylOrange', Ve - 0.1, Ve) < 0.05);
  near(model.indicatorAcid('hclNaoh', 'methylOrange', Ve + 0.05, Ve), 0.5, 0.06);
  assert.ok(model.indicatorAcid('hclNaoh', 'methylOrange', Ve + 0.2, Ve) > 0.95);
});

check('Na2CO3 with phenolphthalein: colour gone by about HALF the end point, slowly', () => {
  const Ve = 24;
  assert.ok(model.indicatorAcid('hclNa2co3', 'phenolphthalein', 0.30 * Ve, Ve) < 0.01);
  const mid = model.indicatorAcid('hclNa2co3', 'phenolphthalein', 0.47 * Ve, Ve);
  assert.ok(mid > 0.3 && mid < 0.7, 'fades gradually: ' + mid);
  assert.ok(model.indicatorAcid('hclNa2co3', 'phenolphthalein', 0.6 * Ve, Ve) > 0.99);
});

check('Na2CO3 with methyl orange: still changes at the end point', () => {
  const Ve = 24;
  assert.ok(model.indicatorAcid('hclNa2co3', 'methylOrange', Ve - 0.2, Ve) < 0.05);
  assert.ok(model.indicatorAcid('hclNa2co3', 'methylOrange', Ve + 0.3, Ve) > 0.95);
});

check('the colour only moves one way as acid is added', () => {
  model.REACTION_IDS.forEach((id) => model.INDICATOR_IDS.forEach((ind) => {
    let last = -1;
    for (let v = 0; v <= 30; v += 0.01) {
      const a = model.indicatorAcid(id, ind, v, 24);
      assert.ok(a >= last - 1e-12, id + ' ' + ind + ' at ' + v);
      last = a;
    }
  }));
});

check('overshot only beyond 0.10 cm3 past the end point', () => {
  assert.strictEqual(model.isOvershot(24.05, 24), false);
  assert.strictEqual(model.isOvershot(24.10, 24), false);
  assert.strictEqual(model.isOvershot(24.15, 24), true);
});

// ---------- Readings ----------

check('round to the nearest 0.05 and show 2 decimal places', () => {
  assert.strictEqual(model.formatReading(23.47), '23.45');
  assert.strictEqual(model.formatReading(23.48), '23.50');
  assert.strictEqual(model.formatReading(0), '0.00');
  assert.strictEqual(model.formatReading(0.025), '0.05');
});

check('checkReading accepts a right reading, with a comma too', () => {
  assert.ok(model.checkReading('23.45', 23.47).ok);
  assert.ok(model.checkReading('23,50', 23.47).ok);
  assert.ok(model.checkReading('0.00', 0.01).ok);
});

check('checkReading explains what is wrong', () => {
  assert.strictEqual(model.checkReading('', 1).reason, 'empty');
  assert.strictEqual(model.checkReading('23.4', 23.4).reason, 'format');
  assert.strictEqual(model.checkReading('23', 23).reason, 'format');
  assert.strictEqual(model.checkReading('23.43', 23.43).reason, 'not05');
  assert.strictEqual(model.checkReading('23.60', 23.47).reason, 'value');
});

check('titre = final - initial, without floating-point noise', () => {
  assert.strictEqual(model.titre(24.35, 0.15), 24.2);
  assert.strictEqual(model.titre(48.1, 24.35), 23.75);
});

// ---------- Concordance ----------

check('two titres within 0.10 agree; the odd one is left out', () => {
  const c = model.concordant([23.40, 23.95, 23.45]);
  assert.deepStrictEqual(c.indices, [0, 2]);
  near(c.mean, 23.425);
});

check('exactly 0.10 apart still agree', () => {
  assert.ok(model.concordant([23.40, 23.50]));
});

check('nothing agrees: null', () => {
  assert.strictEqual(model.concordant([23.10, 23.40, 23.80]), null);
});

check('three in agreement beat two closer ones', () => {
  const c = model.concordant([23.40, 23.45, 23.50, 23.90]);
  assert.deepStrictEqual(c.indices, [0, 1, 2]);
});

check('empty and missing titres are skipped', () => {
  const c = model.concordant([null, 23.4, undefined, 23.45]);
  assert.deepStrictEqual(c.indices, [1, 3]);
});

// ---------- Calculation ----------

check('calculation, HCl + NaOH, titre 25.00: 0.100 mol/dm3, 3.65 g/dm3', () => {
  const c = model.calculation('hclNaoh', 25);
  near(c.molesBase, 0.0025);
  near(c.molesAcid, 0.0025);
  near(c.acidConc, 0.1);
  near(c.massConc, 3.65);
});

check('calculation, H2SO4: moles of acid are half the moles of NaOH', () => {
  const c = model.calculation('h2so4Naoh', 20);
  near(c.molesAcid, 0.00125);
  near(c.acidConc, 0.0625);
});

check('calculation agrees with the end point it came from', () => {
  model.REACTION_IDS.forEach((id) => near(model.calculation(id, model.endPoint(id, 0.0871)).acidConc, 0.0871));
});

check('checkAnswer: within 2% is right', () => {
  assert.ok(model.checkAnswer('0.107', 0.1068).ok);
  assert.ok(!model.checkAnswer('0.12', 0.1068).ok);
  assert.strictEqual(model.checkAnswer('abc', 1).reason, 'format');
  assert.strictEqual(model.checkAnswer(' ', 1).reason, 'empty');
});

// ---------- Teacher settings ----------

check('defaults: HCl + NaOH, learner chooses the indicator, random unknown', () => {
  const p = model.normaliseParams({});
  assert.strictEqual(p.reaction, 'hclNaoh');
  assert.strictEqual(p.indicator, null);
  assert.strictEqual(p.concentration, null);
  assert.strictEqual(p.locked, false);
  assert.deepStrictEqual(p.warnings, []);
});

check('URL strings are read', () => {
  const p = model.normaliseParams({ reaction: 'hclNa2co3', indicator: 'methylOrange', concentration: '0.11', seed: '12', locked: '1' });
  assert.strictEqual(p.reaction, 'hclNa2co3');
  assert.strictEqual(p.indicator, 'methylOrange');
  near(p.concentration, 0.11);
  assert.strictEqual(p.seed, 12);
  assert.strictEqual(p.locked, true);
});

check('unknown values are ignored with a warning', () => {
  const p = model.normaliseParams({ reaction: 'vinegar', indicator: 'litmus', concentration: '-1', seed: 'x' });
  assert.strictEqual(p.reaction, 'hclNaoh');
  assert.strictEqual(p.indicator, null);
  assert.strictEqual(p.concentration, null);
  assert.strictEqual(p.seed, null);
  assert.strictEqual(p.warnings.length, 4);
});

check('a concentration whose titre would not fit the burette is moved into range', () => {
  const p = model.normaliseParams({ concentration: '0.01' });
  near(model.endPoint('hclNaoh', p.concentration), L.fixedEndPoint.max);
  assert.strictEqual(p.warnings.length, 1);
});

// ---------- Technique ----------

const GOOD = { buretteRinse: 'fa1', pipetteRinse: 'fa2', flaskRinse: 'water', pipetteVolume: 25 };

check('good technique: the end point is the true one', () => {
  model.REACTION_IDS.forEach((id) => near(model.endPointFor(id, 0.1, GOOD), model.endPoint(id, 0.1)));
});

check('burette rinsed with water: weaker acid, LARGER titre', () => {
  const v = model.endPointFor('hclNaoh', 0.1, Object.assign({}, GOOD, { buretteRinse: 'water' }));
  near(v, 25 / 0.97);
  assert.ok(model.endPointFor('hclNaoh', 0.1, Object.assign({}, GOOD, { buretteRinse: 'none' })) > 25);
});

check('pipette rinsed with water: less base, SMALLER titre', () => {
  near(model.endPointFor('hclNaoh', 0.1, Object.assign({}, GOOD, { pipetteRinse: 'water' })), 25 * 0.97);
});

check('flask rinsed with FA 2: extra base, LARGER titre; with water: no change', () => {
  near(model.endPointFor('hclNaoh', 0.1, Object.assign({}, GOOD, { flaskRinse: 'fa2' })), 25.5);
  near(model.endPointFor('hclNaoh', 0.1, Object.assign({}, GOOD, { flaskRinse: 'none' })), 25);
});

check('pipette above the mark delivers more', () => {
  near(model.pipetteVolume(1), 25);
  near(model.endPointFor('hclNaoh', 0.1, Object.assign({}, GOOD, { pipetteVolume: model.pipetteVolume(1.01) })), 25.25);
});

check('the jet fills before anything comes out', () => {
  const a = model.throughJet(0.2, 0.3);
  near(a.out, 0); near(a.air, 0.1);
  const b = model.throughJet(0.5, 0.1);
  near(b.out, 0.4); near(b.air, 0);
});

check('a funnel left on drains away over time', () => {
  near(model.funnelLeft(0.3, 0), 0.3);
  assert.ok(model.funnelLeft(0.3, 20) < 0.12);
  assert.ok(model.funnelLeft(0.3, 200) < 0.001);
});

check('parallax: eye level reads true; above reads large, below small; capped', () => {
  assert.strictEqual(model.parallax(3), 0);
  assert.ok(model.parallax(50) > 0);
  assert.ok(model.parallax(-50) < 0);
  near(model.parallax(1000), 0.4);
});

check('technique report: a careful run has nothing to report', () => {
  assert.deepStrictEqual(model.techniqueReport({ buretteRinse: 'fa1', pipetteRinse: 'fa2', flaskRinse: 'water', pipetteFill: 1.002, jetAir: 0, funnel: false }), []);
});

check('technique report: each mistake with its direction', () => {
  const r = model.techniqueReport({ buretteRinse: 'water', pipetteRinse: 'none', flaskRinse: 'fa2', pipetteFill: 1.02, jetAir: 0.3, funnel: true });
  const map = Object.fromEntries(r.map((x) => [x.id, x.effect]));
  assert.deepStrictEqual(map, { buretteRinse: 'larger', pipetteRinse: 'smaller', flaskRinse: 'larger', pipetteHigh: 'larger', jetAir: 'larger', funnel: 'smaller' });
  assert.strictEqual(model.techniqueReport({ buretteRinse: 'fa1', pipetteRinse: 'fa2', flaskRinse: 'water', pipetteFill: 0.98, jetAir: 0, funnel: false })[0].id, 'pipetteLow');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
