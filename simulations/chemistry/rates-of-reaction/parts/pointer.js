// POINTER: the hands, with the mouse, a finger or a pen.
//   - A bottle: drag it over its measuring cylinder (anywhere in the tall column above it) and
//     hold it there: it pours. Take it away to stop. FA 1 goes in the big cylinder, FA 2 in
//     the small one.
//   - A measuring cylinder: drag it over the flask and let go: it pours in. Over the waste
//     beaker: it is tipped away (to measure again).
//   - The flask: drag it into the water bath, onto the paper with the cross, or over the waste
//     beaker (it is emptied and washed out).
//   - The stopwatch: press it to start or stop it. The hot plate: press it to change the setting.
// Every drop target is a tall column over the thing, so it is easy to hit with a finger.
// The panel's buttons do the same for the keyboard.
// Part of the Rates of reaction sim (see parts/state.js).

var carry = null;        // what is in the hand: { item, x, y, gx, gy, moved, over, pouring }
var TAP_MOVE = 8;        // a press that moves less than this is a tap
var PAD = 12;            // extra pixels round each thing, so a finger can catch it

function pointerPoint(e) {
    var r = api.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inside(p, b, pad) {
    pad = pad || 0;
    return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

// The box each thing that can be picked up is in, at rest
function homeBox(L, item) {
    if (item === 'fa1') return L.fa1Box;
    if (item === 'fa2') return L.fa2Box;
    if (item === 'A' || item === 'B') return L.cylBox[item];
    if (item === 'flask') {
        var fb = flaskBox(L), tb = thermoBox(L, fb);
        return { x: fb.x, y: tb.y, w: fb.w, h: fb.y + fb.h - tb.y };
    }
    return null;
}

function hitTest(p, L) {
    if (inside(p, L.watch.box, 8)) return 'watch';
    var items = ['flask', 'A', 'B', 'fa1', 'fa2'];
    for (var i = 0; i < items.length; i++) if (inside(p, homeBox(L, items[i]), PAD)) return items[i];
    if (inside(p, L.plateBox, 6)) return 'plate';
    return null;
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
        if (hit === 'watch') { pressWatch(); return; }
        if (hit === 'plate') { cycleBath(); return; }
        var b = homeBox(L, hit);
        carry = { item: hit, x: p.x, y: p.y, gx: p.x - (b.x + b.w / 2), gy: p.y - (b.y + b.h), sx: p.x, sy: p.y, moved: false, over: null, pouring: null };
        canvas.style.cursor = 'grabbing';
        if (hit === 'fa1' || hit === 'fa2' || hit === 'A' || hit === 'B') state.focus = hit === 'fa1' ? 'A' : hit === 'fa2' ? 'B' : hit;
        else state.focus = 'thermo';
        startLoop();
        changed();
    });

    canvas.addEventListener('pointermove', function (e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (!carry) { canvas.style.cursor = hitTest(p, L) ? 'grab' : ''; return; }
        carry.x = p.x;
        carry.y = p.y;
        if (Math.abs(p.x - carry.sx) + Math.abs(p.y - carry.sy) > TAP_MOVE) carry.moved = true;
        carry.over = carry.moved ? zoneAt(L, carry.item, p) : null;
        var bottle = carry.item === 'fa1' || carry.item === 'fa2';
        var was = carry.pouring;
        carry.pouring = bottle && carry.over ? carry.over : null;
        if (carry.pouring && !was) startLoop();
        api.redraw();
    });

    function end() {
        if (!carry) return;
        var c = carry;
        carry = null;
        api.canvas.style.cursor = '';
        if (c.over) {
            if (c.item === 'A' || c.item === 'B') {
                if (c.over === 'flask') pourIntoFlask(c.item);
                else emptyCylinder(c.item);
            } else if (c.item === 'flask') {
                if (c.over === 'waste') emptyFlask();
                else moveFlask(c.over);
            }
        } else if (c.moved && (c.item === 'fa1' || c.item === 'fa2')) say('pourHow');
        if (c.moved && (!c.over || c.item === 'fa1' || c.item === 'fa2')) soundPutBack(c.item);
        changed();
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}
