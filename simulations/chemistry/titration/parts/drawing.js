// DRAWING: the bench and everything on it, once per frame.
// Part of the Titration sim (see parts/state.js). The equipment draws itself (lab-components);
// this part only says where, and in what state. Something the learner is carrying (see
// parts/pointer.js) is drawn last, under the pointer.

var STREAM = 'rgba(120, 170, 230, 0.75)';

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
    ctx.restore();
}

// A drop of liquid: a small teardrop at (x, y)
function drawDrop(ctx, x, y, r, tint) {
    ctx.save();
    ctx.fillStyle = tint || STREAM;
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.8);
    ctx.quadraticCurveTo(x + r, y - r * 0.3, x + r, y);
    ctx.arc(x, y, r, 0, Math.PI);
    ctx.quadraticCurveTo(x - r, y - r * 0.3, x, y - r * 1.8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

function drawStream(ctx, x0, y0, x1, y1, width) {
    ctx.save();
    ctx.strokeStyle = STREAM;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y0, x1, y1);
    ctx.stroke();
    ctx.restore();
}

// Where the burette's liquid lands: the flask, or the waste beaker
function landingY(L) {
    if (state.flaskAt === 'tile') return flaskSurfaceY(L);
    var b = window.SKUU_LAB.beaker.layout(beakerBox(L));
    return b.surfaceY(state.waste);
}

function drawBuretteFlow(ctx, L, now) {
    var tip = L.buretteLay.tip;
    var surface = landingY(L);
    var r = Math.max(1.6, L.buretteLay.tubeW * 0.12);
    var rate = flowRate();
    if (rate >= DROP_FLOW && state.jetAir <= 0 && buretteHasLiquid()) {
        drawStream(ctx, tip.x, tip.y, tip.x, surface, Math.max(1.5, r * 1.2 * Math.sqrt(rate / MAX_FLOW) + 1));
    }
    falling.forEach(function (d) {
        var p = Math.min(1, (now - d.t0) / DROP_TIME);
        drawDrop(ctx, tip.x, tip.y + r * 2 + (surface - tip.y - r * 2) * p * p, r);
    });
}

function drawLens(ctx, L) {
    if (!state.zoom || state.burette === null) return;
    var b = L.buretteLay;
    var reading = Math.min(state.burette, EMPTY_READING);
    var surfaceY = b.yForReading(Math.min(reading, LIM.burette));
    var y = model.clamp(surfaceY, L.lensR + 4, L.h - L.lensR - 4);
    var box = { x: L.lensX - L.lensR, y: y - L.lensR, w: L.lensR * 2, h: L.lensR * 2 };
    // The eye beside the burette, looking at the scale: its height sets the parallax
    var eyeY = b.yForReading(state.eyeAt);
    var level = model.parallax(eyeAbove(L)) === 0;
    ctx.save();
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(L.eyeX + L.eyeW, eyeY);
    ctx.lineTo(box.x + 4, y);
    ctx.stroke();
    ctx.restore();
    window.SKUU_LAB.eyeLevel.draw(ctx, { x: L.eyeX, y: eyeY - L.eyeW * 0.3, w: L.eyeW, h: L.eyeW * 0.6 }, { level: level, facing: 'left' });
    // Seen from above or below, the scale behind the meniscus shifts: that is the parallax
    window.SKUU_LAB.meniscusLens.draw(ctx, box, {
        level: reading + model.parallax(eyeAbove(L)), span: 0.6, step: 0.1, every: 1, down: true, max: LIM.burette
    });
}

// The pipette's own lens, while it is in the FA 2 bottle: how the liquid sits on the mark
function drawPipetteLens(ctx, L) {
    if (state.pipette.at !== 'fa2' || carry) return;
    var b = L.pipLens;
    var lay = window.SKUU_LAB.pipette.layout(L.pipetteFA2);
    ctx.save();
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(lay.cx + lay.stemW, lay.mark);
    ctx.lineTo(b.x + 4, b.y + b.h / 2);
    ctx.stroke();
    ctx.restore();
    // The mark is put at "10" on a scale of its own, and the liquid at 10 + (fill - 1) x 25 cm3
    window.SKUU_LAB.meniscusLens.draw(ctx, b, {
        level: 10 + (state.pipette.fill - 1) * LIM.pipette, span: 1, step: 10, every: 10, labels: false
    });
}

function draw(ctx, w, h) {
    var lab = window.SKUU_LAB;
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();
    var ind = lab.indicators;

    drawBench(ctx, L);
    lab.retortStand.draw(ctx, L.standBox, L.standProps);
    lab.whiteTile.draw(ctx, L.tileBox);

    // The waste beaker and the flask (unless the flask is in the hand)
    lab.beaker.draw(ctx, beakerBox(L), { volume: state.waste });
    if (!carry || carry.item !== 'flask') {
        var swirlNow = isSwirling(now) ? Math.sin(now / 90) * (0.06 + 0.1 * swirlPower) : 0;
        var spot = null;
        if (state.indicator && state.added - state.mixed > 0.005) {
            // Where the acid lands, the colour runs ahead of the rest of the flask
            var local = acidShare(state.mixed + (state.added - state.mixed) * 8);
            var strength = Math.min(1, (local - acidShare(state.mixed)) * 1.5);
            if (strength > 0.05) spot = { tint: ind.tint(state.indicator, local) || 'rgba(255, 255, 255, 0.85)', strength: strength };
        }
        lab.conicalFlask.draw(ctx, flaskBox(L), { volume: flaskVolume(), capacity: FLASK_SIZE, tint: flaskTint(), swirl: swirlNow, spot: spot });
    }

    // The burette, and what runs out of it
    lab.burette.draw(ctx, L.buretteBox, {
        reading: state.burette === null ? 0 : state.burette,
        empty: state.burette === null,
        open: state.open,
        jetAir: state.jetAir / TECH.jetAir
    });
    drawBuretteFlow(ctx, L, now);

    // The funnel: in the burette, on the bench, or in the hand
    if (!carry || carry.item !== 'funnel') {
        lab.funnel.draw(ctx, state.funnelOn ? L.funnelOn : L.funnelHome, { liquid: pouring ? 0.6 : state.funnelLiquid / TECH.funnelHold * 0.25 });
    }

    // The bottles, and the droppers standing in the indicator bottles
    lab.reagentBottle.draw(ctx, L.bottles['FA 2'], { label: 'FA 2', fill: 0.7 });
    if (!carry || carry.item !== 'fa1') lab.reagentBottle.draw(ctx, L.bottles['FA 1'], { label: 'FA 1', fill: 0.75 });
    [['MO', 'methylOrange'], ['PP', 'phenolphthalein']].forEach(function (pair) {
        var id = pair[1];
        var away = state.dropper === id || (carry && carry.item === 'dropper' && carry.id === id);
        var offered = !settings.indicator || settings.indicator === id;
        if (!away && offered) lab.dropper.draw(ctx, L.dropperIn(pair[0]), { fill: 0.5, tint: ind.tint(id, 0) });
        lab.reagentBottle.draw(ctx, L.bottles[pair[0]], { label: pair[0], fill: 0.4, tint: ind.tint(id, 0) });
    });
    if (state.dropper && (!carry || carry.item !== 'dropper')) {
        lab.dropper.draw(ctx, L.dropperFlask, { fill: 0.4, tint: ind.tint(state.dropper, 0), squeeze: now < squeezeUntil ? 1 : 0 });
    }

    // The pipette at rest (and the stream while it runs into the flask)
    if (!carry || carry.item !== 'pipette') {
        var pb = pipetteBox(L);
        lab.pipette.draw(ctx, pb, { fill: state.pipette.fill });
        if (anim) {
            var pl = lab.pipette.layout(pb);
            drawStream(ctx, pl.tip.x, pl.tip.y, pl.tip.x, flaskSurfaceY(L), 2);
        }
    }

    drawCarried(ctx, L);
    drawLens(ctx, L);
    drawPipetteLens(ctx, L);
    drawMessage(ctx, L, now);
}

// The latest message, on the front of the bench for a few seconds, so it is seen where the
// learner is working (the panel may be scrolled away). The panel keeps it for screen readers.
function drawMessage(ctx, L, now) {
    if (!state.message || now - messageAt > MESSAGE_TIME || !api) return;
    var text = api.t(state.message);
    var size = Math.max(12, Math.min(16, L.w * 0.022));
    ctx.save();
    ctx.font = '600 ' + size + 'px ' + tokens.interface.fontStack;
    // Wrap the words to fit the bench
    var maxW = L.w - 40, lines = [], line = '';
    text.split(' ').forEach(function (word) {
        var test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
    });
    lines.push(line);
    var lh = size * 1.35, pad = size * 0.6;
    var w = Math.min(maxW, Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }))) + pad * 2;
    var h = lines.length * lh + pad * 1.4;
    var x = (L.w - w) / 2, y = Math.min(L.benchY + L.benchTop + 6, L.h - h - 4);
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

// Whatever the learner is carrying, under the pointer
function drawCarried(ctx, L) {
    if (!carry) return;
    var lab = window.SKUU_LAB;
    var b = carriedBox(L);
    if (carry.item === 'funnel') lab.funnel.draw(ctx, b, { liquid: state.funnelLiquid / TECH.funnelHold * 0.25 });
    else if (carry.item === 'pipette') lab.pipette.draw(ctx, b, { fill: state.pipette.fill });
    else if (carry.item === 'dropper') lab.dropper.draw(ctx, b, { fill: 0.5, tint: lab.indicators.tint(carry.id, 0) });
    else if (carry.item === 'flask') lab.conicalFlask.draw(ctx, b, { volume: flaskVolume(), capacity: FLASK_SIZE, tint: flaskTint() });
    else if (carry.item === 'fa1') {
        // The bottle tips over to pour when its mouth is over the funnel
        var tilt = pouring ? 1.9 : 0.3;
        ctx.save();
        ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
        ctx.rotate(tilt);
        lab.reagentBottle.draw(ctx, { x: -b.w / 2, y: -b.h / 2, w: b.w, h: b.h }, { label: 'FA 1', fill: 0.75 });
        ctx.restore();
        if (pouring) {
            var m = bottleMouth(L);
            drawStream(ctx, m.x, m.y, L.funnelOn.x + L.funnelOn.w / 2, L.funnelOn.y + L.funnelOn.h * 0.35, 3);
        }
    }
}
