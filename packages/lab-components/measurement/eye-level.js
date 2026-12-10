/*
 * EYE LEVEL: contract
 *
 * An eye that the learner moves up and down beside a scale, to show where they are looking
 * from. Reading a scale with the eye above or below the liquid surface gives a wrong reading
 * (parallax). The eye turns to the accent colour when it is level.
 *
 * Inputs (props):
 *   level   true when the eye is level with what it reads. Default false.
 *   facing  'right' (default) or 'left': which way the eye looks.
 *
 * Draws inside the box (an eye shape about twice as wide as high). No physics: the sim
 * works out the error (model.parallax) and says whether the eye is level.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
    function draw(ctx, box, props) {
        props = props || {};
        var ui = window.SKUU_TOKENS.interface;
        var t = window.SKUU_TOKENS.apparatus;
        var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
        var rx = Math.min(box.w / 2, box.h), ry = rx * 0.5;
        var colour = props.level ? ui.accent : t.glassOutline;
        var dir = props.facing === 'left' ? -1 : 1;
        ctx.save();
        // The white of the eye
        ctx.fillStyle = ui.surface;
        ctx.strokeStyle = colour;
        ctx.lineWidth = Math.max(1.5, rx * 0.12);
        ctx.beginPath();
        ctx.moveTo(cx - rx, cy);
        ctx.quadraticCurveTo(cx, cy - ry * 2, cx + rx, cy);
        ctx.quadraticCurveTo(cx, cy + ry * 2, cx - rx, cy);
        ctx.fill();
        ctx.stroke();
        // The iris, looking towards the scale
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(cx + dir * rx * 0.25, cy, ry * 0.75, 0, 2 * Math.PI);
        ctx.fill();
        // The line of sight
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + dir * rx * 1.1, cy);
        ctx.lineTo(cx + dir * rx * 2.2, cy);
        ctx.stroke();
        ctx.restore();
    }

    window.SKUU_LAB.eyeLevel = {
        title: 'Eye level',
        category: 'measurement',
        description: 'An eye beside a scale, for reading at eye level (parallax). Inputs: level, facing.',
        draw: draw,
        specimens: [
            { label: 'Not level', props: {} },
            { label: 'Level', props: { level: true } }
        ]
    };
})();
