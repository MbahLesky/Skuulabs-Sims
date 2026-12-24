/*
 * PROBABILITY MODEL: the mathematics of the sim, with no drawing and no page in it.
 *
 * Mathematics (secondary, GCE O Level / BEPC): experimental and theoretical probability.
 * The learner throws a fair die (the event: a six) or spins a spinner whose sectors are a half
 * (red), a quarter (blue) and a quarter (yellow) (the event: red). Each trial is tallied; the
 * relative frequency of the event, f / n, is compared with its theoretical probability:
 *   P(six) = 1/6, because the six faces are equally likely and one of them is a six
 *   P(red) = 180/360 = 1/2, because the arrow is equally likely to stop at any angle
 * As the number of trials n grows, the relative frequency settles closer to the probability
 * (it never has to equal it). The expected frequency of the event in n trials is n × P.
 *
 * Nothing is refused: a wrong prediction is kept and drawn on the graph, so the learner sees
 * the results drift away from it, and the review explains it after. Few trials are allowed
 * too; the review says what that does to the estimate.
 *
 * Random numbers come from a small seeded generator, so a test (or ?seed=N) gets the same
 * throws every time. In the browser this adds window.SKUU_MODEL; in Node it is require()d.
 */
(function (root) {
    var EXPERIMENTS = {
        die: {
            outcomes: ['1', '2', '3', '4', '5', '6'],
            weights: [1, 1, 1, 1, 1, 1],
            event: '6',
            p: [1, 6],
            predict: ['1/2', '1/6', '1/5'],      // 1/2: "six or not six"; 1/5: "one of five others"
            expectN: 600,
            expect: [300, 100, 120]
        },
        spinner: {
            outcomes: ['red', 'blue', 'yellow'],
            weights: [180, 90, 90],               // the sectors' angles, clockwise from the top
            event: 'red',
            p: [1, 2],
            predict: ['1/3', '1/2', '1/4'],      // 1/3: "one of three colours"
            expectN: 200,
            expect: [67, 100, 50]
        }
    };
    var KINDS = ['die', 'spinner'];
    var TREND = ['closer', 'exact', 'wilder'];   // closer: right
    var QUESTIONS = ['trend', 'expect'];

    var LIMITS = {
        minTrials: 30,        // trials by hand before the questions are offered
        minTrialsMin: 10,
        minTrialsMax: 100,
        cupDice: 10,          // dice thrown at once from the cup
        classTrials: 300,     // the rest of the class's results, added once
        maxTrials: 5000,      // no more are kept
        fewTrials: 100,       // under this, an estimate can be far off
        farOff: 0.05          // a relative frequency this far from P is "far off"
    };

    // ---------- Random numbers ----------

    // A seeded generator (mulberry32): rng() gives a number from 0 to 1, the same list for the
    // same seed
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

    // ---------- One trial ----------

    // The outcome (its index) for a random number u from 0 to 1, by the weights
    function outcomeFor(kind, u) {
        var w = EXPERIMENTS[kind].weights, total = sum(w), at = u * total;
        for (var i = 0; i < w.length; i++) {
            if (at < w[i]) return i;
            at -= w[i];
        }
        return w.length - 1;
    }

    // A spin: where the arrow stops (degrees clockwise from the top) and the sector it is in.
    // A stop right on a line between two sectors is moved off it, as a real arrow falls one side.
    function spinStop(u) {
        var deg = u * 360, edges = [0, 180, 270, 360];
        edges.forEach(function (e) { if (Math.abs(deg - e) < 2) deg = e + (deg < e ? -2 : 2); });
        deg = (deg + 360) % 360;
        return { deg: deg, outcome: deg < 180 ? 0 : deg < 270 ? 1 : 2 };
    }

    // n trials from a generator: a list of outcome indexes
    function trials(kind, random, n) {
        var out = [];
        for (var i = 0; i < n; i++) out.push(kind === 'spinner' ? spinStop(random()).outcome : outcomeFor(kind, random()));
        return out;
    }

    // ---------- Counting ----------

    function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }

    // How many times each outcome came up
    function counts(kind, seq) {
        var c = EXPERIMENTS[kind].outcomes.map(function () { return 0; });
        seq.forEach(function (i) { c[i]++; });
        return c;
    }

    function eventIndex(kind) { var e = EXPERIMENTS[kind]; return e.outcomes.indexOf(e.event); }
    function eventCount(kind, seq) { var e = eventIndex(kind); return seq.filter(function (i) { return i === e; }).length; }

    // Relative frequency f / n (null with no trials)
    function relFreq(f, n) { return n ? f / n : null; }

    // The relative frequency of the event after each trial: [{ n, rf }], at most about max
    // points (every trial while few, then evenly spaced, always with the last)
    function running(kind, seq, max) {
        max = max || 400;
        var e = eventIndex(kind), f = 0, out = [], every = Math.max(1, Math.ceil(seq.length / max));
        seq.forEach(function (o, i) {
            if (o === e) f++;
            if ((i + 1) % every === 0 || i === seq.length - 1) out.push({ n: i + 1, rf: f / (i + 1) });
        });
        return out;
    }

    // The theoretical probability of the event
    function probability(kind) { var p = EXPERIMENTS[kind].p; return p[0] / p[1]; }
    // The theoretical probability of each outcome
    function outcomeProbabilities(kind) {
        var w = EXPERIMENTS[kind].weights, total = sum(w);
        return w.map(function (x) { return x / total; });
    }

    // '1/6' -> 0.1666...
    function fraction(text) {
        var m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String(text));
        return m && Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
    }

    // The expected frequency of the event in the question's number of trials (n × P, rounded)
    function expected(kind) { return Math.round(EXPERIMENTS[kind].expectN * probability(kind)); }

    // ---------- Answers ----------

    function predictRight(kind, choice) { return fraction(choice) !== null && Math.abs(fraction(choice) - probability(kind)) < 1e-9; }
    function trendRight(choice) { return choice === 'closer'; }
    function expectRight(kind, choice) { return Number(choice) === expected(kind); }

    // ---------- One experiment's run ----------

    function freshRun() {
        return { seq: [], byHand: 0, pooled: 0, predict: null, trend: null, expect: null, phase: 'predict' };
    }

    // Trials added to a run (by hand, or the class's); the oldest past maxTrials are not kept
    function addTrials(run, list, pooled) {
        var r = copy(run);
        list.forEach(function (o) { if (r.seq.length < LIMITS.maxTrials) r.seq.push(o); });
        if (pooled) r.pooled += list.length; else r.byHand += list.length;
        return r;
    }

    // Can the questions be answered? A prediction, and enough trials
    function readyForQuestions(run, minTrials) { return run.predict !== null && run.seq.length >= (minTrials || LIMITS.minTrials); }

    // What the review says, after the questions: the answers (each with the reason) and notes on
    // the trials. Each item: { key, right?, values }
    function review(kind, run) {
        var out = [];
        var n = run.seq.length, f = eventCount(kind, run.seq), rf = relFreq(f, n), p = probability(kind);
        out.push({ key: 'predict', right: predictRight(kind, run.predict), choice: run.predict });
        out.push({ key: 'trend', right: trendRight(run.trend), choice: run.trend });
        out.push({ key: 'expect', right: expectRight(kind, run.expect), choice: run.expect });
        var diff = rf === null ? null : Math.abs(rf - p);
        if (n < LIMITS.fewTrials) out.push({ key: diff !== null && diff > LIMITS.farOff ? 'fewFar' : 'fewClose', n: n, rf: rf, diff: diff });
        else out.push({ key: 'many', n: n, rf: rf, diff: diff });
        if (run.pooled) out.push({ key: 'pooled', n: run.pooled });
        return out;
    }

    // ---------- Teacher settings ----------

    // Parameters from the app or the URL: ?locked=1, ?seed=N, ?experiment=spinner, ?trials=N
    function normaliseParams(params) {
        params = params || {};
        var warnings = [];
        var locked = params.locked === '1' || params.locked === 'true' || params.locked === true;
        var seed = null;
        if (params.seed !== undefined) {
            seed = parseInt(params.seed, 10);
            if (!(seed >= 0)) { warnings.push('seed must be a whole number; ignored'); seed = null; }
        }
        var experiment = 'die';
        if (params.experiment !== undefined) {
            if (KINDS.indexOf(params.experiment) >= 0) experiment = params.experiment;
            else warnings.push('experiment must be die or spinner; die used');
        }
        var minTrials = LIMITS.minTrials;
        if (params.trials !== undefined) {
            var n = parseInt(params.trials, 10);
            if (n >= LIMITS.minTrialsMin && n <= LIMITS.minTrialsMax) minTrials = n;
            else warnings.push('trials must be ' + LIMITS.minTrialsMin + ' to ' + LIMITS.minTrialsMax + '; ' + LIMITS.minTrials + ' used');
        }
        Object.keys(params).forEach(function (k) {
            if (['locked', 'lang', 'panel', 'seed', 'experiment', 'trials'].indexOf(k) < 0) warnings.push('unknown parameter "' + k + '" ignored');
        });
        return { locked: locked, seed: seed, experiment: experiment, minTrials: minTrials, warnings: warnings };
    }

    function copy(o) { return JSON.parse(JSON.stringify(o)); }

    var model = {
        EXPERIMENTS: EXPERIMENTS, KINDS: KINDS, TREND: TREND, QUESTIONS: QUESTIONS, LIMITS: LIMITS,
        rng: rng, outcomeFor: outcomeFor, spinStop: spinStop, trials: trials, counts: counts,
        eventIndex: eventIndex, eventCount: eventCount, relFreq: relFreq, running: running,
        probability: probability, outcomeProbabilities: outcomeProbabilities, fraction: fraction,
        expected: expected, predictRight: predictRight, trendRight: trendRight, expectRight: expectRight,
        freshRun: freshRun, addTrials: addTrials, readyForQuestions: readyForQuestions, review: review,
        normaliseParams: normaliseParams
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = model;
    else root.SKUU_MODEL = model;
})(typeof window !== "undefined" ? window : this);
