// DRAWING: the bench and everything on it, once per frame.
// Part of the Assemble a computer sim (see parts/state.js). The equipment draws itself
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

// The case, with whatever is in the hand taken out of it
function drawCase(ctx, L, now) {
    var b = state.build, held = carry && carry.moved ? carry : null;
    var props = { cpu: b.cpu, turn: 0, paste: b.paste, cooler: b.cooler, ram: b.ram.slice(), ssd: b.ssd,
        psu: b.psu, plug: b.plug, on: b.on, spin: fanSpin(now), clip: b.strap };
    if (held && held.what === 'fitted') {
        if (held.part === 'ram') props.ram[b.ram[1] ? 1 : 0] = false;
        else props[held.part] = false;
        if (held.part === 'cooler' && props.paste) props.paste = 2;
        if (held.part === 'psu') props.plug = false;
    }
    if (held && held.what === 'clip') props.clip = false;
    if (held && held.what === 'plug') props.plugAt = { x: held.x, y: held.y + 14 };
    window.SKUU_LAB.pcCase.draw(ctx, L.caseBox, props);
}

// The antistatic mat and the loose parts lying on it
function drawMat(ctx, L) {
    var t = tokens.apparatus, m = L.matBox, lab = window.SKUU_LAB;
    var held = carry && carry.moved && carry.what === 'mat' ? carry.part : null;
    ctx.save();
    lab.shapes.softShadow(ctx, m.x + m.w / 2, m.y + m.h, m.w * 0.5, 4);
    ctx.fillStyle = t.antistaticMat;
    ctx.beginPath();
    lab.shapes.roundedRect(ctx, m.x, m.y, m.w, m.h, 8);
    ctx.fill();
    ctx.strokeStyle = t.antistaticMatEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Faint outlines of the places, so the mat reads as a tray of parts
    ctx.strokeStyle = t.antistaticMatEdge;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    MAT.forEach(function (kind) {
        var c = L.cells[kind];
        ctx.strokeRect(c.x + 3.5, c.y + 3.5, c.w - 7, c.h - 7);
    });
    ctx.setLineDash([]);
    ctx.restore();
    var b = state.build;
    MAT.forEach(function (kind) {
        if (!onMat(kind)) return;
        var box = matItemBox(L, kind);
        if (kind === 'ram') {
            // One or two sticks, one behind the other
            var n = sticksOnMat() - (held === 'ram' ? 1 : 0);
            for (var i = 0; i < n; i++) {
                var off = (i - (n - 1) / 2) * box.h * 0.32;
                lab.pcPart.draw(ctx, { x: box.x, y: box.y + off, w: box.w, h: box.h }, { kind: 'ram', flipped: b.ramFlipped });
            }
            return;
        }
        if (kind === held) return;
        lab.pcPart.draw(ctx, box, { kind: kind, turn: b.turn, flipped: b.ramFlipped });
    });
}

function drawMonitor(ctx, L, now) {
    var s = api ? screenNow(now, api.t) : { screen: 'off', lines: [] };
    window.SKUU_LAB.monitor.draw(ctx, L.monitorBox, s);
}

// The drop areas while a part is carried: faint, and the one under the hand stronger
function drawZones(ctx, L) {
    if (!carry || !carry.moved || carry.what === 'button') return;
    var ui = tokens.interface;
    dropZones(L).forEach(function (z) {
        var on = carry.over === z.id;
        ctx.save();
        ctx.strokeStyle = ui.accent;
        ctx.fillStyle = ui.accent;
        ctx.globalAlpha = on ? 0.16 : 0.05;
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, z.x0 + 2, z.y0 + 2, z.x1 - z.x0 - 4, z.y1 - z.y0 - 4, 8);
        ctx.fill();
        ctx.globalAlpha = on ? 0.85 : 0.35;
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = on ? 2 : 1.5;
        ctx.stroke();
        ctx.restore();
    });
}

// The part in the hand, under the pointer
function drawCarried(ctx, L) {
    if (!carry || !carry.moved || carry.what === 'button') return;
    var kind = carry.what === 'clip' ? 'strap' : carry.part;
    var b = heldBox(L, kind, carry.x, carry.y);
    window.SKUU_LAB.pcPart.draw(ctx, b, { kind: kind, turn: state.build.turn, flipped: state.build.ramFlipped, held: true });
}

function draw(ctx, w, h) {
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();
    drawBench(ctx, L);
    drawMonitor(ctx, L, now);
    drawCase(ctx, L, now);
    drawMat(ctx, L);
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
