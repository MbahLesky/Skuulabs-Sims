/*
 * METRE RULE: contract
 *
 * A wooden rule standing upright, with its 0 at the TOP: a mark every millimetre (when there
 * is room for them), a longer one every 5 mm and every cm, and a number every 10 cm (or every
 * cm when there is room for millimetres, as in a magnifier).
 *
 * Inputs (props):
 *   from, to   the part of the rule the box shows, in cm (the box's top is "from"). Default 0 and 100.
 *   clip       optional { y0, y1 }: only marks between these heights are drawn (a magnifier
 *              draws a long rule but shows a little of it). Default: the whole box.
 *
 * layout(box, props) gives yAt(cm), the height of a mark, and pxPerCm.
 * No physics and no words (numbers only), so it needs no translation.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box, props) {
        props = props || {};
        var from = props.from === undefined ? 0 : props.from;
        var to = props.to === undefined ? 100 : props.to;
        var pxPerCm = box.h / (to - from);
        return {
            from: from, to: to, pxPerCm: pxPerCm,
            yAt: function (cm) { return box.y + (cm - from) * pxPerCm; },
            cmAt: function (y) { return from + (y - box.y) / pxPerCm; }
        };
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var ui = window.SKUU_TOKENS.interface;
        var lay = layout(box, props);
        var y0 = props.clip ? props.clip.y0 : box.y, y1 = props.clip ? props.clip.y1 : box.y + box.h;
        ctx.save();

        // The wood
        ctx.fillStyle = t.ruleWood;
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = 1.5;
        var top = Math.max(box.y, y0 - 4), bottom = Math.min(box.y + box.h, y1 + 4);
        ctx.fillRect(box.x, top, box.w, bottom - top);
        ctx.strokeRect(box.x, top, box.w, bottom - top);

        // The marks, on the left edge (next to the thread)
        var mm = lay.pxPerCm >= 18;           // room for millimetres
        var halves = lay.pxPerCm >= 6;
        var step = mm ? 0.1 : halves ? 0.5 : 1;
        var bigNumbers = mm;                  // close up: a number every cm
        var size = bigNumbers ? Math.min(14, Math.max(9, lay.pxPerCm * 0.45)) : Math.min(11, Math.max(8, box.w * 0.36));
        ctx.strokeStyle = t.ruleInk;
        ctx.fillStyle = t.ruleInk;
        ctx.lineWidth = 1;
        ctx.font = size + 'px ' + ui.fontMono;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        var first = Math.max(lay.from, Math.ceil((lay.cmAt(y0) - 0.001) / step) * step);
        var last = Math.min(lay.to, lay.cmAt(y1));
        for (var cm = first; cm <= last + 1e-6; cm += step) {
            var k = Math.round(cm * 10);       // in mm, so the tests are exact
            var y = Math.round(lay.yAt(k / 10)) + 0.5;
            var len = k % 10 === 0 ? box.w * 0.5 : k % 5 === 0 ? box.w * 0.34 : box.w * 0.2;
            ctx.beginPath();
            ctx.moveTo(box.x, y);
            ctx.lineTo(box.x + len, y);
            ctx.stroke();
            var numbered = bigNumbers ? k % 10 === 0 : k % 100 === 0;
            if (numbered && y > box.y + size * 0.6 && y < box.y + box.h - size * 0.6) ctx.fillText(String(k / 10), box.x + box.w - 2, y);
        }
        ctx.restore();
    }

    window.SKUU_LAB.metreRule = {
        title: 'Metre rule',
        category: 'measurement',
        description: 'An upright metre rule, 0 at the top, marks every mm when there is room. Inputs: from, to (cm shown), clip { y0, y1 }.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Whole rule', props: {} },
            { label: '40 to 60 cm', props: { from: 40, to: 60 } },
            { label: '48 to 52 cm (close up)', props: { from: 48, to: 52 } }
        ]
    };
})();
