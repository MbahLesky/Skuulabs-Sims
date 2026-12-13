/*
 * POTATO STRIP: contract
 *
 * A strip (or cylinder) of potato tissue, cut with a cork borer or a knife, for osmosis.
 * It lies along the long side of its box: lying down in a wide box, upright in a tall one.
 *
 * Inputs (props):
 *   firm   0 (soft and floppy: its cells have lost water) to 1 (firm). Default 1. Held up
 *          (held: true), a soft strip droops at both ends; standing, it leans a little. Lying on
 *          something flat, it lies flat.
 *   wet    0 (blotted dry) to 1 (wet from the solution): a shine and drops on its surface.
 *          Default 0.
 *   scale  0.6 to 1.4: how long and thick it is in its box (a strip that took up water is
 *          bigger). Default 1.
 *   held   true while it is held up in the hand (lying boxes only). Default false.
 *
 * What it does NOT do: no biology. The sim's model decides how firm and how big it is.
 * Its sounds: sounds.setDown(soft) when it is put down (a dull, damp pat), soft on paper.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    // The strip's outline along a centre line that sags by `sag` in the middle, for a strip
    // of length len and thickness th, lying along x from its middle (0, 0)
    function outline(ctx, len, th, sag) {
        var hl = len / 2, ht = th / 2, r = Math.min(ht, len * 0.08);
        ctx.moveTo(-hl + r, -ht);
        ctx.quadraticCurveTo(0, -ht + sag * 2, hl - r, -ht);
        ctx.quadraticCurveTo(hl, -ht, hl, -ht + r);
        ctx.lineTo(hl, ht - r);
        ctx.quadraticCurveTo(hl, ht, hl - r, ht);
        ctx.quadraticCurveTo(0, ht + sag * 2, -hl + r, ht);
        ctx.quadraticCurveTo(-hl, ht, -hl, ht - r);
        ctx.lineTo(-hl, -ht + r);
        ctx.quadraticCurveTo(-hl, -ht, -hl + r, -ht);
        ctx.closePath();
    }

    // Where the strip sits in a box: its length, thickness and whether it stands
    function layout(box, props) {
        props = props || {};
        var scale = Math.max(0.6, Math.min(1.4, props.scale || 1));
        var upright = box.h > box.w;
        var long = upright ? box.h : box.w, short = upright ? box.w : box.h;
        // A strip is about six times as long as it is thick; keep it in the box at any scale
        var len = Math.min(long, short * 6) * 0.86 * scale / 1.15;
        var th = Math.min(short * 0.9, len / 5.5) * Math.pow(scale, 0.5);
        return { cx: box.x + box.w / 2, cy: box.y + box.h / 2, upright: upright, len: len, th: th, bottom: box.y + box.h };
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box, props);
        var firm = Math.max(0, Math.min(1, props.firm === undefined ? 1 : props.firm));
        var wet = Math.max(0, Math.min(1, props.wet || 0));
        // How much it bends: held up, a soft strip's ends droop; standing, it bends a little
        var sag = lay.upright ? (1 - firm) * lay.th * 0.3 : props.held ? -(1 - firm) * lay.th * 1.1 : 0;
        var lw = Math.max(1, Math.min(1.6, lay.th * 0.12));

        ctx.save();
        if (lay.upright) {
            // Standing: rotate so it runs up the box; a soft strip leans a little
            ctx.translate(lay.cx, lay.bottom - lay.len / 2 - 1);
            ctx.rotate(-Math.PI / 2 + (1 - firm) * 0.06);
        } else {
            window.SKUU_LAB.shapes.softShadow(ctx, lay.cx, lay.cy + lay.th / 2, lay.len * 0.5, Math.max(2, lay.th * 0.35));
            ctx.translate(lay.cx, lay.cy);
        }
        // The flesh, a little darker underneath
        ctx.beginPath();
        outline(ctx, lay.len, lay.th, sag);
        var g = ctx.createLinearGradient(0, -lay.th / 2, 0, lay.th / 2);
        g.addColorStop(0, t.potatoFlesh);
        g.addColorStop(1, t.potatoFleshSide);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = t.potatoOutline;
        ctx.lineWidth = lw;
        ctx.stroke();
        // The cut ends are paler
        ctx.fillStyle = t.potatoCut;
        var end = Math.max(1.5, lay.th * 0.22);
        ctx.fillRect(-lay.len / 2 + lw, -lay.th / 2 + lw * 1.5, end, lay.th - lw * 3);
        ctx.fillRect(lay.len / 2 - lw - end, -lay.th / 2 + lw * 1.5, end, lay.th - lw * 3);
        // Wet: a shine along the top and a few drops
        if (wet > 0) {
            ctx.globalAlpha = 0.35 + 0.5 * wet;
            ctx.strokeStyle = t.wetShine;
            ctx.lineWidth = Math.max(1, lay.th * 0.16);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-lay.len * 0.36, -lay.th * 0.22 + sag * 0.5);
            ctx.quadraticCurveTo(0, -lay.th * 0.22 + sag * 1.5, lay.len * 0.36, -lay.th * 0.22 + sag * 0.5);
            ctx.stroke();
            ctx.fillStyle = t.wetShine;
            var drops = Math.round(wet * 4), dr = Math.max(1, lay.th * 0.13);
            for (var i = 0; i < drops; i++) {
                var x = -lay.len * 0.4 + lay.len * 0.8 * (i + 0.5) / drops;
                ctx.beginPath();
                ctx.arc(x, lay.th * 0.18 + sag * (1 - Math.pow(2 * x / lay.len, 2)), dr, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    // Put down: a dull, damp pat, softer onto paper
    function setDown(soft) {
        var engine = window.SKUU_LAB.sound;
        engine.burst({ from: soft ? 500 : 900, to: 120, time: 0.05, loudness: soft ? 0.1 : 0.16 });
        engine.tone({ freq: 180, to: 120, time: 0.05, loudness: soft ? 0.05 : 0.08 });
    }

    window.SKUU_LAB.potatoStrip = {
        title: 'Potato strip',
        category: 'materials',
        description: 'A strip of potato tissue for osmosis: lies in a wide box, stands in a tall one. Inputs: firm (0 soft to 1 firm), wet (0 to 1), scale, held (a soft strip droops). Its sound: sounds.setDown(soft).',
        layout: layout,
        draw: draw,
        sounds: { setDown: setDown },
        soundDemos: [
            { label: 'Put down on a tile', play: function () { setDown(false); } },
            { label: 'Put down on paper', play: function () { setDown(true); } }
        ],
        specimens: [
            { label: 'Freshly cut', props: { firm: 1 } },
            { label: 'Wet from the solution', props: { firm: 1, wet: 1 } },
            { label: 'Took up water: bigger, firm', props: { firm: 1, scale: 1.15 } },
            { label: 'Lost water: smaller, soft', props: { firm: 0.1, scale: 0.88 } },
            { label: 'Soft, held up: it droops', props: { firm: 0.1, scale: 0.88, held: true } }
        ]
    };
})();
