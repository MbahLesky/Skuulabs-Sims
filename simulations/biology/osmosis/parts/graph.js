// GRAPH: the percentage change in mass against the concentration of sucrose, in the panel,
// under the table. The sim plots the learner's points as each row is complete (from the masses
// they typed) and joins them with straight lines. Reading where the line crosses 0 % is the
// learner's: they type it under the graph.
// Part of the Osmosis sim (see parts/state.js).

var GRAPH = { xMin: 0, xMax: 0.8, yMin: -30, yMax: 30, xStep: 0.1, yStep: 10 };   // mol/dm³ and %

// The plot area in the graph canvas, and the mapping between data and pixels
function graphFrame(w, h) {
    var f = { left: 44, right: w - 12, top: 10, bottom: h - 32 };
    f.px = function (x) { return f.left + (x - GRAPH.xMin) / (GRAPH.xMax - GRAPH.xMin) * (f.right - f.left); };
    f.py = function (y) { return f.bottom - (y - GRAPH.yMin) / (GRAPH.yMax - GRAPH.yMin) * (f.bottom - f.top); };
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
    // Where the line crosses 0 %: the learner reads it off and types it here
    ui.crossRow = el('label', 'answer');
    ui.crossRow.style.display = 'flex';
    ui.crossRow.style.alignItems = 'center';
    ui.crossRow.style.gap = '8px';
    ui.crossRow.style.flexWrap = 'wrap';
    ui.crossLabel = el('span');
    ui.crossRow.appendChild(ui.crossLabel);
    ui.crossInput = textInput(function (v) {
        state.answers.crossText = v;
        // A change to a checked answer: it has to be confirmed again
        if (state.answers.cross !== null) {
            state.answers.cross = null;
            if (state.phase === 'done') state.phase = 'conclusion';
        }
        refresh();
    });
    ui.crossInput.style.width = '5em';
    ui.crossRow.appendChild(ui.crossInput);
    ui.graphBox.appendChild(ui.crossRow);
    container.appendChild(ui.graphBox);
    if (window.ResizeObserver) new ResizeObserver(function () { drawGraph(); }).observe(ui.graph);
}

function drawGraph() {
    if (!ui.graph || ui.graphBox.hidden) return;
    var c = ui.graph, r = c.getBoundingClientRect();
    if (!r.width) return;
    var w = r.width, h = Math.round(Math.min(250, Math.max(190, w * 0.7)));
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
    // The grid
    ctx.strokeStyle = ti.border;
    ctx.lineWidth = 1;
    for (x = GRAPH.xMin; x <= GRAPH.xMax + 1e-9; x += GRAPH.xStep) { ctx.beginPath(); ctx.moveTo(Math.round(f.px(x)) + 0.5, f.top); ctx.lineTo(Math.round(f.px(x)) + 0.5, f.bottom); ctx.stroke(); }
    for (y = GRAPH.yMin; y <= GRAPH.yMax + 1e-9; y += GRAPH.yStep / 2) { ctx.beginPath(); ctx.moveTo(f.left, Math.round(f.py(y)) + 0.5); ctx.lineTo(f.right, Math.round(f.py(y)) + 0.5); ctx.stroke(); }
    // The axes: the concentration along 0 %, where gaining turns to losing
    ctx.strokeStyle = ti.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(f.left, f.top);
    ctx.lineTo(f.left, f.bottom);
    ctx.moveTo(f.left, Math.round(f.py(0)) + 0.5);
    ctx.lineTo(f.right, Math.round(f.py(0)) + 0.5);
    ctx.stroke();
    ctx.fillStyle = ti.textMuted;
    ctx.font = '11px ' + ti.fontStack;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (x = GRAPH.xMin; x <= GRAPH.xMax + 1e-9; x += 0.2) ctx.fillText(fmt(x, 1), f.px(x), f.bottom + 3);
    ctx.fillText(api.t('axisConc'), (f.left + f.right) / 2, f.bottom + 16);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (y = GRAPH.yMin; y <= GRAPH.yMax + 1e-9; y += GRAPH.yStep) ctx.fillText((y > 0 ? '+' : '') + y, f.left - 4, f.py(y));
    ctx.save();
    ctx.translate(10, (f.top + f.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(api.t('axisChange'), 0, 0);
    ctx.restore();

    // The points, joined in order, as small crosses (kept on the graph if off its scale)
    var pts = model.points(checkedRows()).slice().sort(function (a, b) { return a.x - b.x; });
    var at = function (p) { return { x: f.px(p.x), y: f.py(model.clamp(p.y, GRAPH.yMin, GRAPH.yMax)) }; };
    if (pts.length > 1) {
        ctx.strokeStyle = ti.textMuted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        pts.forEach(function (p, i) { var q = at(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
        ctx.stroke();
    }
    ctx.strokeStyle = ti.text;
    ctx.lineWidth = 1.5;
    pts.forEach(function (p) {
        var q = at(p), s = 4;
        ctx.beginPath();
        ctx.moveTo(q.x - s, q.y - s); ctx.lineTo(q.x + s, q.y + s);
        ctx.moveTo(q.x - s, q.y + s); ctx.lineTo(q.x + s, q.y - s);
        ctx.stroke();
    });
    // The learner's reading of the crossing, as a mark on the 0 % line
    var cross = model.parseNumber(state.answers.crossText);
    if (cross !== null && state.phase !== 'readings') {
        var cx = f.px(model.clamp(cross, GRAPH.xMin, GRAPH.xMax)), cy = f.py(0);
        ctx.fillStyle = ti.accent;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 1);
        ctx.lineTo(cx - 6, cy - 11);
        ctx.lineTo(cx + 6, cy - 11);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

// The graph in words, for screen readers
function graphWords(t) {
    var pts = model.points(checkedRows()).slice().sort(function (a, b) { return a.x - b.x; });
    var words = fill(t('graphPoints'), { n: pts.length });
    if (pts.length) words += ' ' + pts.map(function (p) { return fill(t('graphPoint'), { c: fmt(p.x, 1), p: signed(p.y, 1) }); }).join('; ') + '.';
    return words;
}

// A number with its sign: +5.2, −3.1 (a true minus sign), 0.0
function signed(v, decimals) {
    var r = Number(v.toFixed(decimals));
    if (r > 0) return '+' + fmt(r, decimals);
    if (r < 0) return '−' + fmt(-r, decimals);
    return fmt(0, decimals);
}
