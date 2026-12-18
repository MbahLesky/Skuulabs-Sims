/*
 * OSMOSIS SIM (GCE O Level Biology): osmosis in potato strips
 *
 * By hand, as at the bench: for each of five sucrose solutions (0 to 0.8 mol/dm³), the learner
 * takes a strip of potato from the white tile, blots it on the paper towel, weighs it on the
 * balance and types the mass, and puts it in the tube. After leaving the strips for 30 minutes
 * (time passes only when they press Wait), they take each strip out, blot it, weigh it again
 * and type the mass. The graph of percentage change in mass against concentration shows where
 * it crosses 0 %: the concentration with the same water potential as the cells. Questions ask
 * where, and why (osmosis; why a percentage). The review explains what went wrong (a strip
 * weighed without blotting, a mass misread or never weighed, a strip taken out too soon)
 * after, never during. Repeating a concentration is offered, never forced.
 *
 * The biology lives in model.js. The equipment lives in lab-components.
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// Start again from nothing: fresh strips from the same potato, an empty table
function restart() {
    state = freshState();
    carry = null;
    waitAnim = null;
    dropAnim = null;
    pressAnim = null;
    liveAt = null;
    liveMinute = 0;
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
        var p = model.normaliseParams(api.params, 1 + Math.floor(Math.random() * 100000));
        p.warnings.forEach(function (w) { console.warn('Osmosis parameters: ' + w); });
        settings = { seed: p.seed, locked: p.locked };
        potato = model.potato(settings.seed);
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
        potato: function () { return { seed: potato.seed, ceq: potato.ceq }; },
        reading: function (id) { return stripReading(state.strips[id]); },
        watch: function () { var now = clock(); return { seconds: watchSeconds(now), running: soaking(), loop: running }; },
        layout: function (w, h) {
            var L = sceneLayout(w, h);
            var out = { wide: L.wide, benchY: L.benchY, shelfY: L.shelfY, card: L.card, zones: dropZones(L) };
            out.rack = L.rackBox; out.tile = tileStackBox(L); out.tileBox = L.tileBox; out.towel = L.towelBox;
            out.balance = L.balanceBox; out.waste = L.wasteBox; out.watch = L.watch.box;
            out.tubes = L.tubes.map(function (t) { return { x: t.x, y: t.y, w: t.w, h: t.h }; });
            out.towelStrips = state.towel.map(function (id, i) { return towelStripBox(L, i, stripLook(strip(id)).scale); });
            out.balanceStrip = state.balance !== null ? balanceStripBox(L, stripLook(strip(state.balance)).scale) : null;
            return out;
        }
    }
};
