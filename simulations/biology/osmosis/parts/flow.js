// FLOW: what moves by itself. In this experiment time only passes when the learner waits
// (the strips need half an hour), so the loop only runs the short animations: the stopwatch
// counting on through a wait, and a strip settling where it was put down.
// Part of the Osmosis sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves, and stops when all is still.

var running = false;
var waitAnim = null;       // a wait: { from, to (lab minutes), start, until (ms) }
var dropAnim = null;       // a strip just put down: { id, until }

function busy(now) {
    return (waitAnim && now < waitAnim.until) || (dropAnim && now < dropAnim.until);
}

function tick() {
    var now = clock();
    api.redraw();
    if (busy(now) && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; waitAnim = null; refresh(); api.redraw(); }
}

function startLoop() {
    if (running || !window.requestAnimationFrame || !api) return;
    running = true;
    window.requestAnimationFrame(tick);
}

// The stopwatch's reading, in seconds: the time since the first strip went into a solution,
// counting on quickly through a wait
function watchSeconds(now) {
    if (state.timerFrom === null) return 0;
    var t = state.time;
    if (waitAnim && now < waitAnim.until) {
        var k = Math.max(0, Math.min(1, (now - waitAnim.start) / (waitAnim.until - waitAnim.start)));
        t = waitAnim.from + (waitAnim.to - waitAnim.from) * k;
    }
    return Math.max(0, t - state.timerFrom) * 60;
}
