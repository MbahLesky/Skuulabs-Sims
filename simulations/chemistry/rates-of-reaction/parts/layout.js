// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Rates of reaction sim (see parts/state.js).
//
// A wide bench has one row, left to right: the FA 1 bottle and its 100 cm³ measuring
// cylinder, the FA 2 bottle and its 10 cm³ cylinder, the paper with the cross (the flask stands
// on it), the water bath, the waste beaker and the stopwatch. A narrow bench (a phone) puts the
// bottles and cylinders on a shelf behind, and the rest on the bench in front.
// Two round views sit at the top left, clear of the step card: the magnifier (the cylinder
// being filled, or the thermometer) and the view down into the flask, onto the cross.

var lastLayout = null;

// The step card sits over the bench's top right on a wide screen (shell.css: at most 300px
// or 46% wide); on a narrow screen it is a strip under the bench and covers nothing
function cardOverBench() {
    if (!api || !api.step || !window.getComputedStyle) return false;
    return window.getComputedStyle(api.step).position === 'absolute';
}

// Lay a row of items out along a line, each in a slot of its weight's share of the width
function rowSlots(names, weights, x0, x1, unitMax) {
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var unit = Math.min((x1 - x0) / total, unitMax);
    var x = x0 + ((x1 - x0) - unit * total) / 2;
    var out = {};
    names.forEach(function (n, i) {
        out[n] = { x: x, w: unit * weights[i], cx: x + unit * weights[i] / 2 };
        x += unit * weights[i];
    });
    out.unit = unit;
    return out;
}

function sceneLayout(w, h) {
    var L = { w: w, h: h };
    L.wide = w > 560;
    L.benchY = Math.round(h * 0.9);
    L.benchTop = Math.max(6, h * 0.02);
    var benchItems, shelfItems, rowH, shelfH, slots;
    if (L.wide) {
        slots = rowSlots(['fa1', 'A', 'fa2', 'B', 'cross', 'bath', 'waste', 'watch'],
            [0.85, 0.8, 0.85, 0.65, 1.3, 1.4, 0.85, 1.1], 10, w - 10, h * 0.2);
        rowH = Math.min(h * 0.44, slots.unit * 2.6);
        shelfH = rowH;
        L.shelfY = L.benchY;
    } else {
        // The shelf behind: bottles and cylinders; the bench in front: the rest
        var s1 = rowSlots(['fa1', 'A', 'fa2', 'B'], [1, 1, 1, 0.85], 8, w - 8, h * 0.3);
        var s2 = rowSlots(['cross', 'bath', 'waste', 'watch'], [1.3, 1.4, 0.9, 1.1], 8, w - 8, h * 0.3);
        slots = {};
        Object.keys(s1).forEach(function (k) { slots[k] = s1[k]; });
        Object.keys(s2).forEach(function (k) { if (k !== 'unit') slots[k] = s2[k]; });
        slots.unit = Math.min(s1.unit, s2.unit);
        L.shelfY = Math.round(h * 0.55);
        shelfH = Math.min(h * 0.26, s1.unit * 1.7);
        rowH = L.benchY - L.shelfY - h * 0.04;
    }
    L.slots = slots;
    L.unit = slots.unit;

    // Bottles and cylinders, standing on the shelf (or the bench)
    function standing(slot, wShare, hh) {
        var bw = slot.w * wShare;
        return { x: slot.cx - bw / 2, y: L.shelfY - hh, w: bw, h: hh };
    }
    L.fa1Box = standing(slots.fa1, 0.85, Math.min(shelfH * 0.62, slots.fa1.w * 0.85 * 1.7));
    L.fa2Box = standing(slots.fa2, 0.85, Math.min(shelfH * 0.62, slots.fa2.w * 0.85 * 1.7));
    L.cylBox = { A: standing(slots.A, 1.0, shelfH * 0.95), B: standing(slots.B, 1.0, shelfH * 0.62) };

    // The flask: the same size wherever it is; with its thermometer it stands taller
    var fh = Math.min(rowH * 0.6, slots.unit * 1.3, slots.cross.w * 0.9 * 1.15);
    if (!L.wide) fh = Math.min(fh, (L.benchY - L.shelfY - 8) / 1.5);
    L.flaskH = fh;
    L.flaskW = fh / 1.15;
    // The paper with the cross, and the flask standing on it
    var paperH = Math.max(6, fh * 0.12);
    L.crossBox = { x: slots.cross.cx - slots.cross.w * 0.46, y: L.benchY - paperH, w: slots.cross.w * 0.92, h: paperH };
    L.flaskAt = {};
    L.flaskAt.cross = { x: slots.cross.cx - L.flaskW / 2, y: L.benchY - paperH * 0.5 - fh, w: L.flaskW, h: fh };

    // The water bath, with the flask standing in it
    var bathH = fh * 1.3, bathW = Math.min(slots.bath.w * 0.96, Math.max(fh * 1.25, slots.bath.w * 0.8));
    L.bathBox = { x: slots.bath.cx - bathW / 2, y: L.benchY - bathH, w: bathW, h: bathH };
    var bl = window.SKUU_LAB.waterBath.layout(L.bathBox, 1);
    L.bathLay = bl;
    L.flaskAt.bath = { x: slots.bath.cx - L.flaskW / 2, y: bl.beaker.y + bl.beaker.h - bl.wall - fh, w: L.flaskW, h: fh };
    L.plateBox = bl.plate;

    // The waste beaker, and the stopwatch
    var ww = slots.waste.w * 0.8, wh = Math.min(rowH * 0.55, ww * 1.1);
    L.wasteBox = { x: slots.waste.cx - ww / 2, y: L.benchY - wh, w: ww, h: wh };
    // Never under 72px wide, or its digits are too small to show
    var sw = Math.max(72, Math.min(slots.watch.w * 0.92, rowH * 0.6 * 0.82, 120));
    L.watchBox = { x: slots.watch.cx - sw / 2, y: L.benchY - sw / 0.82, w: sw, h: sw / 0.82 };
    L.watch = window.SKUU_LAB.stopwatch.layout(L.watchBox);

    lensLayout(L);
    return L;
}

// The magnifier and the view into the flask: side by side at the top left, clear of the
// step card and of the tallest equipment
function lensLayout(L) {
    var free = cardOverBench() ? L.w - Math.min(300, L.w * 0.46) - 20 : L.w - 10;
    var top = 8;
    var tallest = Math.min(L.cylBox.A.y, L.flaskAt.bath.y - L.flaskH * 0.45, L.flaskAt.cross.y - L.flaskH * 0.45);
    var r = Math.min(L.wide ? 80 : 70, Math.max(30, (tallest - top - 10) / 2), (free - 10 - 24) / 4);
    r = Math.max(28, r);
    var cy = top + r;
    var x0 = 10;
    L.lens = { cx: x0 + r, cy: cy, r: r };
    L.topView = { cx: x0 + r * 3 + 20, cy: cy, r: r };
}

function circleBox(c) { return { x: c.cx - c.r, y: c.cy - c.r, w: c.r * 2, h: c.r * 2 }; }

// The box the flask is in now (where it stands)
function flaskBox(L) { return L.flaskAt[state.flask.at]; }

// The thermometer standing in the flask in box fb: from above the neck to near the bottom
function thermoBox(L, fb) {
    var tw = Math.max(5, L.flaskH * 0.07);
    var lay = window.SKUU_LAB.conicalFlask.layout(fb, FLASK_SIZE);
    var top = lay.top - L.flaskH * 0.42;
    return { x: lay.cx + lay.neckW * 0.12 - tw / 2, y: top, w: tw, h: lay.bottom - lay.wall - 2 - top };
}

// The columns a carried thing can be dropped in: tall, from the top of the bench to its
// front, as wide as each target's slot (at least 88px, where the neighbours allow)
var DROPS = { fa1: ['A'], fa2: ['B'], A: ['flask', 'waste'], B: ['flask', 'waste'], flask: ['bath', 'cross', 'waste'] };

function targetCentre(L, id) {
    if (id === 'flask') return flaskBox(L).x + L.flaskW / 2;
    if (id === 'A' || id === 'B') return L.slots[id].cx;
    return L.slots[id].cx;
}
function targetSlotW(L, id) {
    if (id === 'flask') return L.slots[state.flask.at].w;
    return L.slots[id].w;
}

function dropZones(L, item) {
    var ids = (DROPS[item] || []).slice();
    var zs = ids.map(function (id) {
        var cx = targetCentre(L, id), half = Math.max(targetSlotW(L, id) / 2, 44);
        return { id: id, cx: cx, x0: cx - half, x1: cx + half };
    }).sort(function (a, b) { return a.cx - b.cx; });
    // Neighbouring columns meet half-way, never overlap
    for (var i = 1; i < zs.length; i++) {
        var mid = (zs[i - 1].cx + zs[i].cx) / 2;
        if (zs[i - 1].x1 > mid) zs[i - 1].x1 = mid;
        if (zs[i].x0 < mid) zs[i].x0 = mid;
    }
    var yTop = L.wide ? 0 : (item === 'fa1' || item === 'fa2' ? 0 : L.shelfY + 4);
    zs.forEach(function (z) { z.y0 = yTop; z.y1 = L.benchY + L.benchTop; });
    return zs;
}

function zoneAt(L, item, p) {
    var zs = dropZones(L, item);
    for (var i = 0; i < zs.length; i++) {
        var z = zs[i];
        if (p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 - 30 && p.y <= z.y1) return z.id;
    }
    return null;
}
