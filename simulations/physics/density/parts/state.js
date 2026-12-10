// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var POS = model.POSITIONS;
var LIM = model.LIMITS;
var MATERIAL_IDS = ['aluminium', 'iron', 'copper', 'glass', 'custom'];
var lang = 'en';                                // set by the shell through onLang

// ---------- State: everything that can change, in one place ----------

var DEFAULTS = {
    material: 'aluminium',
    volume: 20,                                  // object volume, cm3
    customMass: 60,                              // mass for the Custom material, g
    startLevel: model.LIMITS.startLevel.default, // the water in the cylinder (its level before the object goes in), cm3
    position: model.POSITIONS.bench,             // bench, balance or cylinder
    flow: 0,                                     // how fast the tap runs, cm3/s (0 = closed)
    caught: 0,                                   // water that overflowed into the catch beaker, cm3
    zoom: false,                                 // the meniscus lens is showing
    showCalc: false,
    message: null                                // key of a message to show, or null
};
var state = copyOf(DEFAULTS);

// What Restore defaults goes back to. Normally DEFAULTS, but an experiment can assign
// its own object and water level through the parameters (see init).
var startState = copyOf(DEFAULTS);

// Locked mode: the experiment chose the object, so the learner cannot change it.
// They can still move it (bench, balance, cylinder) and read the instruments.
var locked = false;

function copyOf(obj) {
    var copy = {};
    Object.keys(obj).forEach(function (k) { copy[k] = obj[k]; });
    return copy;
}

// ---------- Derived values: worked out by the model, never stored ----------

function materialData() {
    return window.SKUU_LAB.solidObject.materials[state.material];
}

function objectMass() {
    if (state.material === 'custom') return model.clampCustomMass(state.customMass, state.volume);
    return model.massFromDensity(materialData().density, state.volume);
}

// Where the object is RIGHT NOW. While it is being carried, or gliding to its place,
// it is in the hand, so it is not on the balance and not in the water.
var drag = null;   // while carrying: { cx, cy, dx, dy, from, over, inTube }
var anim = null;   // while animating: { kind, t0, duration, from, ... }

function currentPosition() {
    if (drag) return 'hand';
    var a = activeAnim();
    if (a && lastLayout && animFrame(a, lastLayout).mode === 'hand') return 'hand';
    return state.position;
}

// The share of the inside width the object fills. The model needs it to work out the level
// when there is too little water to cover the object.
function widthShare(L) {
    return L.objW / (L.cylLay.innerRight - L.cylLay.innerLeft);
}

// The level the cylinder shows when everything is at rest
function waterLevel() {
    if (state.position !== model.POSITIONS.cylinder) return state.startLevel;
    if (!lastLayout) return model.levelAfter(state.startLevel, state.volume);
    return model.levelWithObject(state.startLevel, state.volume, widthShare(lastLayout));
}

// True when the water covers the whole object, so the rise is the object's volume
function objectCovered() {
    if (!lastLayout) return true;
    return model.isCovered(state.startLevel, state.volume, widthShare(lastLayout));
}

var api = null;   // what the shell gave us: canvas, redraw, controls, t
var ui = {};      // the controls we build
var overflowing = false;   // water is going over the lip right now (only while the tap runs)
