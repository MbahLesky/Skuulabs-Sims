/*
 * PC PART: contract
 *
 * One loose part for building a computer, seen from above as it lies on the mat:
 *   cpu     the processor: a square chip with a metal lid and a gold triangle in one corner
 *   cooler  the CPU cooler: aluminium fins under a fan
 *   ram     a memory (RAM) stick: a long board with black chips and gold contacts along one
 *           edge, with a notch a little off the middle so it fits its slot only one way round
 *   ssd     an M.2 solid-state drive: a small stick with a gold edge at one end
 *   psu     the power supply: a box with a fan grille and its bundle of cables
 *   paste   a syringe of thermal paste
 *   strap   an antistatic wrist strap: a band, a coiled cord and a clip
 *   plug    the power supply's big (24-pin) plug for the motherboard
 *
 * Inputs (props):
 *   kind     one of the names above (required)
 *   turn     cpu: quarter turns clockwise, 0 to 3. At 0 the triangle is at the bottom left.
 *   flipped  ram: true when the stick lies the other way round (the notch on the other side)
 *   spin     cooler: the fan's angle, in radians (a sim turns it while the computer runs)
 *   held     true while it is lifted in the hand: a bigger, softer shadow
 *
 * aspect(kind) gives the part's width / height, so a sim can give it a box of the right shape.
 * The part is drawn as big as fits in the box, in its middle.
 * Its sounds (sounds.*): seat (the CPU drops into its socket), latch (a RAM stick clicks in),
 * screw (screws driven in), plug (a connector pushed home), snap (the strap's clip),
 * squeeze (paste pressed out), lift (a part picked up). No physics.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var ASPECT = { cpu: 1, cooler: 1, ram: 5, ssd: 3.4, psu: 1.45, paste: 4.2, strap: 1.7, plug: 2.3 };

    function aspect(kind) { return ASPECT[kind] || 1; }

    // The largest box of the part's shape that fits in the middle of box
    function fit(box, kind) {
        var a = aspect(kind), w = box.w, h = box.w / a;
        if (h > box.h) { h = box.h; w = h * a; }
        return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w: w, h: h };
    }

    function rr(ctx, x, y, w, h, r) {
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
    }

    function outline(ctx, t) {
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // ---------- The parts ----------

    function drawCpu(ctx, b, props, t) {
        var turn = ((Math.round(props.turn || 0) % 4) + 4) % 4;
        ctx.save();
        ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
        ctx.rotate(turn * Math.PI / 2);
        var s = b.w, h = s / 2;
        // The green base, then the metal lid (the heat spreader)
        rr(ctx, -h, -h, s, s, s * 0.05);
        ctx.fillStyle = t.pcb;
        ctx.fill();
        outline(ctx, t);
        var lid = s * 0.72;
        rr(ctx, -lid / 2, -lid / 2, lid, lid, s * 0.06);
        ctx.fillStyle = t.heatsink;
        ctx.fill();
        ctx.strokeStyle = t.heatsinkSide;
        ctx.lineWidth = Math.max(1, s * 0.02);
        ctx.stroke();
        // Paste dot, if any, is drawn by the case; here the lid's maker's text: two faint lines
        ctx.fillStyle = t.heatsinkSide;
        ctx.fillRect(-lid * 0.3, -lid * 0.1, lid * 0.6, Math.max(1, s * 0.03));
        ctx.fillRect(-lid * 0.3, lid * 0.04, lid * 0.4, Math.max(1, s * 0.03));
        // The gold triangle, at the bottom-left corner when turn is 0
        var m = s * 0.04, a = s * 0.16;
        ctx.beginPath();
        ctx.moveTo(-h + m, h - m);
        ctx.lineTo(-h + m + a, h - m);
        ctx.lineTo(-h + m, h - m - a);
        ctx.closePath();
        ctx.fillStyle = t.gold;
        ctx.fill();
        ctx.restore();
    }

    function drawFan(ctx, cx, cy, r, spin, t) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = t.chip;
        ctx.fill();
        ctx.translate(cx, cy);
        ctx.rotate(spin || 0);
        ctx.fillStyle = t.fanBlade;
        ctx.strokeStyle = t.chipText;
        ctx.lineWidth = 0.8;
        for (var i = 0; i < 7; i++) {
            ctx.rotate(Math.PI * 2 / 7);
            ctx.beginPath();
            ctx.ellipse(r * 0.5, 0, r * 0.42, r * 0.17, 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
        ctx.fillStyle = t.caseMetal;
        ctx.fill();
        ctx.restore();
    }

    function drawCooler(ctx, b, props, t) {
        // The fins, as stripes, under a square fan frame
        rr(ctx, b.x, b.y, b.w, b.h, b.w * 0.06);
        ctx.fillStyle = t.heatsink;
        ctx.fill();
        outline(ctx, t);
        ctx.fillStyle = t.heatsinkSide;
        var n = 9;
        for (var i = 1; i < n; i++) ctx.fillRect(b.x + b.w * i / n - 0.5, b.y + 2, 1, b.h - 4);
        var r = b.w * 0.42;
        drawFan(ctx, b.x + b.w / 2, b.y + b.h / 2, r, props.spin, t);
        // The four corner screws
        ctx.fillStyle = t.heatsinkSide;
        [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].forEach(function (p) {
            ctx.beginPath();
            ctx.arc(b.x + b.w * p[0], b.y + b.h * p[1], Math.max(1.5, b.w * 0.035), 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // A row of black chips on a board, and gold contacts along its bottom edge
    function drawStick(ctx, b, t, chips, notchAt) {
        rr(ctx, b.x, b.y, b.w, b.h, Math.min(3, b.h * 0.1));
        ctx.fillStyle = t.pcb;
        ctx.fill();
        outline(ctx, t);
        var cw = b.w / (chips * 1.45), ch = b.h * 0.5;
        for (var i = 0; i < chips; i++) {
            var x = b.x + b.w * (i + 0.5) / chips - cw / 2;
            ctx.fillStyle = t.chip;
            ctx.fillRect(x, b.y + b.h * 0.12, cw, ch);
        }
        // Gold contacts with a gap (the notch) at notchAt (a share of the length)
        var cy = b.y + b.h * 0.76, chh = b.h * 0.2;
        ctx.fillStyle = t.gold;
        var pins = Math.max(8, Math.round(b.w / 4));
        for (var p = 0; p < pins; p++) {
            var px = b.x + b.w * 0.04 + (b.w * 0.92) * p / pins;
            if (notchAt !== null && Math.abs(px - (b.x + b.w * notchAt)) < b.w * 0.025) continue;
            ctx.fillRect(px, cy, Math.max(1, b.w * 0.92 / pins * 0.6), chh);
        }
        if (notchAt !== null) {
            // The notch: a cut in the edge
            ctx.fillStyle = t.antistaticMatEdge;
            ctx.fillRect(b.x + b.w * notchAt - b.w * 0.012, b.y + b.h * 0.84, b.w * 0.024, b.h * 0.16);
        }
    }

    function drawRam(ctx, b, props, t) {
        drawStick(ctx, b, t, 8, props.flipped ? 0.6 : 0.4);
    }

    function drawSsd(ctx, b, props, t) {
        rr(ctx, b.x, b.y, b.w, b.h, Math.min(3, b.h * 0.12));
        ctx.fillStyle = t.pcb;
        ctx.fill();
        outline(ctx, t);
        // Gold edge at the left end, the screw notch at the right end
        ctx.fillStyle = t.gold;
        ctx.fillRect(b.x + 1, b.y + b.h * 0.12, b.w * 0.07, b.h * 0.76);
        ctx.fillStyle = t.chip;
        ctx.fillRect(b.x + b.w * 0.16, b.y + b.h * 0.18, b.w * 0.26, b.h * 0.64);
        ctx.fillRect(b.x + b.w * 0.48, b.y + b.h * 0.18, b.w * 0.26, b.h * 0.64);
        ctx.fillStyle = t.labelPaper;
        ctx.fillRect(b.x + b.w * 0.5, b.y + b.h * 0.3, b.w * 0.22, b.h * 0.4);
        ctx.beginPath();
        ctx.arc(b.x + b.w, b.y + b.h / 2, b.h * 0.16, Math.PI / 2, Math.PI * 1.5);
        ctx.fillStyle = t.antistaticMatEdge;
        ctx.fill();
    }

    function drawPsu(ctx, b, props, t) {
        rr(ctx, b.x, b.y, b.w, b.h, b.h * 0.05);
        ctx.fillStyle = t.psuBody;
        ctx.fill();
        outline(ctx, t);
        // The fan grille
        var r = Math.min(b.w * 0.28, b.h * 0.4), cx = b.x + b.w * 0.36, cy = b.y + b.h * 0.5;
        ctx.strokeStyle = t.chipText;
        ctx.lineWidth = 1;
        for (var k = 1; k <= 4; k++) {
            ctx.beginPath();
            ctx.arc(cx, cy, r * k / 4, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
        ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
        ctx.stroke();
        // The label
        ctx.fillStyle = t.labelPaper;
        ctx.fillRect(b.x + b.w * 0.7, b.y + b.h * 0.22, b.w * 0.22, b.h * 0.3);
        ctx.fillStyle = t.chipText;
        ctx.fillRect(b.x + b.w * 0.73, b.y + b.h * 0.3, b.w * 0.16, Math.max(1, b.h * 0.03));
        ctx.fillRect(b.x + b.w * 0.73, b.y + b.h * 0.38, b.w * 0.12, Math.max(1, b.h * 0.03));
        // The cable bundle coming out of its front end (the left)
        ctx.fillStyle = t.cableBlack;
        ctx.fillRect(b.x + 1, b.y + b.h * 0.58, b.w * 0.1, b.h * 0.34);
    }

    function drawPaste(ctx, b, props, t) {
        // The barrel, the plunger and the nozzle
        var y = b.y + b.h * 0.25, h = b.h * 0.5;
        rr(ctx, b.x + b.w * 0.18, y, b.w * 0.6, h, h * 0.3);
        ctx.fillStyle = t.glass;
        ctx.fill();
        outline(ctx, t);
        ctx.fillStyle = t.thermalPaste;
        ctx.fillRect(b.x + b.w * 0.4, y + h * 0.15, b.w * 0.37, h * 0.7);
        ctx.fillStyle = t.heatsinkSide;
        ctx.fillRect(b.x, b.y + b.h * 0.1, b.w * 0.05, b.h * 0.8);
        ctx.fillRect(b.x + b.w * 0.05, b.y + b.h * 0.44, b.w * 0.14, b.h * 0.12);
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * 0.78, y + h * 0.2);
        ctx.lineTo(b.x + b.w, b.y + b.h * 0.46);
        ctx.lineTo(b.x + b.w, b.y + b.h * 0.54);
        ctx.lineTo(b.x + b.w * 0.78, y + h * 0.8);
        ctx.closePath();
        ctx.fillStyle = t.thermalPaste;
        ctx.fill();
        outline(ctx, t);
    }

    function drawStrap(ctx, b, props, t) {
        // The band (a loop), the coiled cord, the clip
        var r = b.h * 0.34, cx = b.x + r + 2, cy = b.y + b.h / 2;
        ctx.lineWidth = Math.max(3, b.h * 0.16);
        ctx.strokeStyle = t.strapBand;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = Math.max(1.5, b.h * 0.05);
        ctx.strokeStyle = t.strapBand;
        ctx.beginPath();
        var x0 = cx + r, x1 = b.x + b.w * 0.78, n = 7;
        ctx.moveTo(x0, cy);
        for (var i = 0; i < n; i++) {
            var xa = x0 + (x1 - x0) * (i + 0.5) / n, xb = x0 + (x1 - x0) * (i + 1) / n;
            ctx.quadraticCurveTo(xa, cy + (i % 2 ? -1 : 1) * b.h * 0.16, xb, cy);
        }
        ctx.stroke();
        // The clip
        ctx.fillStyle = t.rubber;
        rr(ctx, x1, cy - b.h * 0.12, b.w * 0.2, b.h * 0.24, b.h * 0.06);
        ctx.fill();
        outline(ctx, t);
        ctx.fillStyle = t.tapMetal;
        ctx.fillRect(b.x + b.w * 0.94, cy - b.h * 0.08, b.w * 0.06, b.h * 0.16);
    }

    function drawPlug(ctx, b, props, t) {
        rr(ctx, b.x, b.y, b.w, b.h, b.h * 0.1);
        ctx.fillStyle = t.cableBlack;
        ctx.fill();
        outline(ctx, t);
        // Two rows of twelve pin holes, and the latch
        ctx.fillStyle = t.socketPlastic;
        var cols = 12, cw = b.w * 0.9 / cols;
        for (var r = 0; r < 2; r++) for (var c = 0; c < cols; c++) {
            ctx.fillRect(b.x + b.w * 0.05 + c * cw + cw * 0.2, b.y + b.h * (0.22 + r * 0.34), cw * 0.6, b.h * 0.22);
        }
    }

    var DRAW = { cpu: drawCpu, cooler: drawCooler, ram: drawRam, ssd: drawSsd, psu: drawPsu, paste: drawPaste, strap: drawStrap, plug: drawPlug };

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var fn = DRAW[props.kind];
        if (!fn) return;
        var b = fit(box, props.kind);
        ctx.save();
        if (props.shadow !== false) {
            window.SKUU_LAB.shapes.softShadow(ctx, b.x + b.w / 2, b.y + b.h + (props.held ? 6 : 0), b.w * (props.held ? 0.6 : 0.5), Math.max(2, b.h * (props.held ? 0.3 : 0.15)));
        }
        fn(ctx, b, props, t);
        ctx.restore();
    }

    // ---------- Sounds ----------

    function engine() { return window.SKUU_LAB.sound; }
    // The CPU drops into its socket and the lever comes down: a soft knock, then a click
    function seat() {
        engine().tone({ freq: 220, to: 160, time: 0.08, loudness: 0.12, wave: 'triangle' });
        engine().burst({ from: 3500, to: 1500, time: 0.04, loudness: 0.12, delay: 0.18 });
    }
    // A RAM stick (or the SSD) clicks into its slot
    function latch() {
        engine().burst({ from: 5000, to: 2500, time: 0.03, loudness: 0.16 });
        engine().tone({ freq: 1400, time: 0.03, loudness: 0.05, wave: 'square', delay: 0.01 });
    }
    // Screws driven in: a few short rattles
    function screw() {
        for (var i = 0; i < 3; i++) engine().burst({ from: 2600, to: 900, time: 0.07, loudness: 0.07, delay: i * 0.11 });
    }
    // A connector pushed home: a low knock and a click
    function plug() {
        engine().tone({ freq: 150, to: 110, time: 0.06, loudness: 0.12, wave: 'triangle' });
        engine().burst({ from: 4200, to: 2000, time: 0.03, loudness: 0.13, delay: 0.06 });
    }
    // The strap's clip snaps shut
    function snap() { engine().burst({ from: 6000, to: 3000, time: 0.025, loudness: 0.15 }); }
    // Paste pressed out of the syringe: a short, soft hiss
    function squeeze() { engine().burst({ from: 700, to: 300, time: 0.25, loudness: 0.06 }); }
    // A part lifted off the mat
    function lift() { engine().burst({ from: 1800, to: 900, time: 0.04, loudness: 0.05 }); }

    window.SKUU_LAB.pcPart = {
        title: 'PC part',
        category: 'computing',
        description: 'A loose computer part seen from above: cpu, cooler, ram, ssd, psu, paste, strap or plug. Inputs: kind, turn (cpu), flipped (ram), spin (cooler), held. aspect(kind) gives its shape. Sounds: seat, latch, screw, plug, snap, squeeze, lift.',
        aspect: aspect,
        fit: fit,
        draw: draw,
        drawFan: drawFan,
        sounds: { seat: seat, latch: latch, screw: screw, plug: plug, snap: snap, squeeze: squeeze, lift: lift },
        soundDemos: [
            { label: 'CPU seated', play: seat },
            { label: 'RAM clicks in', play: latch },
            { label: 'Screws', play: screw },
            { label: 'Plug in', play: plug },
            { label: 'Strap clip', play: snap },
            { label: 'Paste', play: squeeze }
        ],
        specimens: [
            { label: 'Processor (CPU)', props: { kind: 'cpu' } },
            { label: 'CPU turned a quarter', props: { kind: 'cpu', turn: 1 } },
            { label: 'CPU cooler', props: { kind: 'cooler', spin: 0.4 } },
            { label: 'RAM stick', props: { kind: 'ram' } },
            { label: 'RAM stick, other way round', props: { kind: 'ram', flipped: true } },
            { label: 'M.2 SSD', props: { kind: 'ssd' } },
            { label: 'Power supply', props: { kind: 'psu' } },
            { label: 'Thermal paste', props: { kind: 'paste' } },
            { label: 'Wrist strap', props: { kind: 'strap' } },
            { label: '24-pin plug, held', props: { kind: 'plug', held: true } }
        ]
    };
})();
