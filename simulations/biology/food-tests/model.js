/*
 * FOOD TESTS MODEL: the science of the sim, with no drawing and no page in it.
 *
 * GCE O Level Biology: test two food solutions, A and B, for starch (iodine solution),
 * reducing sugar (Benedict's solution, heated in a water bath), protein (biuret solution) and
 * fat (the ethanol emulsion test), and record the observations and conclusions.
 *
 * A test tube is plain data (see emptyTube): what has been put in it, in what order, whether
 * it was shaken, and how long it has been in the water bath. observe() says what the tube
 * looks like; mistakes() says what was done wrong. Colours are NOT stored here: they live in
 * the food-reagents component. The model only gives the stage of each colour change.
 *
 * Units: cm3 (volumes), seconds of lab time (heating).
 * In the browser this adds window.SKUU_MODEL; in Node (for the tests) it is require()d.
 */
(function (root) {
  var LIMITS = {
    tubeCapacity: 15,          // cm3 a test tube holds
    squeeze: { A: 1, B: 1, iodine: 0.1, benedict: 1, biuret: 1, ethanol: 1, water: 1 },   // one press of a dropper, cm3
    sampleNeeded: 2,           // cm3 of food solution for each test
    heatTau: 35,               // s: Benedict's colour develops as 1 - exp(-t / heatTau)
    heatEnough: 90,            // s: by then the colour has (very nearly) finished changing
    present: 0.05              // an amount above this counts as present
  };

  var SAMPLES = ['A', 'B'];
  var TESTS = ['starch', 'sugar', 'protein', 'fat'];
  var REAGENTS = ['iodine', 'benedict', 'biuret', 'ethanol', 'water'];
  var REAGENT_FOR = { starch: 'iodine', sugar: 'benedict', protein: 'biuret', fat: 'ethanol' };
  var TEST_OF = { iodine: 'starch', benedict: 'sugar', biuret: 'protein', ethanol: 'fat' };
  // What a learner can record for each test, in the order the colours change
  var OBSERVATIONS = {
    starch: ['brown', 'blueBlack'],
    sugar: ['blue', 'green', 'yellow', 'orange', 'brickRed'],
    protein: ['blue', 'violet'],
    fat: ['clear', 'cloudy']
  };
  var CONCLUSIONS = ['present', 'absent'];

  // The foods. Amounts from 0 (none) to 1 (a lot). Sucrose is a sugar, but not a REDUCING
  // sugar: Benedict's stays blue. That is a classic exam point.
  var FOODS = {
    glucose:   { starch: 0, sugar: 1, protein: 0, fat: 0 },
    starch:    { starch: 1, sugar: 0, protein: 0, fat: 0 },
    eggWhite:  { starch: 0, sugar: 0, protein: 1, fat: 0 },
    milk:      { starch: 0, sugar: 0.5, protein: 0.7, fat: 0.6 },
    oil:       { starch: 0, sugar: 0, protein: 0, fat: 1 },
    sucrose:   { starch: 0, sugar: 0, protein: 0, fat: 0 },
    onion:     { starch: 0, sugar: 0.6, protein: 0, fat: 0 },
    groundnut: { starch: 0, sugar: 0, protein: 0.8, fat: 0.8 },
    potato:    { starch: 0.8, sugar: 0.15, protein: 0, fat: 0 }
  };
  var FOOD_IDS = Object.keys(FOODS);

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // A small seeded random number generator (mulberry32), so a whole class can get the same foods
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Two different foods for A and B
  function pickFoods(rand) {
    rand = rand || Math.random;
    var a = FOOD_IDS[Math.floor(rand() * FOOD_IDS.length) % FOOD_IDS.length];
    var rest = FOOD_IDS.filter(function (id) { return id !== a; });
    var b = rest[Math.floor(rand() * rest.length) % rest.length];
    return { A: a, B: b };
  }

  function contains(foodId, test) {
    var f = FOODS[foodId];
    return !!f && f[test] > LIMITS.present;
  }

  // ---------- The test tube ----------

  function emptyTube() {
    return {
      volume: { A: 0, B: 0, iodine: 0, benedict: 0, biuret: 0, ethanol: 0, water: 0 },
      order: [],                 // what went in, in order (each only the first time)
      waterFirst: false,         // water went in before the ethanol
      waterAfterEthanol: 0,      // cm3 of water added after the ethanol
      shakenWithEthanol: false,  // shaken with the ethanol, before the water
      shakes: 0,
      heat: 0                    // s in the hot water bath
    };
  }

  function total(tube) {
    return Object.keys(tube.volume).reduce(function (s, k) { return s + tube.volume[k]; }, 0);
  }

  function isEmpty(tube) { return total(tube) < 1e-9; }

  function samplesIn(tube) { return SAMPLES.filter(function (s) { return tube.volume[s] > 0; }); }
  function testReagentsIn(tube) { return ['iodine', 'benedict', 'biuret', 'ethanol'].filter(function (r) { return tube.volume[r] > 0; }); }

  // Add a volume of something to a tube. Returns a NEW tube (the old one is not changed),
  // or null if it would overflow.
  function add(tube, what, volume) {
    var next = JSON.parse(JSON.stringify(tube));
    if (total(next) + volume > LIMITS.tubeCapacity + 1e-9) return null;
    next.volume[what] += volume;
    if (next.order.indexOf(what) < 0) next.order.push(what);
    if (what === 'water') {
      if (next.volume.ethanol > 0) next.waterAfterEthanol += volume;
      else next.waterFirst = true;
    }
    return next;
  }

  function shake(tube) {
    var next = JSON.parse(JSON.stringify(tube));
    next.shakes++;
    if (next.volume.ethanol > 0 && next.waterAfterEthanol === 0) next.shakenWithEthanol = true;
    return next;
  }

  function heat(tube, seconds) {
    var next = JSON.parse(JSON.stringify(tube));
    next.heat += Math.max(0, seconds);
    return next;
  }

  // The food in the tube: the samples' amounts, averaged by volume (two samples = a mixture)
  function foodIn(tube, foods) {
    var out = { starch: 0, sugar: 0, protein: 0, fat: 0 };
    var s = samplesIn(tube), sum = 0;
    s.forEach(function (id) { sum += tube.volume[id]; });
    s.forEach(function (id) {
      var f = FOODS[foods[id]] || {};
      TESTS.forEach(function (k) { out[k] += (f[k] || 0) * tube.volume[id] / sum; });
    });
    return out;
  }

  // The colour Benedict's reaches when fully heated, for an amount of reducing sugar (0 to 4)
  function benedictStage(sugar) {
    if (sugar >= 0.8) return 4;
    if (sugar >= 0.45) return 3;
    if (sugar >= 0.25) return 2;
    if (sugar > LIMITS.present) return 1;
    return 0;
  }

  // How far a colour change has gone after t seconds in the bath, 0 to 1
  function heatProgress(seconds) { return 1 - Math.exp(-Math.max(0, seconds) / LIMITS.heatTau); }

  // What the tube looks like.
  //   test     the test its reagent belongs to, 'none' (no test reagent) or 'mixed' (two)
  //   key      what a careful eye records (one of OBSERVATIONS[test]), or null
  //   tint     { id, value } for the food-reagents component, or null (colourless)
  //   cloudy   0 to 1, the emulsion
  function observe(tube, foods) {
    var food = foodIn(tube, foods);
    var hasSample = samplesIn(tube).length > 0;
    var reagents = testReagentsIn(tube);
    var out = { test: 'none', key: null, tint: hasSample ? { id: 'sample', value: 0 } : null, cloudy: 0, value: 0 };
    if (reagents.length > 1) out.test = 'mixed';
    else if (reagents.length === 1) out.test = TEST_OF[reagents[0]];
    // The colour comes from the first test reagent in it (a second one only confuses it)
    var first = null;
    tube.order.forEach(function (w) { if (!first && TEST_OF[w]) first = w; });
    if (first === 'iodine') {
      out.value = hasSample && food.starch > LIMITS.present ? 1 : 0;
      out.tint = { id: 'iodine', value: out.value };
      out.key = out.value >= 0.5 ? 'blueBlack' : 'brown';
    } else if (first === 'benedict') {
      out.value = benedictStage(food.sugar) * heatProgress(tube.heat);
      out.tint = { id: 'benedict', value: out.value };
      out.key = OBSERVATIONS.sugar[Math.round(out.value)];
    } else if (first === 'biuret') {
      out.value = hasSample && food.protein > LIMITS.present ? clamp(0.45 + food.protein * 0.55, 0, 1) : 0;
      out.tint = { id: 'biuret', value: out.value };
      out.key = out.value >= 0.5 ? 'violet' : 'blue';
    } else if (first === 'ethanol') {
      // Fat dissolves in the ethanol only if shaken; it comes out as tiny white droplets
      // (an emulsion) only when water is then added. Water first: most of the fat never dissolves.
      var shook = tube.shakenWithEthanol ? 1 : 0.12;
      var water = clamp(tube.waterAfterEthanol / 1.5, 0, 1);
      var order = tube.waterFirst ? 0.25 : 1;
      out.cloudy = clamp(food.fat * shook * water * order, 0, 1);
      out.value = out.cloudy;
      out.key = out.cloudy >= 0.3 ? 'cloudy' : 'clear';
    }
    if (out.test === 'mixed') out.key = null;
    return out;
  }

  // What an observation means: the substance is present or absent
  function conclusionFor(test, key) {
    if (test === 'starch') return key === 'blueBlack' ? 'present' : 'absent';
    if (test === 'sugar') return key && key !== 'blue' ? 'present' : 'absent';
    if (test === 'protein') return key === 'violet' ? 'present' : 'absent';
    if (test === 'fat') return key === 'cloudy' ? 'present' : 'absent';
    return null;
  }

  // What went wrong in a tube, for a test on a sample. Each id is explained in the review.
  function mistakes(test, sample, tube, foods) {
    var list = [];
    var others = samplesIn(tube).filter(function (s) { return s !== sample; });
    if (others.length) list.push('mixedSamples');
    if (testReagentsIn(tube).length > 1) list.push('mixedReagents');
    if (tube.volume[sample] < LIMITS.sampleNeeded / 2) list.push('littleSample');
    if (test === 'sugar') {
      if (tube.heat < 1) list.push('notHeated');
      else if (tube.heat < LIMITS.heatEnough) {
        // Too short only matters if the colour had not finished changing
        var food = foodIn(tube, foods);
        var full = OBSERVATIONS.sugar[benedictStage(food.sugar)];
        if (observe(tube, foods).key !== full) list.push('heatShort');
      }
    }
    if (test === 'fat') {
      if (tube.waterFirst) list.push('waterFirst');
      if (!tube.shakenWithEthanol) list.push('notShaken');
    }
    return list;
  }

  // Check one recorded row.
  //   entry  { obs, concl } as the learner chose them
  //   seen   the key the tube really showed when it was recorded
  // Returns { obs, logic, truth }: each true (right) or false.
  //   obs    the colour recorded is the one the tube showed
  //   logic  the conclusion follows from the colour recorded
  //   truth  the conclusion is true of the food
  function checkRow(test, entry, seen, foodId) {
    return {
      obs: entry.obs === seen,
      logic: entry.concl === conclusionFor(test, entry.obs),
      truth: entry.concl === (contains(foodId, test) ? 'present' : 'absent')
    };
  }

  // Parameters from the app or the address. Every value is checked.
  //   foods=milk,glucose  fixes A and B;  seed=12  a class gets the same foods;  locked=1
  function normaliseParams(raw) {
    raw = raw || {};
    var out = { foods: null, locked: false, seed: null, warnings: [] };
    if (raw.foods !== undefined && raw.foods !== '') {
      var ids = String(raw.foods).split(',').map(function (s) { return s.trim(); });
      if (ids.length === 2 && ids.every(function (id) { return FOODS[id]; }) && ids[0] !== ids[1]) out.foods = { A: ids[0], B: ids[1] };
      else out.warnings.push('foods must be two different foods from: ' + FOOD_IDS.join(', '));
    }
    if (raw.seed !== undefined && raw.seed !== '') {
      var n = Number(raw.seed);
      if (isFinite(n) && n >= 0) out.seed = Math.floor(n);
      else out.warnings.push('seed must be a whole number');
    }
    out.locked = raw.locked === true || raw.locked === '1' || raw.locked === 'true' || raw.locked === 1;
    return out;
  }

  var model = {
    LIMITS: LIMITS,
    SAMPLES: SAMPLES,
    TESTS: TESTS,
    REAGENTS: REAGENTS,
    REAGENT_FOR: REAGENT_FOR,
    TEST_OF: TEST_OF,
    OBSERVATIONS: OBSERVATIONS,
    CONCLUSIONS: CONCLUSIONS,
    FOODS: FOODS,
    FOOD_IDS: FOOD_IDS,
    clamp: clamp,
    rng: rng,
    pickFoods: pickFoods,
    contains: contains,
    emptyTube: emptyTube,
    total: total,
    isEmpty: isEmpty,
    samplesIn: samplesIn,
    testReagentsIn: testReagentsIn,
    add: add,
    shake: shake,
    heat: heat,
    foodIn: foodIn,
    benedictStage: benedictStage,
    heatProgress: heatProgress,
    observe: observe,
    conclusionFor: conclusionFor,
    mistakes: mistakes,
    checkRow: checkRow,
    normaliseParams: normaliseParams
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  } else {
    root.SKUU_MODEL = model;
  }
})(typeof window !== 'undefined' ? window : this);
