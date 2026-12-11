/*
 * TEST TUBE: contract
 *
 * A plain test tube with a round bottom, for food tests and other small-scale reactions.
 *
 * Inputs (props):
 *   volume    cm3 of liquid in it. Default 0.
 *   capacity  cm3 it holds to the brim. Default 15.
 *   tint      the liquid's colour, as for water.fill. Default: plain (colourless).
 *   cloudy    0 to 1: a milky white cloud through the liquid (an emulsion). Default 0.
 *   tilt      radians: the tube leans about its bottom (shaking). Default 0.
 *
 * layout(box, capacity) gives the mouth, the bottom and surfaceY(volume), so a sim can aim
 * drops into it. It draws upright, centred in the box, as tall as the box.
 * No chemistry: the sim decides the colour.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var DEFAULT_CAPACITY = 15;

    function layout(box, capacity) {
        var w = Math.min(box.w, box.h * 0.17);
        var cx = box.x + box.w / 2;
        var lip = Math.max(1.5, w * 0.12);
        var wall = Math.max(1, w * 0.06);
        var lay = {
            cx: cx, w: w, top: box.y, bottom: box.y + box.h, lip: lip, wall: wall,
            r: w / 2,
            capacity: capacity || DEFAULT_CAPACITY,
            innerLeft: cx - w / 2 + wall, innerRight: cx + w / 2 - wall,
            innerTop: box.y + lip, innerBottom: box.y + box.h - wall
        };
        lay.mouth = { x: cx, y: box.y };
        // The round bottom holds a little; above it the tube is a cylinder. Simple and close enough.
        lay.surfaceY = function (volume) {
            var v = Math.max(0, Math.min(lay.capacity, volume || 0));
            return lay.innerBottom - (v / lay.capacity) * (lay.innerBottom - lay.innerTop);
        };
        return lay;
    }

    function shape(ctx, lay, inset) {
        var i = inset || 0, hw = Math.max(0.5, lay.w / 2 - i), r = hw;
        ctx.moveTo(lay.cx - hw, lay.top + (i ? lay.lip : 0));
        ctx.lineTo(lay.cx - hw, lay.bottom - r - i);
        ctx.arc(lay.cx, lay.bottom - r - i, r, Math.PI, 0, true);
        ctx.lineTo(lay.cx + hw, lay.top + (i ? lay.lip : 0));
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box, props.capacity);
        var lw = Math.max(1.2, Math.min(2, lay.w * 0.07));

        ctx.save();
        if (props.tilt) {
            ctx.translate(lay.cx, lay.bottom);
            ctx.rotate(props.tilt);
            ctx.translate(-lay.cx, -lay.bottom);
        }
        // Glass
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        shape(ctx, lay);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Liquid
        var vol = props.volume || 0;
        if (vol > 0 && window.SKUU_LAB.water) {
            var clip = function (c) { shape(c, lay, lay.wall); c.closePath(); };
            var surfaceY = lay.surfaceY(vol);
            window.SKUU_LAB.water.fill(ctx, {
                clip: clip, left: lay.cx - lay.w, right: lay.cx + lay.w,
                surfaceY: surfaceY, bottomY: lay.bottom, tint: props.tint
            });
            var cloud = Math.max(0, Math.min(1, props.cloudy || 0));
            if (cloud > 0) {
                ctx.save();
                ctx.beginPath();
                clip(ctx);
                ctx.clip();
                ctx.globalAlpha = cloud;
                ctx.fillStyle = t.emulsionWhite;
                ctx.fillRect(lay.cx - lay.w, surfaceY, lay.w * 2, lay.bottom - surfaceY);
                ctx.restore();
            }
        }

        // Outline, a highlight and the lip
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        shape(ctx, lay);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(lay.cx - lay.w / 2 - lw, lay.top);
        ctx.lineTo(lay.cx + lay.w / 2 + lw, lay.top);
        ctx.stroke();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = t.glassHighlight;
        ctx.lineWidth = Math.max(1, lay.w * 0.08);
        ctx.beginPath();
        ctx.moveTo(lay.cx - lay.w * 0.22, lay.top + lay.lip * 3);
        ctx.lineTo(lay.cx - lay.w * 0.22, lay.bottom - lay.r * 1.6);
        ctx.stroke();
        ctx.restore();
    }

    window.SKUU_LAB.testTube = {
        title: 'Test tube',
        category: 'glassware',
        description: 'A round-bottomed test tube. Inputs: volume, capacity, tint, cloudy, tilt.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Empty', props: {} },
            { label: '4 cm³, blue', props: { volume: 4, tint: 'rgba(38, 110, 214, 0.55)' } },
            { label: 'Milky (an emulsion)', props: { volume: 6, cloudy: 0.85 } },
            { label: 'Shaken', props: { volume: 3, tilt: 0.25 } }
        ]
    };
})();
