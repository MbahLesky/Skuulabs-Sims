/*
 * INDICATORS: contract
 *
 * Acid–base indicators: dyes that are one colour in alkali and another in acid.
 *
 * tint(id, acid): the colour to lay over the water (for water.fill's tint), or null when the
 *   solution is colourless.
 *     id    'phenolphthalein' or 'methylOrange'
 *     acid  0 = the alkaline colour, 1 = the acid colour, in between = part-way through the
 *           change. The sim's chemistry (model.js) decides this number; the indicator only
 *           turns it into a colour.
 *
 * draw(ctx, box, props): only for the showcase. A small tank of solution.
 *   props.indicator, props.acid as above.
 *
 * No chemistry here: no pH, no moles. Only names and colours.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    // Colours are token names (packages/tokens), so they can be tuned in one place.
    // Phenolphthalein: pink in alkali, colourless in acid.
    // Methyl orange: yellow in alkali, orange at the end point, red in acid.
    var INDICATORS = {
        phenolphthalein: {
            id: 'phenolphthalein',
            name: { en: 'Phenolphthalein', fr: 'Phénolphtaléine' },
            stops: ['indicatorPink', null]
        },
        methylOrange: {
            id: 'methylOrange',
            name: { en: 'Methyl orange', fr: 'Hélianthine (méthylorange)' },
            stops: ['indicatorYellow', 'indicatorOrange', 'indicatorRed']
        }
    };
    var IDS = ['methylOrange', 'phenolphthalein'];

    // "rgba(r, g, b, a)" -> [r, g, b, a]; null (no colour) -> the same colour, fully clear
    function parse(color, like) {
        if (!color) return like ? [like[0], like[1], like[2], 0] : [255, 255, 255, 0];
        var n = color.match(/[\d.]+/g).map(Number);
        return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
    }

    function tint(id, acid) {
        var ind = INDICATORS[id];
        if (!ind) return null;
        var t = window.SKUU_TOKENS.apparatus;
        var a = Math.max(0, Math.min(1, acid || 0));
        // Find the two colours on either side of a, and mix them
        var pos = a * (ind.stops.length - 1);
        var i = Math.min(ind.stops.length - 2, Math.floor(pos));
        var f = pos - i;
        var c0 = ind.stops[i] && t[ind.stops[i]];
        var c1 = ind.stops[i + 1] && t[ind.stops[i + 1]];
        var p1 = parse(c1, c0 && parse(c0));
        var p0 = parse(c0, p1);
        var mix = p0.map(function (v, k) { return v + (p1[k] - v) * f; });
        if (mix[3] < 0.01) return null;                      // colourless
        return 'rgba(' + Math.round(mix[0]) + ', ' + Math.round(mix[1]) + ', ' + Math.round(mix[2]) + ', ' +
            mix[3].toFixed(3) + ')';
    }

    // Showcase: a small tank of the solution
    function draw(ctx, box, props) {
        var t = window.SKUU_TOKENS.apparatus;
        var line = parseFloat(t.outlineWidth);
        window.SKUU_LAB.water.fill(ctx, {
            clip: function (c) { c.rect(box.x, box.y, box.w, box.h); },
            left: box.x, right: box.x + box.w,
            surfaceY: box.y + box.h * 0.2, bottomY: box.y + box.h,
            tint: tint(props.indicator, props.acid)
        });
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = line;
        ctx.strokeRect(box.x + line / 2, box.y + line / 2, box.w - line, box.h - line);
        ctx.restore();
    }

    window.SKUU_LAB.indicators = {
        title: 'Indicators',
        category: 'materials',
        description: 'Acid–base indicator colours. tint(id, acid) gives the colour for 0 (alkali) to 1 (acid).',
        list: INDICATORS,
        ids: IDS,
        tint: tint,
        draw: draw,
        specimens: [
            { label: 'Phenolphthalein in alkali', props: { indicator: 'phenolphthalein', acid: 0 } },
            { label: 'Phenolphthalein, fading', props: { indicator: 'phenolphthalein', acid: 0.7 } },
            { label: 'Methyl orange in alkali', props: { indicator: 'methylOrange', acid: 0 } },
            { label: 'Methyl orange at the end point', props: { indicator: 'methylOrange', acid: 0.5 } },
            { label: 'Methyl orange in acid', props: { indicator: 'methylOrange', acid: 1 } }
        ]
    };
})();
