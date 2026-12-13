// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Osmosis sim. The build joins every file listed in sim.config.js (parts) into ONE
// function, in that order, so they share their variables: state, model, LIM, api ...
// Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var CONCS = LIM.concs;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, step, t
var ui = {};                     // the controls we build

var TUBE_CAP = 15;               // cm³: a test tube
var TUBE_VOLUME = 11;            // cm³ of sucrose solution in each tube (enough to cover a strip)
var WASTE_SIZE = 250;            // cm³: the waste beaker
var TOWEL_SLOTS = 2;             // strips that fit on the paper towel at once
var TILE_SHOW = 6;               // fresh strips shown on the tile (more are cut when it runs out)
var FIRST_CUT = 6;

// ---------- Teacher settings (from the parameters) ----------

var settings = { seed: 1, locked: false };
var potato = model.potato(1);    // this visit's potato: its cells' concentration and its strips

// ---------- State: everything that can change, in one place ----------

// A row of the results table: one concentration. The masses are what the learner typed.
function freshRow(c) {
    return { c: c, m0Text: '', m0: null, m1Text: '', m1: null };
}

// A strip of potato. at: 'tile', 'towel', 'balance', 'tube' or 'waste'. tube: the tube it went
// into (its index), kept after it comes out. f: its change in mass so far, as a share. wet: g of
// liquid on its surface. soak: minutes in the solution. readings: what the balance showed for
// it, each time it was put on: { v, wet, stage (0 before the solution, 1 after), soak }.
function newStrip(id) {
    var p = potato.strip(id);
    return { id: id, m0: p.m0, dev: p.dev, f: 0, wet: LIM.wetFresh, at: 'tile', tube: null, soak: 0, readings: [] };
}

function freshState() {
    var s = {
        strips: [],
        tubes: CONCS.map(function () { return null; }),       // the strip in each tube now
        tubeStrip: CONCS.map(function () { return null; }),   // the strip each row is about
        towel: [],               // strips lying on the paper towel, in the order put there
        balance: null,           // the strip on the balance's pan
        time: 0,                 // the lab clock, in minutes (it moves only when the learner waits)
        timerFrom: null,         // when the first strip went into a solution: the stopwatch counts from it
        damp: 0,                 // damp patches on the paper towel
        wasteCount: 0,           // strips thrown away
        rows: CONCS.map(freshRow),
        phase: 'readings',       // 'readings', 'conclusion' (the questions) or 'done'
        answers: { cross: null, crossText: '', why: null, percent: null },
        message: null            // { key, values } of a message to show, or null
    };
    for (var i = 0; i < FIRST_CUT; i++) s.strips.push(newStrip(i));
    return s;
}
var state = freshState();

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

function strip(id) { return id === null || id === undefined ? null : state.strips[id]; }
// 0 for a strip that has never been in a solution, 1 after
function stage(s) { return s.tube === null ? 0 : 1; }
function rowStrip(k) { return strip(state.tubeStrip[k]); }
function freshStrips() { return state.strips.filter(function (s) { return s.at === 'tile'; }); }
function towelStrips() { return state.towel.map(strip); }

function stripMass(s) { return model.tissueMass(s.m0, s.f); }
function stripReading(s) { return model.reading(stripMass(s), s.wet); }

// What the model needs to check row k: what was typed, and the readings of its strip
function rowCheck(k) {
    var r = state.rows[k], s = rowStrip(k);
    return { c: r.c, m0: r.m0, m1: r.m1, readings: s ? s.readings : [] };
}
function checkedRows() { return state.rows.map(function (r, k) { return rowCheck(k); }); }
function completeRows() { return state.rows.filter(model.rowComplete); }
function allComplete() { return completeRows().length === state.rows.length; }
function rowMistakes(k) { return model.rowMistakes(rowCheck(k)); }

// How firm a strip is (0 floppy to 1 firm) and how big, from the water it gained or lost
function stripLook(s) {
    return { firm: Math.max(0, Math.min(1, 1 + s.f * 4)), scale: Math.pow(1 + s.f, 0.5), wet: Math.min(1, s.wet / LIM.wetSoaked) };
}
