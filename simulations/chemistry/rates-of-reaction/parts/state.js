// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Rates of reaction sim. The build joins every file listed in sim.config.js (parts)
// into ONE function, in that order, so they share their variables: state, model, LIM, api ...
// Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, step, t
var ui = {};                     // the controls we build

var FLASK_SIZE = 250;            // cm³: the conical flask
var POUR_RATE = { A: 8, B: 1.5 };   // cm³/s from a bottle held over its measuring cylinder
var WASTE_SIZE = 250;            // cm³: the waste beaker

// ---------- Teacher settings (from the parameters) ----------

var settings = { readings: LIM.readingsNeeded, locked: false };

// ---------- State: everything that can change, in one place ----------

// A row of the results table: one temperature. temp is what the learner typed; the rest is
// what really happened at the bench, written in when the stopwatch stops.
function freshRow() {
    return { tText: '', temp: null, time: null, T0: null, T1: null, v1: 0, v2: 0, tTrue: null, lag: 0, tau: 0, bath: 0 };
}

function freshFlask() {
    // at: 'cross' (standing on the paper) or 'bath' (in the water bath)
    return { at: 'cross', fa1: 0, fa2: 0, temp: LIM.room };
}

function freshState() {
    return {
        cyl: { A: 0, B: 0 },     // cm³ in the measuring cylinders: A (100 cm³) for FA 1, B (10 cm³) for FA 2
        flask: freshFlask(),
        reaction: null,          // once FA 1 and FA 2 meet: { start (lab clock), tTrue, T0, v1, v2, bath, row }
        bath: 0,                 // the water bath's setting, °C (0: off, at room temperature)
        watch: { time: 0, running: false, startAt: 0 },
        rows: [freshRow()],      // the table; the last row is the one being worked on while open
        open: true,              // the last row is still being worked on
        phase: 'readings',       // 'readings', 'conclusion' (the two questions) or 'done'
        answers: { trend: null, why: null },
        focus: 'A',              // what the magnifier shows: 'A' or 'B' (a cylinder) or 'thermo'
        message: null            // { key, values } of a message to show, or null
    };
}
var state = freshState();
var simTime = 0;                 // the lab clock, in s

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

function openRow() { return state.open ? state.rows[state.rows.length - 1] : null; }
function rowIndex(row) { return state.rows.indexOf(row); }
function completeRows() { return state.rows.filter(model.rowComplete); }
function enoughRows() { return completeRows().length >= settings.readings; }

// How far the reaction has gone, as a share of the time for the cross to disappear
function progress() {
    var r = state.reaction;
    return r ? Math.max(0, simTime - r.start) / r.tTrue : 0;
}
// The reaction in the flask belongs to an earlier row (the flask needs emptying first)
function flaskUsed() {
    var r = state.reaction, row = openRow();
    return !!r && (!row || r.row !== rowIndex(row) || row.time !== null);
}
// A reaction going on now, for the open row, not yet timed
function reacting() {
    var r = state.reaction, row = openRow();
    return !!r && !!row && r.row === rowIndex(row) && row.time === null;
}

// The temperatures already used, for the card's next suggestion
function usedTemps() {
    return state.rows.filter(function (r) { return r.time !== null; }).map(function (r) { return r.T0; });
}
