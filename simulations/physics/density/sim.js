/*
 * DENSITY SIM
 *
 * The state, the scene, the full control panel, dragging the object (mouse, touch and pen,
 * with the buttons as the keyboard alternative), and the animations: the fall into the
 * cylinder with the water rising as the object goes under, and the glides onto the bench
 * and the balance.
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
        startLevel: model.LIMITS.startLevel.default, // water level before the object goes in, cm3
        position: model.POSITIONS.bench,             // bench, balance or cylinder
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

    // The level the cylinder shows when everything is at rest
    function waterLevel() {
        return state.position === model.POSITIONS.cylinder
            ? model.levelAfter(state.startLevel, state.volume)
            : state.startLevel;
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

    // How far the water has risen when the object's bottom edge is at height yb.
    // Think of the object as a block with width w and height h in a tube of width W. Once its
    // bottom is under the surface, the water rises by (width / W) x (the part that is under).
    // The part under is measured from the surface AFTER it has risen, so we solve for both
    // together: depth = (yb - surface) / (1 - k), with k = w / W. When the whole object is
    // under, the rise is exactly the object's volume, so the end of the fall matches the scale.
    function levelForBottom(L, yb) {
        var lay = L.cylLay;
        var capacity = model.LIMITS.capacity;
        var pxPerUnit = (lay.y0 - lay.y100) / capacity;
        var k = L.objW / (lay.innerRight - lay.innerLeft);
        var surface = window.SKUU_LAB.graduatedCylinder.yForVolume(lay, state.startLevel, capacity);
        var depth = Math.min(L.objH, Math.max(0, (yb - surface) / (1 - k)));
        return state.startLevel + (k * depth) / pxPerUnit;
    }

    // The centre of the object's resting place on the bench or the balance
    function restCentre(L) {
        var r = looseObjectRect(L);
        return { cx: r.x + r.w / 2, cy: r.y + r.h / 2 };
    }

    // Work out the whole fall in small steps, once, when it starts. Doing it step by step lets us
    // include things that have no simple formula: the object slowing down in the water, and the
    // water lagging a little behind it. Each frame then just looks up the right moment.
    function simulateFall(L, startYb) {
        var lay = L.cylLay;
        var surface = window.SKUU_LAB.graduatedCylinder.yForVolume(lay, state.startLevel, model.LIMITS.capacity);
        var yb = startYb;                                  // the object's bottom edge
        var v = 0;                                         // speed, pixels per second, downwards
        var level = levelForBottom(L, yb);
        var samples = [];
        var landedAt = null;                               // the step on which it reached the floor

        for (var i = 0; i < 600; i++) {
            samples.push({ yb: yb, level: level });
            var drag = yb >= surface ? WATER_DRAG * v : 0;   // only the part in the water slows it
            v += (G - drag) * STEP;
            yb += v * STEP;
            if (yb >= lay.innerBottom) {
                yb = lay.innerBottom;
                v = 0;
                if (landedAt === null) landedAt = i + 1;
            }
            var target = levelForBottom(L, yb);
            level += (target - level) * Math.min(1, STEP / WATER_LAG);   // flow up (or down) towards the target
            if (landedAt !== null && Math.abs(target - level) < 0.02) break;
        }
        return { samples: samples, landedMs: (landedAt === null ? samples.length : landedAt) * STEP * 1000 };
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
        return { mode: 'tube', yb: s0.yb + (s1.yb - s0.yb) * f, level: s0.level + (s1.level - s0.level) * f + ripple };
    }

    // Start moving the object to state.position, from where it is now
    function startMotion(from, fromInTube) {
        anim = null;
        if (reducedMotion() || !api) return;                  // no animation: it simply is where it is
        var r = api.canvas.getBoundingClientRect();
        var L = sceneLayout(r.width, r.height);
        var t0 = clock();

        if (state.position === POS.cylinder) {
            var lay = L.cylLay;
            var hoverCy = hoverCentreY(L, from, fromInTube);
            var glide = fromInTube ? 0 : HOVER_MS;
            var fall = simulateFall(L, hoverCy + L.objH / 2);
            anim = {
                kind: 'fall', t0: t0, from: from, fromInTube: fromInTube, glide: glide,
                samples: fall.samples, landedMs: fall.landedMs,
                duration: glide + fall.landedMs + SETTLE_MS
            };
        } else {
            anim = { kind: 'glide', t0: t0, from: from, duration: GLIDE_MS };
        }
        animationLoop();
    }

    // Redraw every screen frame until the animation is over
    function animationLoop() {
        if (!window.requestAnimationFrame) { api.redraw(); return; }
        window.requestAnimationFrame(function () {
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
            startLevel: 'Starting water level',
            startLevelTip: 'Change how much water is in the cylinder before the object goes in',
            position: 'Object position',
            posBench: 'Bench',
            posBalance: 'Balance',
            posCylinder: 'Cylinder',
            posBenchTip: 'Put the object on the bench',
            posBalanceTip: 'Put the object on the balance to read its mass',
            posCylinderTip: 'Drop the object into the cylinder',
            dragHint: 'Drag the object onto the balance or into the cylinder, or use the buttons.',
            showCalc: 'Show calculation',
            showCalcTip: 'Show or hide the calculation of mass, volume and density',
            overflow: 'The water would overflow the cylinder (above 100 cm³). Lower the volume or the starting level.',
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
            startLevel: 'Niveau d’eau initial',
            startLevelTip: 'Modifier la quantité d’eau dans l’éprouvette avant d’y plonger l’objet',
            position: 'Position de l’objet',
            posBench: 'Paillasse',
            posBalance: 'Balance',
            posCylinder: 'Éprouvette',
            posBenchTip: 'Poser l’objet sur la paillasse',
            posBalanceTip: 'Poser l’objet sur la balance pour lire sa masse',
            posCylinderTip: 'Plonger l’objet dans l’éprouvette',
            dragHint: 'Faites glisser l’objet sur la balance ou dans l’éprouvette, ou utilisez les boutons.',
            showCalc: 'Afficher le calcul',
            showCalcTip: 'Afficher ou masquer le calcul de la masse, du volume et de la masse volumique',
            overflow: 'L’eau déborderait de l’éprouvette (plus de 100 cm³). Diminuez le volume ou le niveau initial.',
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

        var spot = { x: w * 0.04, w: w * 0.21 };           // where the object rests on the bench
        var balBox = { x: w * 0.27, y: 0, w: w * 0.33, h: 0 };
        balBox.h = Math.min(avail, balBox.w * 0.8);
        var cylBox = { x: w * 0.62, y: 0, w: w * 0.35, h: avail };

        // Slide each box up or down until its feet are on the bench line
        cylBox.y = benchY - lab.graduatedCylinder.layout(cylBox).baseBottom;
        balBox.y = benchY - lab.massBalance.layout(balBox).shadow.y;

        var bal = lab.massBalance.layout(balBox);
        // ONE size for the object everywhere. The cylinder works it out (so it matches the water
        // rise exactly), and the object keeps that size on the bench, on the balance and in the water.
        var cylLay = lab.graduatedCylinder.layout(cylBox);
        var size = lab.graduatedCylinder.objectBox(cylLay, model.LIMITS.capacity, { volume: state.volume });

        return {
            benchY: benchY, benchTop: benchTop, spot: spot, balBox: balBox, cylBox: cylBox, bal: bal, cylLay: cylLay,
            objW: size.w, objH: size.h,
            cylObj: size,                                                // the object's box when it is in the water
            split: { balance: w * 0.26, cylinder: w * 0.61 }             // where the three drop columns start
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
        } else if (target === model.POSITIONS.cylinder &&
            !model.wouldOverflow(state.startLevel, state.volume, model.LIMITS.capacity)) {
            // (no outline when the drop would be refused, which tells the learner it won't work)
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
            return drag.inTube ? inTube(yb, levelForBottom(L, yb)) : { level: state.startLevel };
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
        lab.graduatedCylinder.draw(ctx, L.cylBox, {
            volume: view.level,
            capacity: model.LIMITS.capacity,
            object: view.object
        });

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
    }

    // ---------- Actions ----------

    var api = null;   // what the shell gave us: canvas, redraw, controls, t
    var ui = {};      // the controls we build

    // Called after any change. An object in the cylinder that would now overflow goes
    // back to the bench, with a message.
    function afterChange() {
        finishAnim();                                  // a slider moved: snap any animation to its end
        if (state.position === POS.cylinder && model.wouldOverflow(state.startLevel, state.volume, LIM.capacity)) {
            state.position = POS.bench;
            state.message = 'overflow';
        } else {
            state.message = null;
        }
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
        state.startLevel = model.clamp(Math.round(value), LIM.startLevel.min, LIM.startLevel.max);
        afterChange();
    }

    function setShowCalc(on) {
        if (locked) return;   // the controls are hidden, but never trust that alone
        state.showCalc = on;
        refresh();                                    // the scene does not change, so no redraw
    }

    // Move the object. A drop that would overflow is refused with a message.
    function place(position) {
        if (drag) return;                              // ignore the buttons while carrying
        finishAnim();
        if (position === POS.cylinder && model.wouldOverflow(state.startLevel, state.volume, LIM.capacity)) {
            state.message = 'overflow';
            refresh();
            return;
        }
        if (position === state.position) { refresh(); return; }

        // Animate from where the object is resting now
        var r = api.canvas.getBoundingClientRect();
        var L = sceneLayout(r.width, r.height);
        var rect = objectRectNow(L);
        var from = { cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2 };

        state.position = position;
        state.message = null;
        refresh();
        startMotion(from, false);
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

    function onPointerDown(e) {
        if (drag || (e.button !== undefined && e.button !== 0)) return;
        finishAnim();                                  // grabbing it ends any animation, wherever it got to
        var p = pointerPoint(e);
        var L = sceneLayout(p.w, p.h);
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
        if (!drag) {
            api.canvas.style.cursor = isOverObject(p, L) ? 'grab' : '';   // a hint that it can be picked up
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

    // Drop (or cancel). A cancelled or refused drop puts the object back where it came from.
    function endDrag(cancelled) {
        if (!drag) return;
        var target = cancelled ? drag.from : drag.over;
        if (target === POS.cylinder && model.wouldOverflow(state.startLevel, state.volume, LIM.capacity)) {
            target = drag.from;
            state.message = 'overflow';
        } else {
            state.message = null;
        }
        // Remember where the object is, so the animation carries on from there
        var from = { cx: drag.cx, cy: drag.cy };
        var fromInTube = drag.inTube;
        state.position = target;
        drag = null;
        api.canvas.style.cursor = '';
        refresh();
        startMotion(from, fromInTube && target === POS.cylinder);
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
        ui.start = buildSlider(container, 'ctl-start', LIM.startLevel, setStartLevel);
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
    function showSlider(slider, nameKey, tipKey, value, unit, t) {
        var text = fmt(value, 0) + ' ' + unit;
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
        return t(where) + ' ' + t('readings')
            .replace('{mass}', fmt(Math.round(reading), 0))
            .replace('{level}', fmt(Math.round(waterLevel()), 0));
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
        ui.calcCheck.hidden = locked;
        ui.lockedNote.hidden = !locked;
        ui.lockedNote.textContent = t('lockedNote');

        // Show calculation. The mass is shown to 1 decimal so the sum below adds up exactly.
        ui.calcText.textContent = t('showCalc');
        ui.calcInput.title = t('showCalcTip');
        ui.calcInput.setAttribute('aria-label', t('showCalc'));
        ui.calcInput.checked = state.showCalc;
        ui.calcBox.hidden = !state.showCalc || locked;
        if (state.showCalc) {
            var v = state.volume;
            var volumeText = state.position === POS.cylinder
                ? fmt(model.levelAfter(state.startLevel, v), 0) + ' − ' + fmt(state.startLevel, 0) + ' = ' + fmt(v, 0)
                : fmt(v, 0);
            ui.calcLines[0].textContent = 'm = ' + fmt(mass, 1) + ' g';
            ui.calcLines[1].textContent = 'V = ' + volumeText + ' cm³';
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
            state = copyOf(startState);   // the assigned object, if there is one
            drag = null;
            anim = null;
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
            objectRect: function (w, h) { return objectRectNow(sceneLayout(w, h)); }
        }
    };
})();