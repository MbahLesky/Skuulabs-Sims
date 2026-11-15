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
    customMinDensity: 1.1                       // Custom objects must sink: density at least this, g/cm3
  };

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

  var model = {
    LIMITS: LIMITS,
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
    balanceReading: balanceReading
  };

  // In Node, hand the model to whoever require()d us. In the browser, put it on window.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  } else {
    root.SKUU_MODEL = model;
  }
})(typeof window !== 'undefined' ? window : this);