/*
 * CROSS PAPER: contract
 *
 * A sheet of white paper with a bold black cross, put under a flask: looking down through the
 * mixture, the time for the cross to disappear measures the rate of a reaction that forms a
 * precipitate (sodium thiosulfate and acid).
 *
 * Inputs (props):
 *   view   'side' (default): the sheet lying on the bench, seen from the front, so it is thin
 *          and the cross is squashed. 'top': seen from above, as round as the box (a circle, as
 *          if looking down the neck of the flask).
 *   cover  in the 'top' view, how much the liquid above hides the cross: 0 (clear) to 1
 *          (hidden). The cloud is drawn over the paper and the cross. Default 0.
 *   rim    in the 'top' view, draw the flask's glass round the edge. Default false.
 *
 * No chemistry: the sim decides how cloudy the mixture is. No words.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function cross(ctx, cx, cy, rx, ry, width) {
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - rx, cy - ry); ctx.lineTo(cx + rx, cy + ry);
        ctx.moveTo(cx - rx, cy + ry); ctx.lineTo(cx + rx, cy - ry);
        ctx.stroke();
    }

    function drawSide(ctx, box) {
        var t = window.SKUU_TOKENS.apparatus;
        var h = Math.max(4, Math.min(box.h, box.w * 0.12));
        var y = box.y + box.h - h;
        var skew = h * 1.4;
        ctx.save();
        ctx.fillStyle = t.crossPaper;
        ctx.strokeStyle = t.whiteTileEdge;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(box.x + skew, y);
        ctx.lineTo(box.x + box.w - skew, y);
        ctx.lineTo(box.x + box.w, y + h);
        ctx.lineTo(box.x, y + h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = t.crossInk;
        cross(ctx, box.x + box.w / 2, y + h / 2, box.w * 0.18, h * 0.32, Math.max(1.5, h * 0.18));
        ctx.restore();
    }

    function drawTop(ctx, box, props) {
        var t = window.SKUU_TOKENS.apparatus;
        var r = Math.min(box.w, box.h) / 2;
        var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = t.crossPaper;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        ctx.strokeStyle = t.crossInk;
        cross(ctx, cx, cy, r * 0.5, r * 0.5, Math.max(3, r * 0.13));
        if (props.cover > 0) {
            ctx.globalAlpha = Math.min(1, props.cover);
            ctx.fillStyle = t.sulfurCloud;
            ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
            ctx.globalAlpha = 1;
        }
        ctx.restore();
        if (props.rim) {
            ctx.save();
            ctx.strokeStyle = t.glassOutline;
            ctx.lineWidth = Math.max(2, r * 0.07);
            ctx.beginPath();
            ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = t.glass;
            ctx.lineWidth = Math.max(3, r * 0.12);
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }

    function draw(ctx, box, props) {
        props = props || {};
        if (props.view === 'top') drawTop(ctx, box, props);
        else drawSide(ctx, box);
    }

    window.SKUU_LAB.crossPaper = {
        title: 'Paper with a cross',
        category: 'fittings',
        description: 'White paper marked with a cross, under a flask, for the disappearing-cross method. Inputs: view (side or top), cover (0 to 1, top view), rim.',
        draw: draw,
        specimens: [
            { label: 'On the bench', props: { view: 'side' } },
            { label: 'From above, clear', props: { view: 'top', rim: true } },
            { label: 'From above, clouding', props: { view: 'top', rim: true, cover: 0.7 } },
            { label: 'From above, cross gone', props: { view: 'top', rim: true, cover: 1 } }
        ]
    };
})();
