// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Titration sim (see parts/state.js).
//
// Left to right: the funnel and the reagent bottles, the stand holding the burette over the
// white tile, then the conical flask (or the waste beaker: they swap places), and the pipette.
// The burette's meniscus lens and the eye sit right of the burette; the pipette's lens sits
// above the FA 2 bottle while the pipette is in it.

var lastLayout = null;

function sceneLayout(w, h) {
    var lab = window.SKUU_LAB;
    var L = { w: w, h: h };
    L.benchY = Math.round(h * 0.88);
    L.benchTop = Math.max(6, h * 0.02);

    // The tile, in the middle
    L.cx = Math.round(w * 0.48);
    var fh = Math.max(60, Math.min(h * 0.27, w * 0.2));
    L.fh = fh;
    var tileH = Math.max(6, fh * 0.07);
    L.tileBox = { x: L.cx - fh * 0.6, y: L.benchY - tileH, w: fh * 1.2, h: tileH };

    // The flask: on the tile, or on the bench to the right
    L.flaskTile = { x: L.cx - fh * 0.5, y: L.benchY - tileH - fh, w: fh, h: fh };
    L.flaskBench = { x: L.cx + fh * 0.75, y: L.benchY - fh, w: fh, h: fh };
    // The waste beaker takes whichever place the flask does not
    var bh = fh * 0.62;
    L.beakerTile = { x: L.cx - bh * 0.45, y: L.benchY - tileH - bh, w: bh * 0.9, h: bh };
    L.beakerBench = { x: L.flaskBench.x + (fh - bh * 0.9) / 2, y: L.benchY - bh, w: bh * 0.9, h: bh };

    // The burette, its jet just inside the neck of a flask on the tile
    var tileFlask = lab.conicalFlask.layout(L.flaskTile, FLASK_SIZE);
    var bw = Math.max(44, Math.min(84, w * 0.08));
    var top = Math.max(60, h * 0.16);          // room above for the funnel, and the bottle tipped over it
    var tipY = tileFlask.top + fh * 0.06;
    L.buretteBox = { x: L.cx - bw / 2, y: top, w: bw, h: tipY - top };
    // The burette's tube is not in the middle of its box (the tap handle sticks out to the right),
    // so move the box until the jet is right above the middle of the tile and the flask
    L.buretteBox.x += L.cx - lab.burette.layout(L.buretteBox).cx;
    L.buretteLay = lab.burette.layout(L.buretteBox);
    var bl = L.buretteLay;

    // The funnel: in the top of the burette, or on the bench at the far left
    var fw = bl.tubeW * 3.2, fhh = fw * 1.3;
    L.funnelOn = { x: bl.cx - fw / 2, y: bl.top - fhh * 0.6, w: fw, h: fhh };
    L.funnelHome = { x: Math.max(4, w * 0.015), y: L.benchY - fhh, w: fw, h: fhh };

    // The stand: its clamp holds the burette between the 5 and 10 marks
    var sw = Math.max(60, Math.min(150, w * 0.13));
    L.standBox = { x: L.cx - sw, y: top * 0.7, w: sw, h: L.benchY - top * 0.7 };
    L.standProps = { clampAt: (bl.yForReading(7.5) - L.standBox.y) / L.standBox.h, holdW: bl.right - bl.left };

    // The pipette's size and resting place, right of the flask
    var ph = Math.max(80, Math.min(h * 0.5, L.benchY - top));
    var pw = Math.max(16, ph * 0.12);
    L.pipW = pw; L.pipH = ph;
    L.pipetteHome = { x: Math.min(w - pw - 8, L.flaskBench.x + fh * 1.25), y: L.benchY - ph - 4, w: pw, h: ph };

    // The bottles, left of the stand. The funnel and four bottles need fw + 5.5 bottle widths.
    // On a narrow screen that leaves the bottles too small to read: the funnel then rests
    // between the flask and the pipette instead.
    var left = Math.min(L.standBox.x, L.tileBox.x) - 6;
    var normal = Math.max(40, Math.min(h * 0.2, w * 0.085)) * 0.62;
    var x0 = L.funnelHome.x + fw;
    if ((left - x0) / 5.5 < Math.min(normal, 26)) {
        var spare = L.pipetteHome.x - (L.flaskBench.x + fh) - 4;
        var fw2 = Math.min(fw, spare), fh2 = fw2 * 1.3;
        L.funnelHome = { x: L.flaskBench.x + fh + 2, y: L.benchY - fh2, w: fw2, h: fh2 };
        x0 = Math.max(4, w * 0.015);
    }
    var btw = Math.min(normal, (left - x0) / 5.5);
    var bth = btw / 0.62;
    var gap = btw * 0.3;
    var x = x0 + gap;
    L.bottles = {};
    ['FA 1', 'FA 2', 'MO', 'PP'].forEach(function (label) {
        L.bottles[label] = { x: x, y: L.benchY - bth, w: btw, h: bth };
        x += btw + gap;
    });

    var fa2 = L.bottles['FA 2'];
    L.pipetteFA2 = { x: fa2.x + fa2.w / 2 - pw / 2, y: fa2.y + fa2.h * 0.9 - ph, w: pw, h: ph };
    var benchFlask = lab.conicalFlask.layout(L.flaskBench, FLASK_SIZE);
    L.pipetteFlask = { x: benchFlask.mouth.x - pw / 2, y: benchFlask.top + fh * 0.2 - ph, w: pw, h: ph };

    // The dropper: in its bottle, or over the flask on the bench
    var dh = bth * 0.9, dw = dh * 0.2;
    L.dropperIn = function (label) {
        var b = L.bottles[label];
        return { x: b.x + b.w / 2 - dw / 2, y: b.y - dh * 0.45, w: dw, h: dh };
    };
    L.dropperFlask = { x: benchFlask.mouth.x - dw / 2, y: benchFlask.top - dh - 6, w: dw, h: dh };

    // The burette's lens and the eye beside it
    L.lensR = Math.max(40, Math.min(h * 0.15, w * 0.11));
    L.eyeX = bl.right + bw * 0.75;
    L.eyeW = Math.max(26, bw * 0.55);
    L.lensX = Math.min(w - L.lensR - 6, L.eyeX + L.eyeW + L.lensR + 8);
    // The pipette's lens: above the bottles
    L.pipLensR = Math.max(34, Math.min(h * 0.12, w * 0.08));
    L.pipLens = { x: fa2.x + fa2.w / 2 + L.pipLensR * 0.3, y: Math.max(4, L.pipetteFA2.y + ph * 0.24 - L.pipLensR), w: L.pipLensR * 2, h: L.pipLensR * 2 };
    return L;
}

// The flask's box and layout where it stands now
function flaskBox(L) { return state.flaskAt === 'tile' ? L.flaskTile : L.flaskBench; }
function flaskLay(L) { return window.SKUU_LAB.conicalFlask.layout(flaskBox(L), FLASK_SIZE); }
function beakerBox(L) { return state.flaskAt === 'tile' ? L.beakerBench : L.beakerTile; }

// Where the liquid surface in the flask is, for drops to land on
function flaskSurfaceY(L) {
    return flaskLay(L).surfaceY(Math.max(1, flaskVolume()));
}

// The pipette's box at rest
function pipetteBox(L) {
    var at = state.pipette.at;
    return at === 'fa2' ? L.pipetteFA2 : at === 'flask' ? L.pipetteFlask : L.pipetteHome;
}

// A screen y on the burette turned into a scale position, and back
function readingAtY(L, y) {
    var b = L.buretteLay;
    return (y - b.y0) / (b.yMax - b.y0) * b.capacity;
}
