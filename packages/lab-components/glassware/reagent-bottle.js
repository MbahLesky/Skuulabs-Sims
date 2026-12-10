/*
 * REAGENT BOTTLE: contract
 *
 * A bottle of solution with a stopper and a paper label, such as "FA 1" in a GCE practical.
 *
 * Inputs (props):
 *   label   the text on the label (a code like "FA 1", so it needs no translation). Default ''.
 *   fill    how full, 0 to 1. Default 0.7.
 *   tint    the solution's colour, as for water.fill. Default: plain (colourless).
 *
 * What it does: draws the bottle in the box, standing on its bottom edge.
 * What it does NOT do: no volumes, no chemistry.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box) {
        var h = Math.min(box.h, box.w * 1.7);
        var w = h * 0.58;
        var cx = box.x + box.w / 2;
        var bottom = box.y + box.h;
        var top = bottom - h;
        return {
            cx: cx, w: w, h: h, top: top, bottom: bottom,
            neckW: w * 0.42,
            neckTop: top + h * 0.12,
            shoulder: top + h * 0.3,
            r: w * 0.12
        };
    }

    function body(ctx, lay, inset) {
        var i = inset || 0;
        var hw = lay.w / 2 - i, nw = lay.neckW / 2 - i, b = lay.bottom - i, r = lay.r;
        ctx.moveTo(lay.cx - nw, lay.neckTop);
        ctx.lineTo(lay.cx - nw, lay.neckTop + (lay.shoulder - lay.neckTop) * 0.3);
        ctx.quadraticCurveTo(lay.cx - hw, lay.shoulder - (lay.shoulder - lay.neckTop) * 0.2, lay.cx - hw, lay.shoulder + r);
        ctx.lineTo(lay.cx - hw, b - r);
        ctx.quadraticCurveTo(lay.cx - hw, b, lay.cx - hw + r, b);
        ctx.lineTo(lay.cx + hw - r, b);
        ctx.quadraticCurveTo(lay.cx + hw, b, lay.cx + hw, b - r);
        ctx.lineTo(lay.cx + hw, lay.shoulder + r);
        ctx.quadraticCurveTo(lay.cx + hw, lay.shoulder - (lay.shoulder - lay.neckTop) * 0.2, lay.cx + nw, lay.neckTop + (lay.shoulder - lay.neckTop) * 0.3);
        ctx.lineTo(lay.cx + nw, lay.neckTop);
        ctx.closePath();
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var ui = window.SKUU_TOKENS.interface;
        var lay = layout(box);
        var lw = parseFloat(t.outlineWidth);
        var fill = props.fill === undefined ? 0.7 : Math.max(0, Math.min(1, props.fill));

        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        body(ctx, lay);
        ctx.fill();
        ctx.restore();

        if (fill > 0 && window.SKUU_LAB.water) {
            window.SKUU_LAB.water.fill(ctx, {
                clip: function (c) { body(c, lay, lw); },
                left: lay.cx - lay.w / 2, right: lay.cx + lay.w / 2,
                surfaceY: lay.bottom - (lay.bottom - lay.shoulder) * fill, bottomY: lay.bottom,
                tint: props.tint
            });
        }

        // The label: a paper square with the code on it
        var lwid = lay.w * 0.72, lh = lay.h * 0.26;
        var ly = lay.shoulder + (lay.bottom - lay.shoulder) * 0.25;
        ctx.save();
        ctx.fillStyle = t.labelPaper;
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = 1;
        ctx.fillRect(lay.cx - lwid / 2, ly, lwid, lh);
        ctx.strokeRect(lay.cx - lwid / 2, ly, lwid, lh);
        if (props.label) {
            var font = Math.max(8, Math.min(lh * 0.5, lwid / (props.label.length * 0.62)));
            ctx.fillStyle = ui.text;
            ctx.font = '700 ' + font + 'px ' + ui.fontStack;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(props.label, lay.cx, ly + lh / 2);
        }
        ctx.restore();

        // Outline, then the stopper
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        body(ctx, lay);
        ctx.stroke();
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, lay.cx - lay.neckW * 0.6, lay.top, lay.neckW * 1.2, lay.neckTop - lay.top + 2, Math.min(4, lay.neckW * 0.2));
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    window.SKUU_LAB.reagentBottle = {
        title: 'Reagent bottle',
        category: 'glassware',
        description: 'A stoppered bottle with a label (e.g. FA 1). Inputs: label, fill, tint.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'FA 1', props: { label: 'FA 1' } },
            { label: 'FA 2, nearly empty', props: { label: 'FA 2', fill: 0.2 } },
            { label: 'Indicator', props: { label: 'MO', fill: 0.5, tint: 'rgba(238, 128, 32, 0.6)' } }
        ]
    };
})();
