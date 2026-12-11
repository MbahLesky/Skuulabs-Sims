// FLOW: everything that moves by itself: the water bath heating its tubes (and its timer,
// bubbles and steam), and a tube being shaken.
// Part of the Food tests sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves, and stops when all is still.

var running = false;
var lastTick = 0;
var lastPanel = '';       // what the panel last showed, so it is not rewritten every frame

// Run dt seconds. Separate from the loop, so the tests can call it directly.
function flowStep(dt) {
    bathTubes().forEach(function (i) {
        state.tubes[i].t = model.heat(state.tubes[i].t, dt * SPEED);
    });
}

function shaking(now) {
    return state.tubes.some(function (tb) { return now - tb.shakeAt < SHAKE_TIME; });
}

function busy(now) {
    return bathTubes().length > 0 || shaking(now) || now < squeezeUntil;
}

function tick() {
    var now = clock();
    var dt = Math.min(0.1, (now - lastTick) / 1000);   // never a big jump (after the tab was hidden)
    lastTick = now;
    flowStep(dt);
    // The timers change all the time: only rewrite the panel when a colour word may have changed
    var shown = bathTubes().map(function (i) { return i + ':' + Math.floor(state.tubes[i].t.heat / 10); }).join(',');
    if (shown !== lastPanel) { lastPanel = shown; refresh(); }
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
