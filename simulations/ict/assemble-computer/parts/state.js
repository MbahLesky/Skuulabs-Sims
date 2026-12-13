// STATE: the constants, everything that can change, and the values worked out from it.
// Part of the Assemble a computer sim. The build joins every file listed in sim.config.js
// (parts) into ONE function, in that order, so they share their variables: state, model,
// LIM, api ... Nothing here leaks into the page.

var model = window.SKUU_MODEL;
var tokens = window.SKUU_TOKENS;
var LIM = model.LIMITS;
var lang = 'en';                 // set by the shell through onLang
var api = null;                  // what the shell gave us: canvas, redraw, controls, step, t
var ui = {};                     // the controls we build

// What lies on the antistatic mat at the start, in the order of its places
var MAT = ['cpu', 'cooler', 'ram', 'ssd', 'paste', 'strap', 'psu'];
var GB_PER_STICK = 8;

// ---------- Teacher settings (from the parameters) ----------

var settings = { locked: false };

// ---------- State: everything that can change, in one place ----------

function freshState() {
    return {
        build: model.freshBuild(),      // what is fitted, and how the loose parts lie
        log: { noStrap: [], whileOn: [], dryCooler: false },   // what the review explains after
        tests: [],                      // the result of each power-on test, in order
        run: null,                      // the test running now: { result, start (ms) }
        changedSinceTest: true,         // the build changed since the last test
        phase: 'build',                 // 'build', 'questions' or 'done'
        answers: { cpu: null, ram: null, ssd: null, psu: null, cooler: null },
        message: null                   // { key, values } of a message to show, or null
    };
}
var state = freshState();

function copyOf(obj) { return JSON.parse(JSON.stringify(obj)); }

// ---------- Derived values ----------

// Is a part (still) lying on the mat? The paste syringe always is: it is used, not fitted.
function onMat(kind) {
    var b = state.build;
    if (kind === 'ram') return model.ramCount(b) < LIM.ramSlots;
    if (kind === 'paste') return true;
    return !b[kind];
}
function sticksOnMat() { return LIM.ramSlots - model.ramCount(state.build); }
function memoryGb() { return model.ramCount(state.build) * GB_PER_STICK; }
function allAnswered() { return model.QUESTIONS.every(function (q) { return state.answers[q] !== null; }); }
