// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Osmosis sim (see parts/state.js).
//
// A wide bench has one row, left to right: the rack of five tubes of sucrose solution, the
// stopwatch, the white tile with the cut strips, the paper towel, the balance and the waste
// beaker. A narrow bench (a phone) puts the rack and the stopwatch on a shelf behind, and the
// rest on the bench in front. The step card sits over the bench's top right on a wide screen:
// nothing tall stands under it.

var lastLayout = null;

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
    return { x0: w - Math.min(300, w * 0.46) - 16, y1: Math.min(h * 0.5, Math.max(150, bottom) + 8) };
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
    L.wide = w > 760;
    L.benchY = Math.round(h * 0.9);
    L.benchTop = Math.max(6, h * 0.02);
    var card = cardArea(w, h);
    L.card = card;
    var slots, rackSlot, rowH;
    if (L.wide) {
        slots = rowSlots(['rack', 'watch', 'tile', 'towel', 'balance', 'waste'],
            [3.0, 0.85, 1.25, 1.2, 1.4, 0.85], 10, w - 10, h * 0.2);
        L.shelfY = L.benchY;
        rowH = Math.min(h * 0.5, slots.unit * 2.6);
        rackSlot = slots.rack;
    } else {
        // The shelf behind: the rack (and the stopwatch, unless the card is over the shelf's
        // right end: then the stopwatch stands on the bench); the bench in front: the rest
        var right = card ? card.x0 - 6 : w - 8;
        var watchOnShelf = !card;
        var s1 = watchOnShelf ? { rack: { x: 8, w: right - 8 - 92 }, watch: { x: right - 90, w: 90 } } : { rack: { x: 8, w: right - 8 } };
        s1.rack.cx = s1.rack.x + s1.rack.w / 2;
        if (s1.watch) s1.watch.cx = s1.watch.x + s1.watch.w / 2;
        var s2 = watchOnShelf ? rowSlots(['waste', 'tile', 'towel', 'balance'], [0.8, 1.1, 1.1, 1.45], 8, w - 8, h * 0.4)
            : rowSlots(['watch', 'waste', 'tile', 'towel', 'balance'], [0.8, 0.75, 1.0, 1.0, 1.45], 8, w - 8, h * 0.4);
        slots = {};
        Object.keys(s1).forEach(function (k) { slots[k] = s1[k]; });
        Object.keys(s2).forEach(function (k) { if (k !== 'unit') slots[k] = s2[k]; });
        L.watchOnShelf = watchOnShelf;
        slots.unit = s2.unit;
        L.shelfY = Math.round(h * 0.52);
        rowH = L.benchY - L.shelfY - h * 0.05;
        rackSlot = slots.rack;
    }
    L.slots = slots;
    L.unit = slots.unit;

    // The rack of tubes, standing on the shelf (or the bench), clear of the card
    var rackW = rackSlot.w * 0.96;
    var rackTopMin = card && rackSlot.x + rackSlot.w > card.x0 ? card.y1 : 8;
    var rackH = L.wide ? Math.min(h * 0.42, rackW * 0.72) : Math.min(L.shelfY - 10, rackW * 0.8);
    rackH = Math.max(60, Math.min(rackH, L.shelfY - rackTopMin));
    L.rackBox = { x: rackSlot.cx - rackW / 2, y: L.shelfY - rackH, w: rackW, h: rackH };
    L.rack = window.SKUU_LAB.testTubeRack.layout(L.rackBox, CONCS.length);
    L.tubes = L.rack.tubes;

    // The stopwatch: never under 64px wide, or its digits are too small
    var sw = Math.max(80, Math.min(slots.watch.w * 0.9, rowH * 0.5 * 0.82, 110));
    var watchFloor = L.wide || L.watchOnShelf ? L.shelfY : L.benchY;
    L.watchBox = { x: slots.watch.cx - sw / 2, y: watchFloor - sw / 0.82, w: sw, h: sw / 0.82 };
    L.watch = window.SKUU_LAB.stopwatch.layout(L.watchBox);

    // A strip lying down: about 5.5 times as long as it is thick
    L.stripLen = Math.min(slots.tile.w * 0.78, slots.towel.w * 0.78, rowH * 0.5);
    L.stripTh = L.stripLen / 5.5;

    // The white tile with the fresh strips piled on it
    var tileW = slots.tile.w * 0.9, tileH = Math.max(7, tileW * 0.08);
    L.tileBox = { x: slots.tile.cx - tileW / 2, y: L.benchY - tileH, w: tileW, h: tileH };
    // The paper towel, with room for two strips on it
    var towW = slots.towel.w * 0.92, towH = Math.max(9, towW * 0.12);
    L.towelBox = { x: slots.towel.cx - towW / 2, y: L.benchY - towH, w: towW, h: towH };
    // The balance: as big as its slot allows, so its screen is easy to read
    // On a narrow bench it may stand taller than the shelf, if it is not in front of it
    var room = rowH;
    if (!L.wide) {
        var shelfRight = Math.max(L.rackBox.x + L.rackBox.w, L.watchOnShelf ? L.watchBox.x + L.watchBox.w : 0) + 8;
        if (slots.balance.x >= shelfRight) room = L.benchY - (card ? card.y1 : 8);
    }
    var bw = Math.min(slots.balance.w * 0.96, room * 0.85 / 0.8);
    L.balanceBox = { x: slots.balance.cx - bw / 2, y: L.benchY - bw * 0.8, w: bw, h: bw * 0.8 };
    L.balanceLay = window.SKUU_LAB.massBalance.layout(L.balanceBox);
    // The waste beaker
    var ww = slots.waste.w * 0.8, wh = Math.min(rowH * 0.5, ww * 1.1);
    L.wasteBox = { x: slots.waste.cx - ww / 2, y: L.benchY - wh, w: ww, h: wh };
    return L;
}

// ---------- Where the strips are drawn ----------

// A strip lying with its bottom-middle at (cx, y)
function lyingBox(L, cx, y, scale) {
    var len = L.stripLen * (scale || 1), th = L.stripTh * Math.pow(scale || 1, 0.5);
    return { x: cx - len / 2, y: y - th * 1.15, w: len, h: th * 1.15 };
}
// The i-th strip of the pile on the tile (0 at the bottom)
function tileStripBox(L, i) {
    var t = L.tileBox, off = (i % 2 ? 1 : -1) * L.stripLen * 0.06;
    return lyingBox(L, t.x + t.w / 2 + off, t.y - i * L.stripTh * 0.95);
}
// The i-th strip on the paper towel (0 at the bottom)
function towelStripBox(L, i, scale) {
    var t = window.SKUU_LAB.paperTowel.layout(L.towelBox).top;
    return lyingBox(L, t.x + t.w / 2, t.y + t.h * 0.5 - i * L.stripTh * 1.25, scale);
}
// The strip on the balance's pan
function balanceStripBox(L, scale) {
    return lyingBox(L, L.balanceLay.pan.x + L.balanceLay.pan.w / 2, L.balanceLay.panTop, scale);
}
// A strip standing in tube k, under the surface of the solution
function tubeStripBox(L, k) {
    var tb = L.tubes[k], lay = window.SKUU_LAB.testTube.layout(tb, TUBE_CAP);
    var top = lay.surfaceY(TUBE_VOLUME), bottom = lay.innerBottom - lay.r * 0.4;
    var h = (bottom - top) * 0.8, w = Math.max(5, (lay.innerRight - lay.innerLeft) * 0.7);
    return { x: lay.cx - w / 2, y: bottom - h, w: w, h: h };
}

// The box a strip is in now, at rest
function stripBox(L, s) {
    var look = stripLook(s);
    if (s.at === 'tube') return tubeStripBox(L, s.tube);
    if (s.at === 'balance') return balanceStripBox(L, look.scale);
    if (s.at === 'towel') return towelStripBox(L, state.towel.indexOf(s.id), look.scale);
    if (s.at === 'tile') {
        var fresh = freshStrips();
        return tileStripBox(L, Math.min(fresh.indexOf(s), TILE_SHOW - 1));
    }
    return null;
}

// The pile on the tile, as one box (it is picked up from the top)
function tileStackBox(L) {
    var n = Math.max(1, Math.min(TILE_SHOW, freshStrips().length));
    var top = tileStripBox(L, n - 1);
    return { x: L.tileBox.x, y: top.y, w: L.tileBox.w, h: L.tileBox.y + L.tileBox.h - top.y };
}

// ---------- Drop columns ----------

// The places a carried strip can be put: tall columns, from the top of the bench (or of the
// shelf) to its front, as wide as each target's slot (at least 88px, where the neighbours allow)
var TARGETS = ['tube0', 'tube1', 'tube2', 'tube3', 'tube4', 'tile', 'towel', 'balance', 'waste'];

function targetCentre(L, id) {
    if (id.indexOf('tube') === 0) return L.tubes[Number(id.slice(4))].cx;
    if (id === 'tile') return L.tileBox.x + L.tileBox.w / 2;
    if (id === 'towel') return L.towelBox.x + L.towelBox.w / 2;
    if (id === 'balance') return L.balanceBox.x + L.balanceBox.w / 2;
    return L.wasteBox.x + L.wasteBox.w / 2;
}
function targetHalfWidth(L, id) {
    if (id.indexOf('tube') === 0) return L.rack.pitch / 2;
    return Math.max(L.slots[id].w / 2, 44);
}

function dropZones(L) {
    var zs = TARGETS.map(function (id) {
        var cx = targetCentre(L, id), half = targetHalfWidth(L, id);
        var onShelf = id.indexOf('tube') === 0;
        var y0 = L.wide ? 0 : onShelf ? 0 : L.shelfY + 4;
        var y1 = L.wide ? L.benchY + L.benchTop : onShelf ? L.shelfY + 4 : L.benchY + L.benchTop;
        return { id: id, cx: cx, x0: cx - half, x1: cx + half, y0: y0, y1: y1, shelf: onShelf && !L.wide };
    });
    // Neighbouring columns on the same level meet half-way, never overlap
    [true, false].forEach(function (shelf) {
        var row = zs.filter(function (z) { return z.shelf === shelf; }).sort(function (a, b) { return a.cx - b.cx; });
        for (var i = 1; i < row.length; i++) {
            var mid = (row[i - 1].cx + row[i].cx) / 2;
            if (row[i - 1].x1 > mid) row[i - 1].x1 = mid;
            if (row[i].x0 < mid) row[i].x0 = mid;
        }
    });
    return zs;
}

function zoneAt(L, p) {
    var zs = dropZones(L);
    for (var i = 0; i < zs.length; i++) {
        var z = zs[i];
        if (p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 - (z.y0 ? 0 : 30) && p.y <= z.y1) return z.id;
    }
    return null;
}
