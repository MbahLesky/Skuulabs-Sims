/*
 * MENISCUS LENS: contract
 *
 * A round magnifier that shows the water surface in a cylinder up close, so a learner can
 * read the level to 1 cm3. Water climbs the glass a little at the walls, so its surface
 * curves down in the middle (the meniscus). The level is read at the BOTTOM of that curve.
 *
 * Inputs (props):
 *   level   the level to show in the middle of the lens, in cm3. Default 0.
 *   span    how many cm3 the lens shows above and below the level. Default 4.
 *   max     the top mark of the scale (e.g. 100): no marks above it. Default: none.
 *   guide   draw a dashed line at the bottom of the meniscus (where to read). Default true.
 *   step    the gap between marks, in cm3. Default 1 (a cylinder); 0.1 for a burette.
 *   every   a number every this many cm3. Default 5; 1 for a burette.
 *   down    true if the numbers grow DOWNWARDS, as on a burette. Default false.
 *   tint    the liquid's colour, as for water.fill. Default: plain water.
 *   labels  false: marks only, no numbers (e.g. the single mark of a pipette). Default true.
 *
 * What it does:
 *   - draws a lens frame, the scale with a mark for every 1 cm3 and a number every 5,
 *     the glass walls, and the water with its curved surface
 *   - the drawing stays inside the circle that fits the box
 *
 * What it does NOT do:
 *   - no physics: it never decides the level, the sim tells it
 *   - no words, so it needs no translation (numbers only)
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
  function layout(box) {
    var r = Math.min(box.w, box.h) / 2;
    return { cx: box.x + box.w / 2, cy: box.y + box.h / 2, r: r, frame: Math.max(2, r * 0.07) };
  }

  function draw(ctx, box, props) {
    var t = window.SKUU_TOKENS.apparatus;
    var ui = window.SKUU_TOKENS.interface;
    var L = layout(box);
    var level = Number(props.level) || 0;
    var span = props.span || 4;
    var inner = L.r - L.frame;
    var unit = inner / span;                          // pixels per cm3 inside the lens
    var down = !!props.down;
    function yFor(v) { return down ? L.cy + (v - level) * unit : L.cy - (v - level) * unit; }

    // The glass walls: the left and right edges of the tube, as seen through the lens
    var wallL = L.cx - inner * 0.72;
    var wallR = L.cx + inner * 0.72;
    var wallW = inner * 0.08;
    var rise = Math.min(unit * 0.6, inner * 0.18);    // how high the water climbs at the walls

    ctx.save();
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, inner, 0, 2 * Math.PI);
    ctx.clip();

    // Background: the air behind the glass
    ctx.fillStyle = ui.surface;
    ctx.fillRect(L.cx - inner, L.cy - inner, inner * 2, inner * 2);

    // Glass tint between the walls
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = t.glass;
    ctx.fillRect(wallL, L.cy - inner, wallR - wallL, inner * 2);
    ctx.globalAlpha = 1;

    // The water, with its surface curving down in the middle
    var water = window.SKUU_LAB.water;
    var surfacePath = function (c) {
      c.moveTo(wallL + wallW, L.cy - rise);
      c.quadraticCurveTo(L.cx, L.cy + rise, wallR - wallW, L.cy - rise);   // passes through cy in the middle
      c.lineTo(wallR - wallW, L.cy + inner);
      c.lineTo(wallL + wallW, L.cy + inner);
      c.closePath();
    };
    if (water && level > 0) {
      water.fill(ctx, {
        clip: surfacePath,
        left: wallL, right: wallR,
        surfaceY: L.cy - rise, bottomY: L.cy + inner,
        surfaceLine: false,
        tint: props.tint
      });
      // The curved surface, drawn as a clear line
      ctx.beginPath();
      ctx.moveTo(wallL + wallW, L.cy - rise);
      ctx.quadraticCurveTo(L.cx, L.cy + rise, wallR - wallW, L.cy - rise);
      ctx.strokeStyle = t.waterDeep;
      ctx.lineWidth = Math.max(1.5, inner * 0.03);
      ctx.stroke();
    }

    // The glass walls
    ctx.fillStyle = t.glass;
    ctx.strokeStyle = t.glassOutline;
    ctx.lineWidth = 1.5;
    [wallL, wallR - wallW].forEach(function (x) {
      ctx.fillRect(x, L.cy - inner, wallW, inner * 2);
      ctx.beginPath();
      ctx.moveTo(x, L.cy - inner); ctx.lineTo(x, L.cy + inner);
      ctx.moveTo(x + wallW, L.cy - inner); ctx.lineTo(x + wallW, L.cy + inner);
      ctx.stroke();
    });

    // The scale on the glass: a mark every step, a longer one half-way, and a number every
    // "every" cm3. Marks are counted in whole steps (k), so 0.1 + 0.2 rounding never shows.
    var step = props.step || 1;
    var every = props.every || 5;
    var perNumber = Math.round(every / step);          // marks between two numbers
    var fontPx = Math.max(10, Math.round(inner * 0.16));
    ctx.font = '600 ' + fontPx + 'px ' + ui.fontStack;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = t.glassOutline;
    ctx.lineWidth = Math.max(1, inner * 0.015);
    var to = level + span + step;
    if (props.max !== undefined) to = Math.min(to, props.max);   // the real scale stops here
    var kTo = Math.floor(to / step + 1e-6);
    for (var k = Math.max(0, Math.ceil((level - span - step) / step)); k <= kTo; k++) {
      var y = yFor(k * step);
      var major = k % perNumber === 0;
      var half = !major && perNumber % 2 === 0 && k % (perNumber / 2) === 0;
      var len = major ? inner * 0.36 : half ? inner * 0.27 : inner * 0.18;
      ctx.beginPath();
      ctx.moveTo(wallL + wallW, y);
      ctx.lineTo(wallL + wallW + len, y);
      ctx.stroke();
      if (major && props.labels !== false) ctx.fillText(String(Math.round(k * step * 100) / 100), wallL + wallW + len + inner * 0.05, y);
    }

    // Where to read: a dashed line along the bottom of the curve
    if (props.guide !== false && level > 0) {
      ctx.setLineDash([inner * 0.06, inner * 0.05]);
      ctx.strokeStyle = ui.accent;
      ctx.lineWidth = Math.max(1, inner * 0.02);
      ctx.beginPath();
      ctx.moveTo(wallL + wallW, L.cy);
      ctx.lineTo(wallR - wallW, L.cy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // The frame of the lens, with a light glint at the top left
    ctx.save();
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, L.r - L.frame / 2, 0, 2 * Math.PI);
    ctx.lineWidth = L.frame;
    ctx.strokeStyle = t.glassOutline;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, inner * 0.86, Math.PI * 1.1, Math.PI * 1.4);
    ctx.lineWidth = Math.max(1.5, inner * 0.04);
    ctx.strokeStyle = t.glassHighlight;
    ctx.globalAlpha = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  window.SKUU_LAB.meniscusLens = {
    title: 'Meniscus lens',
    category: 'measurement',
    description: 'Round magnifier on the water surface. Inputs: level (cm3), span, guide. Read at the bottom of the curve.',
    layout: layout,
    draw: draw,
    specimens: [
      { label: 'At 50 cm³',   props: { level: 50 } },
      { label: 'At 67 cm³',   props: { level: 67 } },
      { label: 'At 42.5 cm³', props: { level: 42.5 } },
      { label: 'No guide',    props: { level: 73, guide: false } },
      { label: 'Burette at 23.45 cm³', props: { level: 23.45, span: 0.6, step: 0.1, every: 1, down: true, tint: 'rgba(240, 190, 30, 0.35)' } }
    ]
  };
})();
