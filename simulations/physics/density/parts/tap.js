// TAP: the flow loop, the brim, emptying, and turning the tap's handle.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- The tap ----------
// While the tap is open, a loop runs once per screen frame: it works out how long it has been
// since the last frame (dt), asks the model where that water goes, and redraws.

var tapRunning = false;
var tapLast = 0;
var lastShown = null;   // the rounded level last written into the panel

function objectInCylinder() {
    return state.position === POS.cylinder || !!(drag && drag.inTube);
}

// Pour dt seconds of water. Separate from the loop, so the tests can call it directly.
// How much the glass holds right to the top. The 100 mark is a little below the rim, so the
// water keeps rising past it and only spills once it reaches the rim: the overflow starts
// from the top of the water.
function brim() {
    return lastLayout ? lastLayout.brim : LIM.capacity;
}

function tapStep(dt) {
    var max = model.maxWater(state.volume, objectInCylinder(), brim());
    var r = model.pour(state.startLevel, state.caught, state.flow, dt, max, LIM.catchCapacity);
    var wasOverflowing = overflowing;
    state.startLevel = r.water;
    state.caught = r.caught;
    overflowing = r.overflowing;

    var changed = false;
    if (overflowing && !wasOverflowing) { state.message = 'overflowing'; changed = true; }
    if (!overflowing && wasOverflowing && state.message === 'overflowing') { state.message = null; changed = true; }
    if (r.catchFull && state.flow > 0) {
        state.flow = 0;            // close the tap
        overflowing = false;
        state.message = 'catchFull';
        changed = true;
    }
    // Rewriting the panel every frame would be wasteful: only when a shown number changes
    var shown = Math.round(state.startLevel) + '/' + Math.round(state.caught);
    if (changed || shown !== lastShown) { lastShown = shown; refresh(); }
}

function tapTick() {
    if (!tapRunning) return;
    var now = clock();
    var dt = Math.min(0.1, (now - tapLast) / 1000);   // never a big jump (e.g. after the tab was hidden)
    tapLast = now;
    tapStep(dt);
    api.redraw();
    if (state.flow > 0 && window.requestAnimationFrame) window.requestAnimationFrame(tapTick);
    else { tapRunning = false; overflowing = false; api.redraw(); }
}

function startTap() {
    if (tapRunning || state.flow <= 0 || !window.requestAnimationFrame) return;
    tapRunning = true;
    tapLast = clock();
    window.requestAnimationFrame(tapTick);
}

function setFlow(value) {
    if (locked) return;   // the controls are hidden, but never trust that alone
    state.flow = model.clamp(Math.round(value * 2) / 2, LIM.flow.min, LIM.flow.max);
    if (state.flow === 0) overflowing = false;
    if (state.message === 'catchFull' || state.message === 'overflowing') state.message = null;
    refresh();
    api.redraw();
    startTap();
}

// Pour away the water in the cylinder and in the catch beaker. The tap stays as it is.
function emptyWater() {
    if (locked) return;   // the controls are hidden, but never trust that alone
    finishAnim();
    if (state.startLevel + state.caught > 0.5) window.SKUU_LAB.water.sounds.drain();
    state.startLevel = 0;
    state.caught = 0;
    overflowing = false;
    state.message = null;
    refresh();
    api.redraw();
}

// ---------- Turning the tap's handle ----------
// Press on the blue handle and move: the handle points towards the pointer, and how far it
// has turned sets the flow. The slider does the same for the keyboard.

var tapDrag = false;
var HANDLE_PAD = 14;   // extra pixels around the handle, so a finger can catch it

function isOverHandle(p, L) {
    return !locked && window.SKUU_LAB.tap.handleHit(L.tapLay, state.flow / LIM.flow.max, p.x, p.y, HANDLE_PAD);
}

function turnHandle(p, L) {
    setFlow(window.SKUU_LAB.tap.openFromPoint(L.tapLay, p.x, p.y) * LIM.flow.max);
}
