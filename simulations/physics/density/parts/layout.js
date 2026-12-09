// LAYOUT: where everything is on the canvas, for any screen size.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- Layout: one function says where everything is ----------
// Drawing and dragging both use it, so they always agree.
// The bench runs across the bottom, and EVERYTHING stands on it:
// the object's resting place, the balance and the cylinder, left to right.

function sceneLayout(w, h) {
    var lab = window.SKUU_LAB;
    var benchY = Math.round(h * 0.82);                 // the line things stand on
    var benchTop = Math.max(8, Math.round(h * 0.04));  // thickness of the bench top
    var avail = benchY - h * 0.06;                     // height above the bench we can use

    var spot = { x: w * 0.03, w: w * 0.19 };           // where the object rests on the bench
    var balBox = { x: w * 0.23, y: 0, w: w * 0.30, h: 0 };
    balBox.h = Math.min(avail, balBox.w * 0.8);
    // The cylinder is a little shorter than the space, to leave room for the tap above it
    var cylBox = { x: w * 0.63, y: 0, w: w * 0.27, h: avail * 0.8 };

    // Slide each box up or down until its feet are on the bench line
    cylBox.y = benchY - lab.graduatedCylinder.layout(cylBox).baseBottom;
    balBox.y = benchY - lab.massBalance.layout(balBox).shadow.y;
    var cyl0 = lab.graduatedCylinder.layout(cylBox);
    var bal = lab.massBalance.layout(balBox);

    // The catch beaker stands on the bench just left of the cylinder, below its lip.
    // Overflow pours off the LEFT side of the lip, so it never crosses the scale on the right.
    var catchW = Math.min(w * 0.09, avail * 0.2);
    var catchBox = { x: 0, y: 0, w: catchW, h: catchW * 1.15 };
    catchBox.x = cyl0.baseLeft - catchW - Math.max(4, w * 0.008);
    catchBox.y = benchY - catchBox.h;
    var catchLay = lab.beaker.layout(catchBox);

    // The tap comes out of the wall at the right edge, facing left, with its mouth right over
    // the middle of the tube. Facing left, its mouth is 10 grid units from the left of its box
    // and 59 down, and its wall plate is 4 units in from the right. "reach" is the straight
    // pipe that makes up the rest of the distance to the wall.
    var gap = Math.max(10, h * 0.03);
    var s = Math.min((cyl0.lipRight - cyl0.lipLeft) * 2.6 / 72, (cyl0.tubeTop - gap - 4) / 59);
    var reach = Math.max(0, (w - cyl0.cx) / s - 58);
    var tapOpts = { mirror: true, reach: reach };
    var tapBox = { x: cyl0.cx - 10 * s, y: cyl0.tubeTop - gap - 59 * s, w: (72 + reach) * s, h: 100 * s };

    // The meniscus lens, in the empty space at the top left
    var lensD = Math.min(w * 0.32, h * 0.3, 220);
    var lensBox = { x: w * 0.03, y: h * 0.03, w: lensD, h: lensD };
    // ONE size for the object everywhere. The cylinder works it out (so it matches the water
    // rise exactly), and the object keeps that size on the bench, on the balance and in the water.
    var cylLay = lab.graduatedCylinder.layout(cylBox);
    var size = lab.graduatedCylinder.objectBox(cylLay, model.LIMITS.capacity, { volume: state.volume });

    return {
        benchY: benchY, benchTop: benchTop, spot: spot, balBox: balBox, cylBox: cylBox, bal: bal, cylLay: cylLay,
        catchBox: catchBox, catchLay: catchLay,
        brim: lab.graduatedCylinder.brimVolume(cylLay, model.LIMITS.capacity),   // full to the top of the glass, cm3
        tapBox: tapBox, tapLay: lab.tap.layout(tapBox, tapOpts),
        lensBox: lensBox,
        objW: size.w, objH: size.h,
        cylObj: size,                                                // the object's box when it is in the water
        split: { balance: w * 0.22, cylinder: catchBox.x + catchBox.w / 2 }   // where the three drop columns start
    };
}

// Where the object is drawn when it is NOT in the cylinder
function looseObjectRect(L) {
    var w = L.objW;
    var h = L.objH;
    if (state.position === model.POSITIONS.balance) {
        return { x: L.bal.pan.x + L.bal.pan.w / 2 - w / 2, y: L.bal.panTop - h, w: w, h: h };
    }
    return { x: L.spot.x + L.spot.w / 2 - w / 2, y: L.benchY - h, w: w, h: h };
}
