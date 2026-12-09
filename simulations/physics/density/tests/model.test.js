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

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed === 0 ? 0 : 1);