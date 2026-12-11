/*
 * FOOD-TEST REAGENTS: contract
 *
 * The colours of the four food tests (GCE O Level Biology): iodine for starch, Benedict's for
 * reducing sugar, biuret for protein, and the ethanol emulsion for fat.
 *
 * tint(id, value): the colour to lay over the liquid (for water.fill's tint), or null.
 *     'sample'    a food solution, faintly cloudy (value is ignored)
 *     'iodine'    value 0 = yellow-brown (no starch) to 1 = blue-black (starch)
 *     'benedict'  value 0 = blue, 1 = green, 2 = yellow, 3 = orange, 4 = brick red,
 *                 and in between while the colour is changing
 *     'biuret'    value 0 = blue (no protein) to 1 = violet (protein)
 * The emulsion is not a tint: a test tube draws it with its cloudy prop.
 *
 * draw(ctx, box, props): only for the showcase. A small tank of props.id at props.value.
 * No biology here: the sim's model decides the value. Only names and colours.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var STOPS = {
        sample: ['foodSample'],
        iodine: ['iodineBrown', 'iodineBlueBlack'],
        benedict: ['benedictBlue', 'benedictGreen', 'benedictYellow', 'benedictOrange', 'benedictBrick'],
        biuret: ['biuretBlue', 'biuretViolet']
    };

    function parse(color) {
        var n = color.match(/[\d.]+/g).map(Number);
        return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
    }

    function tint(id, value) {
        var stops = STOPS[id];
        if (!stops) return null;
        var t = window.SKUU_TOKENS.apparatus;
        if (stops.length === 1) return t[stops[0]];
        // value runs over the stops: 0..1 for two stops, 0..4 for Benedict's five
        var max = id === 'benedict' ? stops.length - 1 : 1;
        var pos = Math.max(0, Math.min(max, value || 0)) / max * (stops.length - 1);
        var i = Math.min(stops.length - 2, Math.floor(pos)), f = pos - i;
        var a = parse(t[stops[i]]), b = parse(t[stops[i + 1]]);
        var mix = a.map(function (v, k) { return v + (b[k] - v) * f; });
        return 'rgba(' + Math.round(mix[0]) + ', ' + Math.round(mix[1]) + ', ' + Math.round(mix[2]) + ', ' + mix[3].toFixed(3) + ')';
    }

    function draw(ctx, box, props) {
        var t = window.SKUU_TOKENS.apparatus;
        var line = parseFloat(t.outlineWidth);
        window.SKUU_LAB.water.fill(ctx, {
            clip: function (c) { c.rect(box.x, box.y, box.w, box.h); },
            left: box.x, right: box.x + box.w,
            surfaceY: box.y + box.h * 0.2, bottomY: box.y + box.h,
            tint: tint(props.id, props.value)
        });
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = line;
        ctx.strokeRect(box.x + line / 2, box.y + line / 2, box.w - line, box.h - line);
        ctx.restore();
    }

    window.SKUU_LAB.foodReagents = {
        title: 'Food-test reagents',
        category: 'materials',
        description: 'Colours of the food tests. tint(id, value) for sample, iodine (0–1), benedict (0–4: blue to brick red), biuret (0–1).',
        ids: Object.keys(STOPS),
        tint: tint,
        draw: draw,
        specimens: [
            { label: 'Iodine, no starch', props: { id: 'iodine', value: 0 } },
            { label: 'Iodine with starch', props: { id: 'iodine', value: 1 } },
            { label: 'Benedict’s, blue', props: { id: 'benedict', value: 0 } },
            { label: 'Benedict’s, green', props: { id: 'benedict', value: 1 } },
            { label: 'Benedict’s, orange', props: { id: 'benedict', value: 3 } },
            { label: 'Benedict’s, brick red', props: { id: 'benedict', value: 4 } },
            { label: 'Biuret with protein', props: { id: 'biuret', value: 1 } }
        ]
    };
})();
