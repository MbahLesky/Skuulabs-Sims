// Tests for the Assemble a computer model. Run from the project root with:
//   node simulations/ict/assemble-computer/tests/model.test.js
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

// A build with every part fitted properly, then with some changed
function full(changes) {
  let b = model.freshBuild();
  b.turn = 0;
  b.ramFlipped = false;
  for (const part of ['cpu', 'paste', 'cooler', 'ram', 'ssd', 'psu', 'plug']) b = model.fit(b, part);
  return Object.assign(b, changes || {});
}

// ---------- Fitting ----------

check('a fresh build: nothing fitted, the processor turned half round, the RAM the wrong way', () => {
  const b = model.freshBuild();
  assert.ok(!b.cpu && !b.cooler && !b.ssd && !b.psu && !b.plug && !b.strap && !b.on);
  assert.strictEqual(b.turn, 2);
  assert.strictEqual(b.ramFlipped, true);
  assert.strictEqual(model.nextPart(b), 'cpu');
});

check('every part goes only in its own area', () => {
  const b = model.freshBuild();
  b.turn = 0; b.ramFlipped = false;
  for (const part of ['cpu', 'ram', 'ssd', 'psu']) {
    for (const area of model.AREAS) {
      const no = model.fitRefusal(b, part, area);
      if (area === model.SLOT[part]) assert.strictEqual(no, null, part + ' in ' + area);
      else assert.strictEqual(no, 'wrongSlot', part + ' in ' + area);
    }
  }
});

check('the processor must be turned the right way; the RAM stick the right way round', () => {
  const b = model.freshBuild();
  for (const turn of [1, 2, 3]) { b.turn = turn; assert.strictEqual(model.fitRefusal(b, 'cpu', 'socket'), 'cpuTurn'); }
  b.turn = 0;
  assert.strictEqual(model.fitRefusal(b, 'cpu', 'socket'), null);
  assert.strictEqual(model.fitRefusal(b, 'ram', 'ram'), 'ramNotch');
  b.ramFlipped = false;
  assert.strictEqual(model.fitRefusal(b, 'ram', 'ram'), null);
});

check('paste and cooler need the processor; paste goes under the cooler, once', () => {
  let b = model.freshBuild();
  b.turn = 0;
  assert.strictEqual(model.fitRefusal(b, 'paste', 'socket'), 'pasteNoCpu');
  assert.strictEqual(model.fitRefusal(b, 'cooler', 'socket'), 'coolerNoCpu');
  b = model.fit(b, 'cpu');
  assert.strictEqual(model.fitRefusal(b, 'cpu', 'socket'), 'cpuIn');
  b = model.fit(b, 'paste');
  assert.strictEqual(b.paste, 1);
  assert.strictEqual(model.fitRefusal(b, 'paste', 'socket'), 'pasteAgain');
  b = model.fit(b, 'cooler');
  assert.strictEqual(model.fitRefusal(b, 'paste', 'socket'), 'pasteCooler');
  assert.strictEqual(model.fitRefusal(b, 'cooler', 'socket'), 'coolerIn');
});

check('two RAM sticks fill the two slots; then no more', () => {
  let b = model.freshBuild();
  b.ramFlipped = false;
  b = model.fit(b, 'ram');
  assert.deepStrictEqual(b.ram, [true, false]);
  b = model.fit(b, 'ram');
  assert.deepStrictEqual(b.ram, [true, true]);
  assert.strictEqual(model.fitRefusal(b, 'ram', 'ram'), 'ramFull');
  b = model.remove(b, 'ram');
  assert.deepStrictEqual(b.ram, [true, false]);
});

check('the plug needs the power supply; the power supply cannot come out while plugged in', () => {
  let b = model.freshBuild();
  assert.strictEqual(model.fitRefusal(b, 'plug', 'power'), 'plugNoPsu');
  b = model.fit(b, 'psu');
  assert.strictEqual(model.fitRefusal(b, 'psu', 'psu'), 'psuIn');
  b = model.fit(b, 'plug');
  assert.strictEqual(model.fitRefusal(b, 'plug', 'power'), 'plugIn');
  assert.strictEqual(model.removeRefusal(b, 'psu'), 'psuPlugged');
  b = model.remove(b, 'plug');
  assert.strictEqual(model.removeRefusal(b, 'psu'), null);
});

check('taking out: the processor not under its cooler; the cooler leaves paste spread; the processor takes it', () => {
  let b = full();
  assert.strictEqual(model.removeRefusal(b, 'cpu'), 'cpuUnderCooler');
  b = model.remove(b, 'cooler');
  assert.strictEqual(b.paste, 2);
  assert.strictEqual(model.removeRefusal(b, 'cpu'), null);
  b = model.remove(b, 'cpu');
  assert.strictEqual(b.paste, 0);
  assert.ok(!b.cpu);
});

check('the procedure: cpu, cooler, ram, ssd, psu, plug, then complete', () => {
  let b = model.freshBuild();
  b.turn = 0; b.ramFlipped = false;
  const seen = [];
  while (model.nextPart(b)) { const p = model.nextPart(b); seen.push(p); b = model.fit(b, p); }
  assert.deepStrictEqual(seen, ['cpu', 'cooler', 'ram', 'ssd', 'psu', 'plug']);
  assert.ok(model.complete(b));
});

// ---------- Switching on ----------

check('switch on: every missing part gives its own result, in the order a real computer finds them', () => {
  assert.strictEqual(model.powerTest(model.freshBuild()).result, 'noPsu');
  assert.strictEqual(model.powerTest(full({ plug: false })).result, 'noPlug');
  assert.strictEqual(model.powerTest(full({ cpu: false, cooler: false, paste: 0 })).result, 'noCpu');
  assert.strictEqual(model.powerTest(full({ cooler: false })).result, 'noCooler');
  assert.strictEqual(model.powerTest(full({ ram: [false, false] })).result, 'noRam');
  assert.strictEqual(model.powerTest(full({ paste: 0 })).result, 'noPaste');
  assert.strictEqual(model.powerTest(full({ ssd: false })).result, 'noBoot');
  assert.strictEqual(model.powerTest(full()).result, 'ok');
  assert.strictEqual(model.powerTest(full({ paste: 2 })).result, 'ok', 'spread paste still conducts heat');
});

check('switch on: what is seen and heard', () => {
  const r = (c) => model.powerTest(full(c));
  assert.deepStrictEqual([r({ plug: false }).fans, r({ plug: false }).picture], [false, false]);
  assert.deepStrictEqual([r({ cpu: false, cooler: false }).fans, r({ cpu: false, cooler: false }).picture], [true, false]);
  assert.strictEqual(r({ ram: [false, false] }).beeps, 3);
  assert.ok(!r({ cooler: false }).stays && !r({ paste: 0 }).stays, 'too hot: it switches itself off');
  assert.ok(r({ paste: 0 }).temp > 90 && r().temp < 50);
  assert.ok(r().stays && r().beeps === 1);
});

// ---------- The review ----------

const noLog = () => ({ noStrap: [], whileOn: [], dryCooler: false });

check('review: a careful, tested, working build has no notes', () => {
  assert.deepStrictEqual(model.review(noLog(), ['ok'], full(), false), []);
  assert.deepStrictEqual(model.review(noLog(), ['noPaste', 'ok'], full(), false), [], 'fixed and retested');
});

check('review: no strap (each part once), dry cooler (fixed or not), changed while on', () => {
  const log = { noStrap: ['cpu', 'ram', 'cpu'], whileOn: ['ssd'], dryCooler: true };
  const notes = model.review(log, ['ok'], full(), false);
  assert.deepStrictEqual(notes.find((n) => n.key === 'strap').parts, ['cpu', 'ram']);
  assert.strictEqual(notes.find((n) => n.key === 'paste').fixed, true);
  assert.deepStrictEqual(notes.find((n) => n.key === 'whileOn').parts, ['ssd']);
  const notFixed = model.review(log, ['noPaste'], full({ paste: 0 }), false);
  assert.strictEqual(notFixed.find((n) => n.key === 'paste').fixed, false);
});

check('review: never tested; not working now (and why); changed after the last test', () => {
  assert.deepStrictEqual(model.review(noLog(), [], full(), false), [{ key: 'untested' }]);
  assert.deepStrictEqual(model.review(noLog(), ['noBoot'], full({ ssd: false }), false), [{ key: 'notWorking', result: 'noBoot' }]);
  assert.deepStrictEqual(model.review(noLog(), ['noBoot'], full(), true), [{ key: 'notRetested' }]);
  assert.deepStrictEqual(model.review(noLog(), ['ok'], full(), true), [{ key: 'notRetested' }]);
});

// ---------- Questions and parameters ----------

check('questions: each part has three choices, its own job among them, the rest wrong', () => {
  for (const q of model.QUESTIONS) {
    assert.strictEqual(model.ANSWERS[q].length, 3);
    assert.ok(model.ANSWERS[q].includes(model.JOB[q]), q);
    for (const a of model.ANSWERS[q]) assert.strictEqual(model.answerRight(q, a), a === model.JOB[q]);
  }
  assert.ok(!model.answerRight('cpu', null));
});

check('parameters: locked is read; unknown ones are warned about', () => {
  assert.strictEqual(model.normaliseParams({ locked: '1' }).locked, true);
  assert.strictEqual(model.normaliseParams({}).locked, false);
  assert.strictEqual(model.normaliseParams({ lang: 'fr', panel: 'closed' }).warnings.length, 0);
  assert.strictEqual(model.normaliseParams({ colour: 'red' }).warnings.length, 1);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
