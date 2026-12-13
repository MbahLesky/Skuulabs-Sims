// GRAPH: the rate (1/t) against the temperature, in the panel, under the table. The sim plots
// the learner's points as each row is complete: the temperature they typed against 1/t from
// the stopwatch's time. Reading the trend from it is the learner's (the card's questions).
// Part of the Rates of reaction sim (see parts/state.js).

var GRAPH = { xMin: 10, xMax: 70, yMax: 0.16, xStep: 10, yStep: 0.02 };   // °C and s⁻¹

// The plot area in the graph canvas, and the mapping between data and pixels
function graphFrame(w, h) {
    var f = { left: 44, right: w - 10, top: 10, bottom: h - 32 };
    f.px = function (x) { return f.left + (x - GRAPH.xMin) / (GRAPH.xMax - GRAPH.xMin) * (f.right - f.left); };
    f.py = function (y) { return f.bottom - y / GRAPH.yMax * (f.bottom - f.top); };
    return f;
}

function buildGraph(container) {
    ui.graphBox = el('div', 'group');
    ui.graphTitle = el('h3', 'group-title');
    ui.graphBox.appendChild(ui.graphTitle);
    ui.graphHint = el('p', 'hint');
    ui.graphBox.appendChild(ui.graphHint);
    ui.graph = el('canvas');
    ui.graph.style.width = '100%';
    ui.graph.style.display = 'block';
    ui.graph.setAttribute('role', 'img');
    ui.graphBox.appendChild(ui.graph);
    container.appendChild(ui.graphBox);
    if (window.ResizeObserver) new ResizeObserver(function () { drawGraph(); }).observe(ui.graph);
}

function drawGraph() {
    if (!ui.graph || ui.graphBox.hidden) return;
    var c = ui.graph, r = c.getBoundingClientRect();
    if (!r.width) return;
    var w = r.width, h = Math.round(Math.min(240, Math.max(180, w * 0.68)));
    c.style.height = h + 'px';
    var dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var ti = tokens.interface, f = graphFrame(w, h), x, y;

    ctx.save();
    ctx.fillStyle = ti.surface;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ti.border;
    ctx.lineWidth = 1;
    for (x = GRAPH.xMin; x <= GRAPH.xMax + 1e-9; x += GRAPH.xStep) { ctx.beginPath(); ctx.moveTo(Math.round(f.px(x)) + 0.5, f.top); ctx.lineTo(Math.round(f.px(x)) + 0.5, f.bottom); ctx.stroke(); }
    for (y = 0; y <= GRAPH.yMax + 1e-9; y += GRAPH.yStep) { ctx.beginPath(); ctx.moveTo(f.left, Math.round(f.py(y)) + 0.5); ctx.lineTo(f.right, Math.round(f.py(y)) + 0.5); ctx.stroke(); }
    ctx.strokeStyle = ti.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(f.left, f.top);
    ctx.lineTo(f.left, f.bottom);
    ctx.lineTo(f.right, f.bottom);
    ctx.stroke();
    ctx.fillStyle = ti.textMuted;
    ctx.font = '11px ' + ti.fontStack;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (x = GRAPH.xMin; x <= GRAPH.xMax; x += 10) ctx.fillText(String(x), f.px(x), f.bottom + 3);
    ctx.fillText(api.t('axisTemp'), (f.left + f.right) / 2, f.bottom + 16);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (y = 0; y <= GRAPH.yMax + 1e-9; y += 0.04) ctx.fillText(fmt(y, 2), f.left - 4, f.py(y));
    ctx.save();
    ctx.translate(10, (f.top + f.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(api.t('axisRate'), 0, 0);
    ctx.restore();

    // The points, as small crosses (kept on the graph if off its scale)
    ctx.strokeStyle = ti.text;
    ctx.lineWidth = 1.5;
    model.points(state.rows).forEach(function (p) {
        var px = f.px(model.clamp(p.x, GRAPH.xMin, GRAPH.xMax)), py = f.py(Math.min(p.y, GRAPH.yMax)), s = 4;
        ctx.beginPath();
        ctx.moveTo(px - s, py - s); ctx.lineTo(px + s, py + s);
        ctx.moveTo(px - s, py + s); ctx.lineTo(px + s, py - s);
        ctx.stroke();
    });
    ctx.restore();
}

// The graph in words, for screen readers
function graphWords(t) {
    var pts = model.points(state.rows).slice().sort(function (a, b) { return a.x - b.x; });
    var words = fill(t('graphPoints'), { n: pts.length });
    if (pts.length) words += ' ' + pts.map(function (p) { return fill(t('graphPoint'), { T: fmt(p.x, 1), r: fmt(p.y, 4) }); }).join('; ') + '.';
    return words;
}
