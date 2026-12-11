// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Food tests sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, step, t
var ui = {};                     // the controls we build

var TUBES = 4;                   // test tubes in the rack
var BATH_SLOTS = 2;              // tubes the water bath holds at once
var SPEED = 15;                  // seconds of lab time per real second in the water bath
var SHAKE_TIME = 650;            // ms a shake lasts
// The bottles on the shelf, left to right, and the code on each label (codes need no translation)
var BOTTLES = ['A', 'B', 'iodine', 'benedict', 'biuret', 'ethanol', 'water'];
var LABELS = { A: 'A', B: 'B', iodine: 'IOD', benedict: 'BEN', biuret: 'BIU', ethanol: 'ETH', water: 'H₂O' };

// ---------- Teacher settings (from the parameters) ----------

var settings = { foods: null, locked: false, seed: null };
var locked = false;
var foods = { A: 'milk', B: 'glucose' };   // what A and B really are: the learner finds out

function newFoods() {
    var rand = settings.seed === null ? Math.random : model.rng(settings.seed);
    foods = settings.foods ? { A: settings.foods.A, B: settings.foods.B } : model.pickFoods(rand);
}

// ---------- State: everything that can change, in one place ----------

function freshTube() {
    // at: 'rack' (in its own hole) or 'bath' (in slot bathSlot of the water bath)
    return { t: model.emptyTube(), at: 'rack', bathSlot: null, shakeAt: -1e9 };
}

function freshState() {
    return {
        tubes: Array.apply(null, Array(TUBES)).map(freshTube),
        dropper: null,           // a dropper held over a tube: { id, tube }
        selected: 0,             // the tube the keyboard controls work on
        active: null,            // the test being done: { sample, test }
        pickSample: 'A',         // the food chosen in the card before choosing a test
        pending: { obs: null, concl: null },   // the card's record choices, before they are written
        records: {},             // 'A.starch': { obs, concl, seen, mistakes }
        checked: false,          // the learner has checked the table at least once since it changed
        message: null            // key of a message to show, or null
    };
}
var state = freshState();

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

function recKey(sample, test) { return sample + '.' + test; }
function isRecorded(sample, test) { return !!state.records[recKey(sample, test)]; }
function recordCount() { return Object.keys(state.records).length; }
function allRecorded() { return recordCount() === model.SAMPLES.length * model.TESTS.length; }

// The tube a test is being done in: it holds the sample and the test's reagent
function tubeFor(sample, test) {
    var r = model.REAGENT_FOR[test];
    for (var i = 0; i < TUBES; i++) {
        var v = state.tubes[i].t.volume;
        if (v[sample] > 0 && v[r] > 0) return i;
    }
    return -1;
}

// A tube with the sample in it and no test reagent yet: ready for a test
function readyTube(sample) {
    for (var i = 0; i < TUBES; i++) {
        var t = state.tubes[i].t;
        if (t.volume[sample] > 0 && model.testReagentsIn(t).length === 0) return i;
    }
    return -1;
}

function emptyTubeIndex() {
    for (var i = 0; i < TUBES; i++) if (model.isEmpty(state.tubes[i].t) && state.tubes[i].at === 'rack') return i;
    return -1;
}

function seen(i) { return model.observe(state.tubes[i].t, foods); }

function bathTubes() {
    var out = [];
    state.tubes.forEach(function (tb, i) { if (tb.at === 'bath') out.push(i); });
    return out;
}

function freeBathSlot() {
    var used = bathTubes().map(function (i) { return state.tubes[i].bathSlot; });
    for (var s = 0; s < BATH_SLOTS; s++) if (used.indexOf(s) < 0) return s;
    return -1;
}
