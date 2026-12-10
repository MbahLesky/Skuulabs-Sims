// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Titration sim (see parts/state.js).
//
// Left to right: the reagent bottles, the stand holding the burette over the conical flask
// on its white tile, then the pipette. The meniscus lens, when shown, sits right of the burette.

var lastLayout = null;

function sceneLayout(w, h) {
    var lab = window.SKUU_LAB;
    var L = { w: w, h: h };
    L.benchY = Math.round(h * 0.88);
    L.benchTop = Math.max(6, h * 0.02);

    // The flask on its tile, in the middle
    L.cx = Math.round(w * 0.5);
    var fh = Math.max(60, Math.min(h * 0.27, w * 0.24));
    var tileH = Math.max(6, fh * 0.07);
    L.tileBox = { x: L.cx - fh * 0.6, y: L.benchY - tileH, w: fh * 1.2, h: tileH };
    L.flaskBox = { x: L.cx - fh * 0.5, y: L.benchY - tileH - fh, w: fh, h: fh };
    L.flaskLay = lab.conicalFlask.layout(L.flaskBox, FLASK_SIZE);

    // The burette, its jet just inside the neck of the flask
    var bw = Math.max(44, Math.min(84, w * 0.085));
    var top = Math.max(8, h * 0.03);
    var tipY = L.flaskLay.top + fh * 0.06;
    L.buretteBox = { x: L.cx - bw / 2, y: top, w: bw, h: tipY - top };
    L.buretteLay = lab.burette.layout(L.buretteBox);

    // The stand: its clamp holds the burette in its upper half
    var sw = Math.max(60, Math.min(170, w * 0.16));
    L.standBox = { x: L.cx - sw, y: top * 0.5, w: sw, h: L.benchY - top * 0.5 };
    var clampY = L.buretteLay.yForReading(7.5);   // between the 5 and 10 labels
    L.standProps = { clampAt: (clampY - L.standBox.y) / L.standBox.h, holdW: L.buretteLay.right - L.buretteLay.left };

    // The bottles, on the left
    var bh = Math.max(40, Math.min(h * 0.2, w * 0.1));
    var bwid = bh * 0.62;
    var gap = bwid * 0.35;
    var x = Math.max(8, w * 0.03);
    L.bottles = {};
    ['FA 1', 'FA 2', 'MO', 'PP'].forEach(function (label) {
        L.bottles[label] = { x: x, y: L.benchY - bh, w: bwid, h: bh };
        x += bwid + gap;
    });

    // The pipette, upright on the right (as if in a stand), and where it goes over the flask
    var ph = Math.max(80, Math.min(h * 0.55, L.benchY - top * 2));
    var pw = Math.max(16, ph * 0.12);
    L.pipetteHome = { x: L.cx + fh * 1.1, y: L.benchY - ph - 4, w: pw, h: ph };
    // Over the flask: its tip in the neck, just left of the burette's jet
    L.pipetteOver = { x: L.cx - L.flaskLay.neckW * 0.28 - pw / 2, y: L.flaskLay.top + fh * 0.15 - ph, w: pw, h: ph };

    // The meniscus lens: right of the burette scale, centred on the reading
    L.lensR = Math.max(40, Math.min(h * 0.16, w * 0.14));
    L.lensX = Math.min(w - L.lensR - 6, L.buretteLay.right + bw * 0.9 + L.lensR);
    return L;
}

// Where the liquid surface in the flask is, for drops to land on
function flaskSurfaceY(L) {
    return L.flaskLay.surfaceY(Math.max(1, flaskVolume()));
}

// The pipette box between home and over the flask (t = 0 home, 1 over the flask)
function pipetteBoxAt(L, t) {
    var a = L.pipetteHome, b = L.pipetteOver;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w, h: a.h };
}
