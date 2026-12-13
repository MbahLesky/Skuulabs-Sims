// DRAWING: the bench and everything on it, once per frame.
// Part of the Rates of reaction sim (see parts/state.js). The equipment draws itself
// (lab-components); this part only says where, and in what state.

var STREAM = tokens.apparatus.water;

function drawBench(ctx, L) {
    var t = tokens.apparatus;
    ctx.save();
    ctx.fillStyle = t.benchTop;
    ctx.fillRect(0, L.benchY, L.w, L.benchTop);
    ctx.fillStyle = t.benchFront;
    ctx.fillRect(0, L.benchY + L.benchTop, L.w, L.h - L.benchY - L.benchTop);
    ctx.strokeStyle = t.glassOutline;
    ctx.lineWidth = parseFloat(t.outlineWidth);
    ctx.beginPath();
    ctx.moveTo(0, L.benchY);
    ctx.lineTo(L.w, L.benchY);
    ctx.stroke();
    // On a narrow bench, the shelf behind, for the bottles and the cylinders
    if (!L.wide) {
        var x1 = L.slots.B.x + L.slots.B.w + 6;
        ctx.fillStyle = t.rackWood;
        ctx.fillRect(0, L.shelfY, x1, Math.max(5, L.h * 0.015));
        ctx.fillStyle = t.rackWoodSide;
        ctx.fillRect(0, L.shelfY + Math.max(5, L.h * 0.015), x1, 3);
    }
    ctx.restore();
}

function drawStream(ctx, x0, y0, x1, y1, width, colour) {
    ctx.save();
    ctx.strokeStyle = colour || STREAM;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y0, x1, y1);
    ctx.stroke();
    ctx.restore();
}

// The liquid in the flask: its volume, and how cloudy it is
function flaskProps() {
    var f = state.flask;
    return { volume: f.fa1 + f.fa2, capacity: FLASK_SIZE, cloud: state.reaction ? model.cloudiness(progress()) : 0 };
}

function drawFlask(ctx, L, box) {
    var lab = window.SKUU_LAB;
    lab.conicalFlask.draw(ctx, box, flaskProps());
    lab.thermometer.draw(ctx, thermoBox(L, box), { temp: state.flask.temp });
}

function drawCylinder(ctx, L, id, box) {
    window.SKUU_LAB.graduatedCylinder.draw(ctx, box, { volume: state.cyl[id], capacity: id === 'A' ? LIM.cylA : LIM.cylB });
}
// Where a cylinder's mouth is, in its box
function cylMouth(box) {
    var lay = window.SKUU_LAB.graduatedCylinder.layout(box);
    return { x: lay.cx, y: lay.tubeTop, w: lay.tubeW };
}

function drawBottle(ctx, item, box) {
    window.SKUU_LAB.reagentBottle.draw(ctx, box, { label: item === 'fa1' ? 'FA 1' : 'FA 2', fill: 0.7 });
}

// Draw something rotated by angle about the bottom-left (tipping right) of its box
function tipped(ctx, box, angle, drawIt) {
    ctx.save();
    ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
    ctx.rotate(angle);
    drawIt({ x: -box.w / 2, y: -box.h / 2, w: box.w, h: box.h });
    ctx.restore();
}
// Where the top-middle of a box rotated by angle about its centre ends up
function rotatedTop(box, angle) {
    var hh = box.h / 2;
    return { x: box.x + box.w / 2 + Math.sin(angle) * hh, y: box.y + box.h / 2 - Math.cos(angle) * hh };
}
// A box of size like b, placed so that, rotated by angle, its top-middle is at point m
function boxPouringAt(b, angle, m) {
    var hh = b.h / 2;
    var cx = m.x - Math.sin(angle) * hh, cy = m.y + Math.cos(angle) * hh;
    return { x: cx - b.w / 2, y: cy - b.h / 2, w: b.w, h: b.h };
}

// Where a pour lands: the flask's mouth, the waste beaker's or a cylinder's
function targetMouth(L, id) {
    if (id === 'flask') {
        var fl = window.SKUU_LAB.conicalFlask.layout(flaskBox(L), FLASK_SIZE);
        return { x: fl.cx - fl.neckW * 0.15, y: fl.top, surf: fl.surfaceY(flaskProps().volume) };
    }
    if (id === 'waste') return { x: L.wasteBox.x + L.wasteBox.w / 2, y: L.wasteBox.y, surf: L.wasteBox.y + L.wasteBox.h * 0.7 };
    var m = cylMouth(L.cylBox[id]);
    var lay = window.SKUU_LAB.graduatedCylinder.layout(L.cylBox[id]);
    var cap = id === 'A' ? LIM.cylA : LIM.cylB;
    return { x: m.x, y: m.y, surf: window.SKUU_LAB.graduatedCylinder.yForVolume(lay, state.cyl[id], cap) };
}

var POUR_TILT = 1.95;      // rad: a bottle or a cylinder tipped right over to pour
var HOVER_TILT = 0.45;     // rad: a cylinder held over a target, ready to pour

// Things pour from the left, tipping right; near the left edge of the bench there is no room,
// so they pour from the right, tipping left (1 or -1)
function pourSide(L, m, len) { return m.x - len * 0.95 < 4 ? -1 : 1; }

// Whatever the learner is carrying: under the pointer, or snapped over its target
function drawCarried(ctx, L) {
    if (!carry) return;
    var c = carry, home = homeBox(L, c.item);
    var free = { x: c.x - c.gx - home.w / 2, y: c.y - c.gy - home.h, w: home.w, h: home.h };
    var item = c.item;
    if (item === 'fa1' || item === 'fa2') {
        if (c.pouring) {
            var m = targetMouth(L, c.pouring), sb = pourSide(L, m, home.h), ab = POUR_TILT * sb;
            var b = boxPouringAt(home, ab, { x: m.x - home.w * 0.05 * sb, y: m.y - home.h * 0.32 });
            tipped(ctx, b, ab, function (bb) { drawBottle(ctx, item, bb); });
            var mo = rotatedTop(b, ab);
            drawStream(ctx, mo.x, mo.y, m.x, m.surf, Math.max(2, home.w * 0.08));
        } else tipped(ctx, free, 0.15, function (bb) { drawBottle(ctx, item, bb); });
    } else if (item === 'A' || item === 'B') {
        if (c.over) {
            // Held up over the target, its spout over the mouth: let go to pour
            var tm = targetMouth(L, c.over), tube = cylMouth(home);
            var hb = { x: tm.x - (tube.x - home.x), y: Math.max(2, tm.y - 8 - home.h), w: home.w, h: home.h };
            tipped(ctx, hb, HOVER_TILT * pourSide(L, tm, home.h) * 0.4, function (bb) { drawCylinder(ctx, L, item, bb); });
        } else drawCylinder(ctx, L, item, free);
    } else if (item === 'flask') {
        var fb = { x: free.x, y: free.y + free.h - L.flaskH, w: L.flaskW, h: L.flaskH };
        if (c.over === 'bath' || c.over === 'cross') {
            var to = L.flaskAt[c.over];
            fb = { x: to.x, y: to.y - 10, w: to.w, h: to.h };
            drawFlask(ctx, L, fb);
        } else if (c.over === 'waste') {
            var wm = targetMouth(L, 'waste');
            var wb = { x: wm.x - fb.w / 2, y: Math.max(2, wm.y - 8 - fb.h), w: fb.w, h: fb.h };
            tipped(ctx, wb, HOVER_TILT * pourSide(L, wm, fb.h) * 0.4, function (bb) { window.SKUU_LAB.conicalFlask.draw(ctx, bb, flaskProps()); });
        } else drawFlask(ctx, L, fb);
    }
}

// A cylinder (or the flask) tipping its contents out, for a moment, after a drop
function drawTip(ctx, L, now) {
    if (!tipAnim || now >= tipAnim.until) return;
    var a = tipAnim, m = targetMouth(L, a.target);
    var home = a.item === 'flask' ? { x: 0, y: 0, w: L.flaskW, h: L.flaskH } : L.cylBox[a.item];
    var side = pourSide(L, m, home.h), angle = POUR_TILT * side;
    var b = boxPouringAt(home, angle, { x: m.x - home.w * 0.05 * side, y: m.y - home.h * 0.3 });
    tipped(ctx, b, angle, function (bb) {
        if (a.item === 'flask') window.SKUU_LAB.conicalFlask.draw(ctx, bb, { volume: 0, capacity: FLASK_SIZE });
        else window.SKUU_LAB.graduatedCylinder.draw(ctx, bb, { volume: 0, capacity: a.item === 'A' ? LIM.cylA : LIM.cylB });
    });
    var mo = rotatedTop(b, angle);
    drawStream(ctx, mo.x, mo.y, m.x, m.surf, Math.max(2, home.w * 0.06));
}

// The drop columns while something is carried: faint, and the one under the hand stronger
function drawZones(ctx, L) {
    if (!carry || !carry.moved) return;
    var ui = tokens.interface;
    dropZones(L, carry.item).forEach(function (z) {
        var on = carry.over === z.id;
        ctx.save();
        ctx.strokeStyle = ui.accent;
        ctx.fillStyle = ui.accent;
        ctx.globalAlpha = on ? 0.12 : 0.05;
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, z.x0 + 2, z.y0 + 2, z.x1 - z.x0 - 4, z.y1 - z.y0 - 4, 10);
        ctx.fill();
        ctx.globalAlpha = on ? 0.8 : 0.35;
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = on ? 2 : 1.5;
        ctx.stroke();
        ctx.restore();
    });
}

// A faint dashed line from a round view to what it shows
function leader(ctx, c, to) {
    ctx.save();
    ctx.strokeStyle = tokens.interface.textMuted;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    var a = Math.atan2(to.y - c.cy, to.x - c.cx);
    ctx.beginPath();
    ctx.moveTo(c.cx + Math.cos(a) * c.r, c.cy + Math.sin(a) * c.r);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
}

// The magnifier: the cylinder being worked on (its meniscus), or the thermometer's scale.
// It helps to read; it never reads for the learner (no line at the level).
function drawLens(ctx, L) {
    var lab = window.SKUU_LAB, c = L.lens, box = circleBox(c);
    if (state.focus === 'A' || state.focus === 'B') {
        var A = state.focus === 'A';
        lab.meniscusLens.draw(ctx, box, {
            level: state.cyl[state.focus], span: A ? 4 : 1, max: A ? LIM.cylA : LIM.cylB,
            step: A ? 1 : 0.2, every: A ? 5 : 1, guide: false
        });
        var cb = L.cylBox[state.focus], m = cylMouth(cb);
        var lay = lab.graduatedCylinder.layout(cb);
        leader(ctx, c, { x: m.x, y: lab.graduatedCylinder.yForVolume(lay, state.cyl[state.focus], A ? LIM.cylA : LIM.cylB) });
    } else {
        lab.thermometer.draw(ctx, box, { temp: state.flask.temp, zoom: true, span: 4 });
        if (!(carry && carry.item === 'flask')) {
            var tb = thermoBox(L, flaskBox(L));
            var tl = lab.thermometer.layout(tb);
            leader(ctx, c, { x: tb.x + tb.w / 2, y: tl.yAt(state.flask.temp) });
        }
    }
}

// The view down through the flask onto the cross, as the learner looks from above
function drawTopView(ctx, L) {
    var c = L.topView;
    var onCross = state.flask.at === 'cross' && !(carry && carry.item === 'flask');
    var cover = onCross && state.reaction ? 1 - model.crossContrast(progress()) : 0;
    window.SKUU_LAB.crossPaper.draw(ctx, circleBox(c), { view: 'top', rim: onCross, cover: cover });
    if (onCross) {
        var fb = L.flaskAt.cross;
        leader(ctx, c, { x: fb.x + fb.w / 2, y: fb.y - L.flaskH * 0.05 });
    }
}

function draw(ctx, w, h) {
    var lab = window.SKUU_LAB;
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();
    var held = carry ? carry.item : null;
    var tipping = tipAnim && now < tipAnim.until ? tipAnim.item : null;

    drawBench(ctx, L);
    lab.crossPaper.draw(ctx, L.crossBox, { view: 'side' });
    lab.beaker.draw(ctx, L.wasteBox, { volume: state.wasteVolume || 0, capacity: WASTE_SIZE });
    drawWasteLabel(ctx, L);
    var display = state.bath ? state.bath + '°C' : '--';
    lab.waterBath.draw(ctx, L.bathBox, { part: 'back', slots: 1, on: !!state.bath, display: display, t: now });
    var flaskHome = held !== 'flask' && tipping !== 'flask';
    if (flaskHome && state.flask.at === 'bath') drawFlask(ctx, L, L.flaskAt.bath);
    lab.waterBath.draw(ctx, L.bathBox, { part: 'front', slots: 1, on: !!state.bath, display: display, t: now });
    ['A', 'B'].forEach(function (id) { if (held !== id && tipping !== id) drawCylinder(ctx, L, id, L.cylBox[id]); });
    if (held !== 'fa1') drawBottle(ctx, 'fa1', L.fa1Box);
    if (held !== 'fa2') drawBottle(ctx, 'fa2', L.fa2Box);
    if (flaskHome && state.flask.at === 'cross') drawFlask(ctx, L, L.flaskAt.cross);
    lab.stopwatch.draw(ctx, L.watchBox, { time: watchTime(), running: state.watch.running, pressed: now < watchPressedUntil, t: now });

    drawLens(ctx, L);
    drawTopView(ctx, L);
    drawZones(ctx, L);
    drawTip(ctx, L, now);
    drawCarried(ctx, L);
    drawMessage(ctx, L, now);
}

// The waste beaker's paper label
function drawWasteLabel(ctx, L) {
    if (!api) return;
    var b = L.wasteBox, text = api.t('waste');
    ctx.save();
    var size = Math.max(9, Math.min(13, b.w * 0.18));
    ctx.font = '600 ' + size + 'px ' + tokens.interface.fontStack;
    var tw = Math.min(b.w * 0.8, ctx.measureText(text).width + 8), th = size * 1.5;
    var x = b.x + (b.w - tw) / 2, y = b.y + b.h * 0.3;
    ctx.fillStyle = tokens.apparatus.labelPaper;
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, tw, th);
    ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
    ctx.fillStyle = tokens.apparatus.ruleInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + tw / 2, y + th / 2, tw - 4);
    ctx.restore();
}

// The latest message, on the front of the bench for a few seconds, so it is seen where the
// learner is working (the panel may be scrolled away). The panel keeps it for screen readers.
function drawMessage(ctx, L, now) {
    if (!state.message || now - messageAt > MESSAGE_TIME || !api) return;
    var text = messageText(api.t);
    if (!text) return;
    var size = Math.max(12, Math.min(16, L.w * 0.022));
    ctx.save();
    ctx.font = '600 ' + size + 'px ' + tokens.interface.fontStack;
    var maxW = L.w - 40, lines = [], line = '';
    text.split(' ').forEach(function (word) {
        var test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
    });
    lines.push(line);
    var lh = size * 1.35, pad = size * 0.6;
    var w = Math.min(maxW, Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }))) + pad * 2;
    var h = lines.length * lh + pad * 1.4;
    var x = (L.w - w) / 2, y = Math.min(L.benchY + L.benchTop + 2, L.h - h - 2);
    ctx.globalAlpha = Math.min(1, (MESSAGE_TIME - (now - messageAt)) / 400);   // fades out at the end
    ctx.fillStyle = tokens.interface.surface;
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    window.SKUU_LAB.shapes.roundedRect(ctx, x, y, w, h, Math.min(8, h / 2));
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tokens.interface.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) { ctx.fillText(l, L.w / 2, y + pad * 0.7 + lh * (i + 0.5)); });
    ctx.restore();
}
