/*
 * WHITE TILE: contract
 *
 * A white tile put under the conical flask, so a colour change is easy to see.
 * Small, but a real detail of a GCE titration.
 *
 * Inputs (props): none. It fills the box: the top face, then its front edge.
 * No physics.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function draw(ctx, box) {
        var t = window.SKUU_TOKENS.apparatus;
        var edge = Math.max(3, box.h * 0.3);
        ctx.save();
        ctx.fillStyle = t.whiteTileEdge;
        ctx.fillRect(box.x, box.y + box.h - edge, box.w, edge);
        ctx.fillStyle = t.whiteTile;
        ctx.fillRect(box.x, box.y, box.w, box.h - edge);
        ctx.strokeStyle = t.whiteTileEdge;
        ctx.lineWidth = 1;
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
        ctx.restore();
    }

    window.SKUU_LAB.whiteTile = {
        title: 'White tile',
        category: 'fittings',
        description: 'Goes under the conical flask so the colour change shows clearly.',
        draw: draw,
        specimens: [{ label: 'Tile', props: {} }]
    };
})();
