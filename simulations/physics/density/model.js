/*
 * DENSITY MODEL: the science of the sim, with no drawing and no page in it.
 *
 * Pure functions: numbers in, numbers out. The same inputs always give the same answer.
 * Units: g (mass), cm3 (volume and water level), g/cm3 (density).
 * The model keeps full precision. Rounding is only for display, and happens elsewhere.
 *
 * Densities are NOT stored here. They live in the solid object component (one source of
 * truth), and the sim passes them in.
 *
 * This file works in two places: in the browser it adds window.SKUU_MODEL, and in Node
 * (for the tests) it is loaded with require().
 */
(function (root) {
  // Every range from the model note, in one table
  var LIMITS = {
    capacity: 100,                              // the cylinder holds this much, cm3
    volume:     { min: 5,  max: 50,  step: 1 }, // object volume, cm3
    startLevel: { min: 20, max: 60,  step: 1, default: 50 }, // starting water level, cm3
    customMass: { min: 10, max: 500 },          // mass range for Custom objects, g
    customMinDensity: 1.1,                      // Custom objects must sink: density at least this, g/cm3
    water:      { min: 0,  max: 100, step: 1 }, // water the learner can put in the cylinder, cm3
    flow:       { min: 0,  max: 10,  step: 0.5 }, // how fast the tap runs, cm3 per second
    catchCapacity: 100                          // the catch beaker holds this much, cm3
  };

  // ---------- The tap, the overflow and the catch beaker (v1.1) ----------

  // The most water the cylinder can hold. With the object inside, it takes up some of the room.
  function maxWater(objectVolume, objectInside, capacity) {
    var limit = capacity === undefined ? LIMITS.capacity : capacity;
    return objectInside ? limit - objectVolume : limit;
  }

  // Run the tap for dt seconds at flow cm3/s. Water goes into the cylinder until it is full;
  // the rest pours over the lip into the catch beaker, until that is full too.
  // Returns the new amounts, plus:
  //   overflowing  water is going over the lip right now
  //   catchFull    water is overflowing and the catch beaker has no room left for it, so the sim
  //                should close the tap. A full beaker alone is not enough: while the cylinder
  //                still has room, the tap can run.
  function pour(water, caught, flow, dt, max, catchCapacity) {
    var added = Math.max(0, flow) * Math.max(0, dt);
    var inCylinder = Math.min(max, water + added);
    var over = Math.max(0, water + added - inCylinder);
    var limit = catchCapacity === undefined ? LIMITS.catchCapacity : catchCapacity;
    var newCaught = Math.min(limit, caught + over);
    return {
      water: Math.max(water, inCylinder),     // the tap never takes water away
      caught: newCaught,
      overflowing: over > 0,
      catchFull: over > 0 && newCaught >= limit
    };
  }

  // Something just went into the cylinder (an object, or a bigger one). If the water would now
  // rise above the brim, the extra spills into the catch beaker straight away.
  // objectVolume is what is in the water (0 if nothing). Returns the new amounts and how much
  // spilled. If the beaker cannot take it all, the rest is lost on the bench.
  function spill(water, caught, objectVolume, brim, catchCapacity) {
    var extra = Math.max(0, water + objectVolume - brim);
    var limit = catchCapacity === undefined ? LIMITS.catchCapacity : catchCapacity;
    return {
      water: water - extra,
      caught: Math.min(limit, caught + extra),
      spilled: extra
    };
  }

  // The level the scale shows with the object standing on the floor of the cylinder.
  // k is the share of the inside width the object fills (0 to 1), from the drawing.
  // In "scale units" the object is volume / k tall. If the water covers it, the level is
  // simply water + volume. If not, the water only rises around it: the water fills
  // (1 - k) of the width, so level = water / (1 - k).
  function levelWithObject(water, volume, k) {
    var objectHeight = volume / k;
    if (water + volume >= objectHeight) return water + volume;
    return water / (1 - k);
  }

  // True when the water covers the whole object, so "level after - level before" is its volume
  function isCovered(water, volume, k) {
    return water + volume >= volume / k;
  }

  // Where the object can be
  var POSITIONS = { bench: 'bench', balance: 'balance', cylinder: 'cylinder' };

  // Keep a value between a minimum and a maximum
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  // Remove floating-point noise: 1.1 * 50 is 55.00000000000001 in JavaScript, not 55
  function roundTo(value, decimals) {
    var factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
  }

  // m = rho x V
  function massFromDensity(density, volume) {
    return density * volume;
  }

  // rho = m / V
  function densityOf(mass, volume) {
    return mass / volume;
  }

  // The water level once the object is in the cylinder
  function levelAfter(before, volume) {
    return before + volume;
  }

  // V = level after - level before (what the learner works out from the two readings)
  function displacedVolume(levelBefore, levelAfterObject) {
    return levelAfterObject - levelBefore;
  }

  // True if dropping the object would take the water above the top of the cylinder
  function wouldOverflow(before, volume, capacity) {
    var limit = capacity === undefined ? LIMITS.capacity : capacity;
    return before + volume > limit;
  }

  // The lightest a Custom object may be for its volume, so that it sinks
  function minCustomMass(volume) {
    return roundTo(LIMITS.customMinDensity * volume, 6);
  }

  // Keep a Custom mass inside its allowed range: raised if it is too light to sink,
  // capped at the maximum
  function clampCustomMass(mass, volume) {
    var lowest = Math.max(LIMITS.customMass.min, minCustomMass(volume));
    return clamp(mass, lowest, LIMITS.customMass.max);
  }

  // What the balance shows: the object's mass if it is on the balance, otherwise 0
  function balanceReading(position, mass) {
    return position === POSITIONS.balance ? mass : 0;
  }

  // Turn the raw parameters from the app or the URL into safe values for the sim.
  // raw may hold: material, volume, startLevel, mass (Custom only), locked. Anything may be
  // missing, a string (from the URL), or wrong. materialIds is the list of known materials.
  // Each value is checked on its own: a bad value falls back to its default instead of
  // breaking the sim. A number out of range is clamped into range.
  // Returns { material, volume, startLevel, customMass, locked, warnings }.
  function normaliseParams(raw, materialIds, defaults) {
    raw = raw || {};
    var out = {
      material: defaults.material,
      volume: defaults.volume,
      startLevel: defaults.startLevel,
      customMass: defaults.customMass,
      locked: false,
      warnings: []
    };

    // A number from the app (20) or from the URL ("20"). Returns null when there is none.
    function numberOf(value) {
      if (value === undefined || value === null || value === '') return null;
      var n = Number(value);
      return isFinite(n) ? n : null;
    }

    if (raw.material !== undefined) {
      if (materialIds.indexOf(raw.material) !== -1) out.material = raw.material;
      else out.warnings.push('unknown material "' + raw.material + '"');
    }

    var volume = numberOf(raw.volume);
    if (volume !== null) out.volume = clamp(Math.round(volume), LIMITS.volume.min, LIMITS.volume.max);

    var start = numberOf(raw.startLevel);
    if (start !== null) out.startLevel = clamp(Math.round(start), LIMITS.startLevel.min, LIMITS.startLevel.max);

    var mass = numberOf(raw.mass);
    if (mass !== null) out.customMass = mass;
    out.customMass = clampCustomMass(out.customMass, out.volume);   // must sink, and stay in range

    // An assigned object that cannot go into the water would make the experiment impossible,
    // so the starting level is lowered until it fits. With volume at most 50, the level
    // never needs to go below 50, so it stays inside its own range.
    if (wouldOverflow(out.startLevel, out.volume)) {
      out.startLevel = LIMITS.capacity - out.volume;
      out.warnings.push('starting level lowered to ' + out.startLevel + ' so the object fits');
    }

    // locked is true from the app, or "1" / "true" from the URL
    out.locked = raw.locked === true || raw.locked === 'true' || raw.locked === '1' || raw.locked === 1;
    return out;
  }

  var model = {
    LIMITS: LIMITS,
    normaliseParams: normaliseParams,
    POSITIONS: POSITIONS,
    clamp: clamp,
    roundTo: roundTo,
    massFromDensity: massFromDensity,
    densityOf: densityOf,
    levelAfter: levelAfter,
    displacedVolume: displacedVolume,
    wouldOverflow: wouldOverflow,
    minCustomMass: minCustomMass,
    clampCustomMass: clampCustomMass,
    balanceReading: balanceReading,
    maxWater: maxWater,
    pour: pour,
    spill: spill,
    levelWithObject: levelWithObject,
    isCovered: isCovered
  };

  // In Node, hand the model to whoever require()d us. In the browser, put it on window.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  } else {
    root.SKUU_MODEL = model;
  }
})(typeof window !== 'undefined' ? window : this);