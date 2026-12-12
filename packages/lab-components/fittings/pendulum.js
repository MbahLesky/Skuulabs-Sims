/*
 * SIMPLE PENDULUM: contract
 *
 * A brass bob on a thread, gripped at the top by a split cork (held in a clamp).
 *
 * Inputs (props):
 *   length   pixels from the bottom of the cork (the point of suspension) to the CENTRE of
 *            the bob. Default: 80% of the box height.
 *   bobR     the bob's radius in pixels. Default: 6% of the box width, at least 4.
 *   angle    radians from the vertical, positive to the right. Default 0.
 *   cork     false to leave out the cork (e.g. inside a magnifier). Default true.
 *
 * The point of suspension is the middle of the box's TOP edge; the cork sits just above it.
 * layout(box, props) gives the pivot, the cork and the bob's centre, so the sim can aim at it.
 * No physics: the sim decides the angle.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box, props) {
        props = props || {};
        var len = props.length === undefined ? box.h * 0.8 : props.length;
        var r = props.bobR || Math.max(4, box.w * 0.06);
        var a = props.angle || 0;
        var px = box.x + box.w / 2, py = box.y;
        var corkW = Math.max(8, r * 1.6), corkH = Math.max(8, r * 1.3);
        return {
            pivot: { x: px, y: py },
            cork: { x: px - corkW / 2, y: py - corkH, w: corkW, h: corkH },
            bob: { x: px + Math.sin(a) * len, y: py + Math.cos(a) * len, r: r },
            length: len, angle: a
        };
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box, props);
        var b = lay.bob;
        ctx.save();
        ctx.lineJoin = 'round';

        // The thread, from the pivot to the top of the bob
        ctx.strokeStyle = t.thread;
        ctx.lineWidth = Math.max(1, Math.min(2, b.r * 0.12));
        ctx.beginPath();
        ctx.moveTo(lay.pivot.x, lay.pivot.y);
        ctx.lineTo(b.x - Math.sin(lay.angle) * b.r, b.y - Math.cos(lay.angle) * b.r);
        ctx.stroke();

        // The bob: a brass ball with a highlight
        var g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
        g.addColorStop(0, t.bobBrass);
        g.addColorStop(1, t.bobBrassSide);
        ctx.fillStyle = g;
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = Math.max(1, Math.min(2, b.r * 0.1));
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // The split cork, with its split down the middle
        if (props.cork !== false) {
            var c = lay.cork;
            var cg = ctx.createLinearGradient(c.x, 0, c.x + c.w, 0);
            cg.addColorStop(0, t.cork);
            cg.addColorStop(1, t.corkSide);
            ctx.fillStyle = cg;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(c.x - c.w * 0.1, c.y);
            ctx.lineTo(c.x + c.w * 1.1, c.y);
            ctx.lineTo(c.x + c.w, c.y + c.h);
            ctx.lineTo(c.x, c.y + c.h);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(lay.pivot.x, c.y);
            ctx.lineTo(lay.pivot.x, c.y + c.h);
            ctx.stroke();
        }
        ctx.restore();
    }

    window.SKUU_LAB.pendulum = {
        title: 'Simple pendulum',
        category: 'fittings',
        description: 'A brass bob on a thread from a split cork. Inputs: length (px to the bob centre), bobR, angle (rad), cork.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'At rest', props: {} },
            { label: 'Pulled aside, 0.3 rad', props: { angle: 0.3 } },
            { label: 'Short thread', props: { length: 40 } },
            { label: 'Big bob, no cork', props: { bobR: 18, cork: false } }
        ]
    };
})();
