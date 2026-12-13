/*
 * PAPER TOWEL: contract
 *
 * A folded paper towel lying on the bench, for blotting things dry (potato strips, a
 * thermometer, a wet tile). Seen from the front and a little above: its top face, with an
 * embossed pattern, and its folded front edge.
 *
 * Inputs (props):
 *   damp   how many damp patches it has (from things blotted on it). Default 0. At most 8 show.
 *
 * layout(box) gives top, the face things lie on, so a sim can put them on it.
 * Its sound: sounds.blot() (paper pressed and patted). No physics.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box) {
        var edge = Math.max(3, Math.min(box.h * 0.22, box.w * 0.08));
        return { top: { x: box.x, y: box.y, w: box.w, h: box.h - edge }, edge: { x: box.x, y: box.y + box.h - edge, w: box.w, h: edge } };
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box), f = lay.top;
        ctx.save();
        window.SKUU_LAB.shapes.softShadow(ctx, box.x + box.w / 2, box.y + box.h, box.w * 0.52, Math.max(2, box.h * 0.2));
        // The folded front edge, then the top face
        ctx.fillStyle = t.paperTowelEdge;
        ctx.fillRect(lay.edge.x, lay.edge.y, lay.edge.w, lay.edge.h);
        ctx.fillStyle = t.paperTowel;
        ctx.fillRect(f.x, f.y, f.w, f.h);
        ctx.strokeStyle = t.paperTowelEdge;
        ctx.lineWidth = 1;
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
        // The embossed pattern: rows of small dots
        ctx.fillStyle = t.paperTowelEdge;
        var step = Math.max(6, Math.min(f.w, f.h) / 6), dot = Math.max(0.7, step * 0.08);
        for (var y = f.y + step / 2; y < f.y + f.h - dot; y += step) {
            for (var x = f.x + step / 2 + ((Math.round((y - f.y) / step) % 2) ? step / 2 : 0); x < f.x + f.w - dot; x += step) {
                ctx.beginPath();
                ctx.arc(x, y, dot, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        // Damp patches, where wet things were blotted, in a fixed spread
        var n = Math.max(0, Math.min(8, Math.round(props.damp || 0)));
        ctx.fillStyle = t.paperTowelDamp;
        for (var i = 0; i < n; i++) {
            var px = f.x + f.w * (0.2 + 0.6 * ((i * 0.37) % 1)), py = f.y + f.h * (0.3 + 0.4 * ((i * 0.61) % 1));
            ctx.beginPath();
            ctx.ellipse(px, py, f.w * 0.16, f.h * 0.12, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        // The fold line near the front
        ctx.strokeStyle = t.paperTowelEdge;
        ctx.beginPath();
        ctx.moveTo(f.x + 2, f.y + f.h * 0.9);
        ctx.lineTo(f.x + f.w - 2, f.y + f.h * 0.9);
        ctx.stroke();
        ctx.restore();
    }

    // Paper pressed and patted: two soft, papery rustles
    function blot() {
        var engine = window.SKUU_LAB.sound;
        engine.burst({ from: 5000, to: 1800, time: 0.09, loudness: 0.1 });
        engine.burst({ from: 4200, to: 1500, time: 0.07, loudness: 0.08, delay: 0.12 });
    }

    window.SKUU_LAB.paperTowel = {
        title: 'Paper towel',
        category: 'fittings',
        description: 'A folded paper towel for blotting things dry. Inputs: damp (patches). layout(box).top is where things lie. Its sound: sounds.blot().',
        layout: layout,
        draw: draw,
        sounds: { blot: blot },
        soundDemos: [{ label: 'Blotting', play: blot }],
        specimens: [
            { label: 'Dry', props: {} },
            { label: 'Damp from blotting', props: { damp: 3 } }
        ]
    };
})();
