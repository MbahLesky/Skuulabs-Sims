/*
 * DICE TRAY: contract
 *
 * A shallow wooden tray lined with green felt, seen from above, that dice are thrown into so
 * they roll freely and stay on the table.
 *
 * Inputs (props):
 *   glow  true to show it as the place to drop something (a lighter felt). Default false.
 *
 * layout(box) gives felt, the inside where the dice lie. No sound of its own: the dice make
 * the noise (die.sounds.clatter). No physics.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box) {
        var rim = Math.max(6, Math.min(box.w, box.h) * 0.07);
        return { rim: rim, felt: { x: box.x + rim, y: box.y + rim, w: box.w - 2 * rim, h: box.h - 2 * rim } };
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus, shapes = window.SKUU_LAB.shapes;
        var L = layout(box), f = L.felt;
        ctx.save();
        shapes.softShadow(ctx, box.x + box.w / 2, box.y + box.h, box.w * 0.48, Math.max(2, box.h * 0.04));
        ctx.fillStyle = t.trayRim;
        ctx.beginPath();
        shapes.roundedRect(ctx, box.x, box.y, box.w, box.h, L.rim * 1.2);
        ctx.fill();
        ctx.strokeStyle = t.trayRimDark;
        ctx.lineWidth = 2;
        ctx.stroke();
        // The felt, with a shadow under the rim along its top and left
        ctx.fillStyle = t.trayFelt;
        ctx.beginPath();
        shapes.roundedRect(ctx, f.x, f.y, f.w, f.h, L.rim * 0.5);
        ctx.fill();
        if (props.glow) {
            ctx.globalAlpha = 0.18;
            ctx.fillStyle = t.dieBody;
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        ctx.fillStyle = t.trayFeltDark;
        ctx.fillRect(f.x, f.y, f.w, Math.max(2, L.rim * 0.35));
        ctx.fillRect(f.x, f.y, Math.max(2, L.rim * 0.35), f.h);
        ctx.restore();
    }

    window.SKUU_LAB.diceTray = {
        title: 'Dice tray',
        category: 'maths',
        description: 'A wooden tray lined with green felt, from above, for throwing dice into. Inputs: glow. layout(box).felt is where the dice lie.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Empty', props: {} },
            { label: 'The place to drop', props: { glow: true } }
        ]
    };
})();
