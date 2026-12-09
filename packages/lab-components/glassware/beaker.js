/*
 * BEAKER: contract
 *
 * A small glass beaker that catches water, for example the overflow from a cylinder.
 *
 * Inputs (props):
 *   volume    how much water is in it, in cm3. Default 0.
 *   capacity  how much it holds when full, in cm3. Default 100.
 *
 * What it does:
 *   - draws the glass, the shared water at the right height, and a few marks on the side
 *   - drawBack() and drawFront() are separate, so something can stand INSIDE the beaker
 *     (for example a cylinder whose overflow it catches): back, then the thing, then front
 *   - layout(box) says where the mouth is and where the surface is, so a sim can aim a stream
 *     of water into it (surfaceY(volume))
 *
 * What it does NOT do:
 *   - no physics. It never decides how much water it holds: the sim tells it.
 *   - no text, so it needs no translation. The marks are a guide, not a scale to read.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
  var DEFAULT_CAPACITY = 100;
  var GLASS_ALPHA = 0.35;

  // Shares of the box. The beaker is a little taller than it is wide.
  var P = {
    widthOfH: 0.8,       // beaker width as a share of the box height (if the box is wide enough)
    wall: 0.06,         // wall thickness, as a share of the width
    rim: 0.08,          // how far the rim sticks out on each side, as a share of the width
    corner: 0.12,       // rounded bottom corners, as a share of the width
    fullAt: 0.85        // the capacity mark: how far up the inside it is
  };

  function layout(box) {
    var w = box.w / (1 + 2 * P.rim);                       // the rim must stay inside the box too
    if (!box.wide) w = Math.min(w, box.h * P.widthOfH);    // a normal beaker; box.wide allows a low, wide one
    var h = box.h;
    var x = box.x + (box.w - w) / 2;
    var wall = Math.max(1.5, P.wall * w);
    var innerTop = box.y + wall * 2;
    var innerBottom = box.y + h - wall;
    var innerLeft = x + wall;
    var innerRight = x + w - wall;
    var yFull = innerBottom - P.fullAt * (innerBottom - innerTop);
    return {
      x: x, y: box.y, w: w, h: h, wall: wall,
      rim: P.rim * w,
      corner: P.corner * w,
      innerLeft: innerLeft, innerRight: innerRight, innerTop: innerTop, innerBottom: innerBottom,
      cx: x + w / 2,
      yFull: yFull,
      // where water poured in from above should end
      surfaceY: function (volume, capacity) {
        var c = capacity || DEFAULT_CAPACITY;
        var v = Math.max(0, Math.min(c, volume || 0));
        return innerBottom - (v / c) * (innerBottom - yFull);
      }
    };
  }

  // The inside of the beaker as a path: open at the top, rounded at the bottom
  function insidePath(ctx, L) {
    var r = Math.max(0, L.corner - L.wall);
    ctx.moveTo(L.innerLeft, L.innerTop - 4000);       // open at the top: water poured in shows
    ctx.lineTo(L.innerLeft, L.innerBottom - r);
    ctx.arcTo(L.innerLeft, L.innerBottom, L.innerLeft + r, L.innerBottom, r);
    ctx.lineTo(L.innerRight - r, L.innerBottom);
    ctx.arcTo(L.innerRight, L.innerBottom, L.innerRight, L.innerBottom - r, r);
    ctx.lineTo(L.innerRight, L.innerTop - 4000);
    ctx.closePath();
  }

  // The outside of the glass: straight sides, a rim sticking out at the top, rounded bottom
  function outsidePath(ctx, L) {
    var r = L.corner;
    var bottom = L.y + L.h;
    ctx.moveTo(L.x - L.rim, L.y);
    ctx.lineTo(L.x + L.w + L.rim, L.y);
    ctx.lineTo(L.x + L.w, L.y + L.wall * 2);
    ctx.lineTo(L.x + L.w, bottom - r);
    ctx.arcTo(L.x + L.w, bottom, L.x + L.w - r, bottom, r);
    ctx.lineTo(L.x + r, bottom);
    ctx.arcTo(L.x, bottom, L.x, bottom - r, r);
    ctx.lineTo(L.x, L.y + L.wall * 2);
    ctx.closePath();
  }

  // Back: the shadow, the glass tint and the water
  function drawBack(ctx, box, props) {
    var t = window.SKUU_TOKENS.apparatus;
    var lab = window.SKUU_LAB;
    var L = layout(box);
    var capacity = props.capacity || DEFAULT_CAPACITY;

    // A soft shadow on the surface it stands on
    if (lab.shapes && lab.shapes.softShadow) {
      lab.shapes.softShadow(ctx, L.cx, L.y + L.h, L.w * 0.55, Math.max(2, L.w * 0.08));
    }

    // Glass tint, behind the water
    ctx.save();
    ctx.globalAlpha = GLASS_ALPHA;
    ctx.fillStyle = t.glass;
    ctx.beginPath();
    outsidePath(ctx, L);
    ctx.fill();
    ctx.restore();

    // The water: the shared component, clipped to the inside
    if (lab.water && props.volume > 0) {
      lab.water.fill(ctx, {
        clip: function (c) { insidePath(c, L); },
        left: L.innerLeft,
        right: L.innerRight,
        surfaceY: L.surfaceY(props.volume, capacity),
        bottomY: L.innerBottom
      });
    }
  }

  // Front: the marks and the outline, over whatever stands inside
  function drawFront(ctx, box, props) {
    var t = window.SKUU_TOKENS.apparatus;
    var L = layout(box);
    var capacity = props.capacity || DEFAULT_CAPACITY;

    // Marks at a quarter, a half, three quarters and full: short lines on the left
    ctx.save();
    ctx.strokeStyle = t.glassOutline;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      var y = L.surfaceY(f * capacity, capacity);
      var len = (f === 0.5 || f === 1) ? 0.12 : 0.07;
      ctx.moveTo(L.innerLeft + 1, y);
      ctx.lineTo(L.innerLeft + 1 + len * L.w, y);
    });
    ctx.stroke();
    ctx.restore();

    // Outline on top
    ctx.save();
    ctx.strokeStyle = t.glassOutline;
    ctx.lineWidth = parseFloat(t.outlineWidth);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    outsidePath(ctx, L);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, box, props) {
    drawBack(ctx, box, props);
    drawFront(ctx, box, props);
  }

  window.SKUU_LAB.beaker = {
    title: 'Beaker',
    category: 'glassware',
    description: 'Small catch beaker. Inputs: volume, capacity (cm3). layout(box).surfaceY(volume) says where poured water lands.',
    layout: layout,
    drawBack: drawBack,
    drawFront: drawFront,
    draw: draw,
    specimens: [
      { label: 'Empty',        props: { volume: 0 } },
      { label: 'A little',     props: { volume: 15 } },
      { label: 'Half full',    props: { volume: 50 } },
      { label: 'Full',         props: { volume: 100 } }
    ]
  };
})();
