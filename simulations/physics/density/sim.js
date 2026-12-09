/*
 * DENSITY SIM
 *
 * The state, the scene, the full control panel, dragging the object (mouse, touch and pen,
 * with the buttons as the keyboard alternative), and the animations: the fall into the
 * cylinder with the water rising as the object goes under, and the glides onto the bench
 * and the balance.
 * v1.1 adds the tap (with a flow rate), the catch beaker for the overflow, Empty water, and
 * the meniscus lens that shows the water surface up close.
 * The science lives in model.js. The equipment lives in lab-components.
 * This file only holds the state, arranges the scene, and wires the controls.
 */
window.SKUU_SIM = (function () {
    var model = window.SKUU_MODEL;
    var tokens = window.SKUU_TOKENS;
    var POS = model.POSITIONS;
    var LIM = model.LIMITS;
    var MATERIAL_IDS = ['aluminium', 'iron', 'copper', 'glass', 'custom'];
    var lang = 'en';                                // set by the shell through onLang

    // ---------- State: everything that can change, in one place ----------

    var DEFAULTS = {
        material: 'aluminium',
        volume: 20,                                  // object volume, cm3
        customMass: 60,                              // mass for the Custom material, g
        startLevel: model.LIMITS.startLevel.default, // the water in the cylinder (its level before the object goes in), cm3
        position: model.POSITIONS.bench,             // bench, balance or cylinder
        flow: 0,                                     // how fast the tap runs, cm3/s (0 = closed)
        caught: 0,                                   // water that overflowed into the catch beaker, cm3
        zoom: false,                                 // the meniscus lens is showing
        showCalc: false,
        message: null                                // key of a message to show, or null
    };
    var state = copyOf(DEFAULTS);

    // What Restore defaults goes back to. Normally DEFAULTS, but an experiment can assign
    // its own object and water level through the parameters (see init).
    var startState = copyOf(DEFAULTS);

    // Locked mode: the experiment chose the object, so the learner cannot change it.
    // They can still move it (bench, balance, cylinder) and read the instruments.
    var locked = false;

    function copyOf(obj) {
        var copy = {};
        Object.keys(obj).forEach(function (k) { copy[k] = obj[k]; });
        return copy;
    }

    // ---------- Derived values: worked out by the model, never stored ----------

    function materialData() {
        return window.SKUU_LAB.solidObject.materials[state.material];
    }

    function objectMass() {
        if (state.material === 'custom') return model.clampCustomMass(state.customMass, state.volume);
        return model.massFromDensity(materialData().density, state.volume);
    }

    // Where the object is RIGHT NOW. While it is being carried, or gliding to its place,
    // it is in the hand, so it is not on the balance and not in the water.
    var drag = null;   // while carrying: { cx, cy, dx, dy, from, over, inTube }
    var anim = null;   // while animating: { kind, t0, duration, from, ... }

    function currentPosition() {
        if (drag) return 'hand';
        var a = activeAnim();
        if (a && lastLayout && animFrame(a, lastLayout).mode === 'hand') return 'hand';
        return state.position;
    }

    // The share of the inside width the object fills. The model needs it to work out the level
    // when there is too little water to cover the object.
    function widthShare(L) {
        return L.objW / (L.cylLay.innerRight - L.cylLay.innerLeft);
    }

    // The level the cylinder shows when everything is at rest
    function waterLevel() {
        if (state.position !== model.POSITIONS.cylinder) return state.startLevel;
        if (!lastLayout) return model.levelAfter(state.startLevel, state.volume);
        return model.levelWithObject(state.startLevel, state.volume, widthShare(lastLayout));
    }

    // True when the water covers the whole object, so the rise is the object's volume
    function objectCovered() {
        if (!lastLayout) return true;
        return model.isCovered(state.startLevel, state.volume, widthShare(lastLayout));
    }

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

    // ---------- Sounds ----------
    // Each sound belongs to what makes it: water.sounds, solidObject.sounds, massBalance.sounds.
    // The sim only says when, and how big.

    function objectSize() { return state.volume / LIM.volume.max; }

    function splashSound() {
        window.SKUU_LAB.water.sounds.splash(objectSize());
    }

    // The object comes to rest: a knock in its material (muffled under water), and the
    // balance beeps once it has a reading
    function landSound(position, inWater) {
        var lab = window.SKUU_LAB;
        lab.solidObject.sounds.knock(state.material, objectSize(), inWater);
        if (position === POS.balance) lab.massBalance.sounds.beep(0.3);
    }

    // Running water, matched to what is drawn: the tap's stream, louder with more flow and
    // higher as the cylinder fills, and the overflow pouring into the catch beaker.
    function waterSounds(L, level, frame, open, caught) {
        var water = window.SKUU_LAB.water.sounds;
        water.flow('tap', open, level / L.brim);
        var pouring = overflowing && state.flow > 0 ? open : (frame && frame.spilling ? 0.5 : 0);
        water.flow('overflow', 0.6 * pouring, caught / LIM.catchCapacity);
    }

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

    // ---------- Words ----------

    var STRINGS = {
        en: {
            material: 'Material',
            materialTip: 'Material: {name}',
            volume: 'Object volume',
            volumeTip: 'Change the volume of the object',
            mass: 'Object mass',
            massTip: 'Set the mass of a Custom object. For the other materials the mass follows from the material and the volume.',
            startLevel: 'Water in the cylinder',
            startLevelTip: 'Set how much water is in the cylinder straight away',
            flow: 'Tap flow',
            flowTip: 'Open the tap: how many cm³ of water flow into the cylinder each second',
            emptyWater: 'Empty water',
            emptyTip: 'Pour away the water in the cylinder and in the catch beaker',
            zoom: 'Zoom on the water level',
            zoomTip: 'Show the water surface up close. Read the level at the bottom of the curve (the meniscus).',
            overflowing: 'The cylinder is full: the extra water is overflowing into the catch beaker.',
            catchFull: 'The catch beaker is full, so the tap has been closed. Use Empty water to start again.',
            notCovered: 'The water does not cover the object yet, so the rise is less than its volume. Add water.',
            caughtReading: 'Catch beaker: {v} cm³.',
            position: 'Object position',
            posBench: 'Bench',
            posBalance: 'Balance',
            posCylinder: 'Cylinder',
            posBenchTip: 'Put the object on the bench',
            posBalanceTip: 'Put the object on the balance to read its mass',
            posCylinderTip: 'Drop the object into the cylinder',
            dragHint: 'Drag the object onto the balance or into the cylinder, or use the buttons. Turn the tap’s blue handle to let water flow.',
            showCalc: 'Show calculation',
            showCalcTip: 'Show or hide the calculation of mass, volume and density',
            spilled: 'The cylinder was too full: the water the object pushed up ran over into the catch beaker.',
            lockedNote: 'Your experiment has chosen the object and the water level.',
            whereBench: 'The object is on the bench.',
            whereBalance: 'The object is on the balance.',
            whereCylinder: 'The object is in the cylinder.',
            readings: 'Balance: {mass} g. Water level: {level} cm³.'
        },
        fr: {
            material: 'Matériau',
            materialTip: 'Matériau : {name}',
            volume: 'Volume de l’objet',
            volumeTip: 'Modifier le volume de l’objet',
            mass: 'Masse de l’objet',
            massTip: 'Régler la masse d’un objet personnalisé. Pour les autres matériaux, la masse découle du matériau et du volume.',
            startLevel: 'Eau dans l’éprouvette',
            startLevelTip: 'Régler directement la quantité d’eau dans l’éprouvette',
            flow: 'Débit du robinet',
            flowTip: 'Ouvrir le robinet : combien de cm³ d’eau coulent dans l’éprouvette chaque seconde',
            emptyWater: 'Vider l’eau',
            emptyTip: 'Vider l’eau de l’éprouvette et du bécher de récupération',
            zoom: 'Zoom sur le niveau d’eau',
            zoomTip: 'Voir la surface de l’eau de près. Lire le niveau au bas de la courbe (le ménisque).',
            overflowing: 'L’éprouvette est pleine : l’eau en trop déborde dans le bécher de récupération.',
            catchFull: 'Le bécher de récupération est plein, le robinet a été fermé. Utilisez Vider l’eau pour recommencer.',
            notCovered: 'L’eau ne recouvre pas encore l’objet, donc la hausse est inférieure à son volume. Ajoutez de l’eau.',
            caughtReading: 'Bécher de récupération : {v} cm³.',
            position: 'Position de l’objet',
            posBench: 'Paillasse',
            posBalance: 'Balance',
            posCylinder: 'Éprouvette',
            posBenchTip: 'Poser l’objet sur la paillasse',
            posBalanceTip: 'Poser l’objet sur la balance pour lire sa masse',
            posCylinderTip: 'Plonger l’objet dans l’éprouvette',
            dragHint: 'Faites glisser l’objet sur la balance ou dans l’éprouvette, ou utilisez les boutons. Tournez la poignée bleue du robinet pour faire couler l’eau.',
            showCalc: 'Afficher le calcul',
            showCalcTip: 'Afficher ou masquer le calcul de la masse, du volume et de la masse volumique',
            spilled: 'L’éprouvette était trop pleine : l’eau poussée par l’objet a débordé dans le bécher.',
            lockedNote: 'Votre expérience a choisi l’objet et le niveau d’eau.',
            whereBench: 'L’objet est sur la paillasse.',
            whereBalance: 'L’objet est sur la balance.',
            whereCylinder: 'L’objet est dans l’éprouvette.',
            readings: 'Balance : {mass} g. Niveau d’eau : {level} cm³.'
        }
    };

    // Numbers: a decimal point in English, a comma in French
    function fmt(value, decimals) {
        var text = Number(value).toFixed(decimals);
        return lang === 'fr' ? text.replace('.', ',') : text;
    }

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

    // ---------- Drawing ----------

    function drawBench(ctx, L, w, h) {
        var t = tokens.apparatus;
        var top = L.benchY;
        ctx.save();
        ctx.fillStyle = t.benchTop;
        ctx.fillRect(0, top, w, L.benchTop);
        ctx.fillStyle = t.benchFront;
        ctx.fillRect(0, top + L.benchTop, w, h - top - L.benchTop);
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = parseFloat(t.outlineWidth);
        ctx.beginPath();
        ctx.moveTo(0, top);
        ctx.lineTo(w, top);
        ctx.moveTo(0, top + L.benchTop);
        ctx.lineTo(w, top + L.benchTop);
        ctx.stroke();
        ctx.restore();
    }

    // A dashed outline around the place the object would land if it were dropped now
    function drawDropTarget(ctx, L, target) {
        var lab = window.SKUU_LAB;
        var box = null;
        if (target === model.POSITIONS.balance) {
            box = { x: L.bal.pan.x - 8, y: L.bal.panTop - L.objH - 10, w: L.bal.pan.w + 16, h: L.objH + 14 };
        } else if (target === model.POSITIONS.cylinder) {
            var c = L.cylLay;
            box = { x: c.lipLeft - 6, y: c.tubeTop - 6, w: c.lipRight - c.lipLeft + 12, h: c.baseTop - c.tubeTop + 6 };
        }
        if (!box) return;
        ctx.save();
        ctx.strokeStyle = tokens.interface.accent;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        lab.shapes.roundedRect(ctx, box.x, box.y, box.w, box.h, 8);
        ctx.stroke();
        ctx.restore();
    }

    // What the cylinder shows: the water level and where the object is inside it
    function cylinderView(L, frame) {
        var lay = L.cylLay;
        function inTube(yb, level) {
            return {
                level: level,
                object: { material: state.material, volume: state.volume, lift: Math.max(0, lay.innerBottom - yb) }
            };
        }
        if (drag) {
            var yb = drag.cy + L.objH / 2;                    // carried by hand: the water follows the object at once
            return drag.inTube ? inTube(yb, Math.min(L.brim, levelForBottom(L, yb))) : { level: state.startLevel };
        }
        if (frame) return frame.mode === 'tube' ? inTube(frame.yb, frame.level) : { level: state.startLevel };
        if (state.position === POS.cylinder) {
            return { level: waterLevel(), object: { material: state.material, volume: state.volume, lift: 0 } };
        }
        return { level: state.startLevel };
    }

    function draw(ctx, w, h, t) {
        var lab = window.SKUU_LAB;
        var L = sceneLayout(w, h);
        lastLayout = L;
        var a = activeAnim();
        var frame = a ? animFrame(a, L) : null;
        var pos = currentPosition();

        drawBench(ctx, L, w, h);

        lab.massBalance.draw(ctx, L.balBox, {
            mass: model.balanceReading(pos, objectMass()),
            decimals: 0
        });

        var view = cylinderView(L, frame);
        var lay = L.cylLay;
        var surfaceY = lab.graduatedCylinder.yForVolume(lay, view.level, model.LIMITS.capacity);
        var open = state.flow / LIM.flow.max;

        // The catch beaker's back and water, then the tap's stream, so the cylinder's glass and
        // water are drawn over the part of the stream inside the tube
        var caughtNow = frame && frame.caught !== undefined ? frame.caught : state.caught;
        var catchProps = { volume: caughtNow, capacity: LIM.catchCapacity };
        waterSounds(L, view.level, frame, open, caughtNow);
        lab.beaker.drawBack(ctx, L.catchBox, catchProps);
        lab.tap.drawStream(ctx, L.tapLay, open, surfaceY);

        lab.graduatedCylinder.draw(ctx, L.cylBox, {
            volume: view.level,
            capacity: model.LIMITS.capacity,
            object: view.object
        });

        // The overflow runs over the lip and down the outside of the glass into the catch beaker
        if (overflowing && state.flow > 0) drawOverflow(ctx, L, open, caughtNow);
        else if (frame && frame.spilling) drawOverflow(ctx, L, 0.6, caughtNow);
        lab.beaker.drawFront(ctx, L.catchBox, catchProps);

        lab.tap.drawTap(ctx, L.tapLay, open);

        // At rest on the bench or the balance
        if (pos === model.POSITIONS.bench || pos === model.POSITIONS.balance) {
            var r = looseObjectRect(L);
            if (pos === model.POSITIONS.bench) {
                lab.shapes.softShadow(ctx, r.x + r.w / 2, L.benchY, r.w * 0.6, Math.min(L.benchTop * 0.8, r.w * 0.15));
            }
            lab.solidObject.draw(ctx, r, { material: state.material });
        }

        // In the hand: being carried (outside the tube), or gliding to its place
        var hand = null;
        if (drag && !drag.inTube) hand = { cx: drag.cx, cy: drag.cy };
        else if (!drag && frame && frame.mode === 'hand') hand = { cx: frame.cx, cy: frame.cy };
        if (drag) drawDropTarget(ctx, L, drag.over);
        if (hand) {
            lab.solidObject.draw(ctx, { x: hand.cx - L.objW / 2, y: hand.cy - L.objH / 2, w: L.objW, h: L.objH },
                { material: state.material });
        }

        // The lens last, so nothing covers it. A dashed ring on the cylinder shows what it magnifies.
        if (state.zoom) {
            ctx.save();
            ctx.strokeStyle = tokens.interface.accent;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.ellipse(lay.cx, surfaceY, lay.tubeW * 0.7, lay.tubeW * 0.32, 0, 0, 2 * Math.PI);
            ctx.stroke();
            ctx.restore();
            lab.meniscusLens.draw(ctx, L.lensBox, { level: view.level, max: LIM.capacity });
        }
    }

    // The overflow: water spills over the left side of the lip and arcs down into the catch
    // beaker beside the cylinder. Its width follows the flow.
    function drawOverflow(ctx, L, open, caught) {
        var lay = L.cylLay;
        var cl = L.catchLay;
        var t = tokens.apparatus;
        var lw = Math.max(1.5, L.tapLay.mouth.w * 0.6 * Math.sqrt(open));
        var x0 = lay.lipLeft + lw / 2;
        var y0 = lay.lipTop + lw / 2;
        var x1 = cl.cx + cl.w * 0.1;                        // lands a little right of the middle
        var y1 = cl.surfaceY(caught, LIM.catchCapacity);
        ctx.save();
        ctx.strokeStyle = t.waterDeep;
        ctx.globalAlpha = 0.85;
        ctx.lineCap = 'round';
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        // Leaves the lip sideways, then falls: the control point sits level with the lip,
        // straight above where the water lands
        ctx.quadraticCurveTo(x1, y0, x1, y1);
        ctx.stroke();
        ctx.restore();
    }

    // ---------- Actions ----------

    var api = null;   // what the shell gave us: canvas, redraw, controls, t
    var ui = {};      // the controls we build
    var overflowing = false;   // water is going over the lip right now (only while the tap runs)

    // ---------- The tap ----------
    // While the tap is open, a loop runs once per screen frame: it works out how long it has been
    // since the last frame (dt), asks the model where that water goes, and redraws.

    var tapRunning = false;
    var tapLast = 0;
    var lastShown = null;   // the rounded level last written into the panel

    function objectInCylinder() {
        return state.position === POS.cylinder || !!(drag && drag.inTube);
    }

    // Pour dt seconds of water. Separate from the loop, so the tests can call it directly.
    // How much the glass holds right to the top. The 100 mark is a little below the rim, so the
    // water keeps rising past it and only spills once it reaches the rim: the overflow starts
    // from the top of the water.
    function brim() {
        return lastLayout ? lastLayout.brim : LIM.capacity;
    }

    function tapStep(dt) {
        var max = model.maxWater(state.volume, objectInCylinder(), brim());
        var r = model.pour(state.startLevel, state.caught, state.flow, dt, max, LIM.catchCapacity);
        var wasOverflowing = overflowing;
        state.startLevel = r.water;
        state.caught = r.caught;
        overflowing = r.overflowing;

        var changed = false;
        if (overflowing && !wasOverflowing) { state.message = 'overflowing'; changed = true; }
        if (!overflowing && wasOverflowing && state.message === 'overflowing') { state.message = null; changed = true; }
        if (r.catchFull && state.flow > 0) {
            state.flow = 0;            // close the tap
            overflowing = false;
            state.message = 'catchFull';
            changed = true;
        }
        // Rewriting the panel every frame would be wasteful: only when a shown number changes
        var shown = Math.round(state.startLevel) + '/' + Math.round(state.caught);
        if (changed || shown !== lastShown) { lastShown = shown; refresh(); }
    }

    function tapTick() {
        if (!tapRunning) return;
        var now = clock();
        var dt = Math.min(0.1, (now - tapLast) / 1000);   // never a big jump (e.g. after the tab was hidden)
        tapLast = now;
        tapStep(dt);
        api.redraw();
        if (state.flow > 0 && window.requestAnimationFrame) window.requestAnimationFrame(tapTick);
        else { tapRunning = false; overflowing = false; api.redraw(); }
    }

    function startTap() {
        if (tapRunning || state.flow <= 0 || !window.requestAnimationFrame) return;
        tapRunning = true;
        tapLast = clock();
        window.requestAnimationFrame(tapTick);
    }

    function setFlow(value) {
        if (locked) return;   // the controls are hidden, but never trust that alone
        state.flow = model.clamp(Math.round(value * 2) / 2, LIM.flow.min, LIM.flow.max);
        if (state.flow === 0) overflowing = false;
        if (state.message === 'catchFull' || state.message === 'overflowing') state.message = null;
        refresh();
        api.redraw();
        startTap();
    }

    // Pour away the water in the cylinder and in the catch beaker. The tap stays as it is.
    function emptyWater() {
        if (locked) return;   // the controls are hidden, but never trust that alone
        finishAnim();
        if (state.startLevel + state.caught > 0.5) window.SKUU_LAB.water.sounds.drain();
        state.startLevel = 0;
        state.caught = 0;
        overflowing = false;
        state.message = null;
        refresh();
        api.redraw();
    }

    function setZoom(on) {
        state.zoom = on;
        refresh();
        api.redraw();
    }

    // With the object in the cylinder, water above the brim runs over into the catch beaker.
    // Returns what model.spill worked out, and says so in the message when any spilled.
    function spillIfOver() {
        if (state.position !== POS.cylinder) return null;
        var r = model.spill(state.startLevel, state.caught, state.volume, brim(), LIM.catchCapacity);
        state.startLevel = r.water;
        state.caught = r.caught;
        if (r.spilled > 0) state.message = 'spilled';
        return r;
    }

    // Called after any change. A bigger object or more water in a full cylinder spills over.
    function afterChange() {
        finishAnim();                                  // a slider moved: snap any animation to its end
        state.message = null;
        spillIfOver();
        refresh();
        api.redraw();
    }

    function setMaterial(id) {
        if (locked) return;   // the controls are hidden, but never trust that alone
        if (id === state.material) return;
        // Switching to Custom starts from the mass the object has now, so nothing jumps
        if (id === 'custom') state.customMass = model.clampCustomMass(Math.round(objectMass()), state.volume);
        state.material = id;
        afterChange();
    }

    function setVolume(value) {
        if (locked) return;   // the controls are hidden, but never trust that alone
        state.volume = model.clamp(Math.round(value), LIM.volume.min, LIM.volume.max);
        if (state.material === 'custom') state.customMass = model.clampCustomMass(state.customMass, state.volume);
        afterChange();
    }

    function setCustomMass(value) {
        if (locked) return;   // the controls are hidden, but never trust that alone
        state.customMass = model.clampCustomMass(value, state.volume);   // too light? raised so it sinks
        afterChange();
    }

    function setStartLevel(value) {
        if (locked) return;   // the controls are hidden, but never trust that alone
        state.startLevel = model.clamp(Math.round(value), LIM.water.min, LIM.water.max);
        afterChange();
    }

    function setShowCalc(on) {
        if (locked) return;   // the controls are hidden, but never trust that alone
        state.showCalc = on;
        refresh();                                    // the scene does not change, so no redraw
    }

    // Move the object. Dropped into a full cylinder, the water it pushes up spills into the beaker.
    function place(position) {
        if (drag) return;                              // ignore the buttons while carrying
        finishAnim();
        if (position === state.position) { refresh(); return; }

        // Animate from where the object is resting now
        var r = api.canvas.getBoundingClientRect();
        var L = sceneLayout(r.width, r.height);
        var rect = objectRectNow(L);
        var from = { cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2 };

        state.position = position;
        state.message = null;
        var spill = spillIfOver();
        refresh();
        startMotion(from, false, spill);
        api.redraw();
    }

    // ---------- Dragging ----------
    // Pointer events cover mouse, touch and pen with one set of handlers.

    var frameQueued = false;
    // While carrying, many move events arrive. Redraw at most once per screen frame.
    function scheduleRedraw() {
        if (frameQueued) return;
        if (!window.requestAnimationFrame) { api.redraw(); return; }
        frameQueued = true;
        window.requestAnimationFrame(function () { frameQueued = false; api.redraw(); });
    }

    // The pointer's position in canvas coordinates, plus the canvas size
    function pointerPoint(e) {
        var r = api.canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
    }

    // Where the object is on screen right now (when it is not being carried)
    function objectRectNow(L) {
        return state.position === POS.cylinder ? L.cylObj : looseObjectRect(L);
    }

    function isOverObject(p, L) {
        var r = objectRectNow(L);
        var pad = 10;                                  // a little extra, so small objects are easy to grab
        return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
    }

    // Which of the three columns the object is over: the bench, the balance or the cylinder
    function targetFor(cx, L) {
        if (cx < L.split.balance) return POS.bench;
        if (cx < L.split.cylinder) return POS.balance;
        return POS.cylinder;
    }

    // ---------- Turning the tap's handle ----------
    // Press on the blue handle and move: the handle points towards the pointer, and how far it
    // has turned sets the flow. The slider does the same for the keyboard.

    var tapDrag = false;
    var HANDLE_PAD = 14;   // extra pixels around the handle, so a finger can catch it

    function isOverHandle(p, L) {
        return !locked && window.SKUU_LAB.tap.handleHit(L.tapLay, state.flow / LIM.flow.max, p.x, p.y, HANDLE_PAD);
    }

    function turnHandle(p, L) {
        setFlow(window.SKUU_LAB.tap.openFromPoint(L.tapLay, p.x, p.y) * LIM.flow.max);
    }

    function onPointerDown(e) {
        if (drag || tapDrag || (e.button !== undefined && e.button !== 0)) return;
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (isOverHandle(p, L)) {
            tapDrag = true;
            if (e.preventDefault) e.preventDefault();
            if (api.canvas.setPointerCapture && e.pointerId !== undefined) api.canvas.setPointerCapture(e.pointerId);
            api.canvas.style.cursor = 'grabbing';
            return;                                    // a press on the handle only grabs it: no jump
        }
        finishAnim();                                  // grabbing it ends any animation, wherever it got to
        if (!isOverObject(p, L)) return;

        var r = objectRectNow(L);
        var cx = r.x + r.w / 2;
        var cy = r.y + r.h / 2;
        // dx and dy remember where inside the object we grabbed it, so it does not jump
        drag = {
            cx: cx, cy: cy, dx: p.x - cx, dy: p.y - cy, from: state.position, over: state.position,
            inTube: state.position === POS.cylinder
        };
        state.message = null;
        if (e.preventDefault) e.preventDefault();
        if (api.canvas.setPointerCapture && e.pointerId !== undefined) api.canvas.setPointerCapture(e.pointerId);
        api.canvas.style.cursor = 'grabbing';
        refresh();
        scheduleRedraw();
    }

    function onPointerMove(e) {
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
        if (tapDrag) { turnHandle(p, L); return; }
        if (!drag) {
            // a hint that it can be picked up (the object) or turned (the handle)
            api.canvas.style.cursor = (isOverObject(p, L) || isOverHandle(p, L)) ? 'grab' : '';
            return;
        }
        // Follow the pointer, but keep the whole object inside the canvas
        var cx = model.clamp(p.x - drag.dx, L.objW / 2, p.w - L.objW / 2);
        // The object may go up past the top edge of the canvas. A tall object has to be lifted that far
        // to clear the cylinder's mouth, and the part above the edge is simply out of view.
        var cy = model.clamp(p.y - drag.dy, -L.objH, p.h - L.objH / 2);

        // Over the tube the object goes inside it: it lines up with the tube, the water reacts to it,
        // and it cannot go below the floor. Once its bottom is below the mouth it cannot leave
        // sideways (the glass is in the way), so you have to lift it out first.
        var lay = L.cylLay;
        var half = (lay.tubeRight - lay.tubeLeft) / 2;
        var inside = Math.abs(cx - lay.cx) <= half;
        if (drag.inTube && cy + L.objH / 2 > lay.tubeTop) inside = true;
        if (inside) {
            cx = lay.cx;
            cy = Math.min(cy, lay.innerBottom - L.objH / 2);
        }
        drag.inTube = inside;
        drag.cx = cx;
        drag.cy = cy;
        drag.over = targetFor(cx, L);
        scheduleRedraw();
    }

    // Drop (or cancel). A cancelled drop puts the object back where it came from.
    function endDrag(cancelled) {
        if (tapDrag) {                                 // letting go of the handle leaves the tap as it is
            tapDrag = false;
            api.canvas.style.cursor = '';
            return;
        }
        if (!drag) return;
        var target = cancelled ? drag.from : drag.over;
        state.message = null;
        // Remember where the object is, so the animation carries on from there
        var from = { cx: drag.cx, cy: drag.cy };
        var fromInTube = drag.inTube;
        state.position = target;
        drag = null;
        api.canvas.style.cursor = '';
        var spill = spillIfOver();
        refresh();
        startMotion(from, fromInTube && target === POS.cylinder, spill);
        api.redraw();
    }

    function bindDragging(canvas) {
        canvas.addEventListener('pointerdown', onPointerDown);
        canvas.addEventListener('pointermove', onPointerMove);
        canvas.addEventListener('pointerup', function () { endDrag(false); });
        canvas.addEventListener('pointercancel', function () { endDrag(true); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') endDrag(true);       // Escape drops the object back where it was
        });
    }

    // ---------- Controls ----------

    function el(tag, className) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        return node;
    }

    // A labelled slider: the label shows the name on the left and the value on the right
    function buildSlider(container, id, limits, onInput) {
        var group = el('div', 'group');
        var label = el('label', 'slider-label');
        label.setAttribute('for', id);
        var name = el('span', 'name');
        var val = el('span', 'val');
        label.appendChild(name);
        label.appendChild(val);

        var input = el('input', 'slider');
        input.setAttribute('type', 'range');
        input.setAttribute('id', id);
        input.setAttribute('min', limits.min);
        input.setAttribute('max', limits.max);
        input.setAttribute('step', limits.step || 1);
        input.addEventListener('input', function () { onInput(Number(input.value)); });

        group.appendChild(label);
        group.appendChild(input);
        container.appendChild(group);
        return { group: group, input: input, name: name, val: val };
    }

    function buildButtonGroup(container, ids, attr, onClick) {
        var group = el('div', 'group');
        var title = el('h3', 'group-title');
        var row = el('div', 'btn-row');
        row.setAttribute('role', 'group');
        var buttons = {};
        ids.forEach(function (id) {
            var button = el('button', 'btn');
            button.setAttribute('type', 'button');
            button.setAttribute(attr, id);
            button.addEventListener('click', function () { onClick(id); });
            buttons[id] = button;
            row.appendChild(button);
        });
        group.appendChild(title);
        group.appendChild(row);
        container.appendChild(group);
        return { group: group, title: title, row: row, buttons: buttons };
    }

    function buildControls(container) {
        ui.material = buildButtonGroup(container, MATERIAL_IDS, 'data-material', setMaterial);
        ui.volume = buildSlider(container, 'ctl-volume', LIM.volume, setVolume);
        ui.mass = buildSlider(container, 'ctl-mass', LIM.customMass, setCustomMass);
        ui.start = buildSlider(container, 'ctl-start', LIM.water, setStartLevel);

        // The tap: a flow-rate slider, and a button that pours all the water away
        ui.flow = buildSlider(container, 'ctl-flow', LIM.flow, setFlow);
        ui.empty = el('button', 'btn');
        ui.empty.setAttribute('type', 'button');
        ui.empty.setAttribute('id', 'ctl-empty');
        ui.empty.addEventListener('click', emptyWater);
        ui.flow.group.appendChild(ui.empty);

        ui.position = buildButtonGroup(container, [POS.bench, POS.balance, POS.cylinder], 'data-pos', place);
        ui.hint = el('p', 'hint');
        container.appendChild(ui.hint);

        // Show calculation: a checkbox, and the box it reveals
        ui.lockedNote = el('p', 'hint');
        container.appendChild(ui.lockedNote);

        var check = el('label', 'check');
        ui.calcCheck = check;
        ui.calcInput = el('input');
        ui.calcInput.setAttribute('type', 'checkbox');
        ui.calcInput.setAttribute('id', 'ctl-calc');
        ui.calcInput.addEventListener('change', function () { setShowCalc(ui.calcInput.checked); });
        ui.calcText = el('span');
        check.appendChild(ui.calcInput);
        check.appendChild(ui.calcText);
        container.appendChild(check);

        // Zoom on the water level: shows the meniscus lens. Allowed in locked mode too:
        // it only helps the learner read what is already there.
        var zoom = el('label', 'check');
        ui.zoomCheck = zoom;
        ui.zoomInput = el('input');
        ui.zoomInput.setAttribute('type', 'checkbox');
        ui.zoomInput.setAttribute('id', 'ctl-zoom');
        ui.zoomInput.addEventListener('change', function () { setZoom(ui.zoomInput.checked); });
        ui.zoomText = el('span');
        zoom.appendChild(ui.zoomInput);
        zoom.appendChild(ui.zoomText);
        container.appendChild(zoom);

        ui.calcBox = el('div', 'calc');
        ui.calcLines = [el('p'), el('p'), el('p')];
        ui.calcLines.forEach(function (line) { ui.calcBox.appendChild(line); });
        container.appendChild(ui.calcBox);

        // A polite live region: screen readers announce a refusal without interrupting
        ui.message = el('p', 'message');
        ui.message.setAttribute('role', 'status');
        ui.message.setAttribute('aria-live', 'polite');
        container.appendChild(ui.message);

        // A second live region, hidden from the eye, for the readings after a move.
        // Kept apart from ui.message so a reading never wipes out a refusal (or the reverse).
        ui.announce = el('p', 'sr-only');
        ui.announce.setAttribute('role', 'status');
        ui.announce.setAttribute('aria-live', 'polite');
        container.appendChild(ui.announce);
    }

    // Put a value and its words on a slider
    function showSlider(slider, nameKey, tipKey, value, unit, t, decimals) {
        var text = fmt(value, decimals || 0) + ' ' + unit;
        slider.name.textContent = t(nameKey);
        slider.val.textContent = text;
        slider.input.value = value;
        slider.input.title = t(tipKey);
        slider.input.setAttribute('aria-valuetext', text);
    }

    // The scene in words, for screen readers: only what a sighted learner can SEE.
    // The balance display and the water level on the scale, rounded as they are shown.
    // Never the object's volume or mass: in locked mode those are what the learner must find.
    function describeScene(t) {
        var where = 'where' + state.position.charAt(0).toUpperCase() + state.position.slice(1);
        var reading = model.balanceReading(state.position, objectMass());
        var text = t(where) + ' ' + t('readings')
            .replace('{mass}', fmt(Math.round(reading), 0))
            .replace('{level}', fmt(Math.round(waterLevel()), 0));
        if (state.caught >= 0.5) text += ' ' + t('caughtReading').replace('{v}', fmt(Math.round(state.caught), 0));
        return text;
    }
    var announcedPosition = null;   // the position we last told the screen reader about

    // Rewrite every label, tooltip and state from the current language and state
    function refresh() {
        if (!api || !ui.message) return;
        var t = api.t;
        var materials = window.SKUU_LAB.solidObject.materials;
        var mass = objectMass();

        // Material buttons
        ui.material.title.textContent = t('material');
        ui.material.row.setAttribute('aria-label', t('material'));
        MATERIAL_IDS.forEach(function (id) {
            var button = ui.material.buttons[id];
            var name = materials[id].name[lang];
            var tip = t('materialTip').replace('{name}', name);
            button.textContent = name;
            button.title = tip;
            button.setAttribute('aria-label', tip);
            button.setAttribute('aria-pressed', String(state.material === id));
        });

        // Sliders. The mass slider only works for Custom. For the others it shows the result.
        showSlider(ui.volume, 'volume', 'volumeTip', state.volume, 'cm³', t);
        showSlider(ui.mass, 'mass', 'massTip', Math.round(mass), 'g', t);
        ui.mass.input.disabled = state.material !== 'custom';
        showSlider(ui.start, 'startLevel', 'startLevelTip', state.startLevel, 'cm³', t);
        showSlider(ui.flow, 'flow', 'flowTip', state.flow, 'cm³/s', t, 1);
        ui.empty.textContent = t('emptyWater');
        ui.empty.title = t('emptyTip');
        ui.empty.setAttribute('aria-label', t('emptyTip'));

        // Position buttons
        ui.position.title.textContent = t('position');
        ui.position.row.setAttribute('aria-label', t('position'));
        Object.keys(ui.position.buttons).forEach(function (pos) {
            var button = ui.position.buttons[pos];
            var key = 'pos' + pos.charAt(0).toUpperCase() + pos.slice(1);
            button.textContent = t(key);
            button.title = t(key + 'Tip');
            button.setAttribute('aria-label', t(key + 'Tip'));
            button.setAttribute('aria-pressed', String(state.position === pos));
        });

        ui.hint.textContent = t('dragHint');

        // Locked mode: hide what the learner may not change, and say why
        ui.material.group.hidden = locked;
        ui.volume.group.hidden = locked;
        ui.mass.group.hidden = locked;
        ui.start.group.hidden = locked;
        ui.flow.group.hidden = locked;          // the experiment chose the water too
        ui.calcCheck.hidden = locked;
        ui.lockedNote.hidden = !locked;
        ui.lockedNote.textContent = t('lockedNote');

        // Show calculation. The mass is shown to 1 decimal so the sum below adds up exactly.
        ui.zoomText.textContent = t('zoom');
        ui.zoomInput.title = t('zoomTip');
        ui.zoomInput.setAttribute('aria-label', t('zoom'));
        ui.zoomInput.checked = state.zoom;

        ui.calcText.textContent = t('showCalc');
        ui.calcInput.title = t('showCalcTip');
        ui.calcInput.setAttribute('aria-label', t('showCalc'));
        ui.calcInput.checked = state.showCalc;
        ui.calcBox.hidden = !state.showCalc || locked;
        if (state.showCalc) {
            var v = state.volume;
            var volumeText = fmt(v, 0) + ' cm³';
            if (state.position === POS.cylinder) {
                // The two readings, rounded the way the scale shows them, and their difference
                var before = Math.round(state.startLevel);
                var after = Math.round(waterLevel());
                volumeText = objectCovered()
                    ? fmt(after, 0) + ' − ' + fmt(before, 0) + ' = ' + fmt(after - before, 0) + ' cm³'
                    : fmt(v, 0) + ' cm³. ' + t('notCovered');
            }
            ui.calcLines[0].textContent = 'm = ' + fmt(mass, 1) + ' g';
            ui.calcLines[1].textContent = 'V = ' + volumeText;
            ui.calcLines[2].textContent = 'ρ = m ÷ V = ' + fmt(mass, 1) + ' ÷ ' + fmt(v, 0) + ' = ' +
                fmt(model.densityOf(mass, v), 2) + ' g/cm³';
        }

        ui.message.textContent = state.message ? t(state.message) : '';

        // The canvas is a picture, so a screen reader only gets its label. Keep the label
        // up to date with the readings, and announce them when the object moves.
        var scene = describeScene(t);
        api.canvas.setAttribute('aria-label', t('canvasLabel') + '. ' + scene);
        if (announcedPosition !== null && announcedPosition !== state.position) {
            ui.announce.textContent = scene;
        }
        announcedPosition = state.position;
    }

    // ---------- What the shell calls ----------

    return {
        strings: STRINGS,
        init: function (shellApi) {
            api = shellApi;

            // Parameters from the app or the URL. The model checks every value.
            var p = model.normaliseParams(api.params, MATERIAL_IDS, DEFAULTS);
            p.warnings.forEach(function (w) { console.warn('Density parameters: ' + w); });
            startState.material = p.material;
            startState.volume = p.volume;
            startState.startLevel = p.startLevel;
            startState.customMass = p.customMass;
            locked = p.locked;
            state = copyOf(startState);

            buildControls(api.controls);
            bindDragging(api.canvas);
            refresh();
        },
        onLang: function (newLang) {
            lang = newLang;
            refresh();
        },
        draw: draw,
        reset: function () {
            state = copyOf(startState);   // the assigned object, if there is one (and the tap closed)
            drag = null;
            anim = null;
            tapDrag = false;
            overflowing = false;          // the tap loop sees flow 0 and stops by itself
            if (api) api.canvas.style.cursor = '';
            refresh();
        },
        // Read-only helpers for the automatic tests. The sim itself never uses them.
        _debug: {
            getState: function () { return copyOf(state); },
            isLocked: function () { return locked; },
            isDragging: function () { return drag !== null; },
            isAnimating: function () { return activeAnim() !== null; },
            view: function (w, h) {
                var L = sceneLayout(w, h);
                lastLayout = L;
                var a = activeAnim();
                var v = cylinderView(L, a ? animFrame(a, L) : null);
                return { level: v.level, lift: v.object ? v.object.lift : null };
            },
            objectRect: function (w, h) { return objectRectNow(sceneLayout(w, h)); },
            // Run the tap for a given time at once, without waiting for screen frames
            pour: function (seconds) {
                for (var i = 0; i < Math.round(seconds * 60); i++) tapStep(1 / 60);
                api.redraw();
            },
            level: function () { return waterLevel(); },
            isOverflowing: function () { return overflowing; },
            brim: function () { return brim(); },
            handle: function (w, h) {
                var L = sceneLayout(w, h);
                var tap = window.SKUU_LAB.tap;
                return { pivot: tap.pivotOnScreen(L.tapLay), len: L.tapLay.handle.len, mirror: L.tapLay.mirror };
            },
            layout: function (w, h) { return sceneLayout(w, h); }
        }
    };
})();