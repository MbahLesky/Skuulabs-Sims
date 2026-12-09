// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Titration sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, t
var ui = {};                     // the controls we build

var MAX_FLOW = 1.2;              // cm3 per second with the tap fully open
var DROP_FLOW = 0.25;            // below this the burette drips instead of running
// The conical flask as drawn: a 100 cm3 flask, so the 25 cm3 in it is deep enough to show its
// colour clearly (in a 250 cm3 flask it would be a thin layer on the bottom)
var FLASK_SIZE = 100;
var RUN_NAMES = ['rough', '1', '2', '3'];   // the rows of the results table

// ---------- Teacher settings (from the parameters) ----------

var settings = { reaction: 'hclNaoh', concentration: null, indicator: null, locked: false, seed: null };
var locked = false;
var rand = Math.random;

// ---------- The unknown: FA 1's concentration and its end point ----------

var unknown = { acidConc: 0.1, endPoint: 25 };

function newUnknown() {
    rand = settings.seed === null ? Math.random : model.rng(settings.seed);
    if (settings.concentration !== null) {
        unknown = { acidConc: settings.concentration, endPoint: model.endPoint(settings.reaction, settings.concentration) };
    } else {
        unknown = model.makeUnknown(settings.reaction, rand);
    }
}

// ---------- State: everything that can change, in one place ----------

function freshRun() {
    // initial/final are the TRUE burette readings; the learner reads them and types them
    return { initial: null, final: null, overshot: false, done: false };
}

function freshState() {
    return {
        step: 'fill',            // fill, pipette, indicator, titrate, done
        burette: null,           // the reading at the liquid surface, cm3 (null = empty)
        open: 0,                 // the burette tap, 0 (closed) to 1 (fully open)
        flask: 0,                // FA 2 in the flask, cm3
        indicator: null,         // the indicator in the flask (the learner's choice)
        added: 0,                // acid run into the flask in this titration, cm3
        mixed: 0,                // of that, how much is mixed in (the colour follows this)
        run: 0,                  // the row being done: 0 = rough, 1 to 3 = accurate
        runs: RUN_NAMES.map(freshRun),
        zoom: false,
        showCalc: false,
        message: null            // key of a message to show, or null
    };
}
var state = freshState();

// What the learner types into the table, kept apart from the true values
function freshEntries() {
    return {
        rows: RUN_NAMES.map(function () { return { final: '', initial: '', used: '' }; }),
        checks: RUN_NAMES.map(function () { return { final: null, initial: null, used: null }; }),
        mean: '', conc: '',
        meanCheck: null, concCheck: null
    };
}
var entries = freshEntries();

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

function reaction() { return model.REACTIONS[settings.reaction]; }

// How far the indicator has turned to its acid colour, for a volume of acid mixed in
function acidShare(volume) {
    if (!state.indicator) return 0;
    return model.indicatorAcid(settings.reaction, state.indicator, volume, unknown.endPoint);
}

// The colour of the flask, as a tint for water.fill (null = colourless)
function flaskTint() {
    if (!state.indicator) return null;
    return window.SKUU_LAB.indicators.tint(state.indicator, acidShare(state.mixed));
}

// What is in the flask, cm3: FA 2, three drops of indicator, and the acid run in
function flaskVolume() {
    return state.flask + (state.indicator ? 0.15 : 0) + state.added;
}

function currentRun() { return state.runs[state.run]; }
