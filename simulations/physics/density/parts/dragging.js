// DRAGGING: carrying the object with the mouse, a finger or a pen.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- Dragging ----------
// Pointer events cover mouse, touch and pen with one set of handlers.

var frameQueued = false;
// While carrying, many move events arrive. Redraw at most once per screen frame.
function scheduleRedraw() {
    if (frameQueued) return;
    if (!window.requestAnimationFrame) { api.redraw(); return; }
    frameQueued = true;
    window.requestAnimationFrame(function () { frameQueued = false; api.redraw(); });
}

// The pointer's position in canvas coordinates, plus the canvas size
function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

// Where the object is on screen right now (when it is not being carried)
function objectRectNow(L) {
    return state.position === POS.cylinder ? L.cylObj : looseObjectRect(L);
}

function isOverObject(p, L) {
    var r = objectRectNow(L);
    var pad = 10;                                  // a little extra, so small objects are easy to grab
    return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
}

// Which of the three columns the object is over: the bench, the balance or the cylinder
function targetFor(cx, L) {
    if (cx < L.split.balance) return POS.bench;
    if (cx < L.split.cylinder) return POS.balance;
    return POS.cylinder;
}

function onPointerDown(e) {
    if (drag || tapDrag || (e.button !== undefined && e.button !== 0)) return;
    var p = pointerPoint(e);
    var L = sceneLayout(p.w, p.h);
    if (isOverHandle(p, L)) {
        tapDrag = true;
        if (e.preventDefault) e.preventDefault();
        if (api.canvas.setPointerCapture && e.pointerId !== undefined) api.canvas.setPointerCapture(e.pointerId);
        api.canvas.style.cursor = 'grabbing';
        return;                                    // a press on the handle only grabs it: no jump
    }
    finishAnim();                                  // grabbing it ends any animation, wherever it got to
    if (!isOverObject(p, L)) return;

    var r = objectRectNow(L);
    var cx = r.x + r.w / 2;
    var cy = r.y + r.h / 2;
    // dx and dy remember where inside the object we grabbed it, so it does not jump
    drag = {
        cx: cx, cy: cy, dx: p.x - cx, dy: p.y - cy, from: state.position, over: state.position,
        inTube: state.position === POS.cylinder
    };
    state.message = null;
    if (e.preventDefault) e.preventDefault();
    if (api.canvas.setPointerCapture && e.pointerId !== undefined) api.canvas.setPointerCapture(e.pointerId);
    api.canvas.style.cursor = 'grabbing';
    refresh();
    scheduleRedraw();
}

function onPointerMove(e) {
    var p = pointerPoint(e);
    var L = sceneLayout(p.w, p.h);
    if (tapDrag) { turnHandle(p, L); return; }
    if (!drag) {
        // a hint that it can be picked up (the object) or turned (the handle)
        api.canvas.style.cursor = (isOverObject(p, L) || isOverHandle(p, L)) ? 'grab' : '';
        return;
    }
    // Follow the pointer, but keep the whole object inside the canvas
    var cx = model.clamp(p.x - drag.dx, L.objW / 2, p.w - L.objW / 2);
    // The object may go up past the top edge of the canvas. A tall object has to be lifted that far
    // to clear the cylinder's mouth, and the part above the edge is simply out of view.
    var cy = model.clamp(p.y - drag.dy, -L.objH, p.h - L.objH / 2);

    // Over the tube the object goes inside it: it lines up with the tube, the water reacts to it,
    // and it cannot go below the floor. Once its bottom is below the mouth it cannot leave
    // sideways (the glass is in the way), so you have to lift it out first.
    var lay = L.cylLay;
    var half = (lay.tubeRight - lay.tubeLeft) / 2;
    var inside = Math.abs(cx - lay.cx) <= half;
    if (drag.inTube && cy + L.objH / 2 > lay.tubeTop) inside = true;
    if (inside) {
        cx = lay.cx;
        cy = Math.min(cy, lay.innerBottom - L.objH / 2);
    }
    drag.inTube = inside;
    drag.cx = cx;
    drag.cy = cy;
    drag.over = targetFor(cx, L);
    scheduleRedraw();
}

// Drop (or cancel). A cancelled drop puts the object back where it came from.
function endDrag(cancelled) {
    if (tapDrag) {                                 // letting go of the handle leaves the tap as it is
        tapDrag = false;
        api.canvas.style.cursor = '';
        return;
    }
    if (!drag) return;
    var target = cancelled ? drag.from : drag.over;
    state.message = null;
    // Remember where the object is, so the animation carries on from there
    var from = { cx: drag.cx, cy: drag.cy };
    var fromInTube = drag.inTube;
    state.position = target;
    drag = null;
    api.canvas.style.cursor = '';
    var spill = spillIfOver();
    refresh();
    startMotion(from, fromInTube && target === POS.cylinder, spill);
    api.redraw();
}

function bindDragging(canvas) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', function () { endDrag(false); });
    canvas.addEventListener('pointercancel', function () { endDrag(true); });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') endDrag(true);       // Escape drops the object back where it was
    });
}
