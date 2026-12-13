// ACTIONS: everything the learner does at the bench. The pointer (parts/pointer.js) and the
// panel's buttons (parts/panel.js) both call these, so the mouse, a finger and the keyboard
// all do the same thing.
// Part of the Rates of reaction sim (see parts/state.js).
//
// Nothing here stops a careless step that a real lab allows: the wrong volume, a late
// stopwatch, a temperature read too soon. They all work, and the review explains them after.
// Only what cannot work is refused, with the reason: the acid added where the cross cannot be
// seen, more poured into a flask that has already reacted.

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

// The table changed: an answer given before no longer stands
function tableChanged() {
    if (state.phase === 'done') state.phase = 'conclusion';
}

// ---------- Measuring: a bottle into its cylinder ----------

// Pour v cm³ from a bottle into its measuring cylinder ('A' for FA 1, 'B' for FA 2)
function pourIntoCylinder(id, v) {
    var cap = id === 'A' ? LIM.cylA : LIM.cylB;
    var brim = cap * 1.08;
    var before = state.cyl[id];
    state.cyl[id] = Math.min(brim, Math.round((before + v) * 1000) / 1000);
    state.focus = id;
    if (state.cyl[id] >= brim && before < brim) say('cylFull');
}

// Tip a measuring cylinder away into the waste beaker
function emptyCylinder(id) {
    if (state.cyl[id] <= 0) { say('cylEmpty'); return; }
    tipAnim = { item: id, target: 'waste', until: clock() + 500 };
    soundTip(id, 'waste');
    state.cyl[id] = 0;
    state.focus = id;
    say('cylEmptied');
    startLoop();
}

// ---------- The flask ----------

// Pour a measuring cylinder into the flask. When FA 1 and FA 2 meet, the reaction starts.
function pourIntoFlask(id) {
    var v = state.cyl[id];
    if (v <= 0) { say('cylEmpty'); return false; }
    if (flaskUsed() || reacting()) { say('emptyFirst'); return false; }
    var f = state.flask;
    var willMeet = id === 'A' ? f.fa2 > 0 : f.fa1 > 0;
    if (willMeet && f.at !== 'cross') { say('onCrossFirst'); return false; }
    // FA 2 comes from the bottle at room temperature; the flask's temperature is the FA 1's
    if (id === 'A') {
        if (f.fa1 <= 0 && f.fa2 <= 0) f.temp = LIM.room;   // fresh from the bottle
        f.fa1 = Math.round((f.fa1 + v) * 1000) / 1000;
    } else f.fa2 = Math.round((f.fa2 + v) * 1000) / 1000;
    state.cyl[id] = 0;
    tipAnim = { item: id, target: 'flask', until: clock() + 500 };
    soundTip(id, 'flask');
    state.focus = 'thermo';
    if (f.fa1 > 0 && f.fa2 > 0) startReaction();
    else say(null);
    startLoop();
    changed();
    return true;
}

function startReaction() {
    var f = state.flask, row = openRow();
    if (!row) { state.open = false; row = newRow(); }
    state.reaction = {
        start: simTime, T0: f.temp, v1: f.fa1, v2: f.fa2, bath: state.bath,
        tTrue: model.crossTime(f.temp, f.fa1, f.fa2), row: rowIndex(row)
    };
    say(null);
}

// Move the flask: into the water bath, or onto the paper with the cross
function moveFlask(to) {
    if (to === state.flask.at) return;
    if (reacting() && to !== 'cross') { say('leaveOnCross'); return; }
    state.flask.at = to;
    soundFlaskTo(to);
    state.focus = 'thermo';
    say(to === 'bath' && !state.bath ? 'bathOff' : null);
    startLoop();
    changed();
}

// Empty the flask into the waste beaker and wash it out
function emptyFlask() {
    var f = state.flask;
    if (f.fa1 <= 0 && f.fa2 <= 0 && !state.reaction) { say('flaskEmpty'); return; }
    var discarded = reacting();
    tipAnim = { item: 'flask', target: 'waste', until: clock() + 500 };
    sfx().water.sounds.drain();
    state.wasteVolume = Math.min(WASTE_SIZE * 0.8, (state.wasteVolume || 0) + f.fa1 + f.fa2);
    state.reaction = null;
    var at = f.at;
    state.flask = freshFlask();
    state.flask.at = at === 'bath' ? 'cross' : at;
    state.focus = 'thermo';
    say(discarded ? 'runDiscarded' : 'flaskWashed');
    startLoop();
    changed();
}

// ---------- The water bath ----------

function setBath(T) {
    state.bath = T;
    soundBath();
    changed();
    startLoop();
}
// Pressing the hot plate goes round its settings: Off, 30, 40, 50, 60 °C
function cycleBath() {
    var all = [0].concat(LIM.baths);
    var i = all.indexOf(state.bath);
    setBath(all[(i + 1) % all.length]);
    say(state.bath ? 'bathSet' : 'bathOffNow', { T: state.bath });
}

// ---------- The stopwatch ----------

// One press: start (always from zero) or stop. A stop writes the time into the table.
function pressWatch() {
    var w = state.watch;
    window.SKUU_LAB.stopwatch.sounds.click();
    watchPressedUntil = clock() + 160;
    if (w.running) {
        w.running = false;
        w.time = simTime - w.startAt;
        recordTiming(w.time);
    } else {
        w.time = 0;
        w.running = true;
        w.startAt = simTime;
        startLoop();
    }
    changed();
}
var watchPressedUntil = 0;

// A timing ends: it goes into the table, with what really happened (for the check)
function recordTiming(t) {
    if (state.phase !== 'readings') { say('timingNotNeeded'); return; }
    var row = openRow();
    var r = state.reaction;
    if (!r || !row || r.row !== rowIndex(row)) { say(r ? 'emptyFirst' : 'timedNothing'); return; }
    if (row.time !== null) { say('alreadyTimed'); return; }
    row.time = Math.round(t * 10) / 10;
    if (row.time <= 0) { row.time = null; say('timedNothing'); return; }
    row.T0 = r.T0;
    row.T1 = model.cooled(r.T0, r.tTrue);
    row.v1 = r.v1;
    row.v2 = r.v2;
    row.tTrue = r.tTrue;
    row.bath = r.bath;
    row.lag = state.watch.startAt - r.start;
    row.tau = (simTime - r.start) / r.tTrue;
    tableChanged();
    say(null);
}

// ---------- The rows and the card's declarations ----------

// A new row to work on, at the end of the table, if there is room
function newRow() {
    if (state.rows.length >= LIM.maxReadings) { state.open = false; return null; }
    state.rows.push(freshRow());
    state.open = true;
    tableChanged();
    return openRow();
}

// "Next temperature": this row is done, the next one opens
function nextRun() {
    var r = openRow();
    if (r && r.time === null) return;
    state.open = false;
    if (!newRow()) say('tableFull');
    changed();
}

// "Plot the graph": the readings are done; the two questions come next
function toConclusion() {
    if (!enoughRows()) return;
    var r = openRow();
    if (r && r.time === null) state.rows.pop();
    state.open = false;
    state.phase = state.answers.trend && state.answers.why ? 'done' : 'conclusion';
    changed();
}

// An answer to one of the two questions. Both answered: the review shows.
function answer(question, choice) {
    state.answers[question] = choice;
    if (state.answers.trend && state.answers.why) state.phase = 'done';
    changed();
}

// "Change my answers": back to the first question
function changeAnswers() {
    state.answers = { trend: null, why: null };
    state.phase = 'conclusion';
    changed();
}

// "Another temperature": back to the bench from the graph
function moreReadings() {
    if (state.rows.length >= LIM.maxReadings) { say('tableFull'); return; }
    state.phase = 'readings';
    newRow();
    changed();
}

// "Repeat this temperature" (offered in the review, never required): the row goes, and a
// new one opens at the end of the table
function repeatRow(i) {
    state.rows.splice(i, 1);
    if (state.reaction) state.reaction.row = -1;
    state.phase = 'readings';
    state.open = false;
    newRow();
    say('repeatHow');
    changed();
}
