/*
 * STOPWATCH: contract
 *
 * A digital stopwatch reading to 0.01 s, with its start/stop button on top. A single press
 * (on the whole stopwatch) is the sim's to decide: start, stop, or reset.
 *
 * Inputs (props):
 *   time      seconds shown. Default 0.
 *   running   true while it counts: a small dot blinks on the screen. Default false.
 *   pressed   true while the button is held down. Default false.
 *   t         ms, for the blink. Default 0.
 *
 * layout(box) gives the body, the screen and the button. Its sound: sounds.click().
 * No words (numbers only), so it needs no translation.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    var MIN_FONT = 9;

    function layout(box) {
        // A stopwatch is a little taller than wide: fit that shape in the box, at the bottom
        var w = Math.min(box.w, box.h * 0.82);
        var h = w / 0.82;
        var x = box.x + (box.w - w) / 2, y = box.y + box.h - h;
        var bw = w * 0.26, bh = h * 0.09;
        var r = w * 0.44;
        var cx = x + w / 2, cy = y + bh + r * 1.02;
        return {
            body: { cx: cx, cy: cy, r: r },
            button: { x: cx - bw / 2, y: y, w: bw, h: bh },
            screen: { x: cx - r * 0.72, y: cy - r * 0.26, w: r * 1.44, h: r * 0.52 },
            box: { x: x, y: y, w: w, h: h }
        };
    }

    function text(time) {
        var s = Math.max(0, Math.min(5999.99, time || 0));
        var m = Math.floor(s / 60), rest = s - m * 60;
        var sec = rest.toFixed(2);
        if (rest < 10) sec = '0' + sec;
        return m + ':' + sec;
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus;
        var ui = window.SKUU_TOKENS.interface;
        var shapes = window.SKUU_LAB.shapes;
        var L = layout(box);
        var b = L.body;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = 1.5;

        // The button and its stem (lower while pressed)
        var push = props.pressed ? L.button.h * 0.35 : 0;
        ctx.fillStyle = t.stopwatchButton;
        ctx.beginPath();
        shapes.roundedRect(ctx, L.button.x, L.button.y + push, L.button.w, L.button.h, L.button.h * 0.3);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(b.cx - L.button.w * 0.18, L.button.y + L.button.h + push * 0.5, L.button.w * 0.36, b.cy - b.r - L.button.y - L.button.h + 2);

        // The case
        var g = ctx.createRadialGradient(b.cx - b.r * 0.3, b.cy - b.r * 0.3, b.r * 0.2, b.cx, b.cy, b.r);
        g.addColorStop(0, t.stopwatchBody);
        g.addColorStop(1, t.stopwatchBodySide);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // The screen and the reading
        var sc = L.screen;
        ctx.fillStyle = t.balanceScreen;
        ctx.beginPath();
        shapes.roundedRect(ctx, sc.x, sc.y, sc.w, sc.h, sc.h * 0.2);
        ctx.fill();
        var label = text(props.time);
        var size = sc.h * 0.62;
        ctx.font = '600 ' + size + 'px ' + ui.fontMono;
        while (size > MIN_FONT && ctx.measureText(label).width > sc.w * 0.86) { size -= 0.5; ctx.font = '600 ' + size + 'px ' + ui.fontMono; }
        ctx.fillStyle = t.balanceDigits;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (size >= MIN_FONT) ctx.fillText(label, sc.x + sc.w / 2, sc.y + sc.h / 2 + size * 0.04);
        // A dot that blinks while it runs
        if (props.running && Math.floor((props.t || 0) / 400) % 2 === 0) {
            ctx.beginPath();
            ctx.arc(sc.x + sc.w * 0.08, sc.y + sc.h * 0.2, Math.max(1.5, sc.h * 0.07), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // A short mechanical click as the button is pressed
    function click() {
        window.SKUU_LAB.sound.tone({ freq: 3200, to: 1800, time: 0.03, loudness: 0.1, wave: 'square' });
    }

    window.SKUU_LAB.stopwatch = {
        title: 'Stopwatch',
        category: 'measurement',
        description: 'A digital stopwatch to 0.01 s. Inputs: time (s), running, pressed, t (ms, for the blink). Its sound: sounds.click().',
        layout: layout,
        draw: draw,
        text: text,
        sounds: { click: click },
        soundDemos: [{ label: 'Button click', play: function () { click(); } }],
        specimens: [
            { label: 'Reset, 0:00.00', props: {} },
            { label: 'Stopped at 28.46 s', props: { time: 28.46 } },
            { label: 'Running, 1:05.30', props: { time: 65.3, running: true } },
            { label: 'Button pressed', props: { time: 3.2, pressed: true } }
        ]
    };
})();
