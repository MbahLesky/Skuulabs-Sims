// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Probability sim. The build joins every file listed in sim.config.js (parts)
// into ONE function, in that order, so they share their variables: state, model, LIM, api ...
// Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var EXP = model.EXPERIMENTS;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, step, t
var ui = {};                     // the controls we build

// The spinner's sectors, clockwise from the top, with their colours (tokens)
var SECTOR_COLOURS = { red: 'spinnerRed', blue: 'spinnerBlue', yellow: 'spinnerYellow' };

// ---------- Teacher settings (from the parameters) ----------

var settings = { locked: false, seed: null, experiment: 'die', minTrials: LIM.minTrials };
var random = Math.random;        // the throws' random numbers: seeded when ?seed=N is given

// ---------- State: everything that can change, in one place ----------

function freshState() {
    return {
        exp: settings.experiment,       // the experiment on the bench: 'die' or 'spinner'
        runs: { die: model.freshRun(), spinner: model.freshRun() },   // each one's trials and answers
        // What lies on the bench: the die (at its place, or in the tray after a throw), the
        // dice the cup threw last, and where the spinner's arrow points
        bench: { dieIn: false, dieFace: 6, dieSpot: { x: 0.5, y: 0.5, tilt: 0 }, cup: null, angle: 0 },
        roll: null,                     // a throw or spin still moving: { kind, start, end, ... }
        message: null                   // { key, values } of a message to show, or null
    };
}
var state = freshState();

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

function run() { return state.runs[state.exp]; }
function trialCount() { return run().seq.length; }
function eventCount() { return model.eventCount(state.exp, run().seq); }
function minTrials() { return settings.minTrials; }
function allAnswered(r) { r = r || run(); return r.trend !== null && r.expect !== null; }
