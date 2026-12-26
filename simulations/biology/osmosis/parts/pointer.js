// POINTER: the hands, with the mouse, a finger or a pen.
//   - A strip: pick it up from the tile (the top one), the paper towel, the balance or a tube,
//     and put it down anywhere in the tall column over the tile, the towel (it is blotted),
//     the balance (it is weighed), a tube of sucrose solution, or the waste beaker.
//   - The stopwatch: it starts by itself when the first strip goes in and runs while strips
//     soak; pressing it says how to jump ahead (the Wait buttons in the panel).
// Every drop target is a tall column over the thing, so it is easy to hit with a finger.
// The panel's buttons do the same for the keyboard.
// Part of the Osmosis sim (see parts/state.js).

var carry = null;        // what is in the hand: { id, x, y, gx, gy, sx, sy, moved, over }
var TAP_MOVE = 8;        // a press that moves less than this is a tap
var PAD = 10;            // extra pixels round each thing, so a finger can catch it

function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inside(p, b, pad) {
    pad = pad || 0;
    return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

// The strip under the pointer, or 'watch', or null
function hitTest(p, L) {
    if (state.balance !== null && inside(p, balanceStripBox(L, stripLook(strip(state.balance)).scale), PAD)) return state.balance;
    for (var i = state.towel.length - 1; i >= 0; i--) {
        var s = strip(state.towel[i]);
        if (inside(p, towelStripBox(L, i, stripLook(s).scale), PAD)) return s.id;
    }
    for (var k = 0; k < L.tubes.length; k++) {
        var tb = L.tubes[k];
        if (state.tubes[k] !== null && inside(p, { x: tb.cx - L.rack.pitch / 2, y: tb.y, w: L.rack.pitch, h: tb.h }, 0)) return state.tubes[k];
    }
    if (freshStrips().length && inside(p, tileStackBox(L), PAD)) return stripAt('tile');
    if (inside(p, L.watch.box, 6)) return 'watch';
    return null;
}

function bindPointer(canvas) {
    canvas.style.touchAction = 'none';   // a finger on the canvas works the bench, not the page

    canvas.addEventListener('pointerdown', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        var hit = hitTest(p, L);
        if (hit === null) return;
        if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
        if (hit === 'watch') { soundWatchPress(); pressAnim = { until: clock() + 160 }; startLoop(); say(state.timerFrom === null ? 'watchIdle' : 'waitHow'); return; }
        var s = strip(hit), b = stripBox(L, s);
        // Held by where it was picked up; a strip from a tube is held by its middle
        var lyingH = L.stripTh * 1.15, upright = s.at === 'tube';
        carry = { id: hit, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, over: null,
            gx: upright ? 0 : p.x - (b.x + b.w / 2), gy: upright ? -lyingH / 2 : p.y - (b.y + b.h) };
        canvas.style.cursor = 'grabbing';
        soundPickUp(s);
        changed();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (!carry) { canvas.style.cursor = hitTest(p, L) !== null ? 'grab' : ''; return; }
        carry.x = p.x;
        carry.y = p.y;
        if (Math.abs(p.x - carry.sx) + Math.abs(p.y - carry.sy) > TAP_MOVE) carry.moved = true;
        carry.over = carry.moved ? zoneAt(L, p) : null;
        api.redraw();
    });

    function end() {
        if (!carry) return;
        var c = carry;
        carry = null;
        api.canvas.style.cursor = '';
        var s = strip(c.id);
        if (c.over) moveStrip(c.id, c.over);
        else {
            if (c.moved) soundPutBack(s, placeOf(s));
            if (c.moved && s.at === 'tile') say('stripHow');
            changed();
        }
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}
