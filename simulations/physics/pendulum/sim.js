/*
 * SIMPLE PENDULUM SIM (GCE O Level Physics)
 *
 * A brass bob hangs on a thread from a split cork in a clamp, beside a metre rule. By hand, as
 * at the bench: the learner sets the length (drags the bob up or down), measures l on the rule
 * and types it, pulls the bob aside and lets it go, times some oscillations with the stopwatch,
 * and types how many they counted. After at least five lengths, they draw the line of best fit
 * on the graph of T² against l and find g from its gradient. The review explains what went
 * wrong (the length not to the centre of the bob, too few oscillations, a miscount, a big
 * swing, a poor line) after, never during. Repeating a length is offered, never forced.
 *
 * The physics lives in model.js. The equipment lives in lab-components.
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// Start again from nothing: the thread at its starting length, an empty table
function restart() {
    state = freshState();
    simTime = 0;
    press = null;
    graphHeld = null;
    watchPressedUntil = 0;
    toolPressed = { what: null, until: 0 };
    passFlashUntil = 0;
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
        p.warnings.forEach(function (w) { console.warn('Pendulum parameters: ' + w); });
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
        layout: function (w, h) { var L = sceneLayout(w, h); return { pivot: L.pivot, pxPerCm: L.pxPerCm, bobR: L.bobDrawR, watch: L.watch.box, counter: L.counterBox, release: L.releaseBox, auto: L.autoBox, counterToggle: L.counterToggleBox, lens: lensBox(L), ruleBox: L.ruleBox, benchY: L.benchY }; },
        bob: function (w, h) { return bobAt(sceneLayout(w, h), state.length, bobAngle()); },
        graphFrame: function () { var r = ui.graph.getBoundingClientRect(); var f = graphFrame(r.width, r.height); return { left: f.left, right: f.right, top: f.top, bottom: f.bottom, x: r.left, y: r.top, xMax: GRAPH.xMax, yMax: GRAPH.yMax }; },
        period: function () { return state.swing ? state.swing.T : null; },
        // Run the lab clock on, without waiting for frames
        run: function (seconds) { flowStep(seconds); refresh(); api.redraw(); },
        time: function () { return simTime; }
    }
};
