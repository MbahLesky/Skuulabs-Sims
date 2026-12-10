/*
 * RETORT STAND AND CLAMP: contract
 *
 * A heavy base, an upright rod, and a clamp reaching to the right to hold something
 * upright, such as a burette.
 *
 * Inputs (props):
 *   clampAt  where the clamp is, as a share of the box height from the top (0 to 1). Default 0.3.
 *   holdW    the width of what the clamp holds, in pixels. Default: a share of the box.
 *
 * The clamp's jaws are centred on the box's RIGHT edge: the sim puts the box so that edge
 * is the middle of the burette. layout() gives the rod and the clamp position.
 *
 * No physics: it stands where it is drawn.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box, props) {
        props = props || {};
        var rodW = Math.max(4, Math.min(box.w * 0.05, 10));
        var baseH = Math.max(6, box.h * 0.025);
        var lay = {
            rodX: box.x + Math.max(rodW, box.w * 0.15),
            rodW: rodW,
            rodTop: box.y,
            baseTop: box.y + box.h - baseH,
            baseH: baseH,
            baseLeft: box.x,
            baseW: Math.min(box.w * 0.9, (box.x + box.w) - box.x),
            clampY: box.y + box.h * (props.clampAt === undefined ? 0.3 : props.clampAt),
            holdX: box.x + box.w,
            holdW: props.holdW || Math.max(10, box.w * 0.12)
        };
        return lay;
    }

    function draw(ctx, box, props) {
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box, props);
        var r = window.SKUU_LAB.shapes.roundedRect;
        var lw = parseFloat(t.outlineWidth) * 0.75;
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = lw;

        // Base and rod, in the tap's metal colours
        var g = ctx.createLinearGradient(lay.rodX - lay.rodW / 2, 0, lay.rodX + lay.rodW / 2, 0);
        g.addColorStop(0, t.tapMetal);
        g.addColorStop(1, t.tapMetalSide);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.rect(lay.rodX - lay.rodW / 2, lay.rodTop, lay.rodW, lay.baseTop - lay.rodTop);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t.tapMetalSide;
        ctx.beginPath();
        r(ctx, lay.baseLeft, lay.baseTop, lay.baseW, lay.baseH, Math.min(3, lay.baseH / 2));
        ctx.fill();
        ctx.stroke();

        // The clamp: a boss on the rod, an arm, and two jaws round the held object
        var armH = Math.max(4, lay.rodW * 0.7);
        var jawW = lay.holdW * 0.35, jawH = armH * 2.6;
        ctx.fillStyle = t.tapMetal;
        ctx.beginPath();
        r(ctx, lay.rodX - lay.rodW, lay.clampY - armH * 1.2, lay.rodW * 2, armH * 2.4, 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.rect(lay.rodX + lay.rodW, lay.clampY - armH / 2, lay.holdX - lay.holdW / 2 - jawW - lay.rodX - lay.rodW, armH);
        ctx.fill();
        ctx.stroke();
        [-1, 1].forEach(function (side) {
            var x = side < 0 ? lay.holdX - lay.holdW / 2 - jawW : lay.holdX + lay.holdW / 2;
            ctx.beginPath();
            r(ctx, x, lay.clampY - jawH / 2, jawW, jawH, 2);
            ctx.fill();
            ctx.stroke();
        });
        ctx.restore();
    }

    window.SKUU_LAB.retortStand = {
        title: 'Retort stand and clamp',
        category: 'fittings',
        description: 'Holds a burette upright. The clamp is centred on the box\'s right edge. Inputs: clampAt, holdW.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Clamp high', props: { clampAt: 0.2 } },
            { label: 'Clamp low', props: { clampAt: 0.6 } }
        ]
    };
})();
