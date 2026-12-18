// FLOW: what moves by itself. Once the first strip is in a solution the stopwatch runs in real
// time, and the strips in the solutions soak as it runs. Half an hour is long to sit through,
// so the Wait buttons let time jump ahead, with the stopwatch counting on quickly. The
// stopwatch stops when no strip is left in a solution. The loop also lets a strip settle
// where it was put down.
// Part of the Osmosis sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves, and stops when all is still.

var running = false;
var waitAnim = null;       // a wait: { from, to (lab minutes), start, until (ms) }
var dropAnim = null;       // a strip just put down: { id, until }
var pressAnim = null;      // the stopwatch's button just pressed: { until }
var liveAt = null;         // the real clock (ms) when the running stopwatch last moved on
var liveMinute = 0;        // the whole lab minute the panel last showed

// The stopwatch runs while a strip is in a solution
function soaking() {
    return state.timerFrom !== null && state.strips.some(function (s) { return s.at === 'tube'; });
}

function busy(now) {
    return soaking() || (waitAnim && now < waitAnim.until) || (dropAnim && now < dropAnim.until) ||
        (pressAnim && now < pressAnim.until);
}

// Real time passes: the strips in the solutions soak for it (not during a Wait's count on)
function liveStep(now) {
    if (!soaking() || (waitAnim && now < waitAnim.until)) { liveAt = soaking() ? now : null; return; }
    if (liveAt === null) { liveAt = now; return; }
    var dt = (now - liveAt) / 60000;
    liveAt = now;
    if (!(dt > 0)) return;
    passTime(dt);
    if (Math.floor(state.time) !== liveMinute) { liveMinute = Math.floor(state.time); refresh(); }
}

function tick() {
    var now = clock();
    liveStep(now);
    api.redraw();
    if (busy(now) && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; waitAnim = null; liveAt = null; refresh(); api.redraw(); }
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
