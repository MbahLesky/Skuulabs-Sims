/*
 * BURETTE: contract
 *
 * A 50 cm3 burette: a long glass tube with a scale that reads DOWNWARDS (0 at the top),
 * a tap (stopcock) near the bottom and a narrow jet below it.
 *
 * Inputs (props):
 *   reading   the scale reading at the liquid surface, in cm3 (0 = full to the 0 mark).
 *             Default 0. Above 50 the liquid has left the scale.
 *   empty     true: no liquid at all. Default false.
 *   open      how far the tap is open, 0 (closed) to 1 (fully open). Default 0.
 *   tint      the liquid's colour, as for water.fill. Default: plain (colourless).
 *   capacity  the bottom mark. Default 50.
 *   jetAir    how much of the jet below the tap is air, 0 to 1: just after filling, the jet is
 *             empty until some liquid is run through the tap. Default 0 (full).
 *
 * What it does:
 *   - draws the glass, the liquid, the scale (a mark every 1 cm3, a number every 5),
 *     the tap and its handle, inside the box it is given
 *   - measures: layout() gives yForReading(), the tap's pivot and the jet's tip, so the sim
 *     can put the drops and the meniscus lens in the right place
 *   - handleHit() and openFromPoint() let the sim turn the handle with a pointer,
 *     the same way as the tap component: closed = handle across the tube, open = along it
 *
 * What it does NOT do:
 *   - no chemistry and no flow: it never moves its own level, the sim tells it
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var DEFAULT_CAPACITY = 50;
    var CLOSED_ANGLE = 0;       // degrees: the handle points right, across the tube
    var OPEN_ANGLE = -90;       // the handle points up, along the tube: liquid flows

    function clamp01(v) { return Math.max(0, Math.min(1, v || 0)); }

    // Every position, worked out from the box. Proportions of the box height (H) or tube width.
    function layout(box, capacity) {
        capacity = capacity || DEFAULT_CAPACITY;
        var H = box.h;
        var tubeW = Math.max(8, Math.min(box.w * 0.3, H * 0.045));
        var cx = box.x + Math.min(box.w * 0.4, tubeW * 2);
        var wall = Math.max(1.5, tubeW * 0.1);
        var lay = {
            capacity: capacity,
            cx: cx,
            tubeW: tubeW,
            wall: wall,
            top: box.y + H * 0.01,
            y0: box.y + H * 0.05,                     // the 0 mark
            yMax: box.y + H * 0.79,                   // the bottom mark (50)
            tubeBottom: box.y + H * 0.83,
            tapY: box.y + H * 0.875,
            tipY: box.y + H,
            jetW: tubeW * 0.3,
            tipW: Math.max(2, tubeW * 0.14)
        };
        lay.left = cx - tubeW / 2;
        lay.right = cx + tubeW / 2;
        lay.innerLeft = lay.left + wall;
        lay.innerRight = lay.right - wall;
        lay.pivot = { x: cx, y: lay.tapY };
        lay.handle = { len: Math.max(14, tubeW * 2), w: Math.max(4, tubeW * 0.45) };
        lay.tip = { x: cx, y: lay.tipY };
        lay.yForReading = function (r) { return lay.y0 + (lay.yMax - lay.y0) * r / capacity; };
        return lay;
    }

    // The outside of the glass: tube, a taper into the tap, and the jet
    function outline(ctx, lay) {
        var j = lay.jetW / 2;
        var tip = lay.tipW / 2;
        ctx.moveTo(lay.left, lay.top);
        ctx.lineTo(lay.left, lay.tubeBottom);
        ctx.lineTo(lay.cx - j, lay.tapY - lay.tubeW * 0.4);
        ctx.lineTo(lay.cx - j, lay.tapY + lay.tubeW * 0.6);
        ctx.lineTo(lay.cx - tip, lay.tipY);
        ctx.lineTo(lay.cx + tip, lay.tipY);
        ctx.lineTo(lay.cx + j, lay.tapY + lay.tubeW * 0.6);
        ctx.lineTo(lay.cx + j, lay.tapY - lay.tubeW * 0.4);
        ctx.lineTo(lay.right, lay.tubeBottom);
        ctx.lineTo(lay.right, lay.top);
    }

    // The inside: the same shape, one wall thinner
    function cavity(ctx, lay) {
        var j = Math.max(1, lay.jetW / 2 - lay.wall * 0.6);
        var tip = Math.max(0.6, lay.tipW / 2 - lay.wall * 0.4);
        ctx.moveTo(lay.innerLeft, lay.top - 2);
        ctx.lineTo(lay.innerLeft, lay.tubeBottom);
        ctx.lineTo(lay.cx - j, lay.tapY - lay.tubeW * 0.4);
        ctx.lineTo(lay.cx - j, lay.tapY + lay.tubeW * 0.6);
        ctx.lineTo(lay.cx - tip, lay.tipY - 1);
        ctx.lineTo(lay.cx + tip, lay.tipY - 1);
        ctx.lineTo(lay.cx + j, lay.tapY + lay.tubeW * 0.6);
        ctx.lineTo(lay.cx + j, lay.tapY - lay.tubeW * 0.4);
        ctx.lineTo(lay.innerRight, lay.tubeBottom);
        ctx.lineTo(lay.innerRight, lay.top - 2);
        ctx.closePath();
    }

    function handleAngle(open) {
        return (CLOSED_ANGLE + (OPEN_ANGLE - CLOSED_ANGLE) * clamp01(open)) * Math.PI / 180;
    }

    function handleEnd(lay, open) {
        var a = handleAngle(open);
        return { x: lay.pivot.x + Math.cos(a) * lay.handle.len, y: lay.pivot.y + Math.sin(a) * lay.handle.len };
    }

    // Is (x, y) on the handle? pad adds extra pixels around it, so a finger can catch it.
    function handleHit(lay, open, x, y, pad) {
        var a = lay.pivot;
        var b = handleEnd(lay, open);
        var dx = b.x - a.x, dy = b.y - a.y;
        var t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
        var px = a.x + dx * t - x, py = a.y + dy * t - y;
        return Math.sqrt(px * px + py * py) <= lay.handle.w / 2 + (pad || 0);
    }

    // How open the tap is when the handle points towards (x, y): right = closed, up = open
    function openFromPoint(lay, x, y) {
        var deg = Math.atan2(y - lay.pivot.y, x - lay.pivot.x) * 180 / Math.PI;
        if (deg > 90) return 0;                  // pointing down and left: past closed
        if (deg < -90) return 1;                 // pointing up and left: past open
        return clamp01((deg - CLOSED_ANGLE) / (OPEN_ANGLE - CLOSED_ANGLE));
    }

    function drawScale(ctx, lay) {
        var t = window.SKUU_TOKENS;
        var fontPx = Math.max(9, Math.min(13, lay.tubeW * 0.9));
        ctx.save();
        ctx.strokeStyle = t.apparatus.glassOutline;
        ctx.fillStyle = t.apparatus.glassOutline;
        ctx.lineWidth = 1;
        ctx.font = '600 ' + fontPx + 'px ' + t.interface.fontStack;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        var pxPer = (lay.yMax - lay.y0) / lay.capacity;
        var every = pxPer >= 3 ? 1 : 5;          // a mark every 1 cm3 when there is room
        for (var v = 0; v <= lay.capacity; v += every) {
            var y = lay.yForReading(v);
            var major = v % 5 === 0;
            var len = lay.tubeW * (major ? 0.6 : 0.35);
            ctx.beginPath();
            ctx.moveTo(lay.innerRight, y);
            ctx.lineTo(lay.innerRight - len, y);
            ctx.stroke();
            if (major && (v % 10 === 0 || pxPer * 5 >= fontPx * 1.4)) {
                ctx.fillText(String(v), lay.right + 4, y);
            }
        }
        ctx.restore();
    }

    function drawTap(ctx, lay, open) {
        var t = window.SKUU_TOKENS.apparatus;
        var bw = lay.tubeW * 1.5, bh = lay.tubeW * 0.7;
        var end = handleEnd(lay, open);
        ctx.save();
        // The barrel the tap turns in
        ctx.fillStyle = t.glass;
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = parseFloat(t.outlineWidth);
        ctx.beginPath();
        ctx.ellipse(lay.cx, lay.tapY, bw / 2, bh / 2, 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        // The handle: a bar from the middle, plus a round grip at its end
        ctx.lineCap = 'round';
        ctx.strokeStyle = t.tapHandle;
        ctx.lineWidth = lay.handle.w;
        ctx.beginPath();
        ctx.moveTo(lay.pivot.x, lay.pivot.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        ctx.fillStyle = t.tapHandle;
        ctx.beginPath();
        ctx.arc(end.x, end.y, lay.handle.w * 0.8, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = t.tapMetal;
        ctx.beginPath();
        ctx.arc(lay.pivot.x, lay.pivot.y, lay.handle.w * 0.45, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var lay = layout(box, props.capacity);
        var water = window.SKUU_LAB.water;

        // Back: the glass tint
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = t.glass;
        ctx.beginPath();
        outline(ctx, lay);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // The liquid: from the surface all the way down through the tap to the tip
        if (water && !props.empty) {
            var surface = Math.max(lay.top + 2, lay.yForReading(props.reading || 0));
            var air = clamp01(props.jetAir);
            water.fill(ctx, {
                clip: function (c) { cavity(c, lay); },
                left: lay.left, right: lay.right,
                surfaceY: surface, bottomY: lay.tipY - (lay.tipY - lay.tapY) * air,
                tint: props.tint
            });
        }

        drawScale(ctx, lay);

        // Front: the outline and a light stripe down the glass
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = parseFloat(t.outlineWidth);
        ctx.lineJoin = 'round';
        ctx.beginPath();
        outline(ctx, lay);
        ctx.stroke();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = t.glassHighlight;
        ctx.lineWidth = Math.max(1, lay.tubeW * 0.12);
        ctx.beginPath();
        ctx.moveTo(lay.innerLeft + lay.tubeW * 0.15, lay.top + 6);
        ctx.lineTo(lay.innerLeft + lay.tubeW * 0.15, lay.tubeBottom - 6);
        ctx.stroke();
        ctx.restore();

        drawTap(ctx, lay, clamp01(props.open));
    }

    window.SKUU_LAB.burette = {
        title: 'Burette',
        category: 'glassware',
        description: '50 cm³ burette, scale read downwards. Inputs: reading, open, tint, empty, jetAir. Tap turned by its handle (handleHit, openFromPoint).',
        layout: layout,
        handleHit: handleHit,
        openFromPoint: openFromPoint,
        draw: draw,
        specimens: [
            { label: 'Filled to 0.00', props: { reading: 0 } },
            { label: 'At 23.45, tap half open', props: { reading: 23.45, open: 0.5 } },
            { label: 'Coloured, tap open', props: { reading: 41, open: 1, tint: 'rgba(214, 52, 52, 0.4)' } },
            { label: 'Empty', props: { empty: true } },
            { label: 'Air in the jet', props: { reading: 0.4, jetAir: 1 } }
        ]
    };
})();
