// ACTIONS: everything the learner does at the bench. The pointer (parts/pointer.js) and the
// panel's buttons (parts/panel.js) both call these, so the mouse, a finger and the keyboard
// all do the same thing.
// Part of the Osmosis sim (see parts/state.js).
//
// Nothing here stops a careless step that a real lab allows: a strip weighed without blotting,
// a mass typed wrongly, a strip taken out too soon. They all work, and the review explains
// them after. Only what cannot work is refused, with the reason: two strips in one tube or on
// the balance, a used strip put back with the fresh ones.

function clock() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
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

// The table changed: the questions wait until it is full again, answers given are kept
function tableChanged() {
    if (state.phase !== 'readings' && !allComplete()) state.phase = 'readings';
    else if (state.phase === 'done') state.phase = 'conclusion';
}

function concText(k) { return fmt(CONCS[k], 1); }

// ---------- The strips ----------

// Where a strip is, as a target name: 'tile', 'towel', 'balance', 'tube0'... or 'waste'
function placeOf(s) { return s.at === 'tube' ? 'tube' + s.tube : s.at; }

// Take a strip off whatever it is on
function detach(s) {
    if (s.at === 'towel') state.towel.splice(state.towel.indexOf(s.id), 1);
    if (s.at === 'balance') state.balance = null;
    if (s.at === 'tube') {
        state.tubes[s.tube] = null;
        s.wet = LIM.wetSoaked;       // out of the solution, it is wet with it
    }
}

// Cut more strips when the tile is empty
function cutMore() {
    var n = state.strips.length;
    for (var i = 0; i < 3; i++) state.strips.push(newStrip(n + i));
    say('moreCut');
}

// Why a strip cannot go to a place, as a message key, or null if it can
function refusal(s, to) {
    if (to === 'tile' && stage(s) === 1) return 'tileFresh';
    if (to === 'towel' && state.towel.length >= TOWEL_SLOTS) return 'towelFull';
    if (to === 'balance' && state.balance !== null) return 'balanceBusy';
    if (to.indexOf('tube') === 0) {
        var k = Number(to.slice(4));
        if (state.tubes[k] !== null) return 'tubeBusy';
        if (s.tube !== null && s.tube !== k) return 'otherTube';
        if (model.rowComplete(state.rows[k]) && state.tubeStrip[k] !== s.id) return 'rowDone';
    }
    return null;
}

// Move strip id to a place. Returns true if it went.
function moveStrip(id, to) {
    var s = strip(id);
    if (!s || s.at === 'waste') return false;
    var from = placeOf(s);
    if (to === from) { soundPutBack(s, to); changed(); return true; }
    var no = refusal(s, to);
    if (no) {
        var k = to.indexOf('tube') === 0 ? Number(to.slice(4)) : null;
        say(no, { c: k === null ? '' : concText(k) });
        soundPutBack(s, from);
        changed();
        return false;
    }
    var wasFresh = s.at === 'tile';
    detach(s);
    say(null);
    if (to === 'tile') s.at = 'tile';
    else if (to === 'towel') {
        s.at = 'towel';
        state.towel.push(s.id);
        if (s.wet > 0.005) state.damp++;
        s.wet = 0;                   // blotted dry
        soundBlot(s);
    } else if (to === 'balance') {
        s.at = 'balance';
        state.balance = s.id;
        s.readings.push({ v: stripReading(s), wet: s.wet > 0.005, stage: stage(s), soak: s.soak });
        soundOnBalance(s);
    } else if (to === 'waste') {
        s.at = 'waste';
        state.wasteCount++;
        soundToWaste();
        var row = state.tubeStrip.indexOf(s.id);
        if (row >= 0 && state.rows[row].m1 === null && stage(s) === 1) say('thrownAway', { c: concText(row) });
    } else {
        var k2 = Number(to.slice(4));
        s.at = 'tube';
        s.tube = k2;
        state.tubes[k2] = s.id;
        if (state.tubeStrip[k2] !== s.id) {
            state.tubeStrip[k2] = s.id;
            tableChanged();
        }
        if (state.timerFrom === null) state.timerFrom = state.time;   // the stopwatch starts
        soundIntoTube(s);
    }
    if (wasFresh && freshStrips().length === 0) cutMore();
    dropAnim = { id: s.id, until: clock() + 220 };
    startLoop();
    changed();
    return true;
}

// The strip a button acts on: the one on top of the tile, the last put on the towel, the one
// on the balance, or the one in tube k
function stripAt(place) {
    if (place === 'tile') { var f = freshStrips(); return f.length ? f[f.length - 1].id : null; }
    if (place === 'towel') return state.towel.length ? state.towel[state.towel.length - 1] : null;
    if (place === 'balance') return state.balance;
    if (place.indexOf('tube') === 0) return state.tubes[Number(place.slice(4))];
    return null;
}

// A button's move: the strip at a place, to another place
function moveFrom(place, to) {
    var id = stripAt(place);
    if (id === null) { say(place === 'balance' ? 'balanceEmpty' : place === 'towel' ? 'towelEmpty' : 'tubeEmpty', { c: place.indexOf('tube') === 0 ? concText(Number(place.slice(4))) : '' }); return false; }
    return moveStrip(id, to);
}

// ---------- Time ----------

// Let min minutes pass: the strips in the solutions gain or lose water
// min minutes go by (a Wait, or real time while the stopwatch runs)
function passTime(min) {
    state.time += min;
    state.strips.forEach(function (s) {
        if (s.at !== 'tube') return;
        s.f = model.soakStep(s.f, model.equilibrium(CONCS[s.tube], potato.ceq, s.dev), min);
        s.soak += min;
    });
}

function wait(min) {
    var from = state.time;
    passTime(min);
    waitAnim = { from: from, to: state.time, start: clock(), until: clock() + 900 };
    soundWait();
    say(state.strips.some(function (s) { return s.at === 'tube'; }) ? 'waited' : 'waitedEmpty', { m: min });
    startLoop();
    changed();
}

// ---------- The card's declarations ----------

// "Plot the graph": the readings are done; the questions come next
function toConclusion() {
    if (!allComplete()) return;
    var a = state.answers;
    state.phase = a.cross !== null && a.why && a.percent ? 'done' : 'conclusion';
    changed();
}

// "Next": the learner has typed where the graph crosses 0 %
function crossDone() {
    var v = model.parseNumber(state.answers.crossText);
    if (v === null) { say('crossFirst'); return; }
    state.answers.cross = v;
    if (state.answers.why && state.answers.percent) state.phase = 'done';
    changed();
}

// An answer to one of the questions. All answered: the review shows.
function answer(question, choice) {
    state.answers[question] = choice;
    var a = state.answers;
    if (a.cross !== null && a.why && a.percent) state.phase = 'done';
    changed();
}

// "Change my answers": back to the first question
function changeAnswers() {
    state.answers = { cross: null, crossText: state.answers.crossText, why: null, percent: null };
    state.phase = 'conclusion';
    changed();
}

// "Repeat this concentration" (offered in the review, never required): the row is emptied, its
// strip goes in the waste, and a fresh strip is done for it
function repeatRow(k) {
    var s = rowStrip(k);
    if (s && s.at !== 'waste') {
        detach(s);
        s.at = 'waste';
        state.wasteCount++;
        soundToWaste();
    }
    state.rows[k] = freshRow(CONCS[k]);
    state.tubeStrip[k] = null;
    state.phase = 'readings';
    say('repeatHow', { c: concText(k) });
    changed();
}
