// FLOW: everything that moves by itself: the bob swinging and the stopwatch counting.
// Part of the Simple pendulum sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves, and stops when all is still.
// The lab clock (simTime) only moves here, so the tests can run it on without waiting.

var running = false;
var lastTick = 0;
var lastShown = '';

var passFlashUntil = 0;   // the counter flashes as the bob passes the middle

// How many times the bob has passed the middle (the vertical) since it was let go, at lab
// time t. It swings as cos(2πt/T), so it passes at T/4, 3T/4, 5T/4 ...
function passesBy(t) {
    var s = state.swing;
    if (!s) return 0;
    var k = (t - s.t0 - s.T / 4) / (s.T / 2);
    return k < 0 ? 0 : Math.floor(k) + 1;
}

// Run dt seconds of lab time
function flowStep(dt) {
    var before = passesBy(simTime);
    simTime += dt;
    // The counter counts the passes while the stopwatch runs
    if (state.watch.running && swinging()) {
        var n = passesBy(simTime) - before;
        if (n > 0) { state.watch.passes += n; passFlashUntil = clock() + 180; }
    }
    // A swing that has died away is at rest
    if (state.swing && Math.abs(state.swing.theta0) * Math.exp(-LIM.damping * (simTime - state.swing.t0)) < 0.002) state.swing = null;
}

function busy(now) {
    return swinging() || state.watch.running || now < watchPressedUntil || now < toolPressed.until;
}

function tick() {
    var now = clock();
    var dt = Math.min(0.1, (now - lastTick) / 1000);   // never a big jump (after the tab was hidden)
    lastTick = now;
    flowStep(dt);
    // The panel only needs rewriting when a whole second has gone (the description says the time)
    var shown = state.watch.running ? Math.floor(simTime - state.watch.startAt) : -1;
    if (shown !== lastShown) { lastShown = shown; refresh(); }
    api.redraw();
    if (busy(now) && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; refresh(); api.redraw(); }
}

function startLoop() {
    if (running || !window.requestAnimationFrame) return;
    running = true;
    lastTick = clock();
    window.requestAnimationFrame(tick);
}

// The stopwatch's reading now
function watchTime() {
    return state.watch.running ? simTime - state.watch.startAt : state.watch.time;
}
