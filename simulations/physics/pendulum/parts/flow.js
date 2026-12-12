// FLOW: everything that moves by itself: the bob swinging and the stopwatch counting.
// Part of the Simple pendulum sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves, and stops when all is still.
// The lab clock (simTime) only moves here, so the tests can run it on without waiting.

var running = false;
var lastTick = 0;
var lastShown = '';

// Run dt seconds of lab time
function flowStep(dt) {
    simTime += dt;
    // A swing that has died away is at rest
    if (state.swing && Math.abs(state.swing.theta0) * Math.exp(-LIM.damping * (simTime - state.swing.t0)) < 0.002) state.swing = null;
}

function busy(now) {
    return swinging() || state.watch.running || now < watchPressedUntil;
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
