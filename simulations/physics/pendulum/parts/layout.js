// LAYOUT: where everything goes on the bench, worked out from the canvas size.
// Part of the Simple pendulum sim (see parts/state.js).
//
// Left to right: the retort stand, its clamp holding the split cork, the pendulum hanging
// from it, the metre rule hanging beside the thread (0 at the bottom of the cork), and a
// magnifier on the rule at the height of the bob. The stopwatch stands on the bench: under the
// step card on a wide bench, at the left on a narrow one.

var lastLayout = null;

function sceneLayout(w, h) {
    var lab = window.SKUU_LAB;
    var L = { w: w, h: h };
    L.benchY = Math.round(h * 0.9);
    L.benchTop = Math.max(6, h * 0.02);
    var wide = w > 560;

    // On a wide bench the step card covers the top right (at most 300px or 46% wide:
    // parts/panel.js, shell.css): the pendulum, its rule and the magnifier keep left of it
    L.lensR = Math.max(44, Math.min(78, Math.min(w, h) * 0.14));
    L.ruleW = Math.max(22, Math.min(32, w * 0.035));
    var free = wide ? w - Math.min(300, w * 0.46) - 16 : w;
    var rightOfPivot = 11 + L.ruleW + 10 + L.lensR * 2 + 8;

    // The pendulum: the point of suspension, and how many pixels a centimetre is
    var px = wide ? Math.min(w * 0.3, free - rightOfPivot) : w * 0.42;
    L.pivot = { x: Math.round(px), y: Math.round(Math.max(28, h * 0.07)) };
    L.pxPerCm = (L.benchY - 10 - L.pivot.y) / (LIM.maxLength + LIM.bobDiameter);
    L.bobR = LIM.bobDiameter / 2 * L.pxPerCm;
    L.bobDrawR = Math.max(5, L.bobR);            // never too small to see and catch
    L.penBox = { x: L.pivot.x - 40, y: L.pivot.y, w: 80, h: L.benchY - L.pivot.y };

    // The stand: its clamp's jaws on the pivot
    var reach = Math.min(w * 0.16, 110, L.pivot.x * 0.7);
    L.standBox = { x: L.pivot.x - reach / 0.85, y: L.pivot.y - 24, w: reach / 0.85, h: L.benchY - L.pivot.y + 24 };
    L.clampAt = 16 / L.standBox.h;

    // The metre rule beside the thread, 0 at the bottom of the cork
    L.ruleBox = { x: L.pivot.x + Math.max(L.bobDrawR, 6) + 5, y: L.pivot.y, w: L.ruleW, h: L.benchY - L.pivot.y };
    L.ruleTo = L.ruleBox.h / L.pxPerCm;

    // The magnifier on the rule: shows 2.4 cm either side of where it looks, so the millimetre
    // marks and the bob's edges can be read
    L.lensSpan = 2.4;
    L.lensX = L.ruleBox.x + L.ruleW + L.lensR + 10;

    // The stopwatch on the bench: right of the magnifier (under the card) on a wide bench,
    // at the left on a narrow one
    var sw = Math.max(64, Math.min(wide ? 130 : 96, w * 0.2, h * 0.24));
    var sx = wide ? Math.min(L.lensX + L.lensR + 16, w - sw - 8) : 8;
    L.watchBox = { x: sx, y: L.benchY - sw / 0.82, w: sw, h: sw / 0.82 };
    L.watch = lab.stopwatch.layout(L.watchBox);
    toolsLayout(L, wide);
    return L;
}

// The bench's own buttons, by the stopwatch: the swing counter (only while its toggle is on),
// Release, Auto-start and the Counter toggle. Right of the stopwatch where there is room (a
// wide bench), else stacked above it, kept left of the stand. Each is at least 36px tall, so
// a finger finds it.
function toolsLayout(L, wide) {
    var wb = L.watchBox;
    var btnH = Math.round(model.clamp(L.h * 0.07, 36, 46));
    var countH = Math.round(btnH * 1.35);
    var gap = 8;
    var x, y, colW;
    var roomRight = L.w - (wb.x + wb.w) - 20;
    if (wide && roomRight >= 110) {
        x = wb.x + wb.w + 12;
        colW = Math.min(160, roomRight);
        y = L.benchY - 4 - (btnH * 3 + gap * 2);
        // The counter goes above the buttons, so they stay where they are when it shows
        L.counterBox = { x: x, y: y - gap - countH, w: colW, h: countH };
    } else {
        // Above the stopwatch, with the counter on one line along the front of the bench
        x = wb.x;
        colW = Math.max(wb.w, Math.min(130, L.standBox.x - 8 - x));
        if (wide) colW = Math.max(wb.w, 110);
        x = Math.min(x, L.w - 8 - colW);
        y = wb.y - gap - (btnH * 3 + gap * 2);
        var frontY = L.benchY + L.benchTop + 3;
        L.counterBox = { x: 8, y: frontY, w: L.w - 16, h: Math.max(20, L.h - frontY - 3), inline: true };
    }
    L.releaseBox = { x: x, y: y, w: colW, h: btnH };
    L.autoBox = { x: x, y: y + btnH + gap, w: colW, h: btnH };
    L.counterToggleBox = { x: x, y: y + (btnH + gap) * 2, w: colW, h: btnH };
}

// Where the bob is now (its centre), for a length in cm and an angle
function bobAt(L, lengthCm, angle) {
    var len = lengthCm * L.pxPerCm;
    return { x: L.pivot.x + Math.sin(angle) * len, y: L.pivot.y + Math.cos(angle) * len, r: L.bobDrawR };
}

// The magnifier's circle, at the height of the bob (kept on the canvas)
function lensBox(L) {
    var y = model.clamp(L.pivot.y + state.length * L.pxPerCm, L.lensR + 4, L.benchY - L.lensR - 4);
    return { x: L.lensX - L.lensR, y: y - L.lensR, w: L.lensR * 2, h: L.lensR * 2, cx: L.lensX, cy: y, r: L.lensR };
}
