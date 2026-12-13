/*
 * WATER BATH: contract
 *
 * A beaker of hot water on an electric hot plate, to heat test tubes (e.g. Benedict's test).
 * The hot plate has a small timer display, as a stopwatch beside the bath would.
 *
 * Inputs (props):
 *   part     'back' (the hot plate, the glass and the water behind the tubes: draw it first),
 *            'front' (the water in front of the tubes, the outline, the steam and the display:
 *            draw it after the tubes), or 'all' (default, for the showcase).
 *   slots    how many tubes it holds side by side. Default 2.
 *   on       the heater is on (a red lamp, steam). Default true.
 *   display  text on the timer, e.g. '1:20'. Default '' (blank).
 *   t        a time in ms, to move the steam. Default 0.
 *
 * layout(box, slots) gives tubes[i] (the box a tube stands in), the beaker, and the plate.
 * No physics: the sim decides the time and what the heat does.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box, slots) {
        var n = slots || 2;
        var plateH = Math.max(14, box.h * 0.16);
        var bw = box.w * 0.86;
        var beaker = { x: box.x + (box.w - bw) / 2, y: box.y + box.h * 0.38, w: bw, h: box.h * 0.62 - plateH };
        var wall = Math.max(1.5, bw * 0.03);
        var lay = {
            n: n, plate: { x: box.x, y: box.y + box.h - plateH, w: box.w, h: plateH },
            beaker: beaker, wall: wall,
            waterY: beaker.y + beaker.h * 0.22,
            tubes: []
        };
        var pitch = (bw - wall * 2) / n;
        var tubeH = box.h - plateH - wall - box.h * 0.02;
        var tubeW = Math.min(pitch * 0.6, tubeH * 0.17);
        for (var i = 0; i < n; i++) {
            var cx = beaker.x + wall + pitch * (i + 0.5);
            lay.tubes.push({ x: cx - tubeW / 2, y: beaker.y + beaker.h - wall - tubeH, w: tubeW, h: tubeH, cx: cx });
        }
        return lay;
    }

    function beakerPath(ctx, b) {
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x, b.y + b.h);
        ctx.lineTo(b.x + b.w, b.y + b.h);
        ctx.lineTo(b.x + b.w, b.y);
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var ui = window.SKUU_TOKENS.interface;
        var lay = layout(box, props.slots);
        var part = props.part || 'all';
        var b = lay.beaker, on = props.on !== false;
        var lw = parseFloat(t.outlineWidth);
        ctx.save();
        if (part !== 'front') {
            // The hot plate, its lamp and its timer
            var p = lay.plate;
            ctx.fillStyle = t.hotPlateSide;
            ctx.fillRect(p.x, p.y + p.h * 0.3, p.w, p.h * 0.7);
            ctx.fillStyle = t.hotPlate;
            ctx.fillRect(p.x + p.w * 0.04, p.y, p.w * 0.92, p.h * 0.32);
            ctx.strokeStyle = t.glassOutline;
            ctx.lineWidth = 1.2;
            ctx.strokeRect(p.x, p.y + p.h * 0.3, p.w, p.h * 0.7);
            // The glass and the water behind the tubes
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = t.glass;
            ctx.fillRect(b.x, b.y, b.w, b.h);
            ctx.globalAlpha = 1;
            window.SKUU_LAB.water.fill(ctx, {
                clip: function (c) { c.rect(b.x + lay.wall, b.y, b.w - lay.wall * 2, b.h - lay.wall); },
                left: b.x, right: b.x + b.w, surfaceY: lay.waterY, bottomY: b.y + b.h, alpha: 0.55
            });
        }
        if (part !== 'back') {
            // The water in front of the tubes: lighter, so the tubes show through it
            window.SKUU_LAB.water.fill(ctx, {
                clip: function (c) { c.rect(b.x + lay.wall, b.y, b.w - lay.wall * 2, b.h - lay.wall); },
                left: b.x, right: b.x + b.w, surfaceY: lay.waterY, bottomY: b.y + b.h, alpha: 0.28, surfaceLine: true
            });
            ctx.strokeStyle = t.glassOutline;
            ctx.lineWidth = lw;
            ctx.lineJoin = 'round';
            ctx.beginPath();
            beakerPath(ctx, b);
            ctx.stroke();
            // Bubbles and steam while it is on
            if (on) {
                var time = props.t || 0;
                ctx.fillStyle = t.glassHighlight;
                for (var i = 0; i < 5; i++) {
                    var bx = b.x + b.w * (0.12 + 0.19 * i);
                    var by = b.y + b.h - ((time / 9 + i * 37) % (b.h - (lay.waterY - b.y))) - 3;
                    ctx.globalAlpha = 0.7;
                    ctx.beginPath();
                    ctx.arc(bx, by, Math.max(1, b.w * 0.012), 0, 2 * Math.PI);
                    ctx.fill();
                }
                ctx.strokeStyle = t.steam;
                ctx.lineWidth = Math.max(2, b.w * 0.025);
                ctx.lineCap = 'round';
                for (var s = 0; s < 3; s++) {
                    var phase = ((time / 1400) + s / 3) % 1;
                    var sx = b.x + b.w * (0.25 + 0.25 * s);
                    var sy = b.y - phase * b.h * 0.35;
                    ctx.globalAlpha = 0.8 * (1 - phase);
                    ctx.beginPath();
                    ctx.moveTo(sx, sy);
                    ctx.quadraticCurveTo(sx + b.w * 0.05, sy - b.h * 0.06, sx, sy - b.h * 0.12);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
            }
            // The lamp and the timer display on the plate
            var pl = lay.plate;
            ctx.fillStyle = on ? t.hotPlateLamp : t.hotPlateSide;
            ctx.beginPath();
            ctx.arc(pl.x + pl.w * 0.12, pl.y + pl.h * 0.65, Math.max(2, pl.h * 0.14), 0, 2 * Math.PI);
            ctx.fill();
            var dw = pl.w * 0.42, dh = pl.h * 0.5;
            var dx = pl.x + pl.w * 0.52, dy = pl.y + pl.h * 0.4;
            ctx.fillStyle = t.balanceScreen;
            ctx.fillRect(dx, dy, dw, dh);
            if (props.display) {
                ctx.fillStyle = t.balanceDigits;
                ctx.font = '700 ' + Math.max(8, Math.min(dh * 0.85, dw / 3.2)) + 'px ' + ui.fontMono;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(props.display, dx + dw / 2, dy + dh / 2 + 0.5);
            }
        }
        ctx.restore();
    }

    // ---------- Its sounds (from the sound engine, core/sound.js) ----------
    function engine() { return window.SKUU_LAB.sound; }

    // The hot water simmering: a soft low rumble while the heater is on.
    //   level 0 (off or cold) to 1 (hottest). Call when it changes; 0 fades it out.
    function simmer(level) {
        engine().loop('waterBath', level * 0.6, { freq: 260 + 140 * level, q: 0.9, wobble: 90, gain: 0.12 });
    }

    // Now and then a small bubble rises in the hot water. Call once a frame with the time
    // passed (s) and the level; it decides when a bubble pops (more often when hotter).
    function bubbles(dt, level) {
        if (level <= 0 || Math.random() > dt * 6 * level) return;
        var pitch = 350 + Math.random() * 500;
        engine().tone({ freq: pitch, to: pitch * 1.7, time: 0.07, loudness: 0.04 + 0.05 * level });
    }

    // The hot plate's knob or button clicks to a new setting
    function knob() {
        engine().tone({ freq: 1400, to: 900, time: 0.025, loudness: 0.12, wave: 'square' });
        engine().burst({ from: 3000, to: 1500, time: 0.02, loudness: 0.08 });
    }

    window.SKUU_LAB.waterBath = {
        title: 'Water bath',
        category: 'fittings',
        description: 'A beaker of hot water on a hot plate with a timer, to heat test tubes. Draw part "back", the tubes, then part "front". Inputs: part, slots, on, display, t. Its sounds: sounds.simmer(level), sounds.bubbles(dt, level), sounds.knob().',
        layout: layout,
        draw: draw,
        sounds: { simmer: simmer, bubbles: bubbles, knob: knob },
        soundDemos: [
            { label: 'Simmering', play: function () { simmer(0.8); var n = 0;
                var id = setInterval(function () { bubbles(0.05, 0.8); if (++n > 40) { clearInterval(id); simmer(0); } }, 50); } },
            { label: 'Knob click', play: knob }
        ],
        specimens: [
            { label: 'On, timer at 1:20', props: { display: '1:20', t: 600 } },
            { label: 'Off', props: { on: false } }
        ]
    };
})();
