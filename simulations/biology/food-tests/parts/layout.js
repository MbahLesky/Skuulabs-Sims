// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Food tests sim (see parts/state.js).
//
// A shelf at the back holds the seven bottles, each with its dropper. On the bench, left to
// right: the test-tube rack, the water bath and the waste beaker. The bench is split into three
// tall columns, one for each, so a tube is dropped anywhere above the rack, the bath or the
// beaker; and the rack into one column per tube, so a dropper is aimed by its column alone.
// On a wide bench the step card covers the top right, so the shelf keeps to the left there.

var lastLayout = null;

function sceneLayout(w, h) {
    var lab = window.SKUU_LAB;
    var L = { w: w, h: h };
    L.benchY = Math.round(h * 0.88);
    L.benchTop = Math.max(6, h * 0.02);

    // The shelf and its bottles
    // (the card is at most 300px or 46% wide: parts/panel.js, shell.css)
    L.shelfW = w > 560 ? Math.min(w * 0.6, w - Math.min(300, w * 0.46) - 16) : w - 8;
    L.shelfX = 4;
    L.shelfY = Math.round(h * 0.4);
    L.plank = Math.max(5, h * 0.012);
    var room = L.shelfY - 6;                                 // above the shelf: bottle + dropper
    var bth = Math.min(room / 1.45, h * 0.16, (L.shelfW - 12) / BOTTLES.length / 0.62 / 1.3);
    var btw = bth * 0.62;
    var gap = Math.min(btw * 0.6, (L.shelfW - BOTTLES.length * btw) / (BOTTLES.length + 1));
    var x = L.shelfX + gap;
    L.bottles = {};
    BOTTLES.forEach(function (id) {
        L.bottles[id] = { x: x, y: L.shelfY - bth, w: btw, h: bth };
        x += btw + gap;
    });
    L.dh = bth * 0.95;
    L.dw = L.dh * 0.2;
    L.dropperIn = function (id) {
        var b = L.bottles[id];
        return { x: b.x + b.w / 2 - L.dw / 2, y: b.y - L.dh * 0.45, w: L.dw, h: L.dh };
    };

    // The bench row. The rack is as tall as leaves room for a dropper over a tube under the shelf.
    var below = L.benchY - (L.shelfY + L.plank);
    var rackH = Math.min(h * 0.4, below - L.dh - 12);
    // Each tube's column must stay at least 48px wide, so a finger can aim a dropper at it
    var rackW = Math.min(w * 0.54, Math.max(rackH * 1.8, TUBES * 48 + 16));
    var bathH = Math.min(rackH * 1.12, below - 6);
    var bathW = Math.min(w * 0.26, rackH * 1.15);
    var sinkW = Math.min(w * 0.12, rackH * 0.62);
    var sinkH = sinkW * 1.15;
    var g = (w - rackW - bathW - sinkW) / 4;
    L.rackBox = { x: g, y: L.benchY - rackH, w: rackW, h: rackH };
    L.rack = lab.testTubeRack.layout(L.rackBox, TUBES);
    L.bathBox = { x: g * 2 + rackW, y: L.benchY - bathH, w: bathW, h: bathH };
    L.bath = lab.waterBath.layout(L.bathBox, BATH_SLOTS);
    L.sinkBox = { x: g * 3 + rackW + bathW, y: L.benchY - sinkH, w: sinkW, h: sinkH };

    // The three tall drop zones, edge to edge
    var top = L.shelfY + L.plank;
    var cut1 = (L.rackBox.x + rackW + L.bathBox.x) / 2;
    var cut2 = (L.bathBox.x + bathW + L.sinkBox.x) / 2;
    L.zones = {
        rack: { x: 0, y: top, w: cut1, h: L.benchY - top },
        bath: { x: cut1, y: top, w: cut2 - cut1, h: L.benchY - top },
        sink: { x: cut2, y: top, w: w - cut2, h: L.benchY - top }
    };
    // One column per tube in the rack, for the droppers. The outer ones reach the zone's edges.
    L.columns = L.rack.tubes.map(function (tb, i) {
        var x0 = i === 0 ? 0 : tb.slot.x;
        var x1 = i === TUBES - 1 ? cut1 : tb.slot.x + tb.slot.w;
        return { x: x0, y: top, w: x1 - x0, h: L.benchY - top };
    });
    return L;
}

// The box a tube is drawn in, where it is now
function tubeBox(L, i) {
    var tb = state.tubes[i];
    return tb.at === 'bath' ? L.bath.tubes[tb.bathSlot] : L.rack.tubes[i];
}

// A dropper held over a tube in the rack: its tip just above the mouth
function dropperOver(L, i) {
    var b = L.rack.tubes[i];
    return { x: b.cx - L.dw / 2, y: b.y - L.dh - 3, w: L.dw, h: L.dh };
}

// The rack column (for a dropper) under a point, or -1
function columnAt(L, p) {
    for (var i = 0; i < L.columns.length; i++) {
        var c = L.columns[i];
        if (p.x >= c.x && p.x < c.x + c.w && p.y >= c.y - L.dh && p.y <= c.y + c.h) return i;
    }
    return -1;
}

// The zone (rack, bath or sink) under a point, or null
function zoneAt(L, p) {
    var names = ['rack', 'bath', 'sink'];
    for (var i = 0; i < names.length; i++) {
        var z = L.zones[names[i]];
        if (p.x >= z.x && p.x < z.x + z.w && p.y >= z.y - L.dh && p.y <= z.y + z.h + L.benchTop * 2) return names[i];
    }
    return null;
}
