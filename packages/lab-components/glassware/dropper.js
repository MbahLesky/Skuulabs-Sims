/*
 * DROPPER: contract
 *
 * A dropping pipette with a rubber teat, for adding a few drops of indicator.
 *
 * Inputs (props):
 *   fill    how full the glass is, 0 to 1. Default 0.5.
 *   tint    the liquid's colour, as for water.fill. Default: plain (colourless).
 *   squeeze 0 to 1: the teat is pressed (a drop is coming out). Default 0.
 *
 * layout(box) gives the tip, where a drop forms. It draws upright in the box.
 * No physics: the sim decides the drops.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box) {
        var w = Math.min(box.w, box.h * 0.2);
        var cx = box.x + box.w / 2;
        var lay = {
            cx: cx, w: w,
            teatTop: box.y,
            glassTop: box.y + box.h * 0.32,
            tipY: box.y + box.h,
            tubeW: w * 0.45
        };
        lay.tip = { x: cx, y: lay.tipY };
        return lay;
    }

    function glass(ctx, lay) {
        var s = lay.tubeW / 2, tip = Math.max(0.8, s * 0.35);
        ctx.moveTo(lay.cx - s, lay.glassTop);
        ctx.lineTo(lay.cx - s, lay.glassTop + (lay.tipY - lay.glassTop) * 0.7);
        ctx.lineTo(lay.cx - tip, lay.tipY);
        ctx.lineTo(lay.cx + tip, lay.tipY);
        ctx.lineTo(lay.cx + s, lay.glassTop + (lay.tipY - lay.glassTop) * 0.7);
        ctx.lineTo(lay.cx + s, lay.glassTop);
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box);
        var fill = props.fill === undefined ? 0.5 : Math.max(0, Math.min(1, props.fill));

        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        glass(ctx, lay);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (fill > 0 && window.SKUU_LAB.water) {
            window.SKUU_LAB.water.fill(ctx, {
                clip: function (c) { glass(c, lay); c.closePath(); },
                left: lay.cx - lay.w, right: lay.cx + lay.w,
                surfaceY: lay.tipY - (lay.tipY - lay.glassTop) * fill, bottomY: lay.tipY,
                tint: props.tint, surfaceLine: false
            });
        }
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        glass(ctx, lay);
        ctx.stroke();
        // The teat: narrower when squeezed
        var sq = Math.max(0, Math.min(1, props.squeeze || 0));
        var tw = lay.w * (1 - 0.35 * sq), th = lay.glassTop - lay.teatTop;
        ctx.fillStyle = t.rubber;
        ctx.beginPath();
        ctx.ellipse(lay.cx, lay.teatTop + th * 0.45, tw / 2, th * 0.45, 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = t.rubberSide;
        ctx.fillRect(lay.cx - lay.tubeW * 0.7, lay.teatTop + th * 0.75, lay.tubeW * 1.4, th * 0.3);
        ctx.restore();
    }

    window.SKUU_LAB.dropper = {
        title: 'Dropper',
        category: 'glassware',
        description: 'A dropping pipette for indicator. Inputs: fill, tint, squeeze.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Half full', props: {} },
            { label: 'Squeezed, coloured', props: { fill: 0.3, squeeze: 1, tint: 'rgba(238, 128, 32, 0.6)' } }
        ]
    };
})();
