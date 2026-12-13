// POINTER: the hands, with the mouse, a finger or a pen.
//   - The bob or the thread: drag sideways to pull the bob aside; let go and it swings.
//     The thread can be caught anywhere along its lower part, so a finger need not find the
//     small bob, and a swinging bob is caught as the press lands.
//   - The bob, at rest: drag it straight up or down to pull the thread through the cork
//     (a new length). Only a clearly vertical drag that starts on the bob does this: anything
//     else pulls the bob aside, so letting it go never changes the length by mistake.
//   - Release: lets the bob go from a small angle. Auto-start: a toggle; when on, letting the
//     bob go (by hand or with Release) starts the stopwatch.
//   - The stopwatch: press it to start or stop it. A press while it shows a time starts a
//     new timing from zero (one press, not reset then start).
// The panel's buttons do the same for the keyboard.
// Part of the Simple pendulum sim (see parts/state.js).

var press = null;        // a press that has not decided what it is yet: { what, x, y }
var HANDLE_PAD = 24;     // extra pixels round the bob, so a finger can catch it
var THREAD_PAD = 22;     // how far from the thread a press still catches it
var TAP_MOVE = 8;        // a press that moves less than this is a tap

function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inside(p, b, pad) {
    pad = pad || 0;
    return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

// Distance from a point to the thread's lower part (from 40% of its length to the bob)
function threadDistance(L, p, bob) {
    var ax = L.pivot.x + (bob.x - L.pivot.x) * 0.4, ay = L.pivot.y + (bob.y - L.pivot.y) * 0.4;
    var dx = bob.x - ax, dy = bob.y - ay, len2 = dx * dx + dy * dy;
    var k = len2 ? model.clamp(((p.x - ax) * dx + (p.y - ay) * dy) / len2, 0, 1) : 0;
    return Math.hypot(p.x - (ax + dx * k), p.y - (ay + dy * k));
}

function hitTest(p, L) {
    var bob = bobAt(L, state.length, bobAngle());
    var reach = Math.max(bob.r + HANDLE_PAD, 30);
    if (Math.hypot(p.x - bob.x, p.y - bob.y) <= reach) return 'bob';
    if (inside(p, L.watch.box, 10)) return 'watch';
    if (inside(p, L.releaseBox, 4)) return 'release';
    if (inside(p, L.autoBox, 4)) return 'auto';
    if (inside(p, L.counterToggleBox, 4)) return 'counterToggle';
    if (state.showCounter && inside(p, L.counterBox, 0)) return 'counter';
    if (threadDistance(L, p, bob) <= THREAD_PAD) return 'thread';
    return null;
}

// Where the pointer puts the bob, as a length (dragging up or down) or an angle (sideways)
function lengthFrom(L, p) { return (p.y - L.pivot.y) / L.pxPerCm; }
function angleFrom(L, p) { return Math.atan2(p.x - L.pivot.x, Math.max(1, p.y - L.pivot.y)); }

function bindPointer(canvas) {
    canvas.style.touchAction = 'none';   // a finger on the canvas works the bench, not the page

    canvas.addEventListener('pointerdown', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        var hit = hitTest(p, L);
        if (!hit) return;
        if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
        if (hit === 'watch') { pressWatch(); return; }
        if (hit === 'release') { releaseBob(); return; }
        if (hit === 'auto') { toggleAutoStart(); return; }
        if (hit === 'counterToggle') { toggleCounter(); return; }
        if (hit === 'counter') return;   // the counter is only to read
        // A swinging bob is caught where it is
        var caught = swinging();
        if (caught) stopBob();
        press = { x: p.x, y: p.y, caught: caught, onBob: hit === 'bob' };
        canvas.style.cursor = 'grabbing';
        api.redraw();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (press && !state.held) {
            var dx = p.x - press.x, dy = p.y - press.y;
            if (Math.abs(dx) + Math.abs(dy) > TAP_MOVE) {
                // Only a clearly vertical drag that starts on the bob changes the length
                var vertical = press.onBob && Math.abs(dy) > 2.5 * Math.abs(dx);
                state.held = vertical ? { length: true } : { angle: 0 };
            }
        }
        if (state.held) {
            if (state.held.length) setLength(lengthFrom(L, p));
            else state.held.angle = model.clamp(angleFrom(L, p), -LIM.maxAngle, LIM.maxAngle);
            api.redraw();
            return;
        }
        if (!press) canvas.style.cursor = hitTest(p, L) ? 'grab' : '';
    });

    function end() {
        if (state.held && state.held.angle !== undefined) letGo(state.held.angle);
        state.held = null;
        press = null;
        api.canvas.style.cursor = '';
        refresh();
        api.redraw();
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}
