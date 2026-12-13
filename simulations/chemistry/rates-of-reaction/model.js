/*
 * RATES OF REACTION MODEL: the chemistry of the sim, with no drawing and no page in it.
 *
 * GCE O Level Chemistry: the effect of temperature on the rate of the reaction between
 * sodium thiosulfate (FA 1) and hydrochloric acid (FA 2):
 *     Na2S2O3(aq) + 2HCl(aq) -> 2NaCl(aq) + SO2(g) + S(s) + H2O(l)
 * The sulfur forms as a pale yellow cloud. The flask stands on a paper marked with a cross,
 * and the time t for the cross to disappear (seen from above) is measured at several
 * temperatures. The rate is taken as 1/t: the higher the temperature, the shorter t.
 *
 * What the learner can get wrong, and what it does (mistakes are taught after, never stopped):
 *   - not 50 cm³ of FA 1 or not 5 cm³ of FA 2: not a fair test (the concentration changes the rate)
 *   - the temperature misread, or the water bath's setting typed instead of the mixture's
 *   - the stopwatch started late or early (not as the acid goes in)
 *   - the stopwatch stopped while the cross could still be seen, or long after it went
 *
 * Units: cm³ (volumes), °C (temperatures), s (times).
 * In the browser this adds window.SKUU_MODEL; in Node (for the tests) it is require()d.
 */
(function (root) {
  var LIMITS = {
    room: 20,                // °C: the lab, and FA 2 straight from the bottle
    fa1: 50,                 // cm³ of FA 1 the procedure asks for
    fa2: 5,                  // cm³ of FA 2
    fa1Tolerance: 2.5,       // cm³: closer than this is the same volume, for a measuring cylinder
    fa2Tolerance: 0.5,
    cylA: 100,               // cm³: the measuring cylinder for FA 1
    cylB: 10,                // cm³: the small one for FA 2
    tRoom: 60,               // s for the cross to go at 20 °C, with 50 cm³ and 5 cm³
    activation: 42000,       // J/mol: the rate about doubles for every 10 °C near room temperature
    warmTau: 6,              // s: how fast the flask warms in the water bath
    coolTau: 400,            // s: how fast it cools on the bench
    baths: [30, 40, 50, 60], // °C: the water bath's settings (and Off: room temperature)
    tempTolerance: 1.0,      // °C: a reading this close counts as right (1 °C divisions)
    lagTolerance: 1.5,       // s: the stopwatch started this close to the acid going in is fine
    stopEarly: 0.93,         // stopped before this share of the time: the cross could still be seen
    stopLate: 1.15,          // stopped after this share of the time (and 1.5 s or more late)
    readingsNeeded: 5,       // temperatures before the graph
    maxReadings: 8           // rows in the table
  };
  var TARGETS = [20, 30, 40, 50, 60];   // the temperatures the card suggests, in order
  var R = 8.314;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // How many times faster the reaction is at T °C than at room temperature (Arrhenius)
  function speedUp(T) {
    return Math.exp(LIMITS.activation / R * (1 / (LIMITS.room + 273.15) - 1 / (T + 273.15)));
  }

  // The time, in s, for the cross to disappear: v1 cm³ of FA 1 and v2 cm³ of FA 2, mixed at T °C.
  // More thiosulfate: the sulfur builds up faster under the same base, so the cross goes sooner.
  // More acid speeds it up a little. No acid or no thiosulfate: no reaction (Infinity).
  function crossTime(T, v1, v2) {
    if (!(v1 > 0) || !(v2 > 0)) return Infinity;
    return LIMITS.tRoom * (LIMITS.fa1 / v1) * Math.pow(LIMITS.fa2 / v2, 0.25) / speedUp(T);
  }

  // How well the cross shows through the mixture, from 1 (clear) to 0 (gone), at a share
  // tau of the time for it to disappear. It fades slowly, then quickly, as a real one does.
  function crossContrast(tau) {
    if (!(tau > 0)) return 1;
    return clamp(1 - Math.pow(tau, 2.2), 0, 1);
  }

  // How cloudy the mixture looks from the side, from 0 to 0.95
  function cloudiness(tau) {
    if (!(tau > 0)) return 0;
    return clamp(0.9 * Math.pow(tau, 1.5), 0, 0.95);
  }

  // The flask's temperature after dt seconds, moving towards target with time constant tau
  function approach(T, target, dt, tau) {
    return target + (T - target) * Math.exp(-dt / tau);
  }

  // The temperature of the mixture t seconds after it was T0 on the bench
  function cooled(T0, t) { return approach(T0, LIMITS.room, t, LIMITS.coolTau); }

  // A number as the learner typed it ("42,5" or "42.5"), or null
  function parseNumber(text) {
    if (text === null || text === undefined) return null;
    var s = String(text).trim().replace(',', '.');
    if (!/^[0-9]*\.?[0-9]+$|^[0-9]+\.$/.test(s)) return null;
    var v = Number(s);
    return isFinite(v) ? v : null;
  }

  // The temperature the learner typed, against the mixture's during the reaction
  // (it was T0 as the acid went in and T1 as the cross went):
  //   'ok', 'bath' (the water bath's setting, not the mixture's), 'misread', or 'none'
  function checkTemp(typed, T0, T1, bath) {
    if (typed === null || typed === undefined || !isFinite(typed)) return 'none';
    var lo = Math.min(T0, T1) - LIMITS.tempTolerance, hi = Math.max(T0, T1) + LIMITS.tempTolerance;
    if (typed >= lo && typed <= hi) return 'ok';
    if (bath && Math.abs(typed - bath) < 0.01) return 'bath';
    return 'misread';
  }

  // A row of the results table: what the learner typed and what really happened.
  //   row = { temp: typed °C or null, time: s on the stopwatch or null, T0, T1: °C,
  //           v1, v2: cm³, tTrue: s, lag: s (the stopwatch started after the acid went in;
  //           below 0 if before), tau: when it stopped, as a share of tTrue, bath: °C or 0 }
  function rowComplete(row) {
    return row.temp !== null && row.time !== null && row.time > 0;
  }

  // The rate, as 1/t in s⁻¹
  function rate(row) { return row.time ? 1 / row.time : null; }

  // What went wrong in a row, as a list of mistake keys (empty if nothing)
  function rowMistakes(row) {
    var out = [];
    if (row.time === null) return out;
    if (Math.abs(row.v1 - LIMITS.fa1) > LIMITS.fa1Tolerance) out.push('fa1Volume');
    if (Math.abs(row.v2 - LIMITS.fa2) > LIMITS.fa2Tolerance) out.push('fa2Volume');
    var temp = checkTemp(row.temp, row.T0, row.T1, row.bath);
    if (temp === 'bath') out.push('tempBath');
    else if (temp === 'misread') out.push('tempMisread');
    if (row.lag > LIMITS.lagTolerance) out.push('startLate');
    else if (row.lag < -LIMITS.lagTolerance) out.push('startEarly');
    if (row.tau < LIMITS.stopEarly) out.push('stopEarly');
    else if (row.tau > LIMITS.stopLate && (row.tau - 1) * row.tTrue > 1.5) out.push('stopLate');
    return out;
  }

  // The points of the graph: temperature (°C) against the rate 1/t (s⁻¹)
  function points(rows) {
    return rows.filter(rowComplete).map(function (row) { return { x: row.temp, y: 1 / row.time }; });
  }

  // Does the rate go up with the temperature in these points? 'up', 'down' or 'mixed'
  function trend(pts) {
    var s = pts.slice().sort(function (a, b) { return a.x - b.x; });
    var up = 0, down = 0;
    for (var i = 1; i < s.length; i++) {
      if (s[i].x - s[i - 1].x < 2) continue;
      if (s[i].y > s[i - 1].y) up++; else if (s[i].y < s[i - 1].y) down++;
    }
    if (up && !down) return 'up';
    if (down && !up) return 'down';
    return 'mixed';
  }

  // The answers to the two questions at the end, and which are right
  var ANSWERS = { trend: ['faster', 'slower', 'same'], why: ['collisions', 'bigger', 'more'] };
  var RIGHT = { trend: 'faster', why: 'collisions' };
  function answerRight(question, answer) { return RIGHT[question] === answer; }

  // The temperature the card asks for next: the first target not yet used (within 4 °C)
  function nextTarget(usedTemps) {
    for (var i = 0; i < TARGETS.length; i++) {
      var taken = usedTemps.some(function (T) { return Math.abs(T - TARGETS[i]) < 4; });
      if (!taken) return TARGETS[i];
    }
    return null;
  }

  // Check every parameter from the teacher or the app; keep only good values
  //   readings=6  temperatures needed before the graph (5 to 8)
  //   locked=1    the teacher has set the experiment up
  function normaliseParams(raw) {
    raw = raw || {};
    var out = { readings: LIMITS.readingsNeeded, locked: false, warnings: [] };
    if (raw.readings !== undefined && raw.readings !== '') {
      var n = Number(raw.readings);
      if (isFinite(n) && n === Math.floor(n) && n >= 3 && n <= LIMITS.maxReadings) out.readings = n;
      else out.warnings.push('readings must be a whole number from 3 to ' + LIMITS.maxReadings);
    }
    out.locked = raw.locked === true || raw.locked === '1' || raw.locked === 'true' || raw.locked === 1;
    return out;
  }

  var model = {
    LIMITS: LIMITS,
    TARGETS: TARGETS,
    ANSWERS: ANSWERS,
    clamp: clamp,
    speedUp: speedUp,
    crossTime: crossTime,
    crossContrast: crossContrast,
    cloudiness: cloudiness,
    approach: approach,
    cooled: cooled,
    parseNumber: parseNumber,
    checkTemp: checkTemp,
    rowComplete: rowComplete,
    rate: rate,
    rowMistakes: rowMistakes,
    points: points,
    trend: trend,
    answerRight: answerRight,
    nextTarget: nextTarget,
    normaliseParams: normaliseParams
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  } else {
    root.SKUU_MODEL = model;
  }
})(typeof window !== 'undefined' ? window : this);
