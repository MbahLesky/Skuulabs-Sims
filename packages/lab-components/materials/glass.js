/*
 * GLASS: sounds only
 *
 * Laboratory glass (flasks, beakers, cylinders, test tubes) makes the same few sounds in every
 * sim: a clink when it is put down on the bench, and a lighter tick when one piece touches
 * another (a cylinder's lip on a flask's mouth). Built from the sound engine (core/sound.js),
 * like water's sounds. Sims call them; there is nothing to draw.
 *
 *   sounds.setDown(size, soft)  put down. size 0 (a test tube) to 1 (a big flask): bigger is
 *                               lower. soft: onto something soft (paper, a hot plate's mat).
 *   sounds.touch(size)          a light glass-on-glass tick.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function engine() { return window.SKUU_LAB.sound; }
    function clamp01(v, d) { return Math.max(0, Math.min(1, v === undefined ? d : v)); }

    // Glass rings high and briefly; its partials are not whole multiples, as with a bell
    function ring(pitch, time, loud) {
        [1, 2.32, 4.1].forEach(function (ratio, i) {
            engine().tone({ freq: pitch * ratio, time: time / (i + 1), loudness: loud / (i + 1.5) });
        });
    }

    function setDown(size, soft) {
        var s = clamp01(size, 0.5);
        var loud = (soft ? 0.12 : 0.2) + 0.1 * s;
        engine().burst({ from: soft ? 700 : 1800, to: 150, time: 0.06, loudness: loud });   // the knock
        ring(2200 - 900 * s, soft ? 0.08 : 0.22, loud * (soft ? 0.4 : 0.8));
    }

    function touch(size) {
        var s = clamp01(size, 0.5);
        ring(3200 - 1000 * s, 0.12, 0.09);
    }

    window.SKUU_LAB.glass = {
        title: 'Glass',
        category: 'materials',
        description: 'The sounds lab glass makes, the same in every sim: sounds.setDown(size, soft) when put on the bench, sounds.touch(size) when one piece touches another.',
        sounds: { setDown: setDown, touch: touch },
        soundDemos: [
            { label: 'Small glass put down', play: function () { setDown(0.1); } },
            { label: 'Big flask put down', play: function () { setDown(1); } },
            { label: 'Put down on paper', play: function () { setDown(0.7, true); } },
            { label: 'Glass touches glass', play: function () { touch(0.5); } }
        ]
    };
})();
