/*
 * FOOD TESTS SIM (GCE O Level Biology)
 *
 * A and B are solutions of two foods. By hand, as at the bench: the learner squeezes each
 * food into a clean test tube with its dropper, adds the reagent (iodine solution for starch,
 * Benedict's solution for reducing sugar, heated in the water bath, biuret solution for
 * protein, ethanol then water for fat), shakes, heats, looks, and records the observation and
 * the conclusion. Careless technique is allowed and changes what the tube shows; the check
 * and the review explain it after. Repeating a test is offered, never forced.
 *
 * The science lives in model.js. The equipment lives in lab-components.
 * The sim itself only holds the state, arranges the scene, and wires the controls.
 *
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// Start again from nothing: new foods (unless fixed), clean tubes, an empty table
function restart() {
    newFoods();
    state = freshState();
    checks = {};
    waste = 0;
    carry = null;
    press = null;
    squeezeUntil = 0;
    if (api) {
        api.canvas.style.cursor = '';
        if (ui.checkMsg) ui.checkMsg.textContent = '';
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
        p.warnings.forEach(function (w) { console.warn('Food tests parameters: ' + w); });
        settings = { foods: p.foods, locked: p.locked, seed: p.seed };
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
    // Restore defaults: new foods (the teacher's, if set; the same ones again with a seed)
    reset: function () { restart(); },
    // Read-only helpers for the automatic tests. The sim itself never uses them.
    _debug: {
        getState: function () { return copyOf(state); },
        foods: function () { return copyOf(foods); },
        checks: function () { return copyOf(checks); },
        seen: function (i) { return copyOf(seen(i)); },
        step: function () { return copyOf(nextStep()); },
        layout: function (w, h) { return sceneLayout(w, h); },
        // Heat the tubes in the bath for some lab seconds at once, without waiting for frames
        heat: function (seconds) { flowStep(seconds / SPEED); refresh(); api.redraw(); }
    }
};
