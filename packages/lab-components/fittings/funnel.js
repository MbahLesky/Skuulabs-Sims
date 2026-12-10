/*
 * FUNNEL: contract
 *
 * A small glass filter funnel, used to pour a solution into a burette. It must be taken out
 * before titrating: liquid left in it drips into the burette and changes the reading.
 *
 * Inputs (props):
 *   liquid  how much is left in the cone, 0 (dry) to 1 (full). Default 0.
 *   tint    the liquid's colour, as for water.fill. Default: plain (colourless).
 *
 * layout(box) gives the mouth (where to pour) and the tip of the stem.
 * No physics: the sim says how much is in it.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box) {
        var w = Math.min(box.w, box.h * 0.9);
        var cx = box.x + box.w / 2;
        var lay = {
            cx: cx, w: w,
            top: box.y,
            coneBottom: box.y + box.h * 0.55,
            stemW: Math.max(3, w * 0.14),
            tipY: box.y + box.h
        };
        lay.mouth = { x: cx, y: box.y, w: w };
        lay.tip = { x: cx, y: lay.tipY };
        return lay;
    }

    function shape(ctx, lay) {
        var hw = lay.w / 2, s = lay.stemW / 2;
        ctx.moveTo(lay.cx - hw, lay.top);
        ctx.lineTo(lay.cx - s, lay.coneBottom);
        ctx.lineTo(lay.cx - s, lay.tipY);
        ctx.lineTo(lay.cx + s, lay.tipY);
        ctx.lineTo(lay.cx + s, lay.coneBottom);
        ctx.lineTo(lay.cx + hw, lay.top);
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box);
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        shape(ctx, lay);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        var liquid = Math.max(0, Math.min(1, props.liquid || 0));
        if (liquid > 0 && window.SKUU_LAB.water) {
            // The cone fills from its point: the level rises with the cube root of the volume
            var depth = (lay.coneBottom - lay.top) * Math.pow(liquid, 1 / 3);
            window.SKUU_LAB.water.fill(ctx, {
                clip: function (c) { shape(c, lay); c.closePath(); },
                left: lay.cx - lay.w / 2, right: lay.cx + lay.w / 2,
                surfaceY: lay.coneBottom - depth, bottomY: lay.tipY,
                tint: props.tint
            });
        }

        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = parseFloat(t.outlineWidth) * 0.8;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        shape(ctx, lay);
        ctx.stroke();
        ctx.restore();
    }

    window.SKUU_LAB.funnel = {
        title: 'Funnel',
        category: 'fittings',
        description: 'A glass funnel for filling a burette. Inputs: liquid (0–1), tint.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Dry', props: {} },
            { label: 'Some left in it', props: { liquid: 0.3 } }
        ]
    };
})();
