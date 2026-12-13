/*
 * CONICAL FLASK: contract
 *
 * A conical flask (Erlenmeyer): a wide cone with a narrow neck, so it can be swirled
 * without spilling.
 *
 * Inputs (props):
 *   volume    liquid inside, in cm3. Default 0.
 *   capacity  the flask's size, in cm3 (full to where the neck starts). Default 250.
 *   tint      the liquid's colour, as for water.fill. Default: plain (colourless).
 *   swirl     tilt of the surface while swirling, in radians (small: about ±0.15). Default 0.
 *   spot      optional { tint, strength 0..1 }: a patch of another colour where drops land,
 *             before it is mixed in (the "flash" near a titration's end point).
 *   cloud     how cloudy the liquid is, 0 (clear) to 1 (no light through it): a precipitate
 *             such as sulfur forming. Default 0.
 *
 * What it does:
 *   - draws the glass and the liquid inside the box it is given, standing on its bottom edge
 *   - measures: layout() gives the mouth (where a burette's drops go in) and surfaceY(volume)
 *
 * What it does NOT do:
 *   - no chemistry: it never decides the colour, the sim (with the indicators) does
 *
 * The liquid height: the flask is round, so a layer of liquid holds pi x r x r for each
 * pixel of height, and r shrinks going up the cone. surfaceY() adds up those layers until
 * they hold the volume. That is why 25 cm3 looks shallow in a wide flask.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var DEFAULT_CAPACITY = 250;

    function layout(box, capacity) {
        capacity = capacity || DEFAULT_CAPACITY;
        var h = Math.min(box.h, box.w * 1.15);
        var w = h * 0.85;
        var cx = box.x + box.w / 2;
        var bottom = box.y + box.h;
        var top = bottom - h;
        var lay = {
            capacity: capacity,
            cx: cx,
            top: top,
            bottom: bottom,
            neckW: w * 0.3,
            bodyW: w,
            shoulderY: top + h * 0.3,
            corner: w * 0.07,
            wall: Math.max(1.5, w * 0.015)
        };
        lay.mouth = { x: cx, y: top, w: lay.neckW };
        var bodyH = lay.bottom - lay.shoulderY;
        var R = w / 2, r = lay.neckW / 2;
        // The radius at height z above the bottom, and the volume (in "pixel units") up to z
        function radius(z) { return z >= bodyH ? r : R - (R - r) * z / bodyH; }
        function volumeTo(z) {
            var zb = Math.min(z, bodyH);
            var rz = radius(zb);
            var v = Math.PI / 3 * zb * (R * R + R * rz + rz * rz);   // a cut cone (frustum)
            if (z > bodyH) v += Math.PI * r * r * (z - bodyH);
            return v;
        }
        var full = volumeTo(bodyH);              // the capacity: up to where the neck starts
        lay.radius = radius;
        lay.surfaceY = function (volume) {
            var target = Math.max(0, volume) / capacity * full;
            var lo = 0, hi = h;
            for (var i = 0; i < 40; i++) {       // halve the gap 40 times: plenty for pixels
                var mid = (lo + hi) / 2;
                if (volumeTo(mid) < target) lo = mid; else hi = mid;
            }
            return bottom - lo;
        };
        return lay;
    }

    // The outline: lip, neck, shoulders, sloping sides and a rounded bottom
    function outline(ctx, lay, inset) {
        var i = inset || 0;
        var n = lay.neckW / 2 - i, R = lay.bodyW / 2 - i, c = lay.corner;
        var b = lay.bottom - i;
        ctx.moveTo(lay.cx - n, lay.top);
        ctx.lineTo(lay.cx - n, lay.shoulderY);
        ctx.lineTo(lay.cx - R + c * 0.4, b - c);
        ctx.quadraticCurveTo(lay.cx - R, b, lay.cx - R + c, b);
        ctx.lineTo(lay.cx + R - c, b);
        ctx.quadraticCurveTo(lay.cx + R, b, lay.cx + R - c * 0.4, b - c);
        ctx.lineTo(lay.cx + n, lay.shoulderY);
        ctx.lineTo(lay.cx + n, lay.top);
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box, props.capacity);
        var lw = parseFloat(t.outlineWidth);

        // Back: the glass tint
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        outline(ctx, lay);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // The liquid. While swirling, the surface tilts: we clip to the part under a sloping
        // line, then let water.fill draw inside the flask (the two clips combine).
        var volume = props.volume || 0;
        if (volume > 0 && window.SKUU_LAB.water) {
            var sy = lay.surfaceY(volume);
            var halfW = lay.radius(lay.bottom - sy) + 2;
            var tilt = Math.tan(props.swirl || 0) * halfW;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(lay.cx - halfW * 1.5, sy + tilt);
            ctx.lineTo(lay.cx + halfW * 1.5, sy - tilt);
            ctx.lineTo(lay.cx + halfW * 1.5, lay.bottom + 2);
            ctx.lineTo(lay.cx - halfW * 1.5, lay.bottom + 2);
            ctx.closePath();
            ctx.clip();
            window.SKUU_LAB.water.fill(ctx, {
                clip: function (c) { outline(c, lay, lay.wall); c.closePath(); },
                left: lay.cx - lay.bodyW / 2, right: lay.cx + lay.bodyW / 2,
                surfaceY: sy - Math.abs(tilt), bottomY: lay.bottom,
                tint: props.tint, surfaceLine: false
            });
            // A cloud of precipitate, through the whole liquid
            if (props.cloud > 0) {
                ctx.save();
                ctx.beginPath();
                outline(ctx, lay, lay.wall);
                ctx.closePath();
                ctx.clip();
                ctx.globalAlpha = Math.min(1, props.cloud);
                ctx.fillStyle = t.sulfurCloud;
                ctx.fillRect(lay.cx - lay.bodyW, sy - Math.abs(tilt) - 2, lay.bodyW * 2, lay.bottom - sy + Math.abs(tilt) + 4);
                ctx.restore();
            }
            // The patch of colour where the drops land, fading into the rest
            if (props.spot && props.spot.tint && props.spot.strength > 0) {
                var rx = halfW * (0.25 + 0.45 * props.spot.strength);
                var g = ctx.createRadialGradient(lay.cx, sy + 3, 0, lay.cx, sy + 3, rx);
                g.addColorStop(0, props.spot.tint);
                g.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.globalAlpha = Math.min(1, props.spot.strength * 1.5);
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.ellipse(lay.cx, sy + 3, rx, rx * 0.45, 0, 0, 2 * Math.PI);
                ctx.fill();
                ctx.globalAlpha = 1;
            }
            // The surface line
            ctx.strokeStyle = t.glassHighlight;
            ctx.globalAlpha = 0.7;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(lay.cx - halfW, sy + tilt + 1);
            ctx.lineTo(lay.cx + halfW, sy - tilt + 1);
            ctx.stroke();
            ctx.restore();
        }

        // Front: the outline, a thicker lip, and a light stripe
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        outline(ctx, lay);
        ctx.stroke();
        ctx.lineWidth = lw * 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lay.cx - lay.neckW / 2 - lw, lay.top);
        ctx.lineTo(lay.cx + lay.neckW / 2 + lw, lay.top);
        ctx.stroke();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = t.glassHighlight;
        ctx.lineWidth = Math.max(1.5, lay.bodyW * 0.025);
        ctx.beginPath();
        ctx.moveTo(lay.cx - lay.bodyW * 0.3, lay.bottom - (lay.bottom - lay.shoulderY) * 0.2);
        ctx.lineTo(lay.cx - lay.neckW * 0.55, lay.shoulderY + (lay.bottom - lay.shoulderY) * 0.15);
        ctx.stroke();
        ctx.restore();
    }

    window.SKUU_LAB.conicalFlask = {
        title: 'Conical flask',
        category: 'glassware',
        description: '250 cm³ conical flask. Inputs: volume, tint, swirl, spot, cloud. surfaceY(volume) from layout().',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Empty', props: { volume: 0 } },
            { label: '25 cm³, pink', props: { volume: 25, tint: 'rgba(226, 64, 150, 0.55)' } },
            { label: '50 cm³, swirling', props: { volume: 50, swirl: 0.15, tint: 'rgba(240, 190, 30, 0.55)' } },
            { label: 'Drop landing (flash)', props: { volume: 45, tint: 'rgba(226, 64, 150, 0.55)', spot: { tint: 'rgba(255, 255, 255, 0.9)', strength: 0.8 } } },
            { label: '55 cm³, sulfur clouding it', props: { volume: 55, cloud: 0.6 } }
        ]
    };
})();
