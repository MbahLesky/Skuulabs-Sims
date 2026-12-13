// ACTIONS: everything the learner does at the bench. The pointer (parts/pointer.js) and the
// panel's buttons (parts/panel.js) both call these, so the mouse, a finger and the keyboard
// all do the same thing.
// Part of the Probability sim (see parts/state.js).
//
// Nothing is refused that can be done: throwing before predicting, answering after few trials,
// a wrong prediction. They all happen, and the review explains them after. Only a throw while
// the dice (or the arrow) are still moving waits, with the reason.

function clock() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
}
function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

var messageAt = 0;          // when the message was said: the bench shows it for a while
var MESSAGE_TIME = 6000;

// A message: a key, with values for its {holes}
function say(key, values) {
    state.message = key ? { key: key, values: values || {} } : null;
    messageAt = clock();
    refresh();
    if (key && api) setTimeout(api.redraw, MESSAGE_TIME + 50);
}

function messageText(t) {
    var m = state.message;
    return m ? fill(t(m.key), m.values) : '';
}

function changed() {
    refresh();
    if (api) api.redraw();
}

// ---------- Throwing and spinning ----------

var DURATION = { one: 800, cup: 1150, spin: 2100 };   // ms the dice roll or the arrow turns

// Can a new trial start? Not while the last one is still moving, nor past the most kept
function canStart() {
    if (state.roll) { say('wait'); soundRefuse(); return false; }
    if (trialCount() >= LIM.maxTrials) { say('maxed'); soundRefuse(); return false; }
    return true;
}

function startRoll(roll) {
    var now = clock();
    roll.start = now;
    roll.end = now + (reducedMotion() ? 150 : DURATION[roll.kind] + (roll.kind === 'spin' ? Math.random() * 500 : 0));
    state.roll = roll;
    state.message = null;
    startLoop();
    changed();
}

// Somewhere to land in the tray: fractions of the felt, and a turn
function freeSpot() { return { x: 0.15 + Math.random() * 0.7, y: 0.15 + Math.random() * 0.7, tilt: (Math.random() - 0.5) * 1.4 }; }
// Ten places in a loose grid, each a little off its square
function cupSpots() {
    var out = [];
    for (var i = 0; i < LIM.cupDice; i++) out.push({ i: i, jx: (Math.random() - 0.5) * 0.5, jy: (Math.random() - 0.5) * 0.5, tilt: (Math.random() - 0.5) * 1.4 });
    return out;
}

// Throw the one die into the tray. from: where it left the hand (canvas point), or none
function throwDie(from) {
    if (state.exp !== 'die' || !canStart()) return false;
    var outcomes = model.trials('die', random, 1);
    state.bench.cup = null;
    startRoll({ kind: 'one', outcomes: outcomes, spots: [freeSpot()], from: from || null });
    soundThrow(1);
    return true;
}

// Tip the cup of ten dice into the tray: ten trials at once
function throwCup() {
    if (state.exp !== 'die' || !canStart()) return false;
    var n = Math.min(LIM.cupDice, LIM.maxTrials - trialCount());
    var outcomes = model.trials('die', random, n);
    state.bench.dieIn = false;
    startRoll({ kind: 'cup', outcomes: outcomes, spots: cupSpots().slice(0, n) });
    soundCup();
    return true;
}

// Flick the spinner's arrow: it goes round a few times and stops where the model says
function spin() {
    if (state.exp !== 'spinner' || !canStart()) return false;
    var stop = model.spinStop(random());
    var from = state.bench.angle % (Math.PI * 2);
    var target = stop.deg * Math.PI / 180;
    var turns = 3 + Math.floor(Math.random() * 3);
    var to = from + turns * Math.PI * 2 + ((target - from) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    startRoll({ kind: 'spin', outcomes: [stop.outcome], from: from, to: to });
    soundSpin((state.roll.end - state.roll.start) / 1000);
    return true;
}

// The dice have settled, or the arrow has stopped: the result goes in the table
function finishRoll() {
    var r = state.roll;
    if (!r) return;
    state.roll = null;
    var kind = r.kind === 'spin' ? 'spinner' : 'die';
    state.runs[kind] = model.addTrials(state.runs[kind], r.outcomes);
    var b = state.bench;
    if (r.kind === 'one') {
        b.dieIn = true;
        b.dieFace = r.outcomes[0] + 1;
        b.dieSpot = r.spots[0];
        say('res_one', { face: b.dieFace });
    } else if (r.kind === 'cup') {
        b.cup = { faces: r.outcomes.map(function (o) { return o + 1; }), spots: r.spots };
        say('res_cup', { k: r.outcomes.filter(function (o) { return o === model.eventIndex('die'); }).length });
    } else {
        b.angle = r.to % (Math.PI * 2);
        say('res_spin', { colour: api ? colourWord(r.outcomes[0], api.t) : '' });
    }
    soundSettle(r.kind);
    changed();
}

// ---------- The panel's choice ----------

// The die or the spinner on the bench; each keeps its own results and answers
function setExperiment(kind) {
    if (model.KINDS.indexOf(kind) < 0 || kind === state.exp) return;
    finishRoll();
    state.exp = kind;
    state.message = null;
    soundSwitch();
    changed();
}

// ---------- The card's declarations ----------

// The prediction of P(event): any fraction offered can be chosen; it is checked in the review
function predict(choice) {
    var r = run();
    r.predict = choice;
    if (r.phase === 'predict') r.phase = 'trials';
    changed();
}

// "Answer the questions": enough trials and a prediction
function toQuestions() {
    var r = run();
    if (!model.readyForQuestions(r, minTrials())) return;
    finishRoll();
    r.phase = allAnswered(r) ? 'done' : 'questions';
    changed();
}

// "Add the class's results": once for each experiment, the same way as the learner's
function poolClass() {
    var r = run();
    if (r.pooled || state.roll) return;
    var n = Math.min(LIM.classTrials, LIM.maxTrials - r.seq.length);
    if (n <= 0) { say('maxed'); return; }
    state.runs[state.exp] = model.addTrials(r, model.trials(state.exp, random, n), true);
    soundPool();
    say('pooledMsg', { n: n });
}

// An answer to one of the questions. All answered: the review shows.
function answer(question, choice) {
    var r = run();
    r[question] = choice;
    if (allAnswered(r)) r.phase = 'done';
    changed();
}

// "Change my answers": predict again and answer again; the trials are kept
function changeAnswers() {
    var r = run();
    r.predict = r.trend = r.expect = null;
    r.phase = 'predict';
    changed();
}

// "Do more trials" (from the review): back to the bench, answers kept
function moreTrials() {
    run().phase = 'trials';
    changed();
}

// "Try the other experiment"
function otherExperiment() { setExperiment(state.exp === 'die' ? 'spinner' : 'die'); }
