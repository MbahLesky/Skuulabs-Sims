/*
 * TAP: contract
 *
 * A lab tap mounted on a wall bracket: a valve body with a lever handle, and a curved spout
 * that leaves the body wide and bends smoothly down to a narrow mouth.
 * When it is open, a stream of the shared water falls from the nozzle.
 *
 * Inputs (props):
 *   open       how far the tap is open, from 0 (closed) to 1 (fully open). Default 0.
 *   streamToY  where the stream ends (y in pixels), for example the water surface in a
 *              container below. Default: the bottom of the box.
 *
 * What it does:
 *   - draws the tap at the top of its box, and the stream below it
 *   - layout(box) says where the nozzle mouth is, so a sim can put a container under it
 *   - layout(box, { mirror: true }) faces the tap the other way (wall on the right)
 *   - handleHit(L, open, x, y) says whether a point is on the handle, and
 *     openFromPoint(L, x, y) turns a point the handle is pulled towards into "open" (0 to 1),
 *     so a sim can let the learner turn the handle with a mouse or a finger
 *   - layout(box, { reach: n }) adds a straight pipe n grid units long between the wall and
 *     the valve, so a sim can bring the tap out from a wall that is far away
 *   - drawStream() and drawTap() are separate, so a sim can draw the stream INSIDE a
 *     container (between the glass back and front) and the tap on top of everything
 *
 * What it does NOT do:
 *   - no physics. It never knows a flow rate in cm3/s or how much water has come out.
 *     The sim turns its flow rate into "open" and decides where the stream lands.
 *   - no fixed pixel sizes. The tap is designed on a 72 x 60 grid and scaled to the box.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
  // The tap is designed on a 72 x 60 grid, then scaled to fit the box. x grows to the right,
  // y grows downward. The handle points straight up when closed, so the top of the grid is
  // room for it: nothing may be drawn outside the box.
  var DESIGN = { w: 72, h: 60 };
  var D = {
    plate:  { x: 4,  y: 20, w: 10, h: 34, r: 2 },   // the wall bracket
    body:   { x: 14, y: 30, w: 26, h: 16, r: 4 },   // the valve housing
    // The spout: wide where it leaves the body, narrow at the mouth. Each curve is a
    // cubic Bezier: a start point, two "pull" points that bend the line, and an end point.
    spout: {
      top:    [[34, 32], [54, 32], [66, 38], [66, 48]],   // over the top and round to the right side
      right:  [66, 56],                                   // down the right side to the mouth
      left:   [58, 56],                                   // across the mouth
      under:  [[58, 50], [58, 45], [50, 46], [34, 45]]    // up the left side and back under to the body
    },
    lip:    { x: 56, y: 55, w: 12, h: 4,  r: 1.5 }, // the ring at the mouth
    pivot:  { x: 27, y: 30 },                       // where the handle turns
    handle: { len: 16, w: 4.5 },
    mouthW: 6                                       // inside width of the nozzle mouth
  };
  // The handle turns from straight up (closed) towards the wall, the start of the tap (open).
  // Angles are in degrees, measured the canvas way: 0 points right, -90 points up, -180 left.
  var CLOSED_ANGLE = -90;
  var OPEN_ANGLE = -170;

  function clamp01(v) {
    v = Number(v);
    return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  }

  // All positions in pixels, calculated from the box. Pure maths, no drawing.
  // The tap sits at the top of the box, centred; the rest of the box is room for the stream.
  // opts.reach: extra grid units of straight pipe between the wall plate and the valve.
  // opts.mirror: the tap faces left. The parts are still worked out facing right, and drawTap
  // flips the whole drawing round the middle (axis). Only mouth is given in final, flipped place.
  function layout(box, opts) {
    opts = opts || {};
    var reach = Math.max(0, Number(opts.reach) || 0);
    var designW = DESIGN.w + reach;
    var s = Math.min(box.w / designW, (box.h * 0.6) / DESIGN.h);
    var ox = box.x + (box.w - designW * s) / 2;
    var oy = box.y;
    var axis = ox + designW * s / 2;

    // Everything after the wall plate moves along by the reach
    function px(r, fixed) {
      var x = fixed ? r.x : r.x + reach;
      return { x: ox + x * s, y: oy + r.y * s, w: r.w * s, h: r.h * s, r: (r.r || 0) * s };
    }

    var lip = px(D.lip);
    function pt(q) { return { x: ox + (q[0] + reach) * s, y: oy + q[1] * s }; }
    var S = D.spout;
    var mouthX = lip.x + lip.w / 2;
    if (opts.mirror) mouthX = 2 * axis - mouthX;
    return {
      scale: s,
      mirror: !!opts.mirror,
      axis: axis,
      plate: px(D.plate, true),
      pipe: reach > 0 ? px({ x: 12, y: 34, w: reach + 4, h: 8 }, true) : null,   // the straight pipe from the wall
      spout: {
        top: S.top.map(pt), right: pt(S.right), left: pt(S.left), under: S.under.map(pt)
      },
      body: px(D.body),
      lip: lip,
      pivot: { x: ox + (D.pivot.x + reach) * s, y: oy + D.pivot.y * s },
      handle: { len: D.handle.len * s, w: D.handle.w * s },
      mouth: { x: mouthX, y: lip.y + lip.h, w: D.mouthW * s }   // where the water leaves
    };
  }

  // A metal part: lighter on the lit side, darker on the far side, with an outline.
  // vertical = true shades left to right (for upright parts), false shades top to bottom.
  function metal(ctx, r, vertical) {
    var t = window.SKUU_TOKENS.apparatus;
    var shapes = window.SKUU_LAB.shapes;
    var g = vertical
      ? ctx.createLinearGradient(r.x, 0, r.x + r.w, 0)
      : ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, t.tapMetal);
    g.addColorStop(1, t.tapMetalSide);
    ctx.beginPath();
    if (r.r) shapes.roundedRect(ctx, r.x, r.y, r.w, r.h, r.r);
    else ctx.rect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();
  }

  // The spout as ONE outline, so there is no seam anywhere along it
  function drawSpout(ctx, p) {
    var t = window.SKUU_TOKENS.apparatus;
    var a = p.top, b = p.under;
    var g = ctx.createLinearGradient(a[0].x, a[0].y, p.right.x, p.right.y);
    g.addColorStop(0, t.tapMetal);
    g.addColorStop(1, t.tapMetalSide);
    ctx.beginPath();
    ctx.moveTo(a[0].x, a[0].y);
    ctx.bezierCurveTo(a[1].x, a[1].y, a[2].x, a[2].y, a[3].x, a[3].y);
    ctx.lineTo(p.right.x, p.right.y);
    ctx.lineTo(p.left.x, p.left.y);
    ctx.lineTo(b[0].x, b[0].y);
    ctx.bezierCurveTo(b[1].x, b[1].y, b[2].x, b[2].y, b[3].x, b[3].y);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();
  }

  // The falling water. It narrows a little as it falls, because it speeds up.
  // Its width at the mouth grows with the square root of how open the tap is,
  // so a small opening still shows a visible thread of water.
  function drawStream(ctx, L, open, toY) {
    var t = window.SKUU_TOKENS.apparatus;
    open = clamp01(open);
    var top = L.mouth.y;
    if (open <= 0 || toY <= top) return;

    var wTop = L.mouth.w * Math.sqrt(open);
    var wBottom = wTop * 0.7;
    var cx = L.mouth.x;

    ctx.save();
    var g = ctx.createLinearGradient(cx - wTop / 2, 0, cx + wTop / 2, 0);
    g.addColorStop(0, t.water);
    g.addColorStop(1, t.waterDeep);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - wTop / 2, top);
    ctx.lineTo(cx + wTop / 2, top);
    ctx.lineTo(cx + wBottom / 2, toY);
    ctx.lineTo(cx - wBottom / 2, toY);
    ctx.closePath();
    ctx.fill();

    // A thin light streak down the left side, so the stream reads as water, not a blue bar
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = t.glassHighlight;
    ctx.lineWidth = Math.max(0.75, wTop * 0.15);
    ctx.beginPath();
    ctx.moveTo(cx - wTop * 0.2, top);
    ctx.lineTo(cx - wBottom * 0.2, toY);
    ctx.stroke();
    ctx.restore();
  }

  // The tap itself, without the stream
  function drawTap(ctx, L, open) {
    var t = window.SKUU_TOKENS.apparatus;
    var shapes = window.SKUU_LAB.shapes;
    var lw = parseFloat(t.outlineWidth) * 0.75;

    ctx.save();
    // Facing left: flip the drawing round its middle. scale(-1, 1) turns every x into -x,
    // and the translate first moves the flip line from x = 0 to the axis.
    if (L.mirror) {
      ctx.translate(2 * L.axis, 0);
      ctx.scale(-1, 1);
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = t.glassOutline;
    ctx.lineWidth = lw;

    // Back to front: wall pipe, spout, bracket, body (covers the spout's root), lip, then the
    // handle on top. The handle is drawn last, so when it turns towards the wall it lies over the bracket.
    if (L.pipe) metal(ctx, L.pipe, false);
    drawSpout(ctx, L.spout);
    metal(ctx, L.plate, true);
    metal(ctx, L.body, false);
    metal(ctx, L.lip, false);

    // The handle, so a learner can see how open the tap is
    var angle = handleAngle(open) * Math.PI / 180;
    var h = L.handle;
    ctx.save();
    ctx.translate(L.pivot.x, L.pivot.y);
    ctx.rotate(angle);
    ctx.beginPath();
    shapes.roundedRect(ctx, 0, -h.w / 2, h.len, h.w, h.w / 2);
    ctx.fillStyle = t.tapHandle;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // The pivot cap, drawn last so it covers the end of the handle
    ctx.beginPath();
    ctx.arc(L.pivot.x, L.pivot.y, h.w * 0.8, 0, 2 * Math.PI);
    ctx.fillStyle = t.tapMetalSide;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Turning the handle by hand ----------

  // The handle's angle in degrees for an opening, drawn facing right
  function handleAngle(open) {
    return CLOSED_ANGLE + (OPEN_ANGLE - CLOSED_ANGLE) * clamp01(open);
  }

  // Where the pivot really is on screen (flipped if the tap faces left)
  function pivotOnScreen(L) {
    return { x: L.mirror ? 2 * L.axis - L.pivot.x : L.pivot.x, y: L.pivot.y };
  }

  // A point on the screen, seen as if the tap faced right: flip x back if it is mirrored
  function unflip(L, x) {
    return L.mirror ? 2 * L.axis - x : x;
  }

  // True if (x, y) is on the handle, or within pad pixels of it. The handle is a thick line
  // from the pivot to its tip, so we measure the distance from the point to that line segment.
  function handleHit(L, open, x, y, pad) {
    var a = handleAngle(open) * Math.PI / 180;
    var px = unflip(L, x) - L.pivot.x;
    var py = y - L.pivot.y;
    var ux = Math.cos(a), uy = Math.sin(a);                         // along the handle
    var along = Math.max(0, Math.min(L.handle.len, px * ux + py * uy));
    var dx = px - along * ux, dy = py - along * uy;                 // from the nearest point on it
    return Math.sqrt(dx * dx + dy * dy) <= L.handle.w / 2 + (pad || 0);
  }

  // How open the tap is when the handle points towards (x, y).
  // atan2 gives the angle of the direction from the pivot to the point. Straight up is closed,
  // and turning towards the wall opens it, until fully open at OPEN_ANGLE.
  function openFromPoint(L, x, y) {
    var deg = Math.atan2(y - L.pivot.y, unflip(L, x) - L.pivot.x) * 180 / Math.PI;
    if (deg > 90) deg -= 360;                       // just past "left" counts as fully open, not closed
    return clamp01((deg - CLOSED_ANGLE) / (OPEN_ANGLE - CLOSED_ANGLE));
  }

  function draw(ctx, box, props) {
    var L = layout(box, { mirror: props.mirror, reach: props.reach });
    var toY = props.streamToY === undefined ? box.y + box.h : props.streamToY;
    drawStream(ctx, L, props.open, toY);   // first, so the nozzle lip covers its top edge
    drawTap(ctx, L, props.open);
  }

  window.SKUU_LAB.tap = {
    title: 'Tap',
    category: 'fittings',
    description: 'Lab tap with a lever handle. Inputs: open (0 to 1), streamToY, mirror, reach. Draws the shared water as its stream.',
    layout: layout,
    drawStream: drawStream,
    drawTap: drawTap,
    handleHit: handleHit,
    openFromPoint: openFromPoint,
    pivotOnScreen: pivotOnScreen,
    draw: draw,
    specimens: [
      { label: 'Closed',        props: { open: 0 } },
      { label: 'A little open', props: { open: 0.1 } },
      { label: 'Half open',     props: { open: 0.5 } },
      { label: 'Fully open',    props: { open: 1 } },
      { label: 'Facing left, long reach', props: { open: 0.5, mirror: true, reach: 40 } }
    ]
  };
})();
