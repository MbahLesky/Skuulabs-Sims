/*
 * DICE CUP: contract
 *
 * A leather cup for shaking dice and throwing several at once, seen from the side: wider at
 * the mouth than at the base.
 *
 * Inputs (props):
 *   dice   how many dice are in it; their tops show above the rim when it stands up. Default 0.
 *   tip    0 (standing) to 1 (tipped over, the mouth facing down to the right), turning about
 *          the right-hand edge of its base. Default 0.
 *   shake  a sideways jiggle, -1 to 1, while it is shaken. Default 0.
 *   held   true while it is in the hand: a wider, softer shadow.
 *
 * The cup is drawn as big as fits in the box (standing), its base on the box's bottom. Tipped,
 * it reaches out of the box to the right, as a hand tips it over a tray.
 * Its sounds (sounds.*): rattle(time) (dice shaken in the cup for time seconds),
 * lift (picked up). No physics.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var ASPECT = 0.78;   // width / height of the cup standing

    function size(box) {
        var h = Math.min(box.h, box.w / ASPECT);
        return { w: h * ASPECT, h: h };
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus, shapes = window.SKUU_LAB.shapes;
        var s = size(box), w = s.w, h = s.h;
        var base = { x: box.x + (box.w - w) / 2, y: box.y + box.h };
        var tip = Math.max(0, Math.min(1, props.tip || 0)), ang = tip * Math.PI * 0.62;
        var bw = w * 0.74, mw = w;                    // base and mouth widths
        ctx.save();
        if (tip < 0.5) shapes.softShadow(ctx, base.x + w / 2, base.y, w * (props.held ? 0.6 : 0.5), Math.max(2, h * 0.05));
        // Turn about the right-hand end of the base
        var px = base.x + w / 2 + bw / 2, py = base.y;
        ctx.translate(px + (props.shake || 0) * w * 0.06, py);
        ctx.rotate(ang);
        ctx.translate(-(w / 2 + bw / 2), 0);
        // The dice showing over the rim
        var n = Math.min(10, Math.max(0, Math.round(props.dice || 0)));
        if (n && tip < 0.3) {
            var ds = mw * 0.2;
            for (var i = 0; i < Math.min(5, n); i++) {
                var dx = (w - mw) / 2 + mw * (0.12 + i * 0.17), dy = -h - ds * 0.45 + (i % 2) * ds * 0.18;
                ctx.save();
                ctx.translate(dx + ds / 2, dy + ds / 2);
                ctx.rotate((i % 3 - 1) * 0.35);
                ctx.fillStyle = t.dieBody;
                ctx.strokeStyle = t.dieSide;
                ctx.lineWidth = 1;
                ctx.beginPath();
                shapes.roundedRect(ctx, -ds / 2, -ds / 2, ds, ds, ds * 0.18);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            }
        }
        // The body: a tapered tube
        var g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, t.cupBodyDark);
        g.addColorStop(0.45, t.cupBody);
        g.addColorStop(1, t.cupBodyDark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo((w - bw) / 2, 0);
        ctx.lineTo((w + bw) / 2, 0);
        ctx.lineTo((w + mw) / 2, -h);
        ctx.lineTo((w - mw) / 2, -h);
        ctx.closePath();
        ctx.fill();
        // Stitched bands
        ctx.strokeStyle = t.cupRim;
        ctx.lineWidth = Math.max(1, w * 0.02);
        ctx.setLineDash([w * 0.04, w * 0.03]);
        [0.18, 0.82].forEach(function (k) {
            var half = (bw + (mw - bw) * k) / 2;
            ctx.beginPath();
            ctx.moveTo(w / 2 - half * 0.96, -h * k);
            ctx.lineTo(w / 2 + half * 0.96, -h * k);
            ctx.stroke();
        });
        ctx.setLineDash([]);
        // The rim
        ctx.fillStyle = t.cupRim;
        ctx.beginPath();
        shapes.roundedRect(ctx, (w - mw) / 2 - w * 0.02, -h - h * 0.05, mw + w * 0.04, h * 0.07, h * 0.03);
        ctx.fill();
        ctx.restore();
    }

    // ---------- Sounds ----------

    function engine() { return window.SKUU_LAB.sound; }
    // Dice knocking about inside the cup
    function rattle(time) {
        time = Math.max(0.1, Math.min(2, time || 0.4));
        var n = Math.round(time * 22);
        for (var i = 0; i < n; i++) {
            engine().burst({ from: 1800 + Math.random() * 1200, to: 600, time: 0.03, loudness: 0.05 + Math.random() * 0.04, delay: i * time / n + Math.random() * 0.02 });
        }
    }
    function lift() { engine().burst({ from: 900, to: 400, time: 0.06, loudness: 0.05 }); }

    window.SKUU_LAB.diceCup = {
        title: 'Dice cup',
        category: 'maths',
        description: 'A leather cup for shaking and throwing several dice at once, from the side. Inputs: dice, tip (0 standing to 1 tipped over), shake, held. Sounds: rattle(time), lift().',
        draw: draw,
        sounds: { rattle: rattle, lift: lift },
        soundDemos: [
            { label: 'Picked up', play: lift },
            { label: 'Shaken (half a second)', play: function () { rattle(0.5); } }
        ],
        specimens: [
            { label: 'Ten dice in it', props: { dice: 10 } },
            { label: 'Empty', props: {} },
            { label: 'Starting to tip', props: { dice: 10, tip: 0.2 } }
        ]
    };
})();
