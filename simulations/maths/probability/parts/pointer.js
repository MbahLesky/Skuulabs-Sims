// POINTER: the hands, with the mouse, a finger or a pen.
//   - The die (at its place or lying in the tray): drag it into the tray and let go to throw
//     it. A tap throws it too, as a hand picks it up and rolls it.
//   - The cup of ten dice: drag it over the tray and let go to tip them out. A tap does the same.
//   - The spinner: a press anywhere on it (or a flick of the arrow) spins it.
// Let go anywhere but the tray and the thing goes back to its place. The tray is one big box,
// easy to hit with a finger. The panel's buttons do the same for the keyboard.
// Part of the Probability sim (see parts/state.js).

var carry = null;        // what is in the hand: { what, x, y, sx, sy, moved, over }
var TAP_MOVE = 8;        // a press that moves less than this is a tap
var HIT_PAD = 10;        // extra pixels round each thing, so a finger can catch it

function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inside(p, b, pad) {
    pad = pad || 0;
    return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

// What is under the pointer: { what: 'die' | 'cup' | 'spin' }, or null
function hitTest(p, L) {
    if (state.exp === 'spinner') {
        var s = L.spin, dx = p.x - s.cx, dy = p.y - s.cy;
        return dx * dx + dy * dy <= (s.r + HIT_PAD) * (s.r + HIT_PAD) ? { what: 'spin' } : null;
    }
    var b = state.bench;
    if (b.dieIn && !state.roll && inside(p, trayDieBox(L, b.dieSpot), HIT_PAD)) return { what: 'die' };
    if (!b.dieIn && inside(p, L.dieCell, 0)) return { what: 'die' };
    if (inside(p, L.cupCell, 0)) return { what: 'cup' };
    return null;
}

// A tap (a press that did not move): what the hand does with the thing
function tap(hit) {
    if (hit.what === 'spin') spin();
    else if (hit.what === 'cup') throwCup();
    else throwDie({ x: hit.x, y: hit.y });
}

// Let go over the tray (or not)
function drop(hit, over) {
    if (hit.what === 'spin') { spin(); return; }
    if (over !== 'tray') { soundPutBack(hit.what); changed(); return; }
    if (hit.what === 'cup') throwCup();
    else throwDie({ x: hit.x, y: hit.y });
}

function bindPointer(canvas) {
    canvas.style.touchAction = 'none';   // a finger on the canvas works the bench, not the page

    canvas.addEventListener('pointerdown', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        var hit = hitTest(p, L);
        if (!hit) return;
        if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
        if (state.roll) { say('wait'); soundRefuse(); return; }
        carry = { what: hit.what, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, over: null };
        if (hit.what !== 'spin') { canvas.style.cursor = 'grabbing'; soundPickUp(hit.what); }
        changed();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (!carry) { canvas.style.cursor = hitTest(p, L) ? 'grab' : ''; return; }
        carry.x = p.x;
        carry.y = p.y;
        if (Math.abs(p.x - carry.sx) + Math.abs(p.y - carry.sy) > TAP_MOVE) carry.moved = true;
        carry.over = carry.moved ? zoneAt(L, p) : null;
        if (carry.what === 'cup' && carry.moved) soundShake();
        api.redraw();
    });

    function end() {
        if (!carry) return;
        var c = carry;
        carry = null;
        api.canvas.style.cursor = '';
        if (!c.moved) tap(c);
        else drop(c, c.over);
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', function () { carry = null; changed(); });
}
