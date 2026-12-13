// DRAWING: the bench and everything on it, once per frame.
// Part of the Simple pendulum sim (see parts/state.js). The equipment draws itself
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

// The magnifier: the rule and the bob up close, as they hang now. It helps to read the rule;
// it does not read it for the learner (no line at the centre of the bob).
function drawLens(ctx, L) {
    var lab = window.SKUU_LAB;
    var b = lensBox(L);
    var zoom = b.r / L.lensSpan;                     // px per cm inside the lens
    var centreCm = state.length;
    ctx.save();
    ctx.beginPath();
    ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
    ctx.fillStyle = tokens.interface.surface;
    ctx.fill();
    ctx.clip();
    // In the lens, the thread is at the left and the rule beside it, as on the bench
    var threadX = b.cx - b.r * 0.38;
    var top = b.cy - centreCm * zoom;                // where 0 cm (the pivot) would be
    lab.metreRule.draw(ctx, { x: threadX + zoom + 4, y: top, w: b.r * 0.75, h: L.ruleTo * zoom },
        { from: 0, to: L.ruleTo, clip: { y0: b.cy - b.r, y1: b.cy + b.r } });
    lab.pendulum.draw(ctx, { x: threadX - 40, y: top, w: 80, h: 10 },
        { length: centreCm * zoom, bobR: LIM.bobDiameter / 2 * zoom, angle: 0, cork: false });
    ctx.restore();
    // The frame
    ctx.save();
    ctx.strokeStyle = tokens.apparatus.glassOutline;
    ctx.lineWidth = Math.max(2, b.r * 0.07);
    ctx.beginPath();
    ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

function drawPlumb(ctx, L) {
    ctx.save();
    ctx.strokeStyle = tokens.interface.textMuted;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(L.pivot.x, L.pivot.y);
    ctx.lineTo(L.pivot.x, L.pivot.y + state.length * L.pxPerCm + L.bobDrawR);
    ctx.stroke();
    ctx.restore();
}

function draw(ctx, w, h) {
    var lab = window.SKUU_LAB;
    var L = sceneLayout(w, h);
    lastLayout = L;
    var now = clock();

    drawBench(ctx, L);
    lab.retortStand.draw(ctx, L.standBox, { clampAt: L.clampAt, holdW: Math.max(10, L.bobDrawR * 1.8) });
    lab.metreRule.draw(ctx, L.ruleBox, { from: 0, to: L.ruleTo });
    // While the bob is pulled aside: a faint plumb line from the cork, to see how far it is
    if (state.held && state.held.angle !== undefined) drawPlumb(ctx, L);
    lab.pendulum.draw(ctx, L.penBox, { length: state.length * L.pxPerCm, bobR: L.bobDrawR, angle: bobAngle() });
    if (atRest() && !(state.held && state.held.length)) drawLens(ctx, L);
    lab.stopwatch.draw(ctx, L.watchBox, { time: watchTime(), running: state.watch.running, pressed: now < watchPressedUntil, t: now });

    drawTools(ctx, L, now);
    drawMessage(ctx, L, now);
}

// ---------- The bench's buttons: the counter, Release, Auto-start and the Counter toggle ----------

// The biggest font (px, at most max) that fits the text in width
function fitFont(ctx, text, width, max, weight) {
    var size = max;
    ctx.font = weight + ' ' + size + 'px ' + tokens.interface.fontStack;
    while (size > 9 && ctx.measureText(text).width > width) {
        size -= 0.5;
        ctx.font = weight + ' ' + size + 'px ' + tokens.interface.fontStack;
    }
    return size;
}

function toolFrame(ctx, b, fill, stroke, pressed) {
    var ui = tokens.interface;
    var dy = pressed ? 2 : 0;
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    window.SKUU_LAB.shapes.roundedRect(ctx, b.x, b.y + dy, b.w, b.h - dy, parseFloat(ui.radius));
    ctx.fill();
    ctx.stroke();
    return dy;
}

// Half oscillations as a number with ½ (7 passes: 3½)
function halves(passes) {
    var whole = Math.floor(passes / 2);
    return passes % 2 ? (whole ? whole + '½' : '½') : String(whole);
}

function drawTools(ctx, L, now) {
    if (!api) return;
    var t = api.t, ui = tokens.interface;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // The counter (while its toggle is on): passes through the middle since the stopwatch
    // started, and what they make
    if (state.showCounter) drawCounter(ctx, L, now);

    // Release
    var r = L.releaseBox;
    var dy = toolFrame(ctx, r, ui.accent, ui.accent, toolPressed.what === 'release' && now < toolPressed.until);
    ctx.fillStyle = ui.onAccent;
    fitFont(ctx, t('release'), r.w - 12, Math.min(16, r.h * 0.4), '700');
    ctx.fillText(t('release'), r.x + r.w / 2, r.y + r.h / 2 + dy / 2);

    // The two switches
    drawSwitch(ctx, L.autoBox, t('autoStart'), state.autoStart, 'auto', now);
    drawSwitch(ctx, L.counterToggleBox, t('counterSwitch'), state.showCounter, 'counterToggle', now);
    ctx.restore();
}

function drawCounter(ctx, L, now) {
    var t = api.t, ui = tokens.interface;
    var c = L.counterBox, passes = state.watch.passes || 0;
    var flash = now < passFlashUntil;
    toolFrame(ctx, c, flash ? ui.background : ui.surface, flash ? ui.accent : ui.border, false);
    var pad = 6, inner = c.w - pad * 2;
    var osc = fill(t('passesOsc'), { n: halves(passes) });
    if (c.inline) {
        // One line on the front of the bench: "Passes the middle: 9  = 4½ oscillations"
        var line = fill(t('passesLine'), { n: passes }) + '   ' + osc;
        ctx.fillStyle = flash ? ui.accent : ui.text;
        fitFont(ctx, line, inner, Math.min(15, c.h * 0.55), '600');
        ctx.fillText(line, c.x + c.w / 2, c.y + c.h / 2);
    } else {
        ctx.fillStyle = ui.textMuted;
        fitFont(ctx, t('passesLabel'), inner, 12, '600');
        ctx.fillText(t('passesLabel'), c.x + c.w / 2, c.y + c.h * 0.2);
        ctx.fillStyle = flash ? ui.accent : ui.text;
        ctx.font = '700 ' + Math.round(c.h * 0.36) + 'px ' + ui.fontMono;
        ctx.fillText(String(passes), c.x + c.w / 2, c.y + c.h * 0.5);
        ctx.fillStyle = ui.textMuted;
        fitFont(ctx, osc, inner, 12, '400');
        ctx.fillText(osc, c.x + c.w / 2, c.y + c.h * 0.8);
    }
}

// A switch on the bench: a label and a track (on: the knob at the right, coloured)
function drawSwitch(ctx, a, label, on, what, now) {
    var ui = tokens.interface;
    var dy = toolFrame(ctx, a, ui.surface, on ? ui.accent : ui.border, toolPressed.what === what && now < toolPressed.until);
    var sh = Math.min(18, a.h * 0.42), sw = sh * 1.8;
    var size = fitFont(ctx, label, a.w - sw - 22, 14, '600');
    var twoLines = size < 11;           // too narrow side by side: the switch goes under the words
    var sx, sy, tx, ty;
    if (twoLines) {
        size = fitFont(ctx, label, a.w - 10, 12, '600');
        sh = Math.min(sh, a.h * 0.32); sw = sh * 1.8;
        tx = a.x + a.w / 2; ty = a.y + a.h * 0.3 + dy / 2;
        sx = a.x + (a.w - sw) / 2; sy = a.y + a.h * 0.68 - sh / 2 + dy / 2;
    } else {
        var tw = ctx.measureText(label).width, total = tw + 8 + sw;
        tx = a.x + (a.w - total) / 2 + tw / 2; ty = a.y + a.h / 2 + dy / 2;
        sx = a.x + (a.w - total) / 2 + tw + 8; sy = a.y + (a.h - sh) / 2 + dy / 2;
    }
    ctx.fillStyle = ui.text;
    ctx.fillText(label, tx, ty);
    ctx.fillStyle = on ? ui.accent : ui.border;
    ctx.beginPath();
    window.SKUU_LAB.shapes.roundedRect(ctx, sx, sy, sw, sh, sh / 2);
    ctx.fill();
    ctx.fillStyle = ui.surface;
    ctx.beginPath();
    ctx.arc(on ? sx + sw - sh / 2 : sx + sh / 2, sy + sh / 2, sh / 2 - 2.5, 0, Math.PI * 2);
    ctx.fill();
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
