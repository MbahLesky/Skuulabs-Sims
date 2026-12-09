// ACTIONS: what the controls and the buttons change.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

function setZoom(on) {
    state.zoom = on;
    refresh();
    api.redraw();
}

// With the object in the cylinder, water above the brim runs over into the catch beaker.
// Returns what model.spill worked out, and says so in the message when any spilled.
function spillIfOver() {
    if (state.position !== POS.cylinder) return null;
    var r = model.spill(state.startLevel, state.caught, state.volume, brim(), LIM.catchCapacity);
    state.startLevel = r.water;
    state.caught = r.caught;
    if (r.spilled > 0) state.message = 'spilled';
    return r;
}

// Called after any change. A bigger object or more water in a full cylinder spills over.
function afterChange() {
    finishAnim();                                  // a slider moved: snap any animation to its end
    state.message = null;
    spillIfOver();
    refresh();
    api.redraw();
}

function setMaterial(id) {
    if (locked) return;   // the controls are hidden, but never trust that alone
    if (id === state.material) return;
    // Switching to Custom starts from the mass the object has now, so nothing jumps
    if (id === 'custom') state.customMass = model.clampCustomMass(Math.round(objectMass()), state.volume);
    state.material = id;
    afterChange();
}

function setVolume(value) {
    if (locked) return;   // the controls are hidden, but never trust that alone
    state.volume = model.clamp(Math.round(value), LIM.volume.min, LIM.volume.max);
    if (state.material === 'custom') state.customMass = model.clampCustomMass(state.customMass, state.volume);
    afterChange();
}

function setCustomMass(value) {
    if (locked) return;   // the controls are hidden, but never trust that alone
    state.customMass = model.clampCustomMass(value, state.volume);   // too light? raised so it sinks
    afterChange();
}

function setStartLevel(value) {
    if (locked) return;   // the controls are hidden, but never trust that alone
    state.startLevel = model.clamp(Math.round(value), LIM.water.min, LIM.water.max);
    afterChange();
}

function setShowCalc(on) {
    if (locked) return;   // the controls are hidden, but never trust that alone
    state.showCalc = on;
    refresh();                                    // the scene does not change, so no redraw
}

// Move the object. Dropped into a full cylinder, the water it pushes up spills into the beaker.
function place(position) {
    if (drag) return;                              // ignore the buttons while carrying
    finishAnim();
    if (position === state.position) { refresh(); return; }

    // Animate from where the object is resting now
    var r = api.canvas.getBoundingClientRect();
    var L = sceneLayout(r.width, r.height);
    var rect = objectRectNow(L);
    var from = { cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2 };

    state.position = position;
    state.message = null;
    var spill = spillIfOver();
    refresh();
    startMotion(from, false, spill);
    api.redraw();
}
