// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Probability sim (see parts/state.js).
//
// The die: on a wide bench the die's place and the cup stand in a column on the left and the
// dice tray takes the rest (left of the step card, or under it, whichever leaves it bigger).
// On a tall bench (a phone) the die and the cup stand side by side above the tray.
// The spinner: as big as fits in the space the card leaves free.
// The tray is the one drop area, a big box that is easy to hit with a finger.

var lastLayout = null;
var PAD = 10;

// The step card sits over the bench's top right on a wide screen (shell.css: at most 300px
// or 46% wide); on a narrow screen it is a strip under the bench and covers nothing
function cardOverBench() {
    if (!api || !api.step || !window.getComputedStyle) return false;
    return window.getComputedStyle(api.step).position === 'absolute';
}
// The part of the bench the card covers: from x0 to the right edge, from the top down to y1
function cardArea(w, h) {
    if (!cardOverBench()) return null;
    var r = api.step.getBoundingClientRect(), c = api.canvas.getBoundingClientRect();
    var bottom = r.height ? r.bottom - c.top : 0;
    return { x0: w - Math.min(300, w * 0.46) - 16, y1: Math.min(h * 0.6, Math.max(120, bottom) + 8) };
}

// Of two boxes, the one that holds the bigger box of the given shape (width / height)
function roomier(a, b, aspect) {
    var fit = function (r) { return r.w <= 0 || r.h <= 0 ? 0 : Math.min(r.w, r.h * aspect); };
    return fit(a) >= fit(b) ? a : b;
}

function sceneLayout(w, h) {
    var L = { w: w, h: h };
    L.benchY = Math.round(h * 0.94);
    L.benchTop = Math.max(6, h * 0.02);
    L.card = cardArea(w, h);
    L.land = w >= h * 1.1;
    var top = PAD, bottom = L.benchY - PAD;
    if (state.exp === 'spinner') {
        var free = { x: PAD, y: top, w: w - 2 * PAD, h: bottom - top };
        if (L.card) free = roomier({ x: PAD, y: top, w: L.card.x0 - 2 * PAD, h: bottom - top },
            { x: PAD, y: L.card.y1, w: w - 2 * PAD, h: bottom - L.card.y1 }, 1);
        var s = Math.min(free.w, free.h, 560);
        L.spinnerBox = { x: free.x + (free.w - s) / 2, y: free.y + (free.h - s) / 2, w: s, h: s };
        L.spin = window.SKUU_LAB.spinner.layout(L.spinnerBox);
        return L;
    }
    if (L.land) {
        var colW = Math.min(w * 0.28, 220);
        var colH = bottom - top;
        L.dieCell = { x: PAD, y: top, w: colW, h: colH * 0.45 };
        L.cupCell = { x: PAD, y: top + colH * 0.45, w: colW, h: colH * 0.55 };
        var x0 = PAD * 2 + colW;
        var tray = { x: x0, y: top, w: w - x0 - PAD, h: bottom - top };
        if (L.card) tray = roomier({ x: x0, y: top, w: L.card.x0 - x0 - PAD, h: bottom - top },
            { x: x0, y: L.card.y1, w: w - x0 - PAD, h: bottom - L.card.y1 }, 1.6);
        L.trayBox = tray;
    } else {
        var rowH = Math.min((bottom - top) * 0.32, w * 0.42);
        L.dieCell = { x: PAD, y: top, w: (w - 3 * PAD) / 2, h: rowH };
        L.cupCell = { x: PAD * 2 + L.dieCell.w, y: top, w: L.dieCell.w, h: rowH };
        L.trayBox = { x: PAD, y: top + rowH + PAD, w: w - 2 * PAD, h: bottom - top - rowH - PAD };
    }
    L.felt = window.SKUU_LAB.diceTray.layout(L.trayBox).felt;
    L.dieSize = Math.max(26, Math.min(72, L.felt.w / 6.5, L.felt.h / 3.4));
    L.restDie = dieBoxAt(L.dieCell.x + L.dieCell.w / 2, L.dieCell.y + L.dieCell.h / 2, Math.min(L.dieSize * 1.2, L.dieCell.w * 0.6, L.dieCell.h * 0.6));
    var ch = Math.min(L.cupCell.h * 0.7, L.cupCell.w * 0.8 / 0.78);
    L.cupBox = { x: L.cupCell.x + (L.cupCell.w - ch * 0.78) / 2, y: L.cupCell.y + (L.cupCell.h - ch) / 2, w: ch * 0.78, h: ch };
    return L;
}

// A die's box, given its middle and size
function dieBoxAt(cx, cy, s) { return { x: cx - s / 2, y: cy - s / 2, w: s, h: s }; }

// Where a die lies in the tray, from its spot (fractions of the felt)
// (a spot of the cup's ten has a place i in a loose grid: 5 by 2 on a wide tray, 2 by 5 on a tall one)
function trayDieBox(L, spot) {
    var f = L.felt, s = L.dieSize, m = s * 0.7, x = spot.x, y = spot.y;
    if (spot.i !== undefined) {
        var cols = f.w >= f.h ? 5 : 2, rows = Math.ceil(LIM.cupDice / cols);
        x = ((spot.i % cols) + 0.5 + spot.jx) / cols;
        y = (Math.floor(spot.i / cols) + 0.5 + spot.jy) / rows;
    }
    return dieBoxAt(f.x + m + x * (f.w - 2 * m), f.y + m + y * (f.h - 2 * m), s);
}

// Where the cup is held over the tray to tip it: its base just inside the tray's top left
function cupTipBox(L) {
    var c = L.cupBox, t = L.trayBox;
    return { x: t.x + t.w * 0.04 - c.w * 0.3, y: t.y + Math.min(t.h * 0.45, c.h * 1.1) - c.h, w: c.w, h: c.h };
}

// ---------- Drop areas ----------

// The places a carried die or cup can be let go over: only the tray
function dropZones(L) {
    if (!L.trayBox) return [];
    var b = L.trayBox;
    return [{ id: 'tray', x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }];
}

function zoneAt(L, p) {
    var zs = dropZones(L);
    for (var i = 0; i < zs.length; i++) {
        var z = zs[i];
        if (p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 && p.y <= z.y1) return z.id;
    }
    return null;
}
