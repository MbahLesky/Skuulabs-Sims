// ACTIONS: everything the learner does at the bench. The pointer (parts/pointer.js) and the
// panel's buttons (parts/panel.js) both call these, so the mouse, a finger and the keyboard
// all do the same thing.
// Part of the Simple pendulum sim (see parts/state.js).
//
// Nothing here stops a careless step: a big swing, a short timing, a length changed after it
// was measured. They all work, as in a real lab, and the review explains them after.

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

// The table changed: a g found before no longer stands
function tableChanged() {
    if (state.phase === 'done') { state.phase = 'graph'; state.result = null; }
}

// ---------- The rows ----------

// A new row to work on, at the end of the table, if there is room
function newRow() {
    if (state.rows.length >= LIM.maxReadings) { state.open = false; return null; }
    state.rows.push(freshRow());
    state.open = true;
    tableChanged();
    return openRow();
}

// The row a timing goes into: the open one, or a new one if the length has changed since
// that row was timed (a row is one length)
function rowForTiming() {
    var r = openRow();
    if (r && r.times.length && Math.abs(r.lTrue - state.length) > 0.05) { state.open = false; r = null; }
    if (r && r.times.length >= MAX_TIMINGS) return null;
    return r || newRow();
}

// ---------- The thread's length ----------

// Pull the thread through the cork: a new length (cm, to the bob's centre)
function setLength(cm) {
    if (!atRest()) { say('stopFirst'); return; }
    var next = Math.round(model.clamp(cm, LIM.minLength, LIM.maxLength) * 10) / 10;
    if (next === state.length) return;
    state.length = next;
    var r = openRow();
    // A row already timed belongs to its length: the next length gets a new row
    if (r && r.times.length) { state.open = false; r = newRow(); }
    else if (!r && state.phase === 'readings') r = newRow();
    if (r) r.adjusted = true;
    refresh();
    api.redraw();
}

// ---------- The swing ----------

// Let the bob go from an angle (rad)
function letGo(angle) {
    var a = model.clamp(angle, -LIM.maxAngle, LIM.maxAngle);
    state.held = null;
    if (Math.abs(a) < 0.005) { state.swing = null; refresh(); api.redraw(); return; }
    state.swing = { theta0: a, t0: simTime, T: model.period(state.length, a) };
    say(null);
    // Auto-start: the stopwatch starts from zero as the bob goes
    if (state.autoStart && !state.watch.running) pressWatch();
    startLoop();
}

// The Release button: the bob goes from a small angle (caught first if it was swinging)
function releaseBob() {
    toolPressed = { what: 'release', until: clock() + 160 };
    if (swinging()) stopBob();
    letGo(RELEASE_DEG * Math.PI / 180);
    refresh();
    api.redraw();
}

// The Auto-start toggle
function toggleAutoStart() {
    toolPressed = { what: 'auto', until: clock() + 160 };
    state.autoStart = !state.autoStart;
    say(state.autoStart ? 'autoOn' : 'autoOff');
    startLoop();
    api.redraw();
}
// The Counter toggle: shows or hides the swing counter (it counts either way)
function toggleCounter() {
    toolPressed = { what: 'counterToggle', until: clock() + 160 };
    state.showCounter = !state.showCounter;
    say(state.showCounter ? 'counterOn' : 'counterOff');
    startLoop();
    refresh();
    api.redraw();
}
var toolPressed = { what: null, until: 0 };

// Catch the bob and hold it still
function stopBob() {
    state.swing = null;
    state.held = null;
    refresh();
    api.redraw();
}

// ---------- The stopwatch ----------

// One press of the stopwatch's button: start or stop. Starting always counts from zero, so a
// new timing needs one press, not a reset first (the last time is already in the table).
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
        w.passes = 0;
        w.running = true;
        w.startAt = simTime;
        w.angleAtStart = swinging() ? Math.abs(state.swing.theta0) : 0;
        w.T = swinging() ? state.swing.T : 0;
        startLoop();
    }
    refresh();
    api.redraw();
}
var watchPressedUntil = 0;

// A timing ends: it goes into the table, with what really happened (for the check)
function recordTiming(t) {
    if (state.phase !== 'readings') { say('timingNotNeeded'); return; }
    var r = rowForTiming();
    if (!r) { say(state.rows.length >= LIM.maxReadings && !state.open ? 'tableFull' : 'twoTimings'); return; }
    r.lTrue = state.length;
    r.times.push(Math.round(t * 100) / 100);
    // The stopwatch timed the swing that was going when it started (or nothing, if none was)
    r.periods.push(state.watch.T || 0);
    r.angle = Math.max(r.angle, state.watch.angleAtStart || 0);
    tableChanged();
    if (!state.watch.T) say('timedNothing');
}

// ---------- The card's declarations ----------

// "Next length": this row is done, the next one opens
function nextLength() {
    var r = openRow();
    if (r && !r.times.length) return;
    state.open = false;
    if (!newRow()) { say('tableFull'); }
    refresh();
}

// "Plot the graph": the readings are done; the line starts flat, through the middle
function toGraph() {
    if (!enoughRows()) return;
    var r = openRow();
    if (r && !r.times.length) { state.rows.pop(); }
    state.open = false;
    state.phase = 'graph';
    if (!state.line) state.line = startLine();
    refresh();
}

// "Another length": back to the bench from the graph
function moreReadings() {
    if (state.rows.length >= LIM.maxReadings) { say('tableFull'); return; }
    state.phase = 'readings';
    state.result = null;
    newRow();
    refresh();
}

// "Find g from my line"
function findG() {
    var line = model.lineThrough(state.line.a, state.line.b);
    var pts = model.points(state.rows);
    var fit = model.bestFit(pts);
    if (!line || line.m <= 0) { say('lineUphill'); return; }
    state.result = { m: line.m, c: line.c, g: model.gFromGradient(line.m), fair: model.lineFair(line, pts), fit: fit };
    state.phase = 'done';
    refresh();
}

// "Repeat this length" (offered in the review, never required): the row goes, and a new one
// opens for the learner to set the length again
function repeatRow(i) {
    state.rows.splice(i, 1);
    state.phase = 'readings';
    state.result = null;
    state.open = false;
    newRow();
    say('repeatHow');
}
