// DRAWING: the bench and everything on it, once per frame.
// Part of the Osmosis sim (see parts/state.js). The equipment draws itself (lab-components);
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
    // On a narrow bench, the shelf behind, for the rack and the stopwatch
    if (!L.wide) {
        var x1 = Math.max(L.rackBox.x + L.rackBox.w, L.watchOnShelf ? L.watchBox.x + L.watchBox.w : 0) + 8;
        ctx.fillStyle = t.rackWood;
        ctx.fillRect(0, L.shelfY, x1, Math.max(5, L.h * 0.015));
        ctx.fillStyle = t.rackWoodSide;
        ctx.fillRect(0, L.shelfY + Math.max(5, L.h * 0.015), x1, 3);
    }
    ctx.restore();
}

// A paper label with a short text, centred at (cx, cy), at most maxW wide
function drawLabel(ctx, text, cx, cy, maxW, size) {
    ctx.save();
    ctx.font = '600 ' + size + 'px ' + tokens.interface.fontStack;
    var tw = Math.min(maxW, ctx.measureText(text).width + 6), th = size * 1.4;
    var x = cx - tw / 2, y = cy - th / 2;
    ctx.fillStyle = tokens.apparatus.labelPaper;
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, tw, th);
    ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
    ctx.fillStyle = tokens.apparatus.ruleInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5, tw - 2);
    ctx.restore();
}

function drawStrip(ctx, box, s, held) {
    var look = stripLook(s);
    window.SKUU_LAB.potatoStrip.draw(ctx, box, { firm: look.firm, wet: look.wet, held: !!held });
}

// The rack, its five tubes of sucrose solution, the strips in them, and the labels
function drawRack(ctx, L) {
    var lab = window.SKUU_LAB, held = carry ? carry.id : null;
    lab.testTubeRack.draw(ctx, L.rackBox, { slots: CONCS.length, part: 'back', numbers: false });
    L.tubes.forEach(function (tb, k) {
        lab.testTube.draw(ctx, tb, { volume: TUBE_VOLUME, capacity: TUBE_CAP });
        var id = state.tubes[k];
        if (id !== null && id !== held) {
            var lay = lab.testTube.layout(tb, TUBE_CAP);
            ctx.save();
            ctx.beginPath();
            ctx.rect(lay.innerLeft, lay.innerTop, lay.innerRight - lay.innerLeft, lay.innerBottom - lay.innerTop);
            ctx.clip();
            drawStrip(ctx, tubeStripBox(L, k), strip(id));
            ctx.restore();
        }
    });
    lab.testTubeRack.draw(ctx, L.rackBox, { slots: CONCS.length, part: 'front', numbers: false });
    // Each tube's concentration, on the rack's front plate, and the unit under the rack
    if (!api) return;
    var size = Math.max(9, Math.min(13, L.rack.pitch * 0.24));
    L.tubes.forEach(function (tb, k) {
        drawLabel(ctx, fmt(CONCS[k], 1), tb.cx, L.rack.plateY + L.rack.plateH / 2, L.rack.pitch * 0.9, size);
    });
    ctx.save();
    ctx.fillStyle = tokens.interface.textMuted;
    ctx.font = size + 'px ' + tokens.interface.fontStack;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(api.t('rackLabel'), L.rackBox.x + L.rackBox.w / 2, L.shelfY + (L.wide ? L.benchTop + 3 : 10), L.rackBox.w);
    ctx.restore();
}

function drawTile(ctx, L) {
    window.SKUU_LAB.whiteTile.draw(ctx, L.tileBox);
    var fresh = freshStrips(), held = carry ? carry.id : null;
    fresh.slice(0, TILE_SHOW).forEach(function (s, i) {
        if (s.id !== held) drawStrip(ctx, tileStripBox(L, i), s);
    });
}

function drawTowel(ctx, L) {
    window.SKUU_LAB.paperTowel.draw(ctx, L.towelBox, { damp: state.damp });
    var held = carry ? carry.id : null;
    state.towel.forEach(function (id, i) {
        var s = strip(id);
        if (id !== held) drawStrip(ctx, towelStripBox(L, i, stripLook(s).scale), s);
    });
}

function drawBalance(ctx, L) {
    var on = state.balance !== null && !(carry && carry.id === state.balance) ? strip(state.balance) : null;
    window.SKUU_LAB.massBalance.draw(ctx, L.balanceBox, { mass: on ? stripReading(on) : 0, decimals: 2 });
    if (on) drawStrip(ctx, balanceStripBox(L, stripLook(on).scale), on);
}

// The waste beaker, with the used strips lying in its bottom, and its label
function drawWaste(ctx, L) {
    var lab = window.SKUU_LAB, b = L.wasteBox;
    lab.beaker.drawBack(ctx, b, { volume: 0, capacity: WASTE_SIZE });
    var lay = lab.beaker.layout(b), n = Math.min(6, state.wasteCount);
    var len = (lay.innerRight - lay.innerLeft) * 0.8;
    for (var i = 0; i < n; i++) {
        var th = len / 5.5;
        var off = (i % 2 ? 1 : -1) * len * 0.06;
        window.SKUU_LAB.potatoStrip.draw(ctx, { x: lay.cx - len / 2 + off, y: lay.innerBottom - (i + 1) * th, w: len, h: th }, { firm: 0.6 });
    }
    lab.beaker.drawFront(ctx, b, { volume: 0, capacity: WASTE_SIZE });
    if (api) drawLabel(ctx, api.t('waste'), b.x + b.w / 2, b.y + b.h * 0.3, b.w * 0.8, Math.max(9, Math.min(13, b.w * 0.18)));
}

// The drop columns while a strip is carried: faint, and the one under the hand stronger
function drawZones(ctx, L) {
    if (!carry || !carry.moved) return;
    var ui = tokens.interface;
    dropZones(L).forEach(function (z) {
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

// The strip in the hand: lying, under the pointer; over a tube, upright above its mouth
function drawCarried(ctx, L) {
    if (!carry) return;
    var s = strip(carry.id), look = stripLook(s);
    if (carry.over && carry.over.indexOf('tube') === 0 && carry.moved) {
        var tb = L.tubes[Number(carry.over.slice(4))], inT = tubeStripBox(L, Number(carry.over.slice(4)));
        drawStrip(ctx, { x: inT.x, y: tb.y - inT.h - 6, w: inT.w, h: inT.h }, s);
        return;
    }
    var b = lyingBox(L, carry.x - carry.gx, carry.y - carry.gy, look.scale);
    drawStrip(ctx, b, s, carry.moved);
}

function draw(ctx, w, h) {
    var lab = window.SKUU_LAB;
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();

    drawBench(ctx, L);
    drawRack(ctx, L);
    lab.stopwatch.draw(ctx, L.watchBox, { time: watchSeconds(now), running: soaking() || (!!waitAnim && now < waitAnim.until), pressed: !!pressAnim && now < pressAnim.until, t: now });
    drawTile(ctx, L);
    drawTowel(ctx, L);
    drawBalance(ctx, L);
    drawWaste(ctx, L);
    drawZones(ctx, L);
    drawCarried(ctx, L);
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
