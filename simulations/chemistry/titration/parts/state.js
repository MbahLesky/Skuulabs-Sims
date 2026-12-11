// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Titration sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var TECH = model.TECHNIQUE;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, t
var ui = {};                     // the controls we build

var MAX_FLOW = 1.2;              // cm3 per second with the tap fully open
var DROP_FLOW = 0.25;            // below this the burette drips instead of running
var POUR_RATE = 6;               // cm3 per second poured from the FA 1 bottle
var KEY_POUR = 10;               // cm3 poured by one press of the Pour button
var EMPTY_READING = 52.5;        // the "reading" of an empty burette: below 50 down to the tap
var TOP_READING = -2.6;          // above this the burette overflows at the top
var FILLED_READING = 5;          // at or above this level (reading at most 5) the burette counts as filled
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
    // initial/final are the TRUE burette readings; the learner reads them and types them.
    // endPoint is this flask's own end point, after the learner's preparation.
    // tech records how the titration was done, for the technique review.
    return { initial: null, final: null, overshot: false, kept: false, done: false, endPoint: null, tech: null };
}

function freshState() {
    return {
        phase: 'prep',           // prep (getting ready), titrate (flask under the burette), done
        rinse: { burette: null, pipette: null, flask: null },
        burette: null,           // the reading at the liquid surface, cm3 (null = empty)
        filled: false,           // the burette has been filled near the top for this titration
        jetAir: 0,               // cm3 of air in the jet below the tap
        open: 0,                 // the burette tap, 0 (closed) to 1 (fully open)
        funnelOn: false,         // the funnel is in the top of the burette
        funnelLiquid: 0,         // cm3 still in the funnel, draining into the burette
        waste: 0,                // cm3 run off into the waste beaker
        flaskAt: 'bench',        // bench, or tile (under the burette)
        flask: 0,                // FA 2 in the flask, cm3
        pipette: { at: 'home', fill: 0 },   // home, fa2 (in the bottle) or flask; fill 1 = the mark
        pipetted: null,          // the fill the pipette had when it was run into the flask
        dropper: null,           // the indicator dropper over the flask: 'methylOrange' or 'phenolphthalein'
        indicator: null,         // the indicator in the flask
        drops: 0,                // drops of indicator in the flask
        added: 0,                // acid run into the flask in this titration, cm3
        mixed: 0,                // of that, how much is mixed in (the colour follows this)
        funnelDripped: false,    // the funnel dripped into the burette during this titration
        run: 0,                  // the row being done: 0 = rough, 1 to 3 = accurate
        runs: RUN_NAMES.map(freshRun),
        zoom: false,
        eyeAt: null,             // where the eye is, as a position on the burette scale (cm3)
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
        meanCheck: null, concCheck: null,
        readingMsg: null,
        review: {},               // the mistakes the learner ticked in the review
        reviewCheck: null
    };
}
var entries = freshEntries();

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

function reaction() { return model.REACTIONS[settings.reaction]; }
function currentRun() { return state.runs[state.run]; }

// This flask's end point: fixed when the flask goes under the burette
function endPointNow() {
    var run = currentRun();
    return run.endPoint === null ? unknown.endPoint : run.endPoint;
}

// How far the indicator has turned to its acid colour, for a volume of acid mixed in
function acidShare(volume) {
    if (!state.indicator) return 0;
    return model.indicatorAcid(settings.reaction, state.indicator, volume, endPointNow());
}

// The colour of the flask, as a tint for water.fill (null = colourless)
function flaskTint() {
    if (!state.indicator) return null;
    return window.SKUU_LAB.indicators.tint(state.indicator, acidShare(state.mixed));
}

// What is in the flask, cm3: FA 2, the indicator drops, and the acid run in
function flaskVolume() {
    return state.flask + state.drops * 0.05 + state.added;
}

function buretteHasLiquid() { return state.burette !== null && state.burette < EMPTY_READING - 0.01; }
