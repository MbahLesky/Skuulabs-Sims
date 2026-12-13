// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Assemble a computer sim (see parts/state.js).
//
// A landscape bench: the monitor, then the open case, then (right, under the step card) the
// antistatic mat with the loose parts. A portrait bench (a phone): the case on the right, the
// monitor and the mat on the left. The drop areas are the case's own grid (power connector,
// memory slots and CPU socket at the top, the M.2 band, the power supply bay), plus the mat.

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
    return { x0: w - Math.min(300, w * 0.46) - 16, y1: Math.min(h * 0.55, Math.max(150, bottom) + 8) };
}

function sceneLayout(w, h) {
    var L = { w: w, h: h };
    L.benchY = Math.round(h * 0.94);
    L.benchTop = Math.max(6, h * 0.02);
    L.card = cardArea(w, h);
    L.land = w >= h * 1.15;
    var top = PAD, maxH = L.benchY - top;
    if (L.land) {
        var x0 = L.card ? L.card.x0 - 8 : w * 0.64;
        var cw = Math.min(maxH * 0.64, (x0 - 2 * PAD) * 0.6);
        var ch = Math.min(maxH, cw / 0.62);
        L.caseBox = { x: x0 - cw, y: L.benchY - ch, w: cw, h: ch };
        var mw = Math.min(L.caseBox.x - 2 * PAD, 300), mh = mw * 0.8;
        L.monitorBox = { x: (L.caseBox.x - mw) / 2, y: L.benchY - mh, w: mw, h: mh };
        var my = L.card ? L.card.y1 : top;
        L.matBox = { x: x0 + 2 * PAD, y: my, w: w - x0 - 3 * PAD, h: L.benchY - my };
    } else {
        var cw2 = Math.min(w * 0.56, maxH * 0.62);
        var ch2 = Math.min(maxH, cw2 / 0.6);
        L.caseBox = { x: w - PAD - cw2, y: L.benchY - ch2, w: cw2, h: ch2 };
        var col = L.caseBox.x - 2 * PAD;
        var mh2 = Math.min(col * 0.8, maxH * 0.3);
        L.monitorBox = { x: PAD, y: top, w: mh2 / 0.8, h: mh2 };
        L.monitorBox.x = PAD + (col - L.monitorBox.w) / 2;
        var my2 = top + mh2 + PAD;
        L.matBox = { x: PAD, y: my2, w: col, h: L.benchY - my2 };
    }
    L.caseLay = window.SKUU_LAB.pcCase.layout(L.caseBox);
    L.cells = matCells(L.matBox);
    return L;
}

// The mat's places: a grid of 2 columns (a tall mat) or 4 (a wide one); the power supply
// takes two places. Each place is also the part's handle: press anywhere in it.
function matCells(m) {
    var cols = m.w / m.h > 1.3 ? 4 : 2, rows = Math.ceil(8 / cols);
    var inset = 6, cw = (m.w - 2 * inset) / cols, chh = (m.h - 2 * inset) / rows;
    var out = {};
    MAT.forEach(function (kind, i) {
        var c = i % cols, r = Math.floor(i / cols);
        out[kind] = { x: m.x + inset + c * cw, y: m.y + inset + r * chh, w: kind === 'psu' ? cw * 2 : cw, h: chh };
    });
    return out;
}

// Where a part is drawn in its place on the mat (smaller than the place, in its middle)
function matItemBox(L, kind) {
    var c = L.cells[kind], k = kind === 'psu' ? 0.7 : 0.78;
    return { x: c.x + c.w * (1 - k) / 2, y: c.y + c.h * (1 - k) / 2, w: c.w * k, h: c.h * k };
}

// The size a part is held at in the hand: as on the mat, but never tiny
function heldBox(L, kind, x, y) {
    if (kind === 'plug') {
        var r = L.caseLay.plugRest, pw = Math.max(r.w, 50);
        return { x: x - pw / 2, y: y - pw / 4.6, w: pw, h: pw / 2.3 };
    }
    var b = matItemBox(L, kind), a = window.SKUU_LAB.pcPart.aspect(kind);
    var w = Math.max(b.w, kind === 'ram' ? 90 : kind === 'ssd' ? 70 : 50), h = w / a;
    if (h > b.h * 1.4 && kind !== 'ram' && kind !== 'ssd') { h = b.h * 1.4; w = h * a; }
    return { x: x - w / 2, y: y - h / 2, w: w, h: h };
}

// ---------- Drop areas ----------

// The places a carried part can be put: the case's grid of areas, and the mat (to take a part
// out). Big boxes that meet with no gap, so they are easy to hit with a finger.
function dropZones(L) {
    var a = L.caseLay.areas;
    var zs = model.AREAS.map(function (id) {
        var b = a[id];
        return { id: id, x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h };
    });
    var m = L.matBox;
    zs.push({ id: 'mat', x0: m.x, x1: m.x + m.w, y0: m.y, y1: m.y + m.h });
    return zs;
}

function zoneAt(L, p) {
    var zs = dropZones(L);
    for (var i = 0; i < zs.length; i++) {
        var z = zs[i];
        if (p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 && p.y <= z.y1) return z.id;
    }
    return null;
}
