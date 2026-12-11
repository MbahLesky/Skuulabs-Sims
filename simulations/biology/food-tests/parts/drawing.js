// DRAWING: the bench and everything on it, once per frame.
// Part of the Food tests sim (see parts/state.js). The equipment draws itself (lab-components);
// this part only says where, and in what state. Something the learner is carrying (see
// parts/pointer.js) is drawn last, under the pointer, with its drop target outlined.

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
    // The shelf: a plank on two brackets
    ctx.fillStyle = t.benchTop;
    ctx.fillRect(L.shelfX, L.shelfY, L.shelfW, L.plank);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(L.shelfX, L.shelfY, L.shelfW, L.plank);
    ctx.fillStyle = t.benchFront;
    [L.shelfX + L.shelfW * 0.08, L.shelfX + L.shelfW * 0.92].forEach(function (x) {
        ctx.beginPath();
        ctx.moveTo(x - 3, L.shelfY + L.plank);
        ctx.lineTo(x + 3, L.shelfY + L.plank);
        ctx.lineTo(x + 3, L.shelfY + L.plank * 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    });
    ctx.restore();
}

// The colour of a reagent in its bottle and dropper
function reagentTint(id) {
    var fr = window.SKUU_LAB.foodReagents;
    if (id === 'A' || id === 'B') return fr.tint('sample');
    if (id === 'iodine') return fr.tint('iodine', 0);
    if (id === 'benedict') return fr.tint('benedict', 0);
    if (id === 'biuret') return fr.tint('biuret', 0);
    return null;
}

// How a tube is drawn: its liquid, colour and cloud
function tubeProps(i, now) {
    var tb = state.tubes[i];
    var s = seen(i);
    var p = (now - tb.shakeAt) / SHAKE_TIME;
    return {
        volume: model.total(tb.t), capacity: LIM.tubeCapacity,
        tint: s.tint ? window.SKUU_LAB.foodReagents.tint(s.tint.id, s.tint.value) : null,
        cloudy: s.cloudy,
        tilt: p >= 0 && p < 1 ? Math.sin(p * Math.PI * 6) * 0.16 * (1 - p) : 0
    };
}

function carrying(item, id) { return carry && carry.item === item && (id === undefined || carry.id === id); }

// A dashed outline round where the thing in the hand will go
function drawTarget(ctx, box) {
    if (!box) return;
    ctx.save();
    ctx.strokeStyle = tokens.interface.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    window.SKUU_LAB.shapes.roundedRect(ctx, box.x + 2, box.y + 2, box.w - 4, box.h - 4, Math.min(10, box.w / 4));
    ctx.stroke();
    ctx.restore();
}

function draw(ctx, w, h) {
    var lab = window.SKUU_LAB;
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();

    drawBench(ctx, L);

    // The bottles on the shelf, each with its dropper standing in it
    BOTTLES.forEach(function (id) {
        var away = (state.dropper && state.dropper.id === id) || carrying('dropper', id);
        if (!away) lab.dropper.draw(ctx, L.dropperIn(id), { fill: 0.5, tint: reagentTint(id) });
        lab.reagentBottle.draw(ctx, L.bottles[id], { label: LABELS[id], fill: 0.65, tint: reagentTint(id) });
    });

    // The rack and the tubes in it
    var out = state.tubes.map(function (tb, i) { return tb.at !== 'rack' || carrying('tube', i) ? i : -1; }).filter(function (i) { return i >= 0; });
    lab.testTubeRack.draw(ctx, L.rackBox, { slots: TUBES, part: 'back' });
    state.tubes.forEach(function (tb, i) {
        if (tb.at === 'rack' && !carrying('tube', i)) lab.testTube.draw(ctx, L.rack.tubes[i], tubeProps(i, now));
    });
    lab.testTubeRack.draw(ctx, L.rackBox, { slots: TUBES, part: 'front', empty: out });

    // The water bath, its tubes and its timer: each slot's time, or a dash
    var times = [];
    for (var s = 0; s < BATH_SLOTS; s++) times.push('-:--');
    lab.waterBath.draw(ctx, L.bathBox, { slots: BATH_SLOTS, part: 'back' });
    state.tubes.forEach(function (tb, i) {
        if (tb.at !== 'bath') return;
        times[tb.bathSlot] = clockText(tb.t.heat);
        if (!carrying('tube', i)) lab.testTube.draw(ctx, L.bath.tubes[tb.bathSlot], tubeProps(i, now));
    });
    lab.waterBath.draw(ctx, L.bathBox, { slots: BATH_SLOTS, part: 'front', display: times.join(' '), t: now });

    // The waste beaker
    lab.beaker.draw(ctx, L.sinkBox, { volume: waste, capacity: 100 });

    // A dropper held over a tube
    if (state.dropper && !carrying('dropper')) {
        lab.dropper.draw(ctx, dropperOver(L, state.dropper.tube), { fill: 0.45, tint: reagentTint(state.dropper.id), squeeze: now < squeezeUntil ? 1 : 0 });
    }

    drawCarried(ctx, L, now);
    drawMessage(ctx, L, now);
}

// Whatever the learner is carrying, under the pointer, and the place it would go
function drawCarried(ctx, L, now) {
    if (!carry) return;
    var lab = window.SKUU_LAB;
    var b = carriedBox(L);
    if (carry.item === 'dropper') {
        var col = columnAt(L, dropperTip(L));
        drawTarget(ctx, col >= 0 ? L.columns[col] : null);
        lab.dropper.draw(ctx, b, { fill: 0.5, tint: reagentTint(carry.id) });
    } else if (carry.item === 'tube') {
        var zone = zoneAt(L, centre(b));
        drawTarget(ctx, zone ? L.zones[zone] : null);
        lab.testTube.draw(ctx, b, tubeProps(carry.id, now));
    }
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
