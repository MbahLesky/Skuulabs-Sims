// POINTER: the hands. Picking things up and putting them down with the mouse, a finger or a
// pen: a dropper (from its bottle to a tube; press it there to squeeze), a tube (press to
// shake; drag into the water bath, back to the rack, or onto the waste beaker to wash it).
// The drop targets are tall columns (parts/layout.js), so nothing needs an exact aim.
// The panel's buttons do the same for the keyboard (parts/panel.js).
// Part of the Food tests sim (see parts/state.js).

var carry = null;        // what is in the hand: { item, id, from, x, y, dx, dy, w, h, x0, y0 }
var press = null;        // a press on a tube that has not moved yet: { index, x, y, box }
var HANDLE_PAD = 14;     // extra pixels round small things, so a finger can catch them
var TAP_MOVE = 6;        // a press that moves less than this is a tap

function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inside(p, b, pad) {
    pad = pad || 0;
    return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

function carriedBox() {
    return { x: carry.x - carry.dx, y: carry.y - carry.dy, w: carry.w, h: carry.h };
}

function centre(b) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }

// The tip of the carried dropper: it decides which tube it is over
function dropperTip() {
    var b = carriedBox();
    return { x: b.x + b.w / 2, y: b.y + b.h };
}

// What is under the pointer, top first
function hitTest(p, L) {
    if (state.dropper) {
        var db = dropperOver(L, state.dropper.tube);
        if (inside(p, db, HANDLE_PAD)) return { item: 'dropper', id: state.dropper.id, box: db, from: 'tube' };
    }
    for (var k = 0; k < BOTTLES.length; k++) {
        var id = BOTTLES[k];
        if (state.dropper && state.dropper.id === id) continue;
        var box = L.dropperIn(id);
        // The dropper, or the bottle under it: both pick up the dropper
        if (inside(p, box, HANDLE_PAD / 2) || inside(p, L.bottles[id], 2)) return { item: 'dropper', id: id, box: box, from: 'bottle' };
    }
    for (var i = 0; i < TUBES; i++) {
        var tb = state.tubes[i], b = tubeBox(L, i);
        // A tube in the rack is caught anywhere in its column, from its mouth down to the bench
        var area = tb.at === 'rack'
            ? { x: L.columns[i].x, y: b.y - HANDLE_PAD, w: L.columns[i].w, h: L.benchY - b.y + HANDLE_PAD }
            : { x: b.x - HANDLE_PAD, y: b.y - HANDLE_PAD, w: b.w + HANDLE_PAD * 2, h: b.h + HANDLE_PAD };
        if (inside(p, area)) return { item: 'tube', id: i, box: b };
    }
    return null;
}

function pickUp(hit, p) {
    var b = hit.box;
    carry = { item: hit.item, id: hit.id, from: hit.from, x: p.x, y: p.y, dx: p.x - b.x, dy: p.y - b.y, w: b.w, h: b.h, x0: p.x, y0: p.y };
    if (hit.item === 'dropper' && hit.from === 'tube') state.dropper = null;
}

// The thing in the hand is let go
function putDown(L) {
    var c = carry, b = carriedBox();
    var moved = Math.abs(c.x - c.x0) + Math.abs(c.y - c.y0) > TAP_MOVE;
    var from = c.from;
    carry = null;
    if (c.item === 'dropper') {
        var col = columnAt(L, { x: b.x + b.w / 2, y: b.y + b.h });
        if (!moved && from === 'tube') {
            // A tap on a dropper held over a tube: it squeezes and stays there
            var at = lastDropperTube;
            state.dropper = { id: c.id, tube: at };
            squeeze(c.id, at);
        } else if (!moved) {
            say('dragToTube');
        } else if (col >= 0) {
            holdOver(c.id, col);
        } else {
            dropperBack();
        }
    } else if (c.item === 'tube') {
        var zone = zoneAt(L, centre(b));
        if (zone === 'bath') toBath(c.id);
        else if (zone === 'sink') washTube(c.id);
        else if (zone === 'rack') toRack(c.id);
    }
    api.canvas.style.cursor = '';
    refresh();
    api.redraw();
}

var lastDropperTube = 0;   // where a dropper picked up from a tube was held

function bindPointer(canvas) {
    canvas.style.touchAction = 'none';   // a finger on the canvas works the bench, not the page

    canvas.addEventListener('pointerdown', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        var hit = hitTest(p, L);
        if (!hit) return;
        if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
        if (hit.item === 'tube') {
            press = { hit: hit, x: p.x, y: p.y };
        } else {
            if (hit.from === 'tube') lastDropperTube = state.dropper.tube;
            pickUp(hit, p);
        }
        api.canvas.style.cursor = 'grabbing';
        api.redraw();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        if (press) {
            // A press on a tube becomes a carry once it moves
            if (Math.abs(p.x - press.x) + Math.abs(p.y - press.y) > TAP_MOVE) {
                var start = { x: press.x, y: press.y };
                pickUp(press.hit, start);
                press = null;
                carry.x = p.x;
                carry.y = p.y;
                api.redraw();
            }
            return;
        }
        if (carry) {
            carry.x = p.x;
            carry.y = p.y;
            api.redraw();
            return;
        }
        var hit = hitTest(p, sceneLayout(p.w, p.h));
        canvas.style.cursor = hit ? 'grab' : '';
    });

    function end() {
        if (press) {
            shakeTube(press.hit.id);   // a tap on a tube shakes it
            press = null;
            api.canvas.style.cursor = '';
            return;
        }
        if (carry) {
            var r = api.canvas.getBoundingClientRect();
            putDown(sceneLayout(r.width, r.height));
        }
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}
