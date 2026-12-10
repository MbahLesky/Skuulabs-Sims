/*
 * TITRATION SIM (GCE O Level Chemistry)
 *
 * FA 1, an acid of unknown concentration, is titrated against 25.0 cm3 of FA 2, a base of
 * known concentration. By hand, as at the bench: the learner rinses the burette and fills it
 * through a funnel, rinses the pipette, draws FA 2 up to the mark with the filler and runs it
 * into the flask, adds the indicator drop by drop, stands the flask under the burette,
 * titrates (the tap, drop by drop near the end point, swirling), reads the burette with the
 * eye level, fills in the results table, and works out the concentration of FA 1. Careless
 * technique is allowed and changes the titre; the technique review shows how at the end.
 *
 * The science lives in model.js. The equipment lives in lab-components.
 * The sim itself only holds the state, arranges the scene, and wires the controls.
 *
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// Start again from nothing: a new unknown, a clean bench, an empty table
function restart() {
    newUnknown();
    state = freshState();
    entries = freshEntries();
    anim = null;
    pouring = false;
    falling = [];
    swirlUntil = 0;
    squeezeUntil = 0;
    dripCarry = 0;
    carry = null;
    press = null;
    handleDrag = false;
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
        p.warnings.forEach(function (w) { console.warn('Titration parameters: ' + w); });
        settings = { reaction: p.reaction, concentration: p.concentration, indicator: p.indicator, locked: p.locked, seed: p.seed };
        locked = p.locked;
        buildControls(api.controls);
        bindPointer(api.canvas);
        restart();
    },
    onLang: function (newLang) {
        lang = newLang;
        refresh();
    },
    draw: draw,
    // Restore defaults: the teacher's reaction (if any), a fresh unknown, an empty table.
    // With a seed, the same unknown comes back.
    reset: function () {
        if (!locked) settings.reaction = model.normaliseParams(api.params).reaction;
        setOpen(0);
        restart();
    },
    // Read-only helpers for the automatic tests. The sim itself never uses them.
    _debug: {
        getState: function () { return copyOf(state); },
        getEntries: function () { return copyOf(entries); },
        unknown: function () { return copyOf(unknown); },
        settings: function () { return copyOf(settings); },
        isAnimating: function () { return !!anim; },
        // Finish any animation at once
        skipAnim: function () { if (anim) { anim.t0 = -1e9; finishAnim(); api.redraw(); } },
        // Run the burette for a given time at once, without waiting for screen frames
        run: function (seconds) {
            var now = clock();
            for (var i = 0; i < Math.round(seconds * 60); i++) flowStep(1 / 60, now + i * 1000 / 60);
            refresh();
            api.redraw();
        },
        // Mix everything in, as a long swirl would
        mix: function () { state.mixed = state.added; api.redraw(); },
        layout: function (w, h) { return sceneLayout(w, h); },
        acid: function () { return acidShare(state.mixed); }
    }
};
