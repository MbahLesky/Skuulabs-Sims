/*
 * TITRATION MODEL: the science of the sim, with no drawing and no page in it.
 *
 * Pure functions: numbers in, numbers out. Units: cm3 (volumes), mol/dm3 (concentrations),
 * g/dm3 (mass concentration). The model keeps full precision; rounding is only for display
 * and for the readings a learner writes down.
 *
 * The set-up, as in a GCE paper: FA 1 (the acid, unknown concentration) is in the burette.
 * 25.0 cm3 of FA 2 (the base, known concentration) is pipetted into the conical flask.
 *
 * Colours are NOT stored here: they live in the indicators component. The model only says
 * how far the indicator has turned towards its acid colour (0 = alkali colour, 1 = acid colour).
 *
 * In the browser this adds window.SKUU_MODEL; in Node (for the tests) it is require()d.
 */
(function (root) {
  var LIMITS = {
    pipette: 25.0,                         // cm3 of FA 2 in the flask
    burette: 50,                           // the burette's scale, cm3
    drop: 0.05,                            // one drop, cm3 (also the reading precision)
    concordant: 0.10,                      // titres within this agree, cm3
    endPoint: { min: 19, max: 27 },        // a random unknown gives a titre in this range, cm3
    fixedEndPoint: { min: 10, max: 45 },   // a teacher's fixed concentration must keep it here
    initial: { min: 0, max: 1.5 },         // the burette's random starting reading, cm3
    overshoot: 0.10,                       // past the end point by more than this = overshot, cm3
    answerTolerance: 0.02                  // a typed concentration within 2% is right
  };

  // The reactions. acidPerBase: moles of acid that react with one mole of base.
  var REACTIONS = {
    hclNaoh: {
      acid: 'HCl', base: 'NaOH', baseConc: 0.100, acidPerBase: 1, acidMr: 36.5,
      equation: 'HCl + NaOH → NaCl + H₂O', strongBase: true
    },
    h2so4Naoh: {
      acid: 'H₂SO₄', base: 'NaOH', baseConc: 0.100, acidPerBase: 0.5, acidMr: 98,
      equation: 'H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O', strongBase: true
    },
    hclNa2co3: {
      acid: 'HCl', base: 'Na₂CO₃', baseConc: 0.050, acidPerBase: 2, acidMr: 36.5,
      equation: '2HCl + Na₂CO₃ → 2NaCl + H₂O + CO₂', strongBase: false
    }
  };
  var REACTION_IDS = ['hclNaoh', 'h2so4Naoh', 'hclNa2co3'];
  var INDICATOR_IDS = ['methylOrange', 'phenolphthalein'];

  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }

  // A small seeded random generator (mulberry32): the same seed always gives the same numbers,
  // so a teacher can give a whole class the same unknown.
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

  // The volume of acid that exactly neutralises the flask: the end point, cm3.
  //   moles of base = c(base) x 25.0 / 1000;  moles of acid = that x acidPerBase
  //   volume of acid = moles of acid / c(acid) x 1000
  function endPoint(reactionId, acidConc) {
    var r = REACTIONS[reactionId];
    var molesAcid = r.baseConc * LIMITS.pipette / 1000 * r.acidPerBase;
    return molesAcid / acidConc * 1000;
  }

  // The concentration of acid that gives this end point (the same sum, turned round).
  function concForEndPoint(reactionId, volume) {
    var r = REACTIONS[reactionId];
    return r.baseConc * LIMITS.pipette * r.acidPerBase / volume;
  }

  // A random unknown: pick a titre in range, find its concentration, round that to 4 decimal
  // places (as a prep room would label it), then work out the exact end point again.
  function makeUnknown(reactionId, rand) {
    var target = LIMITS.endPoint.min + rand() * (LIMITS.endPoint.max - LIMITS.endPoint.min);
    var conc = Math.round(concForEndPoint(reactionId, target) * 10000) / 10000;
    return { acidConc: conc, endPoint: endPoint(reactionId, conc) };
  }

  // A random starting reading: a multiple of 0.05 between 0.00 and 1.50
  function initialReading(rand) {
    var steps = Math.round((LIMITS.initial.max - LIMITS.initial.min) / LIMITS.drop);
    return LIMITS.initial.min + Math.floor(rand() * (steps + 1)) * LIMITS.drop;
  }

  // A smooth step from 0 to 1 as x goes from a to b
  function smooth(x, a, b) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

  // How far the indicator has turned to its acid colour, after `added` cm3 of acid (mixed in).
  // 0 = alkali colour, 1 = acid colour.
  //  - Strong base (NaOH): the pH falls steeply at the end point, so the change takes one drop.
  //    Phenolphthalein goes colourless just at the end point. Methyl orange reaches orange
  //    (0.5) at the end point, and red (1) a couple of drops later.
  //  - Na2CO3 with phenolphthalein: the colour goes at HALF the end point (carbonate turns into
  //    hydrogencarbonate first), and fades slowly. That is why methyl orange is used.
  //  - Na2CO3 with methyl orange: the change is a little less sharp, but at the end point.
  function indicatorAcid(reactionId, indicatorId, added, endPointVolume) {
    var Ve = endPointVolume, w = 0.012;
    var strong = REACTIONS[reactionId].strongBase;
    if (indicatorId === 'phenolphthalein') {
      if (!strong) return smooth(added, Ve * 0.38, Ve * 0.56);
      return sigmoid((added - (Ve - 0.02)) / w);
    }
    if (!strong) w = 0.02;
    return 0.5 * sigmoid((added - (Ve + 0.01)) / w) + 0.5 * sigmoid((added - (Ve + 0.1)) / w);
  }

  // Has this titration gone past the end point by more than the allowed amount?
  function isOvershot(added, endPointVolume) {
    return added > endPointVolume + LIMITS.overshoot;
  }

  // The reading a careful learner writes: to the nearest 0.05, with 2 decimal places
  function roundReading(x) { return Math.round(x / LIMITS.drop) * LIMITS.drop; }
  function formatReading(x) { return roundReading(x).toFixed(2); }

  // Check a typed burette reading against the true one.
  // Returns { ok, reason }: reason is 'empty', 'format' (not 2 decimal places), 'not05' (the last
  // figure must be 0 or 5), or 'value' (more than 0.05 away from the true reading).
  function checkReading(typed, actual) {
    var s = String(typed === undefined || typed === null ? '' : typed).trim().replace(',', '.');
    if (s === '') return { ok: false, reason: 'empty' };
    if (!/^\d{1,2}\.\d{2}$/.test(s)) return { ok: false, reason: 'format' };
    var last = s.charAt(s.length - 1);
    if (last !== '0' && last !== '5') return { ok: false, reason: 'not05' };
    if (Math.abs(Number(s) - actual) > LIMITS.drop + 1e-9) return { ok: false, reason: 'value' };
    return { ok: true, reason: null, value: Number(s) };
  }

  // Volume used = final reading - initial reading (rounded to clean off floating-point noise)
  function titre(finalReading, initial) {
    return Math.round((finalReading - initial) * 100) / 100;
  }

  // From the accurate titres, the largest set that agree within 0.10 cm3. If several sets are
  // equally large, the one with the smallest spread. Returns { indices, mean } or null when
  // no two titres agree.
  function concordant(titres) {
    var list = titres.map(function (v, i) { return { v: v, i: i }; })
      .filter(function (t) { return typeof t.v === 'number' && isFinite(t.v); })
      .sort(function (a, b) { return a.v - b.v; });
    var best = null;
    for (var s = 0; s < list.length; s++) {
      for (var e = s + 1; e < list.length; e++) {
        if (list[e].v - list[s].v > LIMITS.concordant + 1e-9) break;
        var size = e - s + 1, spread = list[e].v - list[s].v;
        if (!best || size > best.size || (size === best.size && spread < best.spread)) {
          best = { size: size, spread: spread, from: s, to: e };
        }
      }
    }
    if (!best) return null;
    var chosen = list.slice(best.from, best.to + 1);
    var sum = chosen.reduce(function (a, t) { return a + t.v; }, 0);
    return {
      indices: chosen.map(function (t) { return t.i; }).sort(function (a, b) { return a - b; }),
      mean: sum / chosen.length
    };
  }

  // The worked calculation, step by step, from the learner's mean titre
  function calculation(reactionId, meanTitre) {
    var r = REACTIONS[reactionId];
    var molesBase = r.baseConc * LIMITS.pipette / 1000;
    var molesAcid = molesBase * r.acidPerBase;
    var acidConc = molesAcid / meanTitre * 1000;
    return {
      baseConc: r.baseConc,
      pipette: LIMITS.pipette,
      molesBase: molesBase,
      acidPerBase: r.acidPerBase,
      molesAcid: molesAcid,
      meanTitre: meanTitre,
      acidConc: acidConc,
      acidMr: r.acidMr,
      massConc: acidConc * r.acidMr
    };
  }

  // Is a typed answer close enough (2%) to the expected one?
  function checkAnswer(typed, expected) {
    var s = String(typed === undefined || typed === null ? '' : typed).trim().replace(',', '.');
    if (s === '') return { ok: false, reason: 'empty' };
    var n = Number(s);
    if (!isFinite(n)) return { ok: false, reason: 'format' };
    return { ok: Math.abs(n - expected) <= Math.abs(expected) * LIMITS.answerTolerance, reason: 'value', value: n };
  }

  // ---------- Technique: what a careless step does to the result ----------
  // The same mistakes a GCE paper asks about under "sources of error".
  var TECHNIQUE = {
    rinseDilution: 0.97,  // a burette or pipette left wet with water (not rinsed with its own
                          // solution) dilutes what goes in it by about 3%
    flaskExtra: 0.5,      // cm3 of FA 2 left on the walls of a flask rinsed with FA 2
    jetAir: 0.3,          // cm3 of air in the jet when the burette is not run off after filling
    funnelHold: 0.3,      // cm3 left in a funnel on the burette; it drips in during the titration
    funnelTime: 20,       // s: how fast that funnel drains (time constant)
    pipetteSlack: 0.004   // a pipette within this share of the mark (0.1 cm3) counts as on it
  };
  var RINSES = {
    burette: ['fa1', 'water', 'none'],
    pipette: ['fa2', 'water', 'none'],
    flask: ['water', 'fa2', 'none']
  };

  // The volume the pipette delivers when filled to `fill` (1 = exactly to the mark)
  function pipetteVolume(fill) { return LIMITS.pipette * fill; }

  // The end point for THIS flask, after the learner's own preparation:
  //   prep.buretteRinse  'fa1' (right), 'water' or 'none' (the acid is diluted: more is needed)
  //   prep.pipetteRinse  'fa2' (right), 'water' or 'none' (the base is diluted: less is needed)
  //   prep.flaskRinse    'water' or 'none' (right), 'fa2' (extra base on the walls: more needed)
  //   prep.pipetteVolume cm3 actually pipetted
  function endPointFor(reactionId, acidConc, prep) {
    var r = REACTIONS[reactionId];
    var acid = acidConc * (prep.buretteRinse === 'fa1' ? 1 : TECHNIQUE.rinseDilution);
    var baseVolume = (prep.pipetteVolume === undefined ? LIMITS.pipette : prep.pipetteVolume) *
      (prep.pipetteRinse === 'fa2' ? 1 : TECHNIQUE.rinseDilution);
    if (prep.flaskRinse === 'fa2') baseVolume += TECHNIQUE.flaskExtra;
    return r.baseConc * baseVolume / 1000 * r.acidPerBase / acid * 1000;
  }

  // Liquid leaving the tap first fills an empty jet. Returns how much really comes out, and the
  // air left in the jet. (The reading still goes up by the full amount: that is the error.)
  function throughJet(volume, air) {
    var fill = Math.min(volume, air);
    return { out: volume - fill, air: air - fill };
  }

  // A funnel left in the burette drains into it: how much is left after dt seconds
  function funnelLeft(amount, dt) {
    return amount * Math.exp(-dt / TECHNIQUE.funnelTime);
  }

  // Reading the scale with the eye above or below the meniscus (parallax). eyeAbove is how far
  // the eye is above the meniscus, in pixels. Looking down on a burette, the mark that lines up
  // with the meniscus is further down the scale, so the reading looks too LARGE; looking up, too
  // small. Within 6 pixels the eye counts as level. Returns the error, cm3 (at most 0.4).
  function parallax(eyeAbove) {
    if (Math.abs(eyeAbove) < 6) return 0;
    return clamp(eyeAbove * 0.003, -0.4, 0.4);
  }

  // What went wrong in one titration, and which way it pushed the titre.
  // run: { buretteRinse, pipetteRinse, flaskRinse, pipetteFill, jetAir, funnel }
  // Returns a list of { id, effect } with effect 'larger' or 'smaller'.
  function techniqueReport(run) {
    var out = [];
    if (run.buretteRinse !== 'fa1') out.push({ id: 'buretteRinse', effect: 'larger' });
    if (run.pipetteRinse !== 'fa2') out.push({ id: 'pipetteRinse', effect: 'smaller' });
    if (run.flaskRinse === 'fa2') out.push({ id: 'flaskRinse', effect: 'larger' });
    if (run.pipetteFill > 1 + TECHNIQUE.pipetteSlack) out.push({ id: 'pipetteHigh', effect: 'larger' });
    if (run.pipetteFill < 1 - TECHNIQUE.pipetteSlack) out.push({ id: 'pipetteLow', effect: 'smaller' });
    if (run.jetAir > 0.01) out.push({ id: 'jetAir', effect: 'larger' });
    if (run.funnel) out.push({ id: 'funnel', effect: 'smaller' });
    return out;
  }

  // Teacher settings from the app (SKUU_PARAMS) or the address. Anything wrong is left at its
  // default, with a warning. A fixed concentration is kept only if its titre fits the burette.
  function normaliseParams(raw) {
    raw = raw || {};
    var out = { reaction: 'hclNaoh', concentration: null, indicator: null, locked: false, seed: null, warnings: [] };

    if (raw.reaction !== undefined) {
      if (REACTION_IDS.indexOf(raw.reaction) !== -1) out.reaction = raw.reaction;
      else out.warnings.push('unknown reaction "' + raw.reaction + '"');
    }
    if (raw.indicator !== undefined && raw.indicator !== '') {
      if (INDICATOR_IDS.indexOf(raw.indicator) !== -1) out.indicator = raw.indicator;
      else out.warnings.push('unknown indicator "' + raw.indicator + '"');
    }
    if (raw.concentration !== undefined && raw.concentration !== '') {
      var c = Number(raw.concentration);
      if (!isFinite(c) || c <= 0) out.warnings.push('concentration must be a positive number');
      else {
        var lo = concForEndPoint(out.reaction, LIMITS.fixedEndPoint.max);
        var hi = concForEndPoint(out.reaction, LIMITS.fixedEndPoint.min);
        out.concentration = clamp(c, lo, hi);
        if (out.concentration !== c) out.warnings.push('concentration moved to ' + out.concentration.toFixed(4) + ' so the titre fits the burette');
      }
    }
    if (raw.seed !== undefined && raw.seed !== '') {
      var s = Number(raw.seed);
      if (isFinite(s)) out.seed = Math.floor(Math.abs(s));
      else out.warnings.push('seed must be a number');
    }
    out.locked = raw.locked === true || raw.locked === 'true' || raw.locked === '1' || raw.locked === 1;
    return out;
  }

  var model = {
    LIMITS: LIMITS,
    REACTIONS: REACTIONS,
    REACTION_IDS: REACTION_IDS,
    INDICATOR_IDS: INDICATOR_IDS,
    clamp: clamp,
    rng: rng,
    endPoint: endPoint,
    concForEndPoint: concForEndPoint,
    makeUnknown: makeUnknown,
    initialReading: initialReading,
    indicatorAcid: indicatorAcid,
    isOvershot: isOvershot,
    roundReading: roundReading,
    formatReading: formatReading,
    checkReading: checkReading,
    titre: titre,
    concordant: concordant,
    calculation: calculation,
    checkAnswer: checkAnswer,
    normaliseParams: normaliseParams,
    TECHNIQUE: TECHNIQUE,
    RINSES: RINSES,
    pipetteVolume: pipetteVolume,
    endPointFor: endPointFor,
    throughJet: throughJet,
    funnelLeft: funnelLeft,
    parallax: parallax,
    techniqueReport: techniqueReport
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  } else {
    root.SKUU_MODEL = model;
  }
})(typeof window !== 'undefined' ? window : this);
