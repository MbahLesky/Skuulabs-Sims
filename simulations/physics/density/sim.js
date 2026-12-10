/*
 * DENSITY SIM
 *
 * The state, the scene, the full control panel, dragging the object (mouse, touch and pen,
 * with the buttons as the keyboard alternative), and the animations: the fall into the
 * cylinder with the water rising as the object goes under, and the glides onto the bench
 * and the balance.
 * v1.1 adds the tap (with a flow rate), the catch beaker for the overflow, Empty water, and
 * the meniscus lens that shows the water surface up close.
 * The science lives in model.js. The equipment lives in lab-components.
 * The sim itself only holds the state, arranges the scene, and wires the controls.
 *
 * This file is the last part: it hands the shell what it calls. The rest of the sim is in
 * parts/ (listed in sim.config.js), and the build joins them all into one function.
 */

// ---------- What the shell calls ----------

window.SKUU_SIM = {
    strings: STRINGS,
    init: function (shellApi) {
        api = shellApi;

        // Parameters from the app or the URL. The model checks every value.
        var p = model.normaliseParams(api.params, MATERIAL_IDS, DEFAULTS);
        p.warnings.forEach(function (w) { console.warn('Density parameters: ' + w); });
        startState.material = p.material;
        startState.volume = p.volume;
        startState.startLevel = p.startLevel;
        startState.customMass = p.customMass;
        locked = p.locked;
        state = copyOf(startState);

        buildControls(api.controls);
        bindDragging(api.canvas);
        refresh();
    },
    onLang: function (newLang) {
        lang = newLang;
        refresh();
    },
    draw: draw,
    reset: function () {
        state = copyOf(startState);   // the assigned object, if there is one (and the tap closed)
        drag = null;
        anim = null;
        tapDrag = false;
        overflowing = false;          // the tap loop sees flow 0 and stops by itself
        if (api) api.canvas.style.cursor = '';
        refresh();
    },
    // Read-only helpers for the automatic tests. The sim itself never uses them.
    _debug: {
        getState: function () { return copyOf(state); },
        isLocked: function () { return locked; },
        isDragging: function () { return drag !== null; },
        isAnimating: function () { return activeAnim() !== null; },
        view: function (w, h) {
            var L = sceneLayout(w, h);
            lastLayout = L;
            var a = activeAnim();
            var v = cylinderView(L, a ? animFrame(a, L) : null);
            return { level: v.level, lift: v.object ? v.object.lift : null };
        },
        objectRect: function (w, h) { return objectRectNow(sceneLayout(w, h)); },
        // Run the tap for a given time at once, without waiting for screen frames
        pour: function (seconds) {
            for (var i = 0; i < Math.round(seconds * 60); i++) tapStep(1 / 60);
            api.redraw();
        },
        level: function () { return waterLevel(); },
        isOverflowing: function () { return overflowing; },
        brim: function () { return brim(); },
        handle: function (w, h) {
            var L = sceneLayout(w, h);
            var tap = window.SKUU_LAB.tap;
            return { pivot: tap.pivotOnScreen(L.tapLay), len: L.tapLay.handle.len, mirror: L.tapLay.mirror };
        },
        layout: function (w, h) { return sceneLayout(w, h); }
    }
};
