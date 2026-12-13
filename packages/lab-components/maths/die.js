/*
 * DIE: contract
 *
 * A fair six-sided die (one of a pair of dice), seen from above: a white cube with rounded
 * corners, black dots (pips) on its top face, and a sliver of its front side.
 *
 * Inputs (props):
 *   face  the number on the top face, 1 to 6. Default 1.
 *   tilt  how far it is turned on the table, in radians (a die lands at any angle). Default 0.
 *   held  true while it is in the hand: drawn lifted, with a wider, softer shadow.
 *
 * The die is drawn as a square as big as fits in the box, in its middle.
 * Its sounds (sounds.*): lift (picked up), clatter(n) (n dice thrown onto a tray, knocking
 * and settling), knock (one die put down). No physics: the sim decides the face.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    // Where the pips go on each face, in a 3 by 3 grid (-1, 0, 1)
    var PIPS = {
        1: [[0, 0]],
        2: [[-1, -1], [1, 1]],
        3: [[-1, -1], [0, 0], [1, 1]],
        4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
        5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
        6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]
    };

    function draw(ctx, box, props) {
        props = props || {};
        var t = window.SKUU_TOKENS.apparatus, shapes = window.SKUU_LAB.shapes;
        var face = Math.max(1, Math.min(6, Math.round(props.face || 1)));
        var s = Math.min(box.w, box.h) * (props.held ? 0.9 : 0.84);
        var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
        var r = s * 0.18, side = s * 0.1;
        ctx.save();
        shapes.softShadow(ctx, cx + (props.held ? s * 0.12 : 0), cy + s / 2 + (props.held ? s * 0.16 : side * 0.6),
            s * (props.held ? 0.55 : 0.5), Math.max(2, s * (props.held ? 0.1 : 0.06)));
        ctx.translate(cx, cy);
        ctx.rotate(props.tilt || 0);
        // The front side, a little below the top face
        ctx.fillStyle = t.dieSide;
        ctx.beginPath();
        shapes.roundedRect(ctx, -s / 2, -s / 2 + side, s, s, r);
        ctx.fill();
        // The top face
        ctx.fillStyle = t.dieBody;
        ctx.strokeStyle = t.dieSide;
        ctx.lineWidth = Math.max(1, s * 0.02);
        ctx.beginPath();
        shapes.roundedRect(ctx, -s / 2, -s / 2, s, s, r);
        ctx.fill();
        ctx.stroke();
        // The pips
        ctx.fillStyle = t.diePip;
        var gap = s * 0.27, pr = s * 0.085;
        PIPS[face].forEach(function (p) {
            ctx.beginPath();
            ctx.arc(p[0] * gap, p[1] * gap, pr, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    }

    // ---------- Sounds ----------

    function engine() { return window.SKUU_LAB.sound; }
    // Picked up off the table: a soft scrape
    function lift() { engine().burst({ from: 2200, to: 900, time: 0.04, loudness: 0.05 }); }
    // One knock of a die on wood or felt
    function knock(delay, loud) {
        engine().burst({ from: 2600 + Math.random() * 900, to: 700, time: 0.035, loudness: loud || 0.12, delay: delay || 0 });
        engine().tone({ freq: 900 + Math.random() * 500, time: 0.03, loudness: (loud || 0.12) * 0.25, wave: 'triangle', delay: (delay || 0) + 0.003 });
    }
    // n dice thrown: knocks that come closer together and softer as they settle
    function clatter(n) {
        n = Math.max(1, Math.min(12, n || 1));
        var hits = n === 1 ? 4 : Math.min(16, 6 + n);
        for (var i = 0; i < hits; i++) {
            var k = i / hits;
            knock(0.06 * i * (1 - k * 0.5) + Math.random() * 0.03, 0.14 * (1 - k * 0.7));
        }
    }

    window.SKUU_LAB.die = {
        title: 'Die',
        category: 'maths',
        description: 'A fair six-sided die seen from above, with its pips. Inputs: face (1 to 6), tilt (radians), held. Sounds: lift(), knock(), clatter(n) for n dice thrown.',
        draw: draw,
        sounds: { lift: lift, knock: function () { knock(0, 0.12); }, clatter: clatter },
        soundDemos: [
            { label: 'Picked up', play: lift },
            { label: 'One die thrown', play: function () { clatter(1); } },
            { label: 'Ten dice thrown', play: function () { clatter(10); } }
        ],
        specimens: [
            { label: 'One', props: { face: 1 } },
            { label: 'Three, turned', props: { face: 3, tilt: 0.4 } },
            { label: 'Five', props: { face: 5 } },
            { label: 'Six, in the hand', props: { face: 6, held: true, tilt: -0.2 } }
        ]
    };
})();
