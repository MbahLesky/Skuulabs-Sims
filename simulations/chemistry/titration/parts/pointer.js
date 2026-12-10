// POINTER: turning the burette's tap with the mouse, a finger or a pen, and tapping the flask
// to swirl it. The panel's slider and buttons do the same for the keyboard.
// Part of the Titration sim (see parts/state.js).

var handleDrag = false;
var HANDLE_PAD = 14;   // extra pixels round the handle, so a finger can catch it

function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function isOverHandle(p, L) {
    return window.SKUU_LAB.burette.handleHit(L.buretteLay, state.open, p.x, p.y, HANDLE_PAD);
}

function isOverFlask(p, L) {
    var b = L.flaskBox;
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}

function bindPointer(canvas) {
    canvas.style.touchAction = 'none';   // a finger on the canvas turns the tap, not the page

    canvas.addEventListener('pointerdown', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (isOverHandle(p, L)) {
            handleDrag = true;
            if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
            setOpen(window.SKUU_LAB.burette.openFromPoint(L.buretteLay, p.x, p.y));
            e.preventDefault();
        } else if (isOverFlask(p, L)) {
            swirl();
        }
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (handleDrag) {
            setOpen(window.SKUU_LAB.burette.openFromPoint(L.buretteLay, p.x, p.y));
            api.redraw();
            return;
        }
        canvas.style.cursor = isOverHandle(p, L) || isOverFlask(p, L) ? 'pointer' : '';
    });

    function end() { handleDrag = false; }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}
