/*
 * PIPETTE: contract
 *
 * A 25 cm3 bulb pipette with a rubber filler on top. It measures ONE volume very exactly:
 * the liquid is drawn up past the mark, let down until the bottom of the meniscus sits on
 * the mark, then run out.
 *
 * Inputs (props):
 *   fill    how much it holds: 0 = empty, 1 = exactly to the mark, up to 1.1 = above the mark.
 *           Default 0.
 *   tint    the liquid's colour, as for water.fill. Default: plain (colourless).
 *   filler  draw the rubber filler on top. Default true.
 *
 * What it does:
 *   - draws the pipette standing upright in the box; layout() gives the tip and the mark
 *
 * What it does NOT do:
 *   - no volumes in cm3: it only knows "a share of the mark". The sim says how full.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box) {
        var H = box.h;
        var stemW = Math.max(3, Math.min(box.w * 0.14, H * 0.022));
        var bulbW = Math.max(stemW * 2.5, Math.min(box.w * 0.6, H * 0.1));
        var lay = {
            cx: box.x + box.w / 2,
            stemW: stemW,
            bulbW: bulbW,
            fillerTop: box.y,
            stemTop: box.y + H * 0.1,
            mark: box.y + H * 0.24,
            bulbTop: box.y + H * 0.4,
            bulbBottom: box.y + H * 0.64,
            tipY: box.y + H
        };
        lay.tip = { x: lay.cx, y: lay.tipY };
        return lay;
    }

    // The y of the liquid surface for a fill. The bulb holds most of the volume, so the
    // level moves slowly through the bulb and quickly in the thin stems.
    function levelY(lay, fill) {
        var f = Math.max(0, fill || 0);
        if (f <= 0) return lay.tipY;
        if (f < 0.06) return lay.tipY - (lay.tipY - lay.bulbBottom) * f / 0.06;
        if (f < 0.92) return lay.bulbBottom - (lay.bulbBottom - lay.bulbTop) * (f - 0.06) / 0.86;
        if (f <= 1) return lay.bulbTop - (lay.bulbTop - lay.mark) * (f - 0.92) / 0.08;
        return lay.mark - (lay.mark - lay.stemTop) * Math.min(1, (f - 1) / 0.1) * 0.8;
    }

    function outline(ctx, lay, inset) {
        var s = lay.stemW / 2 - (inset || 0);
        var b = lay.bulbW / 2 - (inset || 0);
        var neck = (lay.bulbBottom - lay.bulbTop) * 0.12;
        var tip = Math.max(0.8, s * 0.4);
        ctx.moveTo(lay.cx - s, lay.stemTop);
        ctx.lineTo(lay.cx - s, lay.bulbTop - neck);
        ctx.quadraticCurveTo(lay.cx - b, lay.bulbTop, lay.cx - b, lay.bulbTop + neck * 2);
        ctx.lineTo(lay.cx - b, lay.bulbBottom - neck * 2);
        ctx.quadraticCurveTo(lay.cx - b, lay.bulbBottom, lay.cx - s, lay.bulbBottom + neck);
        ctx.lineTo(lay.cx - tip, lay.tipY);
        ctx.lineTo(lay.cx + tip, lay.tipY);
        ctx.lineTo(lay.cx + s, lay.bulbBottom + neck);
        ctx.quadraticCurveTo(lay.cx + b, lay.bulbBottom, lay.cx + b, lay.bulbBottom - neck * 2);
        ctx.lineTo(lay.cx + b, lay.bulbTop + neck * 2);
        ctx.quadraticCurveTo(lay.cx + b, lay.bulbTop, lay.cx + s, lay.bulbTop - neck);
        ctx.lineTo(lay.cx + s, lay.stemTop);
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box);
        var lw = parseFloat(t.outlineWidth) * 0.8;

        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        outline(ctx, lay);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (props.fill > 0 && window.SKUU_LAB.water) {
            window.SKUU_LAB.water.fill(ctx, {
                clip: function (c) { outline(c, lay, lw * 0.6); c.closePath(); },
                left: lay.cx - lay.bulbW, right: lay.cx + lay.bulbW,
                surfaceY: levelY(lay, props.fill), bottomY: lay.tipY,
                tint: props.tint, surfaceLine: false
            });
        }

        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        outline(ctx, lay);
        ctx.stroke();
        // The mark: a ring etched round the stem
        ctx.lineWidth = Math.max(1, lw * 0.8);
        ctx.beginPath();
        ctx.moveTo(lay.cx - lay.stemW * 1.1, lay.mark);
        ctx.lineTo(lay.cx + lay.stemW * 1.1, lay.mark);
        ctx.stroke();
        ctx.restore();

        // The rubber filler: a bulb on top of the stem
        if (props.filler !== false) {
            var fw = lay.bulbW * 0.8, fh = lay.stemTop - lay.fillerTop;
            ctx.save();
            var g = ctx.createLinearGradient(lay.cx - fw / 2, 0, lay.cx + fw / 2, 0);
            g.addColorStop(0, t.rubber);
            g.addColorStop(1, t.rubberSide);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(lay.cx, lay.fillerTop + fh * 0.45, fw / 2, fh * 0.45, 0, 0, 2 * Math.PI);
            ctx.fill();
            ctx.fillRect(lay.cx - lay.stemW * 0.9, lay.fillerTop + fh * 0.6, lay.stemW * 1.8, fh * 0.45);
            ctx.restore();
        }
    }

    window.SKUU_LAB.pipette = {
        title: 'Pipette',
        category: 'glassware',
        description: '25 cm³ bulb pipette with a filler. Input: fill (1 = to the mark), tint.',
        layout: layout,
        levelY: levelY,
        draw: draw,
        specimens: [
            { label: 'Empty', props: { fill: 0 } },
            { label: 'Half', props: { fill: 0.5 } },
            { label: 'To the mark', props: { fill: 1 } },
            { label: 'Above the mark', props: { fill: 1.08 } }
        ]
    };
})();
