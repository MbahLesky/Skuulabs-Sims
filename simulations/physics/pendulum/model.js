/*
 * SIMPLE PENDULUM MODEL: the physics of the sim, with no drawing and no page in it.
 *
 * GCE O Level Physics: a small bob hangs on a thread from a split cork. For several lengths l
 * (from the bottom of the cork to the CENTRE of the bob), the learner times a number of
 * complete oscillations, works out the period T and plots T² against l. The graph is a
 * straight line through the origin, of gradient 4π²/g, so g = 4π² ÷ gradient.
 *
 * What the learner can get wrong, and what it does (mistakes are taught after, never stopped):
 *   - l measured to the top or the bottom of the bob: every point moves sideways by the bob's
 *     radius. The line no longer goes through the origin, but its gradient (and g) is unchanged.
 *   - too few oscillations timed: the learner's own reaction time (about 0.2 s at the start and
 *     at the stop) is a big share of a short time.
 *   - oscillations miscounted (often by counting "1" as the bob is let go).
 *   - a large swing (more than about 15°): the period is a little longer than 2π√(l/g).
 *   - a line of best fit that does not follow the points.
 *
 * Units: cm (lengths, as on the metre rule), s (times), radians (angles), m/s² (g).
 * In the browser this adds window.SKUU_MODEL; in Node (for the tests) it is require()d.
 */
(function (root) {
  var LIMITS = {
    g: 9.81,                 // m/s², the true value in the lab
    minLength: 15,           // cm: the shortest the thread can be pulled through the cork
    maxLength: 80,           // cm: the longest that fits above the bench
    bobDiameter: 2.0,        // cm
    maxAngle: 0.8,           // rad (about 46°): as far as the bob can be pulled aside
    bigAngle: 15 * Math.PI / 180,   // rad: above this the period is noticeably longer
    damping: 0.006,          // 1/s: the swing dies away slowly (air)
    lengthTolerance: 0.3,    // cm: a reading this close counts as right (bob centre by eye)
    countTolerance: 0.4,     // oscillations: the count may be out by reaction time, not by a swing
    fewSwings: 10,           // fewer oscillations than this: reaction time spoils the timing
    readingsNeeded: 5,       // lengths before the graph can be drawn
    maxReadings: 8,          // rows in the table
    lineTolerance: 0.06      // the learner's gradient may differ from the best fit by this share
  };
  var TARGETS = [30, 40, 50, 60, 70, 80];   // the lengths the card suggests, in order

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // The period, in s, of a pendulum of length l cm, let go from angle theta (rad).
  // 2π√(l/g) for a small swing, a little longer for a big one (the first two terms of the series).
  function period(lengthCm, theta) {
    var t0 = 2 * Math.PI * Math.sqrt((lengthCm / 100) / LIMITS.g);
    var a = Math.abs(theta || 0);
    return t0 * (1 + a * a / 16 + 11 * Math.pow(a, 4) / 3072);
  }

  // The angle of the swing, t seconds after the bob was let go from theta0
  function angleAt(t, theta0, T) {
    return theta0 * Math.exp(-LIMITS.damping * t) * Math.cos(2 * Math.PI * t / T);
  }

  // How many oscillations really happened in a timing of t seconds
  function oscillations(t, T) { return T > 0 ? t / T : 0; }

  // The length the learner typed, against the true one (to the centre of the bob)
  //   'ok', 'top' (measured to the top of the bob), 'bottom', 'misread', or 'none'
  function checkLength(typed, trueCentre) {
    if (typed === null || typed === undefined || !isFinite(typed)) return 'none';
    var r = LIMITS.bobDiameter / 2, tol = LIMITS.lengthTolerance;
    if (Math.abs(typed - trueCentre) <= tol) return 'ok';
    if (Math.abs(typed - (trueCentre - r)) <= tol) return 'top';
    if (Math.abs(typed - (trueCentre + r)) <= tol) return 'bottom';
    return 'misread';
  }

  // The count the learner typed, against what the stopwatch really timed
  function checkCount(n, t, T) {
    return Math.abs(n - oscillations(t, T)) <= LIMITS.countTolerance;
  }

  // A number as the learner typed it ("50,3" or "50.3"), or null
  function parseNumber(text) {
    if (text === null || text === undefined) return null;
    var s = String(text).trim().replace(',', '.');
    if (!/^[0-9]*\.?[0-9]+$|^[0-9]+\.$/.test(s)) return null;
    var v = Number(s);
    return isFinite(v) ? v : null;
  }

  // A whole number of oscillations, or null
  function parseCount(text) {
    var v = parseNumber(text);
    return v !== null && v >= 1 && v === Math.floor(v) ? v : null;
  }

  // A row of the results table: what the learner typed and what really happened.
  //   row = { l: typed cm or null, n: typed count or null, lTrue: cm, angle: rad,
  //           times: [s, ...], periods: [true period of each timing, s] }
  // The period the learner gets from it: the mean time divided by n.
  function meanTime(row) {
    if (!row.times.length) return null;
    return row.times.reduce(function (a, b) { return a + b; }, 0) / row.times.length;
  }

  function rowPeriod(row) {
    var t = meanTime(row);
    return t !== null && row.n ? t / row.n : null;
  }

  // A row ready for the graph: a length, a count and at least one timing
  function rowComplete(row) {
    return row.l !== null && row.l > 0 && row.n !== null && row.times.length > 0;
  }

  // What went wrong in a row, as a list of mistake keys (empty if nothing)
  function rowMistakes(row) {
    var out = [];
    var len = checkLength(row.l, row.lTrue);
    if (len === 'top') out.push('lengthTop');
    else if (len === 'bottom') out.push('lengthBottom');
    else if (len === 'misread') out.push('lengthMisread');
    if (row.n !== null) {
      var miscounted = row.times.some(function (t, i) { return !checkCount(row.n, t, row.periods[i]); });
      if (miscounted) out.push('miscount');
      if (row.n < LIMITS.fewSwings) out.push('fewSwings');
    }
    if (Math.abs(row.angle) > LIMITS.bigAngle) out.push('bigAngle');
    return out;
  }

  // The points of the graph: l (cm) against T² (s²), from what the learner recorded
  function points(rows) {
    return rows.filter(rowComplete).map(function (row) {
      var T = rowPeriod(row);
      return { x: row.l, y: T * T };
    });
  }

  // The least-squares straight line through the points: { m, c } with y = m x + c
  function bestFit(pts) {
    var n = pts.length;
    if (n < 2) return null;
    var sx = 0, sy = 0, sxx = 0, sxy = 0;
    pts.forEach(function (p) { sx += p.x; sy += p.y; sxx += p.x * p.x; sxy += p.x * p.y; });
    var d = n * sxx - sx * sx;
    if (!d) return null;
    var m = (n * sxy - sx * sy) / d;
    return { m: m, c: (sy - m * sx) / n };
  }

  // The line through two points (the ends the learner dragged)
  function lineThrough(a, b) {
    if (b.x === a.x) return null;
    var m = (b.y - a.y) / (b.x - a.x);
    return { m: m, c: a.y - m * a.x };
  }

  // g, in m/s², from a gradient of T² against l in s² per cm
  function gFromGradient(m) {
    return m > 0 ? 4 * Math.PI * Math.PI / (m * 100) : null;
  }

  // Is the learner's line a fair line of best fit through their points?
  function lineFair(line, pts) {
    var fit = bestFit(pts);
    if (!line || !fit || fit.m <= 0) return false;
    return Math.abs(line.m - fit.m) / fit.m <= LIMITS.lineTolerance;
  }

  // The length the card asks for next: the first target not yet used (within 3 cm)
  function nextTarget(usedLengths) {
    for (var i = 0; i < TARGETS.length; i++) {
      var taken = usedLengths.some(function (l) { return Math.abs(l - TARGETS[i]) < 3; });
      if (!taken) return TARGETS[i];
    }
    return null;
  }

  // Check every parameter from the teacher or the app; keep only good values
  //   readings=6  lengths needed before the graph (5 to 8)
  //   locked=1    the teacher has set the experiment up
  function normaliseParams(raw) {
    raw = raw || {};
    var out = { readings: LIMITS.readingsNeeded, locked: false, warnings: [] };
    if (raw.readings !== undefined && raw.readings !== '') {
      var n = Number(raw.readings);
      if (isFinite(n) && n === Math.floor(n) && n >= 5 && n <= LIMITS.maxReadings) out.readings = n;
      else out.warnings.push('readings must be a whole number from 5 to ' + LIMITS.maxReadings);
    }
    out.locked = raw.locked === true || raw.locked === '1' || raw.locked === 'true' || raw.locked === 1;
    return out;
  }

  var model = {
    LIMITS: LIMITS,
    TARGETS: TARGETS,
    clamp: clamp,
    period: period,
    angleAt: angleAt,
    oscillations: oscillations,
    checkLength: checkLength,
    checkCount: checkCount,
    parseNumber: parseNumber,
    parseCount: parseCount,
    meanTime: meanTime,
    rowPeriod: rowPeriod,
    rowComplete: rowComplete,
    rowMistakes: rowMistakes,
    points: points,
    bestFit: bestFit,
    lineThrough: lineThrough,
    gFromGradient: gFromGradient,
    lineFair: lineFair,
    nextTarget: nextTarget,
    normaliseParams: normaliseParams
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  } else {
    root.SKUU_MODEL = model;
  }
})(typeof window !== 'undefined' ? window : this);
