// ANIMATION: the fall into the cylinder and the glides to the bench and balance.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- Animation ----------
// The state always changes at once (the object IS on the balance the moment you drop it).
// The animation only changes what we DRAW on the way there.

var G = 2600;             // gravity for the fall, in pixels per second squared
var WATER_DRAG = 7.9;     // in water the object slows to a steady sinking speed of G / WATER_DRAG (about 330 px/s)
var WATER_LAG = 0.16;     // seconds: the water does not jump up, it flows up around the object
var GLIDE_MS = 180;       // gliding to a resting place
var HOVER_MS = 160;       // gliding to above the cylinder's mouth, before the fall
var SETTLE_MS = 500;      // the water wobbling after the object lands
var STEP = 1 / 120;       // seconds per step when the fall is worked out
var lastLayout = null;    // the most recent scene layout, so helpers can use it

function clock() {
    return window.performance && window.performance.now ? window.performance.now() : Date.now();
}

function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function easeOut(p) { return 1 - (1 - p) * (1 - p); }

// The running animation, or null. An animation that has run its time is cleared here.
function activeAnim() {
    if (anim && clock() - anim.t0 >= anim.duration) anim = null;
    return anim;
}

function finishAnim() { anim = null; }

// How far the water has risen when the object's bottom edge is at height yb.
// Think of the object as a block with width w and height h in a tube of width W. Once its
// bottom is under the surface, the water rises by (width / W) x (the part that is under).
// The part under is measured from the surface AFTER it has risen, so we solve for both
// together: depth = (yb - surface) / (1 - k), with k = w / W. When the whole object is
// under, the rise is exactly the object's volume, so the end of the fall matches the scale.
function levelForBottom(L, yb, water) {
    if (water === undefined) water = state.startLevel;
    var lay = L.cylLay;
    var capacity = model.LIMITS.capacity;
    var pxPerUnit = (lay.y0 - lay.y100) / capacity;
    var k = L.objW / (lay.innerRight - lay.innerLeft);
    var surface = window.SKUU_LAB.graduatedCylinder.yForVolume(lay, water, capacity);
    var depth = Math.min(L.objH, Math.max(0, (yb - surface) / (1 - k)));
    return water + (k * depth) / pxPerUnit;
}

// The centre of the object's resting place on the bench or the balance
function restCentre(L) {
    var r = looseObjectRect(L);
    return { cx: r.x + r.w / 2, cy: r.y + r.h / 2 };
}

// Work out the whole fall in small steps, once, when it starts. Doing it step by step lets us
// include things that have no simple formula: the object slowing down in the water, and the
// water lagging a little behind it. Each frame then just looks up the right moment.
function simulateFall(L, startYb, water) {
    var lay = L.cylLay;
    var surface = window.SKUU_LAB.graduatedCylinder.yForVolume(lay, water, model.LIMITS.capacity);
    var yb = startYb;                                  // the object's bottom edge
    var v = 0;                                         // speed, pixels per second, downwards
    var level = levelForBottom(L, yb, water);
    var samples = [];
    var landedAt = null;                               // the step on which it reached the floor
    var enteredAt = null;                              // the step on which it hit the water

    for (var i = 0; i < 600; i++) {
        samples.push({ yb: yb, level: level });
        if (enteredAt === null && yb >= surface && startYb < surface && water > 0.5) enteredAt = i;
        var drag = yb >= surface ? WATER_DRAG * v : 0;   // only the part in the water slows it
        v += (G - drag) * STEP;
        yb += v * STEP;
        if (yb >= lay.innerBottom) {
            yb = lay.innerBottom;
            v = 0;
            if (landedAt === null) landedAt = i + 1;
        }
        var target = levelForBottom(L, yb, water);
        level += (target - level) * Math.min(1, STEP / WATER_LAG);   // flow up (or down) towards the target
        if (landedAt !== null && Math.abs(target - level) < 0.02) break;
    }
    return {
        samples: samples,
        landedMs: (landedAt === null ? samples.length : landedAt) * STEP * 1000,
        inWater: water > 0.5,                                         // so the landing knock is muffled
        splashMs: enteredAt === null ? null : enteredAt * STEP * 1000   // null: no water to splash in
    };
}

// Where the object hovers before it falls: its bottom just above the mouth of the tube,
// but never so high that part of it leaves the top of the canvas.
function hoverCentreY(L, from, fromInTube) {
    if (fromInTube) return from.cy;
    var aboveMouth = L.cylLay.tubeTop - 6 - L.objH / 2;
    return Math.max(4 + L.objH / 2, Math.min(from.cy, aboveMouth));
}

// What the animation looks like at this moment: the object in the hand at (cx, cy),
// or the object inside the tube with its bottom at yb and the water at a level.
function animFrame(a, L) {
    var elapsed = clock() - a.t0;
    var lay = L.cylLay;
    var h = L.objH;

    if (a.kind === 'glide') {
        var to = restCentre(L);
        var p = easeOut(Math.min(1, elapsed / a.duration));
        return { mode: 'hand', cx: a.from.cx + (to.cx - a.from.cx) * p, cy: a.from.cy + (to.cy - a.from.cy) * p };
    }

    // The fall: glide to above the mouth (unless already in the tube), then fall
    var hoverCy = hoverCentreY(L, a.from, a.fromInTube);
    if (elapsed < a.glide) {
        var q = easeOut(elapsed / a.glide);
        return { mode: 'hand', cx: a.from.cx + (lay.cx - a.from.cx) * q, cy: a.from.cy + (hoverCy - a.from.cy) * q };
    }
    var ms = elapsed - a.glide;
    var pos = Math.min(a.samples.length - 1, ms / (STEP * 1000));
    var i = Math.floor(pos);
    var s0 = a.samples[i];
    var s1 = a.samples[Math.min(i + 1, a.samples.length - 1)];
    var f = pos - i;                                                                    // between two steps
    var since = Math.max(0, ms - a.landedMs) / 1000;                                    // seconds since landing
    var ripple = 0.9 * Math.exp(-6 * since) * Math.sin(2 * Math.PI * 3.5 * since);      // cm3, dies away
    var level = s0.level + (s1.level - s0.level) * f;
    // Water pushed above the brim has gone over the lip: the level stays at the brim, and
    // the part of the spill not yet out is taken off what the beaker shows
    var over = Math.max(0, Math.min(a.spilled, level - L.brim));
    var spilling = a.spilled > 0 && level >= L.brim - 0.05 && over < a.spilled - 0.05;
    return {
        mode: 'tube', yb: s0.yb + (s1.yb - s0.yb) * f,
        level: Math.min(L.brim, level + ripple),
        caught: state.caught - (a.spilled - over), spilling: spilling
    };
}

// Start moving the object to state.position, from where it is now
// spill: what model.spill returned for this drop (water before it = water + spilled)
function startMotion(from, fromInTube, spill) {
    anim = null;
    if (reducedMotion() || !api) {                        // no animation: it simply is where it is
        var waterBefore = state.startLevel + (spill ? spill.spilled : 0);
        if (state.position === POS.cylinder && !fromInTube && waterBefore > 0.5) splashSound();
        landSound(state.position, state.position === POS.cylinder && waterBefore > 0.5);
        return;
    }
    var r = api.canvas.getBoundingClientRect();
    var L = sceneLayout(r.width, r.height);
    var t0 = clock();

    if (state.position === POS.cylinder) {
        var lay = L.cylLay;
        var hoverCy = hoverCentreY(L, from, fromInTube);
        var glide = fromInTube ? 0 : HOVER_MS;
        var spilled = spill ? spill.spilled : 0;
        var fall = simulateFall(L, hoverCy + L.objH / 2, state.startLevel + spilled);
        anim = {
            kind: 'fall', t0: t0, from: from, fromInTube: fromInTube, glide: glide, spilled: spilled,
            samples: fall.samples, landedMs: fall.landedMs, splashMs: fall.splashMs, splashed: false,
            inWater: fall.inWater, landed: false,
            duration: glide + fall.landedMs + SETTLE_MS
        };
    } else {
        anim = { kind: 'glide', t0: t0, from: from, duration: GLIDE_MS };
    }
    animationLoop();
}

// Sounds that play on the frame something happens: the splash when the object reaches the
// water, the knock when it lands
function playDueSounds() {
    if (!anim) return;
    var elapsed = clock() - anim.t0;
    if (anim.kind === 'fall') {
        if (anim.splashMs !== null && !anim.splashed && elapsed >= anim.glide + anim.splashMs) {
            anim.splashed = true;
            splashSound();
        }
        if (!anim.landed && elapsed >= anim.glide + anim.landedMs) {
            anim.landed = true;
            landSound(POS.cylinder, anim.inWater);
        }
    } else if (!anim.landed && elapsed >= anim.duration) {
        anim.landed = true;
        landSound(state.position, false);
    }
}

// Redraw every screen frame until the animation is over
function animationLoop() {
    if (!window.requestAnimationFrame) { api.redraw(); return; }
    window.requestAnimationFrame(function () {
        playDueSounds();
        api.redraw();                                       // draw() clears the animation once it has run its time
        if (anim) animationLoop();
    });
}
