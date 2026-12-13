/*
 * OSMOSIS MODEL: the biology of the sim, with no drawing and no page in it.
 *
 * GCE O Level Biology: osmosis in potato tissue. Strips of potato are blotted and weighed,
 * left in sucrose solutions of several concentrations, then blotted and weighed again. The
 * percentage change in mass is plotted against the concentration. In weak solutions water
 * enters the cells by osmosis and the strips gain mass; in strong ones water leaves and they
 * lose mass. Where the line crosses 0 % the solution has the same water potential as the
 * cells: no net movement of water.
 *
 * What the learner can get wrong, and what it does (mistakes are taught after, never stopped):
 *   - a strip weighed without blotting: the liquid on its surface is weighed too
 *   - the balance misread, or the mass typed in the wrong row (no reading matches it)
 *   - a strip never weighed (before or after) but a mass typed for it
 *   - a strip taken out too soon: it has not finished gaining or losing water
 *
 * Units: g (masses), mol/dm³ (concentrations), min (times).
 * In the browser this adds window.SKUU_MODEL; in Node (for the tests) it is require()d.
 */
(function (root) {
  var LIMITS = {
    concs: [0, 0.2, 0.4, 0.6, 0.8],   // mol/dm³ of sucrose in the five tubes
    soak: 30,                // min: how long the procedure says to leave the strips
    soakShort: 25,           // min: taken out before this, the strip had not finished changing
    tau: 8,                  // min: how fast a strip gains or loses water
    maxChange: 0.30,         // the most a strip can gain or lose, as a share of its mass
    spread: 0.45,            // mol/dm³: how quickly the change levels off away from the cells' concentration
    ceqMin: 0.26,            // mol/dm³: the cells' concentration differs from potato to potato
    ceqMax: 0.36,
    massMin: 1.80,           // g: the strips are cut by hand, so they are not all the same
    massMax: 2.60,
    wetFresh: 0.04,          // g of sap on a freshly cut strip
    wetSoaked: 0.15,         // g of solution on a strip just out of a tube
    massTolerance: 0.005,    // g: a typed mass this close to a reading is that reading (2 d.p.)
    crossTolerance: 0.05,    // mol/dm³: reading the crossing off the graph, near enough
    waits: [5, 10, 30]       // min: the Wait buttons
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // A small repeatable random number maker (mulberry32): the same seed, the same potato
  function rng(seed) {
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // The potato for a seed: its cells' concentration, and strip number i's mass and its own
  // small difference from the others (every potato strip varies a little)
  function potato(seed) {
    var r = rng(seed);
    var ceq = LIMITS.ceqMin + (LIMITS.ceqMax - LIMITS.ceqMin) * r();
    ceq = Math.round(ceq * 1000) / 1000;
    return {
      seed: seed,
      ceq: ceq,
      strip: function (i) {
        var s = rng((Number(seed) >>> 0) * 31 + i * 7919 + 17);
        var m0 = LIMITS.massMin + (LIMITS.massMax - LIMITS.massMin) * s();
        return { m0: Math.round(m0 * 1000) / 1000, dev: (s() - 0.5) * 0.024 };
      }
    };
  }

  // The share of its mass a strip ends up gaining (+) or losing (-) in sucrose of
  // concentration c, when its cells match ceq. It levels off: the cells can only lose or take
  // up so much water. dev is the strip's own small difference.
  function equilibrium(c, ceq, dev) {
    return LIMITS.maxChange * Math.tanh((ceq - c) / LIMITS.spread) + (dev || 0);
  }

  // The strip's change after dt more minutes in the solution, heading for target
  function soakStep(f, target, dt) {
    if (!(dt > 0)) return f;
    return target + (f - target) * Math.exp(-dt / LIMITS.tau);
  }

  // A strip's mass of tissue (g), from its mass when cut and its change so far
  function tissueMass(m0, f) { return m0 * (1 + (f || 0)); }

  // What the balance shows for a strip: its tissue and the liquid on it, to 0.01 g
  function reading(mass, wet) { return Math.round((mass + (wet || 0)) * 100) / 100; }

  // A number as the learner typed it ("2,34" or "2.34"), or null
  function parseNumber(text) {
    if (text === null || text === undefined) return null;
    var s = String(text).trim().replace(',', '.');
    if (!/^[0-9]*\.?[0-9]+$|^[0-9]+\.$/.test(s)) return null;
    var v = Number(s);
    return isFinite(v) ? v : null;
  }

  // The percentage change in mass, from the start and end masses
  function percentChange(m0, m1) {
    if (!(m0 > 0) || m1 === null || m1 === undefined || !isFinite(m1)) return null;
    return (m1 - m0) / m0 * 100;
  }

  // The reading at a stage (0: before the solution, 1: after) that a typed mass is, or null.
  //   readings: [{ v: g, wet: true/false, stage: 0 or 1, soak: min }]
  function matchReading(typed, readings, stage) {
    if (typed === null || typed === undefined) return null;
    var rs = (readings || []).filter(function (r) { return r.stage === stage; });
    for (var i = rs.length - 1; i >= 0; i--) {
      if (Math.abs(rs[i].v - typed) <= LIMITS.massTolerance) return rs[i];
    }
    return null;
  }

  function lastReading(readings, stage) {
    var rs = (readings || []).filter(function (r) { return r.stage === stage; });
    return rs.length ? rs[rs.length - 1] : null;
  }

  // A row of the results table: one concentration.
  //   row = { m0, m1: masses typed (g) or null, readings: the balance readings of the strip
  //           that went into this row's tube }
  function rowComplete(row) { return row.m0 !== null && row.m1 !== null && row.m0 > 0; }

  // What went wrong in a row, as a list of mistake keys (empty if nothing)
  function rowMistakes(row) {
    var out = [];
    var rs = row.readings || [];
    [0, 1].forEach(function (stage) {
      var typed = stage === 0 ? row.m0 : row.m1;
      if (typed === null || typed === undefined) return;
      var last = lastReading(rs, stage);
      if (!last) { out.push('noWeigh' + stage); return; }
      var m = matchReading(typed, rs, stage);
      if (!m) out.push('misread' + stage);
      else if (m.wet) out.push('wet' + stage);
      if (stage === 1 && (m || last).soak < LIMITS.soakShort) out.push('short');
    });
    return out;
  }

  // The points of the graph: concentration against the percentage change in mass
  function points(rows) {
    return rows.filter(rowComplete).map(function (row) {
      return { x: row.c, y: percentChange(row.m0, row.m1) };
    });
  }

  // Where the points cross 0 %, going from gaining to losing mass (straight lines between
  // neighbouring points), or null if they never do
  function crossing(pts) {
    var s = pts.slice().sort(function (a, b) { return a.x - b.x; });
    for (var i = 0; i < s.length; i++) {
      if (s[i].y === 0) return s[i].x;
      if (i > 0 && s[i - 1].y > 0 && s[i].y < 0) {
        var a = s[i - 1], b = s[i];
        return a.x + (b.x - a.x) * a.y / (a.y - b.y);
      }
    }
    return null;
  }

  // The concentration the learner read off the graph, against where their own points cross:
  //   'ok', 'off' (too far from it), 'noCross' (their points never cross 0 %) or 'none'
  function checkCross(typed, pts) {
    if (typed === null || typed === undefined || !isFinite(typed)) return 'none';
    var x = crossing(pts);
    if (x === null) return 'noCross';
    return Math.abs(typed - x) <= LIMITS.crossTolerance ? 'ok' : 'off';
  }

  // The questions at the end, and which answers are right
  var ANSWERS = {
    why: ['osmosis', 'sugar', 'sponge'],
    percent: ['different', 'accurate', 'negative']
  };
  var RIGHT = { why: 'osmosis', percent: 'different' };
  function answerRight(question, answer) { return RIGHT[question] === answer; }

  // Check every parameter from the teacher or the app; keep only good values
  //   seed=123   the same potato every time (otherwise a new one each visit)
  //   locked=1   the teacher has set the experiment up
  function normaliseParams(raw, randomSeed) {
    raw = raw || {};
    var out = { seed: randomSeed === undefined ? 1 : randomSeed, locked: false, warnings: [] };
    if (raw.seed !== undefined && raw.seed !== '') {
      var n = Number(raw.seed);
      if (isFinite(n) && n === Math.floor(n) && n >= 1 && n < 4294967296) out.seed = n;
      else out.warnings.push('seed must be a whole number from 1');
    }
    out.locked = raw.locked === true || raw.locked === '1' || raw.locked === 'true' || raw.locked === 1;
    return out;
  }

  var model = {
    LIMITS: LIMITS,
    ANSWERS: ANSWERS,
    clamp: clamp,
    rng: rng,
    potato: potato,
    equilibrium: equilibrium,
    soakStep: soakStep,
    tissueMass: tissueMass,
    reading: reading,
    parseNumber: parseNumber,
    percentChange: percentChange,
    matchReading: matchReading,
    lastReading: lastReading,
    rowComplete: rowComplete,
    rowMistakes: rowMistakes,
    points: points,
    crossing: crossing,
    checkCross: checkCross,
    answerRight: answerRight,
    normaliseParams: normaliseParams
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  } else {
    root.SKUU_MODEL = model;
  }
})(typeof window !== 'undefined' ? window : this);
