// POINTER: the hands, with the mouse, a finger or a pen.
//   - A part on the mat: drag it into the case, into the area where it goes. A press (a tap)
//     turns it in the hand: the processor a quarter turn, the RAM stick end to end. A tap on
//     the wrist strap puts it on.
//   - A part in the case: drag it back onto the mat to take it out. The power supply's plug
//     is dragged to the connector, and off it to unplug it.
//   - The power button: a press switches the computer on or off. The strap's clip on the
//     case: a press takes the strap off.
// Every drop area is a big box of the case's grid (or the whole mat), easy to hit with a
// finger. The panel's buttons do the same for the keyboard.
// Part of the Assemble a computer sim (see parts/state.js).

var carry = null;        // what is in the hand: { what, part, x, y, sx, sy, moved, over }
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

function caseAreaAt(L, p) {
    var a = L.caseLay.areas;
    for (var i = 0; i < model.AREAS.length; i++) if (inside(p, a[model.AREAS[i]], 0)) return model.AREAS[i];
    return null;
}

// What is under the pointer: { what: 'button' | 'clip' | 'mat' | 'fitted' | 'plug', part }
function hitTest(p, L) {
    var b = state.build, c = L.caseLay;
    if (inside(p, c.button, HIT_PAD)) return { what: 'button' };
    if (b.strap && inside(p, c.clip, HIT_PAD)) return { what: 'clip', part: 'strap' };
    var area = caseAreaAt(L, p);
    if (area === 'socket' && b.cooler) return { what: 'fitted', part: 'cooler' };
    if (area === 'socket' && b.cpu) return { what: 'fitted', part: 'cpu' };
    if (area === 'ram' && model.ramCount(b)) return { what: 'fitted', part: 'ram' };
    if (area === 'power' && b.plug) return { what: 'plug', part: 'plug' };
    if (area === 'm2' && b.ssd) return { what: 'fitted', part: 'ssd' };
    if (area === 'psu' && b.psu) {
        if (!b.plug && inside(p, c.plugRest, HIT_PAD)) return { what: 'plug', part: 'plug' };
        return { what: 'fitted', part: 'psu' };
    }
    for (var i = 0; i < MAT.length; i++) {
        if (onMat(MAT[i]) && inside(p, L.cells[MAT[i]], 0)) return { what: 'mat', part: MAT[i] };
    }
    return null;
}

// A tap (a press that did not move): what the hand does with the thing
function tap(hit) {
    if (hit.what === 'button') { pressPower(); return; }
    if (hit.what === 'clip') { wearStrap(false); return; }
    if (hit.what === 'mat') {
        if (hit.part === 'cpu') turnCpu();
        else if (hit.part === 'ram') flipRam();
        else if (hit.part === 'strap') wearStrap(true);
        else say(hit.part === 'paste' ? 'pasteHow' : 'dragHow');
        return;
    }
    say(hit.part === 'plug' ? 'plugHow' : 'takeOutHow');
}

// Let go over a drop area (or none)
function drop(hit, over) {
    var part = hit.part;
    if (hit.what === 'mat') {
        if (over && over !== 'mat') {
            if (part === 'strap') wearStrap(true);
            else fitPart(part, over);
        } else { soundPutBack(); changed(); }
        return;
    }
    if (hit.what === 'clip') { if (over === 'mat') wearStrap(false); else changed(); return; }
    if (hit.what === 'plug') {
        if (state.build.plug) { if (over !== 'power') removePart('plug'); else changed(); }
        else if (over === 'power') fitPart('plug', 'power');
        else if (over) { say('wrong_plug'); soundRefuse(); changed(); }
        else changed();
        return;
    }
    // A fitted part: onto the mat takes it out; into another area cannot be done
    if (over === 'mat') removePart(part);
    else if (over && over !== model.SLOT[part]) { say('wrong_' + part); soundRefuse(); changed(); }
    else { soundPutBack(); changed(); }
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
        carry = { what: hit.what, part: hit.part, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, over: null };
        if (hit.what !== 'button') { canvas.style.cursor = 'grabbing'; soundPickUp(); }
        changed();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (!carry) { canvas.style.cursor = hitTest(p, L) ? 'grab' : ''; return; }
        carry.x = p.x;
        carry.y = p.y;
        if (carry.what !== 'button' && Math.abs(p.x - carry.sx) + Math.abs(p.y - carry.sy) > TAP_MOVE) carry.moved = true;
        carry.over = carry.moved ? zoneAt(L, p) : null;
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
