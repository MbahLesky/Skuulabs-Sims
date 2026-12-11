// POINTER: the hands. Picking things up and putting them down with the mouse, a finger or a
// pen: the funnel, the FA 1 bottle (tip it over the funnel to pour), the pipette (into FA 2,
// drag up and down to work the filler, then over the flask), the droppers, the flask (onto the
// tile; on the tile, move it in circles to swirl), the eye beside the lens, and the tap.
// The panel's buttons do the same for the keyboard (parts/panel.js).
// Part of the Titration sim (see parts/state.js).

var carry = null;        // what is in the hand: { item, id, x, y, dx, dy, w, h, from }
var press = null;        // a press that is not a carry: { kind, x, y, t, moved }
var handleDrag = false;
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

// The box of the thing in the hand, under the pointer
function carriedBox(L) {
    return { x: carry.x - carry.dx, y: carry.y - carry.dy, w: carry.w, h: carry.h };
}

function centre(b) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }

// The carried FA 1 bottle's mouth when tipped over (the bottle turns about its middle)
var POUR_TILT = 1.9;
function bottleMouth(L) {
    var b = carriedBox(L), c = centre(b);
    return { x: c.x + b.h / 2 * Math.sin(POUR_TILT), y: c.y - b.h / 2 * Math.cos(POUR_TILT) };
}

// Near the funnel, the bottle snaps into the pouring position: its tipped mouth just above the
// funnel. The pointer only needs to come close, not find one exact spot.
function snapBottle(L) {
    var m = bottleMouth(L), f = L.funnelOn, fx = f.x + f.w / 2;
    var near = Math.abs(m.x - fx) < f.w * 2.5 && m.y > f.y - f.h * 5 && m.y < f.y + f.h;
    if (!near) return;
    carry.x += fx - m.x;
    carry.y += (f.y - f.h * 0.2) - m.y;
}

// Is the carried bottle's mouth over the funnel (or where the funnel should be)?
function overFunnel(L) {
    var m = bottleMouth(L), f = L.funnelOn;
    return Math.abs(m.x - (f.x + f.w / 2)) < f.w * 0.9 && m.y < f.y + f.h * 0.3 && m.y > f.y - f.h * 2.5;
}

// What is under the pointer, top first
function hitTest(p, L) {
    var lab = window.SKUU_LAB;
    if (lab.burette.handleHit(L.buretteLay, state.open, p.x, p.y, HANDLE_PAD)) return { item: 'handle' };
    if (state.zoom) {
        var eyeY = L.buretteLay.yForReading(state.eyeAt);
        if (inside(p, { x: L.eyeX, y: eyeY - L.eyeW * 0.4, w: L.eyeW, h: L.eyeW * 0.8 }, HANDLE_PAD)) return { item: 'eye' };
    }
    if (state.dropper && inside(p, L.dropperFlask, HANDLE_PAD)) return { item: 'dropper', id: state.dropper, box: L.dropperFlask, from: 'flask' };
    var ids = [['MO', 'methylOrange'], ['PP', 'phenolphthalein']];
    for (var i = 0; i < ids.length; i++) {
        var id = ids[i][1], db = L.dropperIn(ids[i][0]);
        if (state.dropper !== id && (!settings.indicator || settings.indicator === id) && inside(p, db, HANDLE_PAD / 2)) {
            return { item: 'dropper', id: id, box: db, from: 'bottle' };
        }
    }
    if (!anim && inside(p, pipetteBox(L), HANDLE_PAD / 2)) return { item: 'pipette', box: pipetteBox(L) };
    var funnelBox = state.funnelOn ? L.funnelOn : L.funnelHome;
    if (inside(p, funnelBox, 4)) return { item: 'funnel', box: funnelBox };
    if (inside(p, L.bottles['FA 1'], 2)) return { item: 'fa1', box: L.bottles['FA 1'] };
    if (flaskVolume() >= 0 && inside(p, flaskBox(L))) return { item: 'flask', box: flaskBox(L) };
    return null;
}

function pickUp(hit, p) {
    var b = hit.box;
    carry = { item: hit.item, id: hit.id, from: hit.from, x: p.x, y: p.y, dx: p.x - b.x, dy: p.y - b.y, w: b.w, h: b.h, x0: p.x, y0: p.y };
    if (hit.item === 'pipette' && state.pipette.at === 'fa2') state.pipette.at = 'home';
    if (hit.item === 'dropper' && hit.from === 'flask') state.dropper = null;
}

// The thing in the hand is let go at the pointer
function putDown(L) {
    var c = carry, b = carriedBox(L), mid = centre(b);
    var moved = Math.abs(c.x - c.x0) + Math.abs(c.y - c.y0) > TAP_MOVE;
    carry = null;
    if (c.item === 'funnel') {
        var on = L.funnelOn, d = Math.hypot(mid.x - (on.x + on.w / 2), mid.y - (on.y + on.h / 2));
        setFunnel(d < on.w * 1.6);
    } else if (c.item === 'fa1') {
        stopPour();
    } else if (c.item === 'pipette') {
        // Its tip decides where it went
        var tip = { x: mid.x, y: b.y + b.h };
        if (inside(tip, L.bottles['FA 2'], L.pipW)) pipetteToFA2();
        else if (inside(tip, L.flaskBench, L.pipW) && state.flaskAt === 'bench') pipetteToFlask();
    } else if (c.item === 'dropper') {
        if (!moved) {
            // A tap: from the bottle it goes to the flask; over the flask it lets one drop fall
            if (c.from === 'flask') { state.dropper = c.id; indicatorDrop(c.id); }
            else dropperOver(c.id);
        } else if (inside({ x: mid.x, y: b.y + b.h }, L.flaskBench, L.fh * 0.3) && state.flaskAt === 'bench') {
            dropperOver(c.id);
        } else {
            dropperBack();
        }
    } else if (c.item === 'flask') {
        if (inside(mid, L.tileBox, L.fh * 0.5) || mid.x < L.flaskBench.x) flaskToTile();
    }
    api.canvas.style.cursor = '';
    refresh();
    api.redraw();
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
        if (hit.item === 'handle') {
            handleDrag = true;
            setOpen(window.SKUU_LAB.burette.openFromPoint(L.buretteLay, p.x, p.y));
        } else if (hit.item === 'eye') {
            press = { kind: 'eye', x: p.x, y: p.y };
        } else if (hit.item === 'pipette' && state.pipette.at === 'fa2') {
            // In the bottle: up and down works the filler; a sideways pull lifts it out
            press = { kind: 'filler', x: p.x, y: p.y, x0: p.x, hit: hit };
        } else if (hit.item === 'flask' && state.flaskAt === 'tile') {
            press = { kind: 'swirl', x: p.x, y: p.y, t: clock(), path: 0 };
        } else if (hit.item === 'flask' && state.phase !== 'prep') {
            return;
        } else {
            pickUp(hit, p);
        }
        api.redraw();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (handleDrag) {
            setOpen(window.SKUU_LAB.burette.openFromPoint(L.buretteLay, p.x, p.y));
            api.redraw();
            return;
        }
        if (press) {
            movePress(p, L);
            return;
        }
        if (carry) {
            carry.x = p.x;
            carry.y = p.y;
            if (carry.item === 'fa1') {
                snapBottle(L);
                var over = overFunnel(L);
                if (over && !pouring) startPour();
                else if (!over && pouring) stopPour();
            }
            api.redraw();
            return;
        }
        var hit = hitTest(p, L);
        canvas.style.cursor = !hit ? '' : hit.item === 'handle' || hit.item === 'eye' ? 'pointer' : 'grab';
    });

    function end() {
        handleDrag = false;
        if (press) {
            if (press.kind === 'swirl' && press.path < TAP_MOVE) swirl(0.5);   // a tap swirls gently
            press = null;
        }
        if (carry) putDown(sceneLayout(api.canvas.getBoundingClientRect().width, api.canvas.getBoundingClientRect().height));
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}

// A press that moves: the eye, the filler, or swirling the flask
function movePress(p, L) {
    var dy = p.y - press.y, dx = p.x - press.x;
    if (press.kind === 'eye') {
        setEye(readingAtY(L, p.y));
    } else if (press.kind === 'filler') {
        if (Math.abs(p.x - press.x0) > L.pipW * 1.5) {
            // Pulled sideways: lift the pipette out of the bottle, with what it holds
            var hit = press.hit;
            press = null;
            pickUp(hit, p);
            api.redraw();
            return;
        }
        // Finer near the mark, as a careful hand would be
        var near = Math.abs(state.pipette.fill - 1) < 0.06;
        setFill(state.pipette.fill - dy * (near ? 0.0012 : 0.0025));
    } else if (press.kind === 'swirl') {
        var now = clock();
        var dist = Math.hypot(dx, dy);
        var dt = Math.max(1, now - press.t);
        press.path += dist;
        press.t = now;
        // Faster circles mix faster: pixels per millisecond, scaled to the flask's size
        if (dist > 0) swirl(Math.min(1, dist / dt / (L.fh * 0.012)));
    }
    press.x = p.x;
    press.y = p.y;
    api.redraw();
}
