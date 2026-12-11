/*
 * TEST-TUBE RACK: contract
 *
 * A wooden rack that holds a row of test tubes upright, with a number under each hole.
 *
 * Inputs (props):
 *   slots   how many holes. Default 4.
 *   part    'back' (the base and the end posts: draw it before the tubes), 'front' (the top
 *           plate and the numbers: draw it after the tubes), or 'all' (default, for the showcase).
 *   numbers true (default) to write 1, 2, 3 ... on the plate under each hole.
 *   empty   an array of slot numbers (from 0) with no tube in them: their hole is drawn open.
 *
 * layout(box, slots) gives tubes[i], the box a tube stands in for each hole, and plateY.
 * The tubes are drawn by the sim (glassware/test-tube), in those boxes.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box, slots) {
        var n = slots || 4;
        var post = Math.max(4, box.w * 0.035);
        var base = Math.max(5, box.h * 0.07);
        var pitch = (box.w - post * 2) / n;
        var tubeW = Math.min(pitch * 0.62, box.h * 0.17);
        var plateH = Math.max(8, box.h * 0.09);
        var lay = {
            x: box.x, y: box.y, w: box.w, h: box.h, n: n, post: post, base: base, pitch: pitch,
            plateY: box.y + box.h * 0.45, plateH: plateH,
            tubes: []
        };
        for (var i = 0; i < n; i++) {
            var cx = box.x + post + pitch * (i + 0.5);
            // The tube stands on the base and its top is well above the plate
            lay.tubes.push({ x: cx - tubeW / 2, y: box.y, w: tubeW, h: box.h - base, cx: cx, slot: { x: cx - pitch / 2, w: pitch } });
        }
        return lay;
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var ui = window.SKUU_TOKENS.interface;
        var lay = layout(box, props.slots);
        var part = props.part || 'all';
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = 1.5;
        if (part !== 'front') {
            // The base and the two end posts
            ctx.fillStyle = t.rackWoodSide;
            ctx.fillRect(box.x, box.y + box.h - lay.base, box.w, lay.base);
            ctx.strokeRect(box.x, box.y + box.h - lay.base, box.w, lay.base);
            ctx.fillStyle = t.rackWood;
            [box.x, box.x + box.w - lay.post].forEach(function (x) {
                ctx.fillRect(x, lay.plateY, lay.post, box.y + box.h - lay.base - lay.plateY);
                ctx.strokeRect(x, lay.plateY, lay.post, box.y + box.h - lay.base - lay.plateY);
            });
        }
        if (part !== 'back') {
            // The top plate, with a hole for each tube, and the numbers
            ctx.fillStyle = t.rackWood;
            ctx.fillRect(box.x, lay.plateY, box.w, lay.plateH);
            ctx.strokeRect(box.x, lay.plateY, box.w, lay.plateH);
            var empty = props.empty || [];
            lay.tubes.forEach(function (tb, i) {
                if (empty.indexOf(i) >= 0) {
                    ctx.fillStyle = t.rackWoodSide;
                    ctx.beginPath();
                    ctx.ellipse(tb.cx, lay.plateY + 1, tb.w * 0.6, Math.max(1.5, lay.plateH * 0.2), 0, 0, 2 * Math.PI);
                    ctx.fill();
                }
                if (props.numbers !== false) {
                    ctx.fillStyle = ui.text;
                    ctx.font = '700 ' + Math.max(8, Math.min(lay.plateH * 0.8, 14)) + 'px ' + ui.fontStack;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(String(i + 1), tb.cx, lay.plateY + lay.plateH / 2 + 0.5);
                }
            });
        }
        ctx.restore();
    }

    window.SKUU_LAB.testTubeRack = {
        title: 'Test-tube rack',
        category: 'fittings',
        description: 'A wooden rack for a row of test tubes, numbered. Draw part "back", the tubes, then part "front". Inputs: slots, part, numbers, empty.',
        layout: layout,
        draw: function (ctx, box, props) {
            props = props || {};
            if ((props.part || 'all') === 'all' && window.SKUU_LAB.testTube && props.withTubes) {
                var lay = layout(box, props.slots);
                draw(ctx, box, { slots: props.slots, part: 'back' });
                lay.tubes.forEach(function (tb, i) { window.SKUU_LAB.testTube.draw(ctx, tb, { volume: i * 2 }); });
                draw(ctx, box, { slots: props.slots, part: 'front' });
                return;
            }
            draw(ctx, box, props);
        },
        specimens: [
            { label: 'Four tubes', props: { withTubes: true } },
            { label: 'Empty rack, six holes', props: { slots: 6, empty: [0, 1, 2, 3, 4, 5] } }
        ]
    };
})();
