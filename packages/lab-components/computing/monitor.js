/*
 * MONITOR: contract
 *
 * A flat computer screen on a stand, seen from the front: the output device that shows what
 * the computer is doing.
 *
 * Inputs (props):
 *   screen  what it shows: 'off' (black, its light off), 'nosignal' (on, but no picture from
 *           the computer), 'bios' (the start-up screen), 'desktop' (the operating system has
 *           loaded). Default 'off'.
 *   lines   text on the screen, top to bottom: strings, or { text, warn } for a warning line.
 *           Words come from the sim, so they can be in any language. At most 5 show.
 *
 * layout(box) gives screen, the picture's box. The text shrinks to fit the screen.
 * No sound and no physics.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function layout(box) {
        var standH = box.h * 0.16;
        var face = { x: box.x, y: box.y, w: box.w, h: box.h - standH };
        var bez = Math.max(4, Math.min(face.w, face.h) * 0.05);
        return {
            face: face,
            screen: { x: face.x + bez, y: face.y + bez, w: face.w - 2 * bez, h: face.h - 2 * bez - Math.max(3, bez * 0.6) },
            neck: { x: box.x + box.w * 0.44, y: face.y + face.h, w: box.w * 0.12, h: standH * 0.7 },
            foot: { x: box.x + box.w * 0.28, y: box.y + box.h - standH * 0.3, w: box.w * 0.44, h: standH * 0.3 },
            led: { x: face.x + face.w - bez * 2.4, y: face.y + face.h - bez * 0.95, r: Math.max(1.5, bez * 0.25) }
        };
    }

    function wrap(ctx, text, maxW) {
        var out = [], line = '';
        String(text).split(' ').forEach(function (word) {
            var test = line ? line + ' ' + word : word;
            if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
        });
        if (line) out.push(line);
        return out;
    }

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus, ui = window.SKUU_TOKENS.interface;
        var L = layout(box), s = L.screen, screen = props.screen || 'off';
        ctx.save();
        window.SKUU_LAB.shapes.softShadow(ctx, box.x + box.w / 2, box.y + box.h, box.w * 0.32, Math.max(2, box.h * 0.04));
        // The stand
        ctx.fillStyle = t.screenBezel;
        ctx.fillRect(L.neck.x, L.neck.y, L.neck.w, L.neck.h);
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, L.foot.x, L.foot.y, L.foot.w, L.foot.h, Math.min(4, L.foot.h / 2));
        ctx.fill();
        // The frame and the picture
        ctx.beginPath();
        window.SKUU_LAB.shapes.roundedRect(ctx, L.face.x, L.face.y, L.face.w, L.face.h, 5);
        ctx.fill();
        var bg = { off: t.screenOff, nosignal: t.screenOff, bios: t.screenBios, desktop: t.screenDesktop }[screen] || t.screenOff;
        ctx.fillStyle = bg;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        if (screen === 'desktop') {
            // A taskbar and a few icons
            ctx.fillStyle = t.screenBezel;
            ctx.globalAlpha = 0.6;
            ctx.fillRect(s.x, s.y + s.h * 0.88, s.w, s.h * 0.12);
            ctx.globalAlpha = 1;
            ctx.fillStyle = t.screenText;
            for (var i = 0; i < 3; i++) ctx.fillRect(s.x + s.w * 0.05, s.y + s.h * (0.08 + i * 0.16), s.w * 0.07, s.h * 0.1);
        }
        ctx.beginPath();
        ctx.arc(L.led.x, L.led.y, L.led.r, 0, Math.PI * 2);
        ctx.fillStyle = screen === 'off' ? t.ledOff : t.ledGreen;
        ctx.fill();

        // The text, as big as fits
        var lines = (props.lines || []).slice(0, 5).map(function (l) { return typeof l === 'string' ? { text: l } : l; });
        if (screen !== 'off' && lines.length) {
            var size = Math.max(8, Math.min(16, s.h / 6.5, s.w / 14));
            var all;
            for (; size >= 8; size -= 0.5) {
                ctx.font = (screen === 'bios' ? '' : '600 ') + size + 'px ' + (screen === 'bios' ? ui.fontMono : ui.fontStack);
                all = [];
                lines.forEach(function (l) { wrap(ctx, l.text, s.w * 0.88).forEach(function (w) { all.push({ text: w, warn: l.warn }); }); });
                if (all.length * size * 1.3 <= s.h * 0.84) break;
            }
            var lh = size * 1.3, y0 = s.y + (screen === 'bios' ? s.h * 0.08 : (s.h - all.length * lh) / 2);
            ctx.textBaseline = 'top';
            ctx.textAlign = screen === 'bios' ? 'left' : 'center';
            ctx.save();
            ctx.beginPath();
            ctx.rect(s.x, s.y, s.w, s.h);
            ctx.clip();
            all.forEach(function (l, k) {
                ctx.fillStyle = l.warn ? t.screenWarn : screen === 'nosignal' ? t.chipText : t.screenText;
                ctx.fillText(l.text, screen === 'bios' ? s.x + s.w * 0.06 : s.x + s.w / 2, y0 + k * lh);
            });
            ctx.restore();
        }
        ctx.restore();
    }

    window.SKUU_LAB.monitor = {
        title: 'Monitor',
        category: 'computing',
        description: 'A flat screen on a stand: off, no signal, the start-up (BIOS) screen or the desktop, with lines of text from the sim. layout(box).screen is the picture.',
        layout: layout,
        draw: draw,
        specimens: [
            { label: 'Off', props: { screen: 'off' } },
            { label: 'No signal', props: { screen: 'nosignal', lines: ['No signal'] } },
            { label: 'Start-up screen, a warning', props: { screen: 'bios', lines: ['Memory: 8 GB', { text: 'CPU temperature: 96 °C', warn: true }, { text: 'Shutting down', warn: true }] } },
            { label: 'Desktop', props: { screen: 'desktop', lines: ['Welcome'] } }
        ]
    };
})();
