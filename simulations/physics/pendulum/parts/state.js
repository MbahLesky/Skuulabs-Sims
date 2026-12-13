// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Simple pendulum sim. The build joins every file listed in sim.config.js (parts)
// into ONE function, in that order, so they share their variables: state, model, LIM, api ...
// Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, step, t
var ui = {};                     // the controls we build

var START_LENGTH = 25;           // cm: the thread as the learner finds it
var MAX_TIMINGS = 2;             // timings per length (the second is optional)
var RELEASE_DEG = 8;             // the Release button lets the bob go from this angle (a small swing)

// ---------- Teacher settings (from the parameters) ----------

var settings = { readings: LIM.readingsNeeded, locked: false };

// ---------- State: everything that can change, in one place ----------

// A row of the results table. l and n are what the learner typed (text, and the number it
// reads as); lTrue, the angles and the true periods are what really happened at the bench.
function freshRow() {
    return { lText: '', nText: '', l: null, n: null, lTrue: null, angle: 0, times: [], periods: [], adjusted: false };
}

function freshState() {
    return {
        length: START_LENGTH,    // cm, from the bottom of the cork to the centre of the bob
        swing: null,             // the bob swinging: { theta0, t0 (lab clock when let go), T }
        held: null,              // the bob in the hand: { angle } (pulled aside) or { length: true }
        watch: { time: 0, running: false, startAt: 0, passes: 0 },   // passes: the bob through the middle, since it started
        autoStart: false,        // letting the bob go starts the stopwatch (the Auto-start toggle)
        showCounter: false,      // the swing counter shows on the bench (the Counter toggle): counting is the learner's
        rows: [freshRow()],      // the table; the last row is the one being worked on while open
        open: true,              // the last row is still being worked on
        phase: 'readings',       // 'readings', 'graph' (drawing the line) or 'done' (g found)
        line: null,              // the learner's line on the graph: { a: {x, y}, b: {x, y} } in cm and s²
        result: null,            // once g is found: { m, c, g, fair, fit }
        message: null            // key of a message to show, or null
    };
}
var state = freshState();
var simTime = 0;                 // the lab clock, in s: moves while anything moves

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

function openRow() { return state.open ? state.rows[state.rows.length - 1] : null; }
function rowIndex(row) { return state.rows.indexOf(row); }
function completeRows() { return state.rows.filter(model.rowComplete); }
function enoughRows() { return completeRows().length >= settings.readings; }

// The angle of the bob now, in rad
function bobAngle() {
    if (state.held && state.held.angle !== undefined) return state.held.angle;
    if (!state.swing) return 0;
    return model.angleAt(simTime - state.swing.t0, state.swing.theta0, state.swing.T);
}

function swinging() { return !!state.swing && !state.held; }
function atRest() { return !state.swing && !(state.held && state.held.angle !== undefined); }

// The lengths already used, for the card's next suggestion
function usedLengths() {
    return state.rows.filter(function (r) { return r.times.length > 0; }).map(function (r) { return r.lTrue; });
}
