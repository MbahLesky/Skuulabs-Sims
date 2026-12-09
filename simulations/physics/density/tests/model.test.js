// Tests for the Density model. Run from the project root with:
//   node simulations/physics/density/tests/model.test.js
// No dependencies: it only uses Node's built-in assert.

const assert = require('assert');
const model = require('../model.js');
const L = model.LIMITS;

// The lab components expect a window object, so give them a stand-in.
global.window = {};
require('../../../../packages/lab-components/glassware/graduated-cylinder.js');
require('../../../../packages/lab-components/materials/solid-object.js');
const MATERIALS = global.window.SKUU_LAB.solidObject.materials;
const CYLINDER = global.window.SKUU_LAB.graduatedCylinder;

let passed = 0;
let failed = 0;

// Decimals are never compared with ===, because of floating-point noise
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
    console.log('FAIL  ' + name + '  ->  ' + err.message);
  }
}

// ---------- The test values from the model note ----------

check('Aluminium 20 cm3: 54 g, density 2.70, level 50 to 70', () => {
  const rho = MATERIALS.aluminium.density;
  const mass = model.massFromDensity(rho, 20);
  near(mass, 54);
  near(model.densityOf(mass, 20), 2.70);
  near(model.levelAfter(50, 20), 70);
  near(model.displacedVolume(50, 70), 20);
});

check('Iron 20 cm3: 157.4 g, shown as 157', () => {
  const mass = model.massFromDensity(MATERIALS.iron.density, 20);
  near(mass, 157.4);
  assert.strictEqual(Math.round(mass), 157);
});

check('Copper 40 cm3: 358.4 g, shown as 358', () => {
  const mass = model.massFromDensity(MATERIALS.copper.density, 40);
  near(mass, 358.4);
  assert.strictEqual(Math.round(mass), 358);
});

check('Custom 100 g in 40 cm3: density 2.50, mass unchanged', () => {
  near(model.densityOf(100, 40), 2.5);
  near(model.clampCustomMass(100, 40), 100);
});

check('Custom too light: 10 g in 50 cm3 is raised to 55 g', () => {
  near(model.clampCustomMass(10, 50), 55);
});

check('Overflow: start 60 + 50 cm3 is refused (110 is above 100)', () => {
  assert.strictEqual(model.wouldOverflow(60, 50), true);
});

// ---------- Boundaries: each limit, and one step beyond it ----------

check('Overflow boundary: a total of exactly 100 is allowed, 101 is not', () => {
  assert.strictEqual(model.wouldOverflow(50, 50), false);
  assert.strictEqual(model.wouldOverflow(60, 40), false);
  assert.strictEqual(model.wouldOverflow(51, 50), true);
});

check('Custom mass is capped at the maximum', () => {
  near(model.clampCustomMass(600, 50), L.customMass.max);
  near(model.clampCustomMass(500, 50), 500);
});

check('Custom mass never goes below the minimum, even for a small volume', () => {
  // 5 cm3 needs 5.5 g to sink, but the range starts at 10 g
  near(model.clampCustomMass(1, 5), L.customMass.min);
  near(model.clampCustomMass(-20, 30), 33);
});

check('The minimum Custom mass has no floating-point noise (1.1 x 50 is exactly 55)', () => {
  assert.strictEqual(model.minCustomMass(50), 55);
  assert.strictEqual(model.minCustomMass(30), 33);
});

check('clamp keeps values inside the range', () => {
  assert.strictEqual(model.clamp(4, L.volume.min, L.volume.max), 5);
  assert.strictEqual(model.clamp(51, L.volume.min, L.volume.max), 50);
  assert.strictEqual(model.clamp(30, L.volume.min, L.volume.max), 30);
});

check('The preset masses stay within the 500 g cap at the largest volume', () => {
  ['aluminium', 'iron', 'copper', 'glass'].forEach(id => {
    const mass = model.massFromDensity(MATERIALS[id].density, L.volume.max);
    assert.ok(mass <= L.customMass.max, id + ' is ' + mass + ' g');
  });
});

// ---------- The balance ----------

check('The balance only shows the mass when the object is on it', () => {
  assert.strictEqual(model.balanceReading('balance', 54), 54);
  assert.strictEqual(model.balanceReading('bench', 54), 0);
  assert.strictEqual(model.balanceReading('cylinder', 54), 0);
});

// ---------- Rules that connect the model to the drawing ----------

// The cylinder works out the object's size and where the water surface is.
// These two checks use the real cylinder component, in many canvas shapes, the way the sim lays it out.
function cylinderFor(canvasW, canvasH) {
  const benchY = Math.round(canvasH * 0.82);
  const box = { x: canvasW * 0.62, y: 0, w: canvasW * 0.35, h: benchY - canvasH * 0.06 };
  box.y = benchY - CYLINDER.layout(box).baseBottom;
  return CYLINDER.layout(box);
}

check('A dropped object is always fully underwater (every start, volume and canvas shape)', () => {
  let cases = 0;
  for (let w = 240; w <= 1400; w += 80) {
    for (let h = 200; h <= 800; h += 60) {
      const lay = cylinderFor(w, h);
      for (let v = L.volume.min; v <= L.volume.max; v += L.volume.step) {
        for (let start = L.startLevel.min; start <= L.startLevel.max; start += L.startLevel.step) {
          if (model.wouldOverflow(start, v)) continue;              // a refused drop is never drawn
          const box = CYLINDER.objectBox(lay, L.capacity, { volume: v });
          const surface = CYLINDER.yForVolume(lay, model.levelAfter(start, v), L.capacity);
          assert.ok(box.y >= surface - 1e-6, w + 'x' + h + ', volume ' + v + ', start ' + start);
          cases++;
        }
      }
    }
  }
  assert.ok(cases > 100000);
});

check('The object is drawn with the area that makes the water rise exact', () => {
  const lay = cylinderFor(800, 500);
  const pxPerUnit = (lay.y0 - lay.y100) / L.capacity;
  const insideW = lay.innerRight - lay.innerLeft;
  [5, 20, 35, 50].forEach(v => {
    const box = CYLINDER.objectBox(lay, L.capacity, { volume: v });
    near(box.w * box.h, v * pxPerUnit * insideW, 1e-6);
    assert.ok(box.w <= 0.8 * insideW + 1e-9, 'volume ' + v + ' is wider than the tube allows');
  });
});

// ---------- Data checks ----------

check('The material densities match the model note', () => {
  near(MATERIALS.aluminium.density, 2.70);
  near(MATERIALS.iron.density, 7.87);
  near(MATERIALS.copper.density, 8.96);
  near(MATERIALS.glass.density, 2.50);
  assert.strictEqual(MATERIALS.custom.density, null);
});

check('Every preset material is denser than water, so it sinks', () => {
  ['aluminium', 'iron', 'copper', 'glass'].forEach(id => {
    assert.ok(MATERIALS[id].density > 1, id);
  });
});

// ---------- Parameters from the app or the URL ----------

const IDS = ['aluminium', 'iron', 'copper', 'glass', 'custom'];
const DEF = { material: 'aluminium', volume: 20, startLevel: 50, customMass: 60 };
const params = raw => model.normaliseParams(raw, IDS, DEF);

check('No parameters: the defaults, not locked', () => {
  const p = params(undefined);
  assert.strictEqual(p.material, 'aluminium');
  assert.strictEqual(p.volume, 20);
  assert.strictEqual(p.startLevel, 50);
  assert.strictEqual(p.locked, false);
  assert.strictEqual(p.warnings.length, 0);
});

check('Values from the app (numbers) are used', () => {
  const p = params({ material: 'iron', volume: 30, startLevel: 40, locked: true });
  assert.strictEqual(p.material, 'iron');
  assert.strictEqual(p.volume, 30);
  assert.strictEqual(p.startLevel, 40);
  assert.strictEqual(p.locked, true);
});

check('Values from the URL (text) are used', () => {
  const p = params({ material: 'copper', volume: '25', startLevel: '35', locked: '1' });
  assert.strictEqual(p.volume, 25);
  assert.strictEqual(p.startLevel, 35);
  assert.strictEqual(p.locked, true);
  assert.strictEqual(params({ locked: 'true' }).locked, true);
  assert.strictEqual(params({ locked: '0' }).locked, false);
});

check('An unknown material keeps the default and gives a warning', () => {
  const p = params({ material: 'gold' });
  assert.strictEqual(p.material, 'aluminium');
  assert.strictEqual(p.warnings.length, 1);
});

check('Numbers out of range are clamped; nonsense is ignored', () => {
  assert.strictEqual(params({ volume: 500 }).volume, L.volume.max);
  assert.strictEqual(params({ volume: 1 }).volume, L.volume.min);
  assert.strictEqual(params({ startLevel: 5 }).startLevel, L.startLevel.min);
  assert.strictEqual(params({ volume: 'abc' }).volume, 20);
  assert.strictEqual(params({ volume: '' }).volume, 20);
});

check('An assigned object that would overflow lowers the starting level', () => {
  const p = params({ volume: 50, startLevel: 60 });   // 110 is above 100
  assert.strictEqual(p.startLevel, 50);
  assert.ok(!model.wouldOverflow(p.startLevel, p.volume));
  assert.strictEqual(p.warnings.length, 1);
});

check('A Custom mass is kept in range and must sink', () => {
  near(params({ material: 'custom', mass: 100, volume: 40 }).customMass, 100);
  near(params({ material: 'custom', mass: 10, volume: 50 }).customMass, 55);   // raised so it sinks
  near(params({ material: 'custom', mass: 9999 }).customMass, L.customMass.max);
});

// ---------- v1.1: the tap, the overflow and the catch beaker ----------

check('maxWater: the object takes up room in the cylinder', () => {
  assert.strictEqual(model.maxWater(20, false), 100);
  assert.strictEqual(model.maxWater(20, true), 80);
});

check('pour: water goes in at flow x time', () => {
  const r = model.pour(50, 0, 4, 2.5, 100);
  near(r.water, 60);
  assert.strictEqual(r.caught, 0);
  assert.strictEqual(r.overflowing, false);
});

check('pour: a closed tap changes nothing', () => {
  const r = model.pour(50, 10, 0, 5, 100);
  near(r.water, 50);
  near(r.caught, 10);
  assert.strictEqual(r.overflowing, false);
});

check('pour: once full, the extra goes into the catch beaker', () => {
  const r = model.pour(98, 0, 5, 1, 100);   // 5 in, only 2 fit
  near(r.water, 100);
  near(r.caught, 3);
  assert.strictEqual(r.overflowing, true);
});

check('pour: no water is lost or created (until the beaker is full)', () => {
  let water = 30, caught = 0;
  for (let i = 0; i < 1000; i++) {
    const r = model.pour(water, caught, 7.5, 1 / 60, model.maxWater(20, true));
    water = r.water; caught = r.caught;
  }
  near(water + caught, 30 + 7.5 * 1000 / 60, 1e-9);   // 125 cm3 added
  near(water, 80, 1e-9);
});

check('pour: the catch beaker stops at its capacity and says it is full', () => {
  const r = model.pour(100, 95, 10, 1, 100);
  near(r.caught, L.catchCapacity);
  assert.strictEqual(r.catchFull, true);
});

check('pour: never negative, even with bad input', () => {
  const r = model.pour(40, 0, -5, -1, 100);
  near(r.water, 40);
  near(r.caught, 0);
});

check('levelWithObject: covered object rises the level by its volume', () => {
  near(model.levelWithObject(50, 20, 0.5), 70);
  assert.ok(model.isCovered(50, 20, 0.5));
});

check('levelWithObject: empty cylinder shows 0 even with the object inside', () => {
  near(model.levelWithObject(0, 20, 0.5), 0);
  assert.ok(!model.isCovered(0, 20, 0.5));
});

check('levelWithObject: partly covered, the water only fills the gap around it', () => {
  // k = 0.5: the object is 40 units tall. 10 cm3 of water fills only half the width -> 20
  near(model.levelWithObject(10, 20, 0.5), 20);
  // exactly at the top of the object, both formulas agree (no jump)
  near(model.levelWithObject(20, 20, 0.5), 40);
  near(20 / (1 - 0.5), 40);
});

check('levelWithObject matches what the drawing does (levelForBottom at the floor)', () => {
  const lay = CYLINDER.layout({ x: 0, y: 0, w: 300, h: 500 });
  const ob = CYLINDER.objectBox(lay, 100, { volume: 30 });
  const k = ob.w / (lay.innerRight - lay.innerLeft);
  const pxPerUnit = (lay.y0 - lay.y100) / 100;
  [0, 5, 20, 40, 60].forEach(water => {
    // the same sum the sim uses while animating
    const surface = CYLINDER.yForVolume(lay, water, 100);
    const depth = Math.min(ob.h, Math.max(0, (lay.innerBottom - surface) / (1 - k)));
    near(model.levelWithObject(water, 30, k), water + (k * depth) / pxPerUnit, 1e-6);
  });
});

check('pour: a full catch beaker does NOT close the tap while the cylinder has room', () => {
  const r = model.pour(60, 100, 5, 0.1, 110, 100);
  near(r.water, 60.5);
  assert.strictEqual(r.catchFull, false);
});

check('spill: dropping 20 cm3 into a cylinder full to the brim sends 20 to the beaker', () => {
  const r = model.spill(110, 0, 20, 110, 100);
  near(r.water, 90);
  near(r.caught, 20);
  near(r.spilled, 20);
});

check('spill: nothing spills when there is room', () => {
  const r = model.spill(50, 5, 20, 110, 100);
  near(r.water, 50);
  near(r.caught, 5);
  near(r.spilled, 0);
});

check('spill: only the part above the brim spills', () => {
  const r = model.spill(100, 0, 20, 110, 100);   // 120 would be 10 over
  near(r.water, 90);
  near(r.caught, 10);
});

check('spill: the beaker never goes over its capacity', () => {
  const r = model.spill(110, 95, 20, 110, 100);
  near(r.caught, 100);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed === 0 ? 0 : 1);