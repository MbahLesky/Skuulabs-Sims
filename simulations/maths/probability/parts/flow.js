// FLOW: what moves by itself. Thrown dice tumble across the tray and settle; the spinner's
// arrow goes round, slows and stops. One loop runs once per screen frame while anything
// moves, and stops when all is still.
// Part of the Probability sim (see parts/state.js).

var running = false;

function tick() {
    var now = clock();
    if (state.roll && now >= state.roll.end) finishRoll();
    api.redraw();
    if (state.roll && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; refresh(); api.redraw(); }
}

function startLoop() {
    if (running || !window.requestAnimationFrame || !api) return;
    running = true;
    window.requestAnimationFrame(tick);
}

// How far the moving trial has got: 0 (just thrown) to 1 (still)
function rollProgress(now) {
    var r = state.roll;
    if (!r) return 1;
    return Math.max(0, Math.min(1, (now - r.start) / (r.end - r.start)));
}

// Slowing down to a stop (fast at first, gently at the end)
function easeOut(k) { return 1 - Math.pow(1 - k, 3); }

// Where the spinner's arrow points now
function arrowAngle(now) {
    var r = state.roll;
    if (!r || r.kind !== 'spin') return state.bench.angle;
    return r.from + (r.to - r.from) * easeOut(rollProgress(now));
}

// A tumbling die's face: a new one every few frames while it rolls, its own once it lands
function tumbleFace(roll, i, now) {
    var k = rollProgress(now);
    if (k > 0.82) return roll.outcomes[i] + 1;
    return 1 + Math.floor((now / 70 + i * 2.3) % 6);
}
