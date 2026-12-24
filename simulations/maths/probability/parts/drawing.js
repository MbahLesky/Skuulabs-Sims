// DRAWING: the bench and everything on it, once per frame.
// Part of the Probability sim (see parts/state.js). The equipment draws itself
// (lab-components); this part only says where, and in what state.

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

// The faint outline of a place where a thing stands, so the bench reads as set out
function drawPlace(ctx, box) {
    ctx.save();
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(box.x + 3.5, box.y + 3.5, box.w - 7, box.h - 7);
    ctx.restore();
}

function drawDieBench(ctx, L, now) {
    var lab = window.SKUU_LAB, b = state.bench, r = state.roll;
    var held = carry && carry.moved ? carry.what : null;
    drawPlace(ctx, L.dieCell);
    drawPlace(ctx, L.cupCell);
    lab.diceTray.draw(ctx, L.trayBox, { glow: !!(carry && carry.moved && carry.over === 'tray') });
    // What lies in the tray from the last throw
    if (!r && b.cup) b.cup.spots.forEach(function (s, i) { lab.die.draw(ctx, trayDieBox(L, s), { face: b.cup.faces[i], tilt: s.tilt }); });
    var dieInTray = b.dieIn && !(r && r.kind === 'one') && held !== 'die';
    if (dieInTray && !(r && r.kind === 'cup')) lab.die.draw(ctx, trayDieBox(L, b.dieSpot), { face: b.dieFace, tilt: b.dieSpot.tilt });
    // The die at its place (when it is not in the tray, rolling or in the hand)
    if (!b.dieIn && !(r && r.kind === 'one') && held !== 'die') lab.die.draw(ctx, L.restDie, { face: b.dieFace });
    // The cup: at its place, or over the tray tipping out its dice
    if (r && r.kind === 'cup') {
        var k = rollProgress(now);
        var tipK = k < 0.75 ? Math.min(1, k / 0.3) : Math.max(0, 1 - (k - 0.75) / 0.25);
        lab.diceCup.draw(ctx, cupTipBox(L), { tip: tipK, dice: k < 0.2 ? LIM.cupDice : 0, shake: k < 0.2 ? Math.sin(now / 30) : 0 });
    } else if (held !== 'cup') lab.diceCup.draw(ctx, L.cupBox, { dice: LIM.cupDice });
    if (r && r.kind !== 'spin') drawRolling(ctx, L, r, now);
}

// Dice on their way: from the hand (or the cup's mouth) to where they land, tumbling
function drawRolling(ctx, L, r, now) {
    var k = rollProgress(now), lab = window.SKUU_LAB;
    var start;
    if (r.kind === 'cup') {
        var c = cupTipBox(L);
        start = { x: c.x + c.w * 1.4, y: c.y + c.h * 0.9 };
        k = Math.max(0, (k - 0.22) / 0.78);
        if (k <= 0) return;
    } else start = r.from || { x: L.restDie.x + L.restDie.w / 2, y: L.restDie.y + L.restDie.h / 2 };
    var e = easeOut(k);
    r.spots.forEach(function (s, i) {
        var end = trayDieBox(L, s);
        var ex = end.x + end.w / 2, ey = end.y + end.h / 2;
        var hop = Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * L.dieSize * 0.6;
        var x = start.x + (ex - start.x) * e, y = start.y + (ey - start.y) * e - hop;
        var size = L.dieSize * (1 + 0.25 * (1 - e));
        lab.die.draw(ctx, dieBoxAt(x, y, size), { face: tumbleFace(r, i, now), tilt: s.tilt + (1 - e) * (7 + i), held: k < 0.6 });
    });
}

function drawSpinnerBench(ctx, L, now) {
    var t = api.t, sectors = EXP.spinner.outcomes.map(function (o, i) {
        return { size: EXP.spinner.weights[i], colour: SECTOR_COLOURS[o], label: outcomeName('spinner', i, t) };
    });
    window.SKUU_LAB.spinner.draw(ctx, L.spinnerBox, { sectors: sectors, angle: arrowAngle(now), glow: !!(carry && carry.what === 'spin') });
}

// The tray while a die or the cup is carried: faint, stronger when the hand is over it
function drawZones(ctx, L) {
    if (!carry || !carry.moved || carry.what === 'spin') return;
    var ui = tokens.interface;
    dropZones(L).forEach(function (z) {
        var on = carry.over === z.id;
        ctx.save();
        ctx.strokeStyle = ui.accent;
        ctx.globalAlpha = on ? 0.9 : 0.4;
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = on ? 3 : 2;
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, z.x0 - 3, z.y0 - 3, z.x1 - z.x0 + 6, z.y1 - z.y0 + 6, 10);
        ctx.stroke();
        ctx.restore();
    });
}

// What is in the hand, under the pointer
function drawCarried(ctx, L, now) {
    if (!carry || !carry.moved) return;
    var lab = window.SKUU_LAB;
    if (carry.what === 'die') lab.die.draw(ctx, dieBoxAt(carry.x, carry.y, L.dieSize * 1.25), { face: state.bench.dieFace, held: true, tilt: 0.15 });
    if (carry.what === 'cup') {
        var c = L.cupBox;
        lab.diceCup.draw(ctx, { x: carry.x - c.w / 2, y: carry.y - c.h * 0.6, w: c.w, h: c.h }, { dice: LIM.cupDice, held: true, shake: Math.sin(now / 35) });
    }
}

function draw(ctx, w, h) {
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();
    drawBench(ctx, L);
    if (state.exp === 'spinner') drawSpinnerBench(ctx, L, now);
    else drawDieBench(ctx, L, now);
    drawZones(ctx, L);
    drawCarried(ctx, L, now);
    drawMessage(ctx, L, now);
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
    var bw = Math.min(maxW, Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }))) + pad * 2;
    var bh = lines.length * lh + pad * 1.4;
    var x = (L.w - bw) / 2, y = Math.min(L.benchY + L.benchTop + 2, L.h - bh - 2);
    ctx.globalAlpha = Math.min(1, (MESSAGE_TIME - (now - messageAt)) / 400);   // fades out at the end
    ctx.fillStyle = tokens.interface.surface;
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    window.SKUU_LAB.shapes.roundedRect(ctx, x, y, bw, bh, Math.min(8, bh / 2));
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tokens.interface.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) { ctx.fillText(l, L.w / 2, y + pad * 0.7 + lh * (i + 0.5)); });
    ctx.restore();
}
