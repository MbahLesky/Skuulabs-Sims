/*
 * THERMOMETER: contract
 *
 * A liquid-in-glass thermometer (red alcohol), from -10 to 110 °C, with a mark every degree
 * when there is room, a longer one every 5 and every 10 °C, and a number every 10 (or every 5
 * in a close-up).
 *
 * Inputs (props):
 *   temp   the temperature it shows, in °C. Default 20.
 *   min, max   its range, in °C. Default -10 and 110.
 *   zoom   true: a round close-up (a magnifier) of the scale around the end of the red column,
 *          filling the circle that fits the box. It helps to read the thermometer; it never
 *          reads it for the learner (no line, no number at the end of the column). Default false.
 *   span   in a close-up, how many °C the lens shows above and below its centre. Default 4.
 *   centre in a close-up, the temperature in the middle of the lens. Default: temp.
 *
 * Whole thermometer: it stands upright in the box, its bulb at the bottom. layout(box, props)
 * gives the bulb, the top, and yAt(°C), the height of a mark.
 * No physics: the sim decides the temperature. No words (numbers only).
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box, props) {
        props = props || {};
        var min = props.min === undefined ? -10 : props.min;
        var max = props.max === undefined ? 110 : props.max;
        var w = Math.max(6, Math.min(box.w, box.h * 0.07));
        var cx = box.x + box.w / 2;
        var bulbR = w * 0.62;
        var bulbCy = box.y + box.h - bulbR;
        var y0 = bulbCy - bulbR * 2.2;         // the lowest mark (min)
        var y1 = box.y + w * 1.2;              // the highest mark (max)
        return {
            cx: cx, w: w, min: min, max: max, top: box.y, bottom: box.y + box.h,
            bulb: { cx: cx, cy: bulbCy, r: bulbR },
            yAt: function (T) { return y0 - (T - min) / (max - min) * (y0 - y1); }
        };
    }

    // The column's colour, the glass and the outline: the same in the whole view and the close-up
    function tube(ctx, x, y, w, h, r) {
        window.SKUU_LAB.shapes.roundedRect(ctx, x, y, w, h, Math.min(r, w / 2, h / 2));
    }

    function drawWhole(ctx, box, props) {
        var t = window.SKUU_TOKENS.apparatus;
        var L = layout(box, props);
        var temp = props.temp === undefined ? 20 : props.temp;
        var lw = Math.max(1, parseFloat(t.outlineWidth) * 0.7);
        ctx.save();
        // The glass
        ctx.fillStyle = t.glassHighlight;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        tube(ctx, L.cx - L.w / 2, L.top, L.w, L.bulb.cy - L.top, L.w / 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(L.bulb.cx, L.bulb.cy, L.bulb.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        // The red alcohol: the bulb and the column up to the temperature
        var capW = Math.max(1.5, L.w * 0.28);
        var yT = L.yAt(Math.max(L.min, Math.min(L.max, temp)));
        ctx.fillStyle = t.thermometerLiquid;
        ctx.beginPath();
        ctx.arc(L.bulb.cx, L.bulb.cy, L.bulb.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(L.cx - capW / 2, yT, capW, L.bulb.cy - yT);
        // The marks, every 10 °C (every 5 if there is room)
        var px10 = L.yAt(0) - L.yAt(10);
        var step = px10 > 24 ? 5 : 10;
        ctx.strokeStyle = t.ruleInk;
        ctx.lineWidth = 1;
        for (var T = Math.ceil(L.min / step) * step; T <= L.max; T += step) {
            var y = Math.round(L.yAt(T)) + 0.5;
            var len = T % 10 === 0 ? L.w * 0.45 : L.w * 0.28;
            ctx.beginPath();
            ctx.moveTo(L.cx + L.w / 2 - len, y);
            ctx.lineTo(L.cx + L.w / 2, y);
            ctx.stroke();
        }
        // The outline
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = lw;
        ctx.beginPath();
        tube(ctx, L.cx - L.w / 2, L.top, L.w, L.bulb.cy - L.top - L.bulb.r * 0.6, L.w / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(L.bulb.cx, L.bulb.cy, L.bulb.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // The close-up: the scale and the column near its end, as through a magnifier
    function drawZoom(ctx, box, props) {
        var t = window.SKUU_TOKENS.apparatus;
        var ui = window.SKUU_TOKENS.interface;
        var r = Math.min(box.w, box.h) / 2;
        var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
        var frame = Math.max(2, r * 0.07);
        var inner = r - frame;
        var temp = props.temp === undefined ? 20 : props.temp;
        var centre = props.centre === undefined ? temp : props.centre;
        var span = props.span || 4;
        var unit = inner / span;                    // pixels per °C in the lens
        function yFor(T) { return cy - (T - centre) * unit; }
        var tubeW = inner * 0.42, tubeX = cx - inner * 0.55;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, inner, 0, Math.PI * 2);
        ctx.fillStyle = ui.surface;
        ctx.fill();
        ctx.clip();
        // The glass, the capillary and the red column
        ctx.fillStyle = t.glass;
        ctx.globalAlpha = 0.6;
        ctx.fillRect(tubeX, cy - inner, tubeW, inner * 2);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = Math.max(1.5, r * 0.025);
        ctx.beginPath();
        ctx.moveTo(tubeX, cy - inner); ctx.lineTo(tubeX, cy + inner);
        ctx.moveTo(tubeX + tubeW, cy - inner); ctx.lineTo(tubeX + tubeW, cy + inner);
        ctx.stroke();
        var capW = tubeW * 0.3, capX = tubeX + (tubeW - capW) / 2;
        var yT = yFor(temp);
        ctx.fillStyle = t.thermometerLiquid;
        ctx.fillRect(capX, yT, capW, cy + inner - yT);
        // The end of the column is rounded, as alcohol in a fine tube is
        ctx.beginPath();
        ctx.ellipse(capX + capW / 2, yT, capW / 2, capW * 0.25, 0, Math.PI, 0);
        ctx.fill();
        // The scale, on the glass to the right of the column
        ctx.strokeStyle = t.ruleInk;
        ctx.fillStyle = t.ruleInk;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '600 ' + Math.max(10, Math.round(inner * 0.16)) + 'px ' + ui.fontStack;
        var markX = tubeX + tubeW;
        for (var T = Math.floor(centre - span - 1); T <= Math.ceil(centre + span + 1); T++) {
            var y = Math.round(yFor(T)) + 0.5;
            var len = T % 5 === 0 ? inner * 0.28 : inner * 0.14;
            ctx.lineWidth = T % 5 === 0 ? 1.6 : 1;
            ctx.beginPath();
            ctx.moveTo(markX, y);
            ctx.lineTo(markX + len, y);
            ctx.stroke();
            if (T % 5 === 0) ctx.fillText(String(T), markX + inner * 0.34, y);
        }
        ctx.restore();
        // The frame
        ctx.save();
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = frame;
        ctx.beginPath();
        ctx.arc(cx, cy, r - frame / 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    function draw(ctx, box, props) {
        props = props || {};
        if (props.zoom) drawZoom(ctx, box, props);
        else drawWhole(ctx, box, props);
    }

    window.SKUU_LAB.thermometer = {
        title: 'Thermometer',
        category: 'measurement',
        description: 'Liquid-in-glass thermometer, -10 to 110 °C. Inputs: temp, min, max; zoom (a close-up of the scale), span, centre. yAt(°C) from layout().',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Room temperature, 20 °C', props: { temp: 20 } },
            { label: 'Warm, 47 °C', props: { temp: 47 } },
            { label: 'Close-up at 38.5 °C', props: { temp: 38.5, zoom: true } },
            { label: 'Close-up at 20 °C', props: { temp: 20, zoom: true } }
        ]
    };
})();
