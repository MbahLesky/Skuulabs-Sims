// POINTER: the hands, with the mouse, a finger or a pen.
//   - The bob, at rest: drag it up or down to pull the thread through the cork (a new
//     length), or sideways to pull it aside; let go and it swings.
//   - The bob, swinging: press it to catch it.
//   - The stopwatch: press it to start, stop, or reset it.
// A drag decides what it is from its first few pixels: mostly up or down, the length;
// mostly sideways, the swing. The panel's buttons do the same for the keyboard.
// Part of the Simple pendulum sim (see parts/state.js).

var press = null;        // a press that has not decided what it is yet: { what, x, y }
var HANDLE_PAD = 16;     // extra pixels round the bob, so a finger can catch it
var TAP_MOVE = 6;        // a press that moves less than this is a tap

function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inside(p, b, pad) {
    pad = pad || 0;
    return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

function hitTest(p, L) {
    var bob = bobAt(L, state.length, bobAngle());
    var reach = Math.max(bob.r + HANDLE_PAD, 24);
    if (Math.hypot(p.x - bob.x, p.y - bob.y) <= reach) return 'bob';
    if (inside(p, L.watch.box, 6)) return 'watch';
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
        // A swinging bob is caught where it is
        var caught = swinging();
        if (caught) stopBob();
        press = { x: p.x, y: p.y, caught: caught };
        canvas.style.cursor = 'grabbing';
        api.redraw();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (press && !state.held) {
            var dx = p.x - press.x, dy = p.y - press.y;
            if (Math.abs(dx) + Math.abs(dy) > TAP_MOVE) {
                state.held = Math.abs(dy) > Math.abs(dx) ? { length: true } : { angle: 0 };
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
