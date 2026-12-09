// DRAWING: the bench and everything on it, once per frame.
// Part of the Titration sim (see parts/state.js). The equipment draws itself (lab-components);
// this part only says where, and in what state.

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
    ctx.fillStyle = tint || tokens.apparatus.water || 'rgba(120, 170, 230, 0.8)';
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

// The burette's drops and stream, from the jet down to the liquid in the flask
function drawBuretteFlow(ctx, L, now) {
    var tip = L.buretteLay.tip;
    var surface = flaskSurfaceY(L);
    var r = Math.max(1.6, L.buretteLay.tubeW * 0.12);
    var rate = flowRate();
    if (rate >= DROP_FLOW && state.step === 'titrate') {
        ctx.save();
        ctx.strokeStyle = 'rgba(120, 170, 230, 0.75)';
        ctx.lineWidth = Math.max(1.5, r * 1.2 * Math.sqrt(rate / MAX_FLOW) + 1);
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(tip.x, surface);
        ctx.stroke();
        ctx.restore();
    }
    falling.forEach(function (d) {
        var p = Math.min(1, (now - d.t0) / DROP_TIME);
        drawDrop(ctx, tip.x, tip.y + r * 2 + (surface - tip.y - r * 2) * p * p, r);
    });
}

// The burette reading on screen right now (an animation may be filling it)
function buretteShown(frame) {
    if (frame && frame.kind === 'fill') return frame.burette;
    return state.burette;
}

function drawLens(ctx, L, reading) {
    if (!state.zoom || reading === null) return;
    var y = model.clamp(L.buretteLay.yForReading(Math.min(reading, LIM.burette)), L.lensR + 4, L.h - L.lensR - 4);
    var box = { x: L.lensX - L.lensR, y: y - L.lensR, w: L.lensR * 2, h: L.lensR * 2 };
    // A thin line from the lens to the place on the burette it shows
    ctx.save();
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(L.buretteLay.right + 2, L.buretteLay.yForReading(Math.min(reading, LIM.burette)));
    ctx.lineTo(box.x + 4, y);
    ctx.stroke();
    ctx.restore();
    window.SKUU_LAB.meniscusLens.draw(ctx, box, {
        level: reading, span: 0.6, step: 0.1, every: 1, down: true, max: LIM.burette
    });
}

function draw(ctx, w, h) {
    var lab = window.SKUU_LAB;
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();
    var frame = animFrame();

    drawBench(ctx, L);

    // The bottles. The indicator bottles show their colour in alkali.
    var ind = lab.indicators;
    lab.reagentBottle.draw(ctx, L.bottles['FA 1'], { label: 'FA 1', fill: 0.75 });
    lab.reagentBottle.draw(ctx, L.bottles['FA 2'], { label: 'FA 2', fill: 0.7 });
    lab.reagentBottle.draw(ctx, L.bottles.MO, { label: 'MO', fill: 0.4, tint: ind.tint('methylOrange', 0.5) });
    lab.reagentBottle.draw(ctx, L.bottles.PP, { label: 'PP', fill: 0.4 });

    // Stand, tile, flask
    lab.retortStand.draw(ctx, L.standBox, L.standProps);
    lab.whiteTile.draw(ctx, L.tileBox);
    var vol = flaskVolume() + (frame && frame.kind === 'pipette' ? frame.flask : 0);
    var swirlNow = isSwirling(now) ? Math.sin(now / 90) * 0.12 : 0;
    var spot = null;
    if (state.indicator && state.added - state.mixed > 0.005) {
        // Where the acid lands, the colour runs ahead of the rest of the flask
        var local = acidShare(state.mixed + (state.added - state.mixed) * 8);
        var strength = Math.min(1, (local - acidShare(state.mixed)) * 1.5);
        if (strength > 0.05) spot = { tint: ind.tint(state.indicator, local) || 'rgba(255, 255, 255, 0.85)', strength: strength };
    }
    lab.conicalFlask.draw(ctx, L.flaskBox, { volume: vol, capacity: FLASK_SIZE, tint: flaskTint(), swirl: swirlNow, spot: spot });

    // The burette, and what runs out of it
    var reading = buretteShown(frame);
    lab.burette.draw(ctx, L.buretteBox, {
        reading: reading === null ? 0 : reading,
        empty: reading === null,
        open: state.open
    });
    drawBuretteFlow(ctx, L, now);

    // The indicator's three drops, from a dropper above the flask
    if (frame && frame.kind === 'indicator') {
        var dropperY = L.flaskLay.top - L.flaskBox.h * 0.35;
        var tint = ind.tint(anim.indicator, 0) || 'rgba(230, 120, 190, 0.9)';
        var dx = L.flaskLay.mouth.x - L.buretteLay.tubeW * 1.2;
        ctx.save();
        ctx.fillStyle = tokens.apparatus.rubber;
        ctx.fillRect(dx - 5, dropperY - 26, 10, 14);
        ctx.fillStyle = tokens.apparatus.glass;
        ctx.strokeStyle = tokens.apparatus.glassOutline;
        ctx.fillRect(dx - 2.5, dropperY - 12, 5, 12);
        ctx.strokeRect(dx - 2.5, dropperY - 12, 5, 12);
        ctx.restore();
        frame.drops.forEach(function (d) {
            drawDrop(ctx, dx, dropperY + 4 + (flaskSurfaceY(L) - dropperY - 4) * d * d, 2.5, tint);
        });
    }

    // The pipette: at home, or moving to and over the flask
    var pipBox = frame && frame.kind === 'pipette' ? pipetteBoxAt(L, frame.move) : L.pipetteHome;
    var pipFill = frame && frame.kind === 'pipette' ? frame.fill : 0;
    lab.pipette.draw(ctx, pipBox, { fill: pipFill });
    if (frame && frame.running) {
        var pl = lab.pipette.layout(pipBox);
        ctx.save();
        ctx.strokeStyle = 'rgba(120, 170, 230, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pl.tip.x, pl.tip.y);
        ctx.lineTo(pl.tip.x, flaskSurfaceY(L));
        ctx.stroke();
        ctx.restore();
    }

    drawLens(ctx, L, reading);
}
