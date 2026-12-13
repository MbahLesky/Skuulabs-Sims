/*
 * PROBABILITY SIM (Mathematics): experimental and theoretical probability
 *
 * By hand, as at a table in class: the learner predicts the probability of the event (a six on
 * a die, red on a spinner whose sectors are a half, a quarter and a quarter), then throws the
 * die into a tray (one at a time, or ten at once from a cup) or flicks the spinner's arrow.
 * Each trial is tallied in the results table, and a graph in the panel draws the relative
 * frequency of the event after every trial, with the prediction as a dashed line. After
 * enough trials (and, if wanted, the class's results added) two questions ask what happens to
 * the relative frequency as the trials grow, and what frequency to expect. The review explains
 * after, never during; more trials and the other experiment are offered, never forced.
 *
 * The mathematics lives in model.js. The equipment lives in lab-components/maths.
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// Start again from nothing: no trials, no predictions, no answers
function restart() {
    state = freshState();
    carry = null;
    if (settings.seed !== null) random = model.rng(settings.seed);
    if (api) {
        api.canvas.style.cursor = '';
        refresh();
        api.redraw();
    }
}

window.SKUU_SIM = {
    strings: STRINGS,
    init: function (shellApi) {
        api = shellApi;
        // Parameters from the app or the URL. The model checks every value.
        var p = model.normaliseParams(api.params);
        p.warnings.forEach(function (w) { console.warn('Probability parameters: ' + w); });
        settings = { locked: p.locked, seed: p.seed, experiment: p.experiment, minTrials: p.minTrials };
        buildControls(api.controls);
        bindPointer(api.canvas);
        restart();
    },
    onLang: function (newLang) {
        lang = newLang;
        refresh();
        if (api) api.redraw();
    },
    draw: draw,
    reset: function () { restart(); },
    // Read-only helpers for the automatic tests (finish ends a moving trial at once).
    _debug: {
        getState: function () { return copyOf(state); },
        step: function () { return copyOf(nextStep()); },
        rolling: function () { return !!state.roll; },
        finish: function () { finishRoll(); },
        layout: function (w, h) {
            var L = sceneLayout(w, h);
            var out = { land: L.land, benchY: L.benchY, card: L.card, zones: dropZones(L) };
            ['trayBox', 'felt', 'dieCell', 'cupCell', 'restDie', 'cupBox', 'spinnerBox'].forEach(function (k) { out[k] = L[k] || null; });
            out.spin = L.spin || null;
            if (L.felt && state.bench.dieIn) out.dieInTray = trayDieBox(L, state.bench.dieSpot);
            return out;
        }
    }
};
