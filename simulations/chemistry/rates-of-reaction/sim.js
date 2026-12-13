/*
 * RATES OF REACTION SIM (GCE O Level Chemistry): the effect of temperature
 *
 * Sodium thiosulfate (FA 1) and hydrochloric acid (FA 2) make a cloud of sulfur. By hand, as at
 * the bench: the learner measures 50 cm³ of FA 1 in a measuring cylinder (pouring from the
 * bottle), pours it into a conical flask, warms it in a water bath, stands it on a paper marked
 * with a cross, reads the thermometer and types the temperature, measures 5 cm³ of FA 2, adds
 * it and starts the stopwatch, and stops it when the cross can no longer be seen from above.
 * After at least five temperatures, the graph of 1/t against temperature shows the trend, and
 * two questions ask what it shows and why (collision theory). The review explains what went
 * wrong (the volumes not kept the same, the temperature misread or the bath's setting typed,
 * the stopwatch started or stopped at the wrong time) after, never during. Repeating a
 * temperature is offered, never forced.
 *
 * The chemistry lives in model.js. The equipment lives in lab-components.
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// Start again from nothing: clean glassware, an empty table
function restart() {
    state = freshState();
    simTime = 0;
    carry = null;
    tipAnim = null;
    watchPressedUntil = 0;
    soundStop();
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
        p.warnings.forEach(function (w) { console.warn('Rates of reaction parameters: ' + w); });
        settings = { readings: p.readings, locked: p.locked };
        buildControls(api.controls);
        bindPointer(api.canvas);
        restart();
    },
    onLang: function (newLang) {
        lang = newLang;
        refresh();
    },
    draw: draw,
    reset: function () { restart(); },
    // Read-only helpers for the automatic tests. The sim itself never uses them.
    _debug: {
        getState: function () { return copyOf(state); },
        step: function () { return copyOf(nextStep()); },
        layout: function (w, h) {
            var L = sceneLayout(w, h);
            var out = { wide: L.wide, benchY: L.benchY, shelfY: L.shelfY, lens: L.lens, topView: L.topView, watch: L.watch.box, plate: L.plateBox, zones: {} };
            ['fa1', 'fa2', 'A', 'B', 'flask'].forEach(function (k) { out[k] = homeBox(L, k); out.zones[k] = dropZones(L, k); });
            out.bath = L.bathBox; out.waste = L.wasteBox; out.cross = L.crossBox; out.flaskAt = L.flaskAt;
            return out;
        },
        progress: function () { return progress(); },
        contrast: function () { return state.reaction ? model.crossContrast(progress()) : 1; },
        // Run the lab clock on, without waiting for frames
        run: function (seconds) { var n = Math.ceil(seconds / 0.05); for (var i = 0; i < n; i++) flowStep(seconds / n); refresh(); api.redraw(); },
        time: function () { return simTime; }
    }
};
