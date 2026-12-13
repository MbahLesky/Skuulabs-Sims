/*
 * SPINNER: contract
 *
 * A probability spinner seen from above: a square card with a circle cut into coloured
 * sectors, and an arrow on a pin in the middle that is flicked round and stops on a sector.
 *
 * Inputs (props):
 *   sectors  the sectors, clockwise from the top: [{ size (degrees), colour (an apparatus
 *            token name, e.g. 'spinnerRed'), label (text, optional) }]. Their sizes should
 *            add up to 360. Default: four equal sectors.
 *   angle    where the arrow points, in radians, clockwise from the top. Default 0.
 *   glow     true to show it as the thing to press (a faint ring). Default false.
 *
 * Labels are written in their sectors (so the colours never have to be told apart by colour
 * alone); their words come from the sim. layout(box) gives cx, cy, r (the circle).
 * Its sounds (sounds.*): flick (the arrow flicked), ticks(time) (the arrow clicking round,
 * slower and slower, for time seconds). No physics: the sim decides where it stops.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var DEFAULT = [
        { size: 90, colour: 'spinnerRed' }, { size: 90, colour: 'spinnerBlue' },
        { size: 90, colour: 'spinnerYellow' }, { size: 90, colour: 'spinnerGreen' }
    ];

    function layout(box) {
        var s = Math.min(box.w, box.h);
        return { card: { x: box.x + (box.w - s) / 2, y: box.y + (box.h - s) / 2, w: s, h: s },
            cx: box.x + box.w / 2, cy: box.y + box.h / 2, r: s * 0.44 };
    }

    // Which sector an arrow angle points into (index), for sectors clockwise from the top
    function sectorAt(sectors, angle) {
        var deg = ((angle * 180 / Math.PI) % 360 + 360) % 360, from = 0;
        for (var i = 0; i < sectors.length; i++) {
            from += sectors[i].size;
            if (deg < from) return i;
        }
        return sectors.length - 1;
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus, ui = window.SKUU_TOKENS.interface, shapes = window.SKUU_LAB.shapes;
        var L = layout(box), sectors = props.sectors || DEFAULT, r = L.r;
        ctx.save();
        shapes.softShadow(ctx, L.cx, L.card.y + L.card.h, L.card.w * 0.45, Math.max(2, L.card.h * 0.03));
        ctx.fillStyle = t.spinnerBoard;
        ctx.strokeStyle = t.spinnerEdge;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        shapes.roundedRect(ctx, L.card.x, L.card.y, L.card.w, L.card.h, L.card.w * 0.04);
        ctx.fill();
        ctx.stroke();
        if (props.glow) {
            ctx.strokeStyle = ui.accent;
            ctx.globalAlpha = 0.5;
            ctx.lineWidth = Math.max(3, r * 0.04);
            ctx.beginPath();
            ctx.arc(L.cx, L.cy, r + Math.max(4, r * 0.05), 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
        // The sectors: angle 0 is the top, going clockwise
        var from = -Math.PI / 2;
        sectors.forEach(function (sec) {
            var to = from + sec.size * Math.PI / 180;
            ctx.fillStyle = t[sec.colour] || t.spinnerRed;
            ctx.beginPath();
            ctx.moveTo(L.cx, L.cy);
            ctx.arc(L.cx, L.cy, r, from, to);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = t.spinnerEdge;
            ctx.lineWidth = Math.max(1.5, r * 0.012);
            ctx.stroke();
            if (sec.label) {
                var mid = (from + to) / 2, size = Math.max(10, Math.min(20, r * 0.13));
                ctx.font = '700 ' + size + 'px ' + ui.fontStack;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                var lx = L.cx + Math.cos(mid) * r * 0.62, ly = L.cy + Math.sin(mid) * r * 0.62;
                ctx.lineWidth = 3;
                ctx.lineJoin = 'round';
                ctx.strokeStyle = t.spinnerBoard;
                ctx.strokeText(sec.label, lx, ly);
                ctx.fillStyle = t.spinnerArrow;
                ctx.fillText(sec.label, lx, ly);
            }
            from = to;
        });
        ctx.strokeStyle = t.spinnerEdge;
        ctx.lineWidth = Math.max(2, r * 0.02);
        ctx.beginPath();
        ctx.arc(L.cx, L.cy, r, 0, Math.PI * 2);
        ctx.stroke();
        // The arrow, on its pin
        ctx.translate(L.cx, L.cy);
        ctx.rotate(props.angle || 0);
        var aw = Math.max(4, r * 0.07);
        ctx.fillStyle = t.spinnerArrow;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.9);
        ctx.lineTo(aw * 1.3, -r * 0.62);
        ctx.lineTo(aw * 0.45, -r * 0.62);
        ctx.lineTo(aw * 0.45, r * 0.32);
        ctx.lineTo(-aw * 0.45, r * 0.32);
        ctx.lineTo(-aw * 0.45, -r * 0.62);
        ctx.lineTo(-aw * 1.3, -r * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, aw * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = t.spinnerEdge;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, aw * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = t.spinnerBoard;
        ctx.fill();
        ctx.restore();
    }

    // ---------- Sounds ----------

    function engine() { return window.SKUU_LAB.sound; }
    // The arrow flicked with a finger
    function flick() { engine().burst({ from: 4000, to: 1500, time: 0.03, loudness: 0.12 }); }
    // The arrow going round, clicking slower and slower until it stops
    function ticks(time) {
        time = Math.max(0.2, Math.min(4, time || 1.5));
        var at = 0, gap = 0.035;
        while (at < time) {
            engine().tone({ freq: 2200, time: 0.012, loudness: 0.05 * (1 - at / time * 0.6), wave: 'square', delay: at });
            at += gap;
            gap *= 1.07;
        }
    }

    window.SKUU_LAB.spinner = {
        title: 'Spinner',
        category: 'maths',
        description: 'A probability spinner from above: coloured, labelled sectors of any sizes and an arrow on a pin. Inputs: sectors [{ size, colour, label }], angle, glow. layout(box) gives cx, cy, r; sectorAt(sectors, angle) the sector an angle points into. Sounds: flick(), ticks(time).',
        layout: layout,
        sectorAt: sectorAt,
        draw: draw,
        sounds: { flick: flick, ticks: ticks },
        soundDemos: [
            { label: 'Flick', play: flick },
            { label: 'Going round (1.5 s)', play: function () { flick(); ticks(1.5); } }
        ],
        specimens: [
            { label: 'Half, quarter, quarter', props: { sectors: [{ size: 180, colour: 'spinnerRed', label: 'R' }, { size: 90, colour: 'spinnerBlue', label: 'B' }, { size: 90, colour: 'spinnerYellow', label: 'Y' }], angle: 2.2 } },
            { label: 'Four equal sectors', props: { angle: 0.6 } },
            { label: 'Three equal sectors, to press', props: { sectors: [{ size: 120, colour: 'spinnerRed', label: '1' }, { size: 120, colour: 'spinnerBlue', label: '2' }, { size: 120, colour: 'spinnerGreen', label: '3' }], angle: 4, glow: true } }
        ]
    };
})();
