/*
 * WATER: contract
 *
 * The one liquid every container uses, so water looks the same in every sim.
 *
 * fill(ctx, region): the real function. A container calls it with:
 *   clip      a function that builds the container's INSIDE shape as a path
 *   left      left edge of the liquid area (x)
 *   right     right edge of the liquid area (x)
 *   surfaceY  where the water surface is (y)
 *   bottomY   where the liquid area ends at the bottom (y)
 *  *   alpha         optional: how see-through (default 0.9). Use a low value for a light tint.
 *   tint          optional: a colour laid over the water (rgba, with its own see-through),
 *                 for coloured solutions such as an indicator. Default: none (plain water).
 *   surfaceLine   optional: set to false to skip the light line on the surface
 *
 * draw(ctx, box, props): only for the showcase. It draws a plain tank and fills it
 *   props.fill = how full, from 0 to 1.
 *
 * No physics: water never decides its own level. It only draws at the level it is given.
 */
window.SKUU_LAB = window.SKUU_LAB || {};

(function () {
  var WATER_ALPHA = 0.9;   // slightly see-through, so the glass still shows

  function fill(ctx, region) {
    var t = window.SKUU_TOKENS.apparatus;

    // Nothing to draw when the surface is at or below the bottom (empty)
    if (region.surfaceY >= region.bottomY) return;

    ctx.save();

    // Clip: after this, anything we draw only appears INSIDE the container's shape.
    // That is what stops water leaking through the glass and makes it follow rounded corners.
    ctx.beginPath();
    region.clip(ctx);
    ctx.clip();

    // Body of the water: a lighter blue at the top fading to a deeper blue at the bottom
    var gradient = ctx.createLinearGradient(0, region.surfaceY, 0, region.bottomY);
    gradient.addColorStop(0, t.water);
    gradient.addColorStop(1, t.waterDeep);
    ctx.globalAlpha = region.alpha === undefined ? WATER_ALPHA : region.alpha;
    ctx.fillStyle = gradient;
    ctx.fillRect(region.left, region.surfaceY, region.right - region.left, region.bottomY - region.surfaceY);

    // A coloured solution: the water's blue is washed out first, or a yellow dye would look
    // green and an orange one brown. Then the colour goes on top.
    if (region.tint) {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(region.left, region.surfaceY, region.right - region.left, region.bottomY - region.surfaceY);
      ctx.globalAlpha = 1;
      ctx.fillStyle = region.tint;
      ctx.fillRect(region.left, region.surfaceY, region.right - region.left, region.bottomY - region.surfaceY);
    }

    // A thin light line along the surface, so the top edge reads clearly (unless switched off).
    // It is drawn half a line-width below the surface so it stays fully inside the water.
    if (region.surfaceLine !== false) {
      var lineWidth = 1.5;
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = t.glassHighlight;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(region.left, region.surfaceY + lineWidth / 2);
      ctx.lineTo(region.right, region.surfaceY + lineWidth / 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Showcase demo: a plain rectangular tank with water in it
  function draw(ctx, box, props) {
    var t = window.SKUU_TOKENS.apparatus;
    var amount = Math.max(0, Math.min(1, props.fill || 0));
    var lineWidth = parseFloat(t.outlineWidth);
    var bottom = box.y + box.h;
    var surfaceY = bottom - amount * box.h;

    fill(ctx, {
      clip: function (c) { c.rect(box.x, box.y, box.w, box.h); },
      left: box.x,
      right: box.x + box.w,
      surfaceY: surfaceY,
      bottomY: bottom
    });

    ctx.save();
    ctx.strokeStyle = t.glassOutline;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(box.x + lineWidth / 2, box.y + lineWidth / 2, box.w - lineWidth, box.h - lineWidth);
    ctx.restore();
  }

  // ---------- Water's sounds ----------
  // Every sim with water uses these, so water sounds the same in every experiment.
  // They are built from the sound engine (core/sound.js). Sims call them; draw() never does.

  function engine() { return window.SKUU_LAB.sound; }

  // Running water that keeps going. Call it every frame or when anything changes.
  //   name:     one sound per stream ('tap', 'overflow' ...)
  //   amount:   0 (stopped) to 1 (full flow)
  //   fullness: 0 to 1, how full the container it falls into is. The air above the water
  //             gets shorter as it fills, so it rings higher, as with a real glass.
  function flow(name, amount, fullness) {
    var f = Math.max(0, Math.min(1, fullness || 0));
    engine().loop(name, amount, { freq: 500 + 1300 * f, q: 1.2, wobble: 180, gain: 0.22 });
  }

  // One bubble: a short note sliding UP in pitch, the way a shrinking air bubble rings
  function bubble(delay, pitch, loudness) {
    engine().tone({ freq: pitch, to: pitch * 1.8, time: 0.09, loudness: loudness, delay: delay });
  }

  // Something falls into the water. size: 0 (small) to 1 (big): bigger is louder and lower.
  function splash(size) {
    var s = Math.max(0, Math.min(1, size === undefined ? 0.5 : size));
    engine().burst({ from: 3500 - 1500 * s, to: 300, time: 0.25 + 0.25 * s, loudness: 0.25 + 0.35 * s });
    for (var i = 0, n = 3 + Math.round(3 * s); i < n; i++) {
      bubble(0.05 + Math.random() * 0.45, 300 + Math.random() * 700 - 150 * s, 0.08 + 0.06 * Math.random());
    }
  }

  // A container being emptied: a falling gurgle with big, low bubbles
  function drain() {
    engine().burst({ from: 1200, to: 200, time: 0.9, loudness: 0.3 });
    for (var i = 0; i < 6; i++) bubble(0.1 + i * 0.12 + Math.random() * 0.05, 180 + Math.random() * 160, 0.12);
  }

  // One drop landing in liquid: a tiny splash and a short rising "plink"
  function drip() {
    engine().burst({ from: 2500, to: 900, time: 0.04, loudness: 0.08 });
    engine().tone({ freq: 900 + Math.random() * 300, to: 1700, time: 0.06, loudness: 0.1, delay: 0.01 });
  }

  window.SKUU_LAB.water = {
    title: 'Water',
    category: 'materials',
    description: 'The shared liquid. Containers call fill() with their inner shape and the surface level. Its sounds: sounds.flow(), sounds.splash(), sounds.drain(), sounds.drip().',
    fill: fill,
    draw: draw,
    sounds: { flow: flow, splash: splash, drain: drain, drip: drip },
    // Buttons in the showcase, to hear each sound on its own
    soundDemos: [
      { label: 'Flowing', play: function () { flow('demo', 0.7, 0.3); setTimeout(function () { flow('demo', 0); }, 1500); } },
      { label: 'Flowing, glass nearly full', play: function () { flow('demo', 0.7, 0.95); setTimeout(function () { flow('demo', 0); }, 1500); } },
      { label: 'Small splash', play: function () { splash(0.1); } },
      { label: 'Big splash', play: function () { splash(1); } },
      { label: 'Draining', play: drain },
      { label: 'A drop', play: drip }
    ],
    specimens: [
      { label: 'Empty',     props: { fill: 0 } },
      { label: '25% full',  props: { fill: 0.25 } },
      { label: '50% full',  props: { fill: 0.5 } },
      { label: 'Full',      props: { fill: 1 } }
    ]
  };
})();