/*
 * ASSEMBLE A COMPUTER SIM (ICT): the parts of a computer and what each one does
 *
 * By hand, as at a workbench: the learner drags the processor (CPU), its cooler, the memory
 * (RAM), the M.2 solid-state drive (SSD) and the power supply (PSU) from the antistatic mat
 * into the open case, each into the area where it goes, connects the power supply's cable to
 * the motherboard and presses the power button. What the computer does then shows what is
 * missing (nothing happens, no picture, beeps, too hot, no boot device, or the desktop). The
 * questions ask what each part does. The review explains the technique after, never during:
 * the antistatic wrist strap, the thermal paste, changing parts with the power on. Changing
 * the build and testing again is offered, never forced.
 *
 * The ICT lives in model.js. The equipment lives in lab-components/computing.
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// Start again from nothing: every part back on the mat, no tests, no answers
function restart() {
    if (state.build.on) soundFan(0);
    state = freshState();
    carry = null;
    dropAnim = null;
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
        p.warnings.forEach(function (w) { console.warn('Assemble a computer parameters: ' + w); });
        settings = { locked: p.locked };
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
        screen: function () { return copyOf(screenNow(clock(), api.t)); },
        layout: function (w, h) {
            var L = sceneLayout(w, h), c = L.caseLay;
            var out = { land: L.land, benchY: L.benchY, card: L.card, zones: dropZones(L) };
            out.monitor = L.monitorBox; out.caseBox = L.caseBox; out.mat = L.matBox;
            out.cells = L.cells; out.button = c.button; out.clip = c.clip; out.plugRest = c.plugRest;
            out.areas = c.areas;
            return out;
        }
    }
};
