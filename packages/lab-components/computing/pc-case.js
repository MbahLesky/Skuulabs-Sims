/*
 * PC CASE: contract
 *
 * A tower computer case lying open on its side, so the motherboard inside is seen face on.
 * The motherboard has, from the front of the case (left) to the back (right): the big 24-pin
 * power connector, two long memory (RAM) slots, and the square processor (CPU) socket with a
 * gold triangle in one corner. Lower down: an M.2 slot for a solid-state drive and two
 * expansion slots. At the bottom is the bay for the power supply. On the top, at the front:
 * the power button and its light.
 *
 * Inputs (props), all optional (an empty case by default):
 *   cpu      true: the processor is in its socket
 *   turn     the processor's quarter turns (0 is the right way, the triangles together)
 *   paste    0 none, 1 a dot of thermal paste on the processor, 2 paste spread flat (a cooler
 *            was on it and came off)
 *   cooler   true: the CPU cooler is fitted over the processor
 *   ram      [slot 0, slot 1]: true where a RAM stick is in
 *   ssd      true: the M.2 drive is in its slot
 *   psu      true: the power supply is in its bay
 *   plug     true: its 24-pin plug is in the motherboard's connector (needs psu)
 *   on       true: switched on (the light shows, the fan turns)
 *   spin     the cooler fan's angle, in radians
 *   clip     true: an antistatic wrist strap is clipped to the case (its cord runs off the bottom)
 *   plugAt   { x, y }: the plug is held there, away from its place; the cable runs to it and
 *            the plug itself is left for the sim to draw in the hand
 *
 * layout(box) gives where everything is, for a sim to put parts there and to aim at:
 *   frame, inner, board, socket, cpu, cooler, ram (two slot boxes), ramStick (two),
 *   power (the connector), plug (the plug in it), m2, ssd, bay, psu, plugRest (the loose plug),
 *   cableFrom (where the cables leave the power supply), button, led, clip,
 *   areas: { power, ram, socket, m2, psu } boxes that share out the whole case, as a grid:
 *   three side by side at the top, the M.2 band under them, the power supply bay at the bottom.
 * Its sounds: sounds.fan(level) (a hum while level > 0), sounds.button(), sounds.beep(long).
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function rr(ctx, x, y, w, h, r) {
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
    }

    function layout(box) {
        var f = Math.max(4, box.w * 0.035);
        var topH = Math.max(14, box.h * 0.05);
        var inner = { x: box.x + f, y: box.y + topH, w: box.w - 2 * f, h: box.h - topH - f };
        var board = { x: inner.x + inner.w * 0.04, y: inner.y + inner.h * 0.03, w: inner.w * 0.92, h: inner.h * 0.67 };
        var bay = { x: inner.x, y: inner.y + inner.h * 0.74, w: inner.w, h: inner.h * 0.26 };
        var B = function (fx, fy, fw, fh) { return { x: board.x + board.w * fx, y: board.y + board.h * fy, w: board.w * fw, h: board.h * fh }; };

        var s = Math.min(board.w * 0.3, board.h * 0.3);
        var scx = board.x + board.w * 0.73, scy = board.y + board.h * 0.25;
        var socket = { x: scx - s / 2, y: scy - s / 2, w: s, h: s };
        var cpu = { x: socket.x + s * 0.1, y: socket.y + s * 0.1, w: s * 0.8, h: s * 0.8 };
        var cs = s * 1.45;
        var cooler = { x: scx - cs / 2, y: scy - cs / 2, w: cs, h: cs };
        var ram = [B(0.355, 0.05, 0.045, 0.42), B(0.445, 0.05, 0.045, 0.42)];
        var ramStick = ram.map(function (r) { return { x: r.x - r.w * 0.25, y: r.y - r.h * 0.04, w: r.w * 1.5, h: r.h * 1.02 }; });
        var power = B(0.08, 0.1, 0.075, 0.28);
        var plug = { x: power.x - power.w * 0.1, y: power.y + power.h * 0.02, w: power.w * 1.2, h: power.h * 0.96 };
        var m2 = B(0.3, 0.6, 0.42, 0.045);
        var ssdH = m2.w / 3.4;
        var ssd = { x: m2.x, y: m2.y + m2.h / 2 - ssdH / 2, w: m2.w, h: ssdH };
        var ph = bay.h * 0.78, pw = Math.min(bay.w * 0.55, ph * 1.45);
        var psu = { x: bay.x + bay.w - pw - bay.w * 0.03, y: bay.y + bay.h * 0.13, w: pw, h: ph };
        var restW = Math.min(bay.w * 0.26, psu.x - bay.x - bay.w * 0.08);
        var plugRest = { x: bay.x + bay.w * 0.05, y: bay.y + bay.h * 0.18, w: restW, h: restW / 2.3 };
        var cableFrom = { x: psu.x + psu.w * 0.05, y: psu.y + psu.h * 0.75 };
        var br = Math.max(5, topH * 0.32);
        var button = { x: box.x + box.w * 0.1, y: box.y + topH / 2 - br, w: br * 2, h: br * 2 };
        var led = { x: button.x + button.w + br, y: box.y + topH / 2 - 2, w: Math.max(6, br * 0.9), h: 4 };
        var clip = { x: bay.x + bay.w * 0.05, y: bay.y + bay.h * 0.68, w: box.w * 0.14, h: box.w * 0.05 };

        // The areas share out the whole case: top row (power, ram, socket) down to the middle
        // of the board, then the M.2 band, then the power supply bay
        var split = board.y + board.h * 0.5, xa = board.x + board.w * 0.25, xb = board.x + board.w * 0.58;
        var areas = {
            power: { x: box.x, y: box.y, w: xa - box.x, h: split - box.y },
            ram: { x: xa, y: box.y, w: xb - xa, h: split - box.y },
            socket: { x: xb, y: box.y, w: box.x + box.w - xb, h: split - box.y },
            m2: { x: box.x, y: split, w: box.w, h: bay.y - split },
            psu: { x: box.x, y: bay.y, w: box.w, h: box.y + box.h - bay.y }
        };
        return { frame: f, topH: topH, inner: inner, board: board, bay: bay, socket: socket, cpu: cpu, cooler: cooler,
            ram: ram, ramStick: ramStick, power: power, plug: plug, m2: m2, ssd: ssd, psu: psu, plugRest: plugRest,
            cableFrom: cableFrom, button: button, led: led, clip: clip, areas: areas };
    }

    // A part drawn standing up (turned a quarter): a RAM stick in its slot, the plug in its connector
    function upright(ctx, kind, b, props) {
        ctx.save();
        ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
        ctx.rotate(-Math.PI / 2);
        var p = { kind: kind, shadow: false };
        for (var k in props) p[k] = props[k];
        window.SKUU_LAB.pcPart.draw(ctx, { x: -b.h / 2, y: -b.w / 2, w: b.h, h: b.w }, p);
        ctx.restore();
    }

    function drawBoard(ctx, L, t) {
        var b = L.board;
        rr(ctx, b.x, b.y, b.w, b.h, 3);
        ctx.fillStyle = t.pcb;
        ctx.fill();
        ctx.strokeStyle = t.pcbDark;
        ctx.lineWidth = 2;
        ctx.stroke();
        // A few copper tracks, for the look
        ctx.strokeStyle = t.pcbDark;
        ctx.lineWidth = 1;
        for (var i = 0; i < 6; i++) {
            var y = b.y + b.h * (0.52 + i * 0.07);
            ctx.beginPath();
            ctx.moveTo(b.x + b.w * 0.05, y);
            ctx.lineTo(b.x + b.w * 0.25, y);
            ctx.lineTo(b.x + b.w * 0.3, y - b.h * 0.03);
            ctx.stroke();
        }
        // The back panel (I/O) at the back edge, the chipset's heatsink, the expansion slots
        ctx.fillStyle = t.heatsinkSide;
        ctx.fillRect(b.x + b.w * 0.93, b.y + b.h * 0.04, b.w * 0.05, b.h * 0.4);
        ctx.fillStyle = t.heatsink;
        rr(ctx, b.x + b.w * 0.08, b.y + b.h * 0.66, b.w * 0.14, b.w * 0.14, 3);
        ctx.fill();
        ctx.fillStyle = t.chip;
        [0.78, 0.9].forEach(function (fy) {
            ctx.fillRect(b.x + b.w * 0.3, b.y + b.h * fy, b.w * 0.6, Math.max(3, b.h * 0.03));
        });
        // The CPU socket: a frame, a grid of contacts, and the triangle mark at its bottom left
        var s = L.socket;
        ctx.fillStyle = t.socketPlastic;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = t.heatsinkSide;
        ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
        ctx.fillStyle = t.gold;
        var n = 8, c = L.cpu;
        for (var r = 0; r < n; r++) for (var q = 0; q < n; q++) {
            ctx.fillRect(c.x + c.w * (q + 0.35) / n, c.y + c.h * (r + 0.35) / n, Math.max(1, c.w / n * 0.3), Math.max(1, c.h / n * 0.3));
        }
        var a = s.w * 0.13;
        ctx.beginPath();
        ctx.moveTo(s.x - 1, s.y + s.h + 1);
        ctx.lineTo(s.x - 1 + a, s.y + s.h + 1);
        ctx.lineTo(s.x - 1, s.y + s.h + 1 - a);
        ctx.closePath();
        ctx.fillStyle = t.gold;
        ctx.fill();
        // The lever along the socket's right side
        ctx.strokeStyle = t.tapMetal;
        ctx.lineWidth = Math.max(1.5, s.w * 0.03);
        ctx.beginPath();
        ctx.moveTo(s.x + s.w + 3, s.y + s.h);
        ctx.lineTo(s.x + s.w + 3, s.y);
        ctx.stroke();
        // The RAM slots, with their latches at the ends
        L.ram.forEach(function (sl) {
            ctx.fillStyle = t.chip;
            ctx.fillRect(sl.x, sl.y, sl.w, sl.h);
            ctx.fillStyle = t.socketPlastic;
            ctx.fillRect(sl.x - 1, sl.y - 3, sl.w + 2, 4);
            ctx.fillRect(sl.x - 1, sl.y + sl.h - 1, sl.w + 2, 4);
            // The key: a little bar across the slot, a bit off the middle
            ctx.fillRect(sl.x, sl.y + sl.h * 0.6, sl.w, 2);
        });
        // The 24-pin power connector
        var p = L.power;
        ctx.fillStyle = t.socketPlastic;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = t.chip;
        for (var k = 0; k < 12; k++) for (var col = 0; col < 2; col++) {
            ctx.fillRect(p.x + p.w * (0.18 + col * 0.38), p.y + p.h * (0.04 + k * 0.08), p.w * 0.26, p.h * 0.055);
        }
        // The M.2 slot and its screw post
        var m = L.m2;
        ctx.fillStyle = t.chip;
        ctx.fillRect(m.x - 2, m.y - m.h * 0.4, Math.max(5, m.w * 0.06), m.h * 1.8);
        ctx.strokeStyle = t.socketPlastic;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(m.x + 0.5, m.y + m.h / 2 - L.ssd.h / 2 + 0.5, m.w - 1, L.ssd.h - 1);
        ctx.setLineDash([]);
        ctx.fillStyle = t.gold;
        ctx.beginPath();
        ctx.arc(m.x + m.w, m.y + m.h / 2, Math.max(2, m.h * 0.5), 0, Math.PI * 2);
        ctx.fill();
    }

    // The cable from the power supply to its plug (in the connector, or lying loose)
    function drawCable(ctx, L, t, plugged, held) {
        var a = L.cableFrom, end = held || (plugged ? { x: L.plug.x + L.plug.w / 2, y: L.plug.y + L.plug.h } : { x: L.plugRest.x + L.plugRest.w, y: L.plugRest.y + L.plugRest.h / 2 });
        ctx.save();
        ctx.strokeStyle = t.cableBlack;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(4, L.power.w * 0.55);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        if (held) ctx.bezierCurveTo(a.x - 30, a.y, end.x, end.y + 40, end.x, end.y);
        else if (plugged) ctx.bezierCurveTo(end.x, a.y, end.x, L.bay.y, end.x, end.y);   // up the front edge of the board
        else ctx.bezierCurveTo(a.x - 20, a.y, end.x + 25, end.y, end.x, end.y);
        ctx.stroke();
        ctx.restore();
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var part = window.SKUU_LAB.pcPart;
        var L = layout(box);
        ctx.save();
        window.SKUU_LAB.shapes.softShadow(ctx, box.x + box.w / 2, box.y + box.h, box.w * 0.55, Math.max(3, box.h * 0.03));
        // The frame and the inside
        rr(ctx, box.x, box.y, box.w, box.h, 6);
        ctx.fillStyle = t.caseMetal;
        ctx.fill();
        ctx.strokeStyle = t.caseMetalSide;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = t.caseInside;
        ctx.fillRect(L.inner.x, L.inner.y, L.inner.w, L.inner.h);
        drawBoard(ctx, L, t);
        // The power supply bay
        ctx.fillStyle = t.caseMetalSide;
        ctx.fillRect(L.bay.x, L.bay.y, L.bay.w, L.bay.h);
        ctx.strokeStyle = t.caseMetal;
        ctx.lineWidth = 2;
        ctx.strokeRect(L.bay.x + 1, L.bay.y + 1, L.bay.w - 2, L.bay.h - 2);

        // What is fitted
        if (props.cpu) part.draw(ctx, L.cpu, { kind: 'cpu', turn: props.turn || 0, shadow: false });
        if (props.cpu && props.paste && !props.cooler) {
            ctx.fillStyle = t.thermalPaste;
            ctx.beginPath();
            var spread = props.paste === 2;
            ctx.arc(L.cpu.x + L.cpu.w / 2, L.cpu.y + L.cpu.h / 2, L.cpu.w * (spread ? 0.3 : 0.1), 0, Math.PI * 2);
            ctx.globalAlpha = spread ? 0.75 : 1;
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        (props.ram || []).forEach(function (on, k) { if (on && L.ramStick[k]) upright(ctx, 'ram', L.ramStick[k], {}); });
        if (props.ssd) part.draw(ctx, L.ssd, { kind: 'ssd', shadow: false });
        if (props.cooler) part.draw(ctx, L.cooler, { kind: 'cooler', spin: props.spin || 0 });
        if (props.psu) {
            part.draw(ctx, L.psu, { kind: 'psu', shadow: false });
            drawCable(ctx, L, t, !!props.plug, props.plugAt);
            if (props.plugAt) { /* the plug is in a hand: the sim draws it there */ }
            else if (props.plug) upright(ctx, 'plug', L.plug, {});
            else part.draw(ctx, L.plugRest, { kind: 'plug' });
        }

        // The top: the power button and its light
        ctx.fillStyle = t.caseMetalSide;
        ctx.fillRect(box.x + 2, box.y + 2, box.w - 4, L.topH - 3);
        var b = L.button;
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, Math.PI * 2);
        ctx.fillStyle = t.tapMetal;
        ctx.fill();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = 1;
        ctx.stroke();
        // The power symbol on the button
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = Math.max(1, b.w * 0.1);
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w * 0.26, -Math.PI * 0.3, Math.PI * 1.3);
        ctx.moveTo(b.x + b.w / 2, b.y + b.h * 0.18);
        ctx.lineTo(b.x + b.w / 2, b.y + b.h * 0.5);
        ctx.stroke();
        ctx.fillStyle = props.on ? t.ledGreen : t.ledOff;
        ctx.fillRect(L.led.x, L.led.y, L.led.w, L.led.h);

        // A wrist strap clipped to the case, its cord running down off the bench
        if (props.clip) {
            var c = L.clip;
            ctx.strokeStyle = t.strapBand;
            ctx.lineWidth = Math.max(1.5, c.h * 0.25);
            ctx.beginPath();
            ctx.moveTo(c.x + c.w * 0.1, c.y + c.h / 2);
            ctx.bezierCurveTo(c.x - c.w * 0.3, c.y + c.h * 2, c.x + c.w * 0.4, box.y + box.h - 6, c.x + c.w * 0.2, box.y + box.h);
            ctx.stroke();
            ctx.fillStyle = t.rubber;
            rr(ctx, c.x, c.y, c.w, c.h, c.h * 0.3);
            ctx.fill();
            ctx.strokeStyle = t.glassOutline;
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.restore();
    }

    // ---------- Sounds ----------

    function engine() { return window.SKUU_LAB.sound; }
    // The fans' hum while the computer runs (level 0 stops it)
    function fan(level) { engine().loop('pcFan', level, { freq: 420, q: 0.7, wobble: 25, gain: 0.1 }); }
    // The power button pressed
    function button() {
        engine().burst({ from: 3000, to: 1200, time: 0.03, loudness: 0.14 });
        engine().tone({ freq: 600, time: 0.02, loudness: 0.04, wave: 'square', delay: 0.01 });
    }
    // The start-up beep: short (all is well) or long (a fault)
    function beep(long, delay) {
        engine().tone({ freq: 1000, time: long ? 0.55 : 0.12, loudness: 0.05, wave: 'square', delay: delay || 0 });
    }

    var fanOn = false;
    function fanDemo() { fanOn = !fanOn; fan(fanOn ? 1 : 0); if (fanOn) setTimeout(function () { fanOn = false; fan(0); }, 1500); }

    window.SKUU_LAB.pcCase = {
        title: 'PC case',
        category: 'computing',
        description: 'An open tower case with its motherboard: CPU socket, two RAM slots, 24-pin power connector, M.2 slot, power supply bay, power button. Inputs: cpu, turn, paste, cooler, ram, ssd, psu, plug, on, spin, clip. layout(box) gives every slot and areas (a grid of drop areas). Sounds: fan(level), button(), beep(long).',
        layout: layout,
        draw: draw,
        sounds: { fan: fan, button: button, beep: beep },
        soundDemos: [
            { label: 'Power button', play: button },
            { label: 'Fans (1.5 s)', play: fanDemo },
            { label: 'Beep: all well', play: function () { beep(false); } },
            { label: 'Beeps: no memory', play: function () { beep(true); beep(true, 0.8); beep(true, 1.6); } }
        ],
        specimens: [
            { label: 'Empty', props: {} },
            { label: 'CPU in, paste on it', props: { cpu: true, paste: 1 } },
            { label: 'Built, unplugged', props: { cpu: true, paste: 1, cooler: true, ram: [true, false], ssd: true, psu: true } },
            { label: 'Built and running, strap clipped on', props: { cpu: true, paste: 1, cooler: true, ram: [true, true], ssd: true, psu: true, plug: true, on: true, spin: 0.6, clip: true } }
        ]
    };
})();
