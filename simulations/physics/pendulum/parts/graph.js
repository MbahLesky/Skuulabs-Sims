// GRAPH: T² against l, in the panel, under the table. The sim plots the learner's points as
// they are recorded; the learner draws the line of best fit by dragging its two ends (or with
// the buttons in the keyboard controls). Once g is found, the gradient triangle is drawn on
// the line, and, if the line was not a fair one, the best-fit line too (dashed).
// Part of the Simple pendulum sim (see parts/state.js).

var GRAPH = { xMax: 90, yMax: 4, xStep: 10, yStep: 0.5 };   // cm and s²
var graphHeld = null;            // the end of the line being dragged: 'a' or 'b'
var HANDLE_R = 8;                // px, drawn
var HANDLE_HIT = 24;             // px, caught

function startLine() {
    var pts = model.points(state.rows);
    var y = pts.length ? pts.reduce(function (s, p) { return s + p.y; }, 0) / pts.length : 2;
    return { a: { x: 5, y: y }, b: { x: 85, y: y } };
}

// The plot area in the graph canvas, and the mapping between data and pixels
function graphFrame(w, h) {
    var f = { left: 38, right: w - 10, top: 10, bottom: h - 32 };
    f.px = function (x) { return f.left + x / GRAPH.xMax * (f.right - f.left); };
    f.py = function (y) { return f.bottom - y / GRAPH.yMax * (f.bottom - f.top); };
    f.dx = function (px) { return (px - f.left) / (f.right - f.left) * GRAPH.xMax; };
    f.dy = function (py) { return (f.bottom - py) / (f.bottom - f.top) * GRAPH.yMax; };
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
    ui.graph.style.touchAction = 'none';
    ui.graph.setAttribute('role', 'img');
    ui.graphBox.appendChild(ui.graph);
    container.appendChild(ui.graphBox);
    bindGraphPointer(ui.graph);
    if (window.ResizeObserver) new ResizeObserver(function () { drawGraph(); }).observe(ui.graph);
}

function graphPoint(e) {
    var r = ui.graph.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function bindGraphPointer(canvas) {
    canvas.addEventListener('pointerdown', function (e) {
        if (state.phase === 'readings' || !state.line) return;
        var p = graphPoint(e), f = graphFrame(p.w, p.h);
        var near = ['a', 'b'].map(function (k) {
            var q = state.line[k];
            return { k: k, d: Math.hypot(p.x - f.px(q.x), p.y - f.py(q.y)) };
        }).sort(function (u, v) { return u.d - v.d; })[0];
        if (near.d > HANDLE_HIT) return;
        graphHeld = near.k;
        if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
        var p = graphPoint(e), f = graphFrame(p.w, p.h);
        if (!graphHeld) {
            canvas.style.cursor = state.line && state.phase !== 'readings' && ['a', 'b'].some(function (k) {
                return Math.hypot(p.x - f.px(state.line[k].x), p.y - f.py(state.line[k].y)) <= HANDLE_HIT;
            }) ? 'grab' : '';
            return;
        }
        moveEnd(graphHeld, f.dx(p.x), f.dy(p.y));
    });
    function end() { if (graphHeld) { graphHeld = null; refresh(); } }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}

// Move one end of the line (data units), keeping it on the graph
function moveEnd(k, x, y) {
    state.line[k] = { x: model.clamp(x, 0, GRAPH.xMax), y: model.clamp(y, 0, GRAPH.yMax) };
    if (state.phase === 'done') { state.phase = 'graph'; state.result = null; refresh(); }
    drawGraph();
}

// The keyboard's way: one end up or down by a small step
function nudgeEnd(k, dy) {
    moveEnd(k, state.line[k].x, state.line[k].y + dy);
    refresh();
}

function drawGraph() {
    if (!ui.graph || ui.graphBox.hidden) return;
    var c = ui.graph, r = c.getBoundingClientRect();
    if (!r.width) return;
    var w = r.width, h = Math.round(Math.min(260, Math.max(190, w * 0.72)));
    c.style.height = h + 'px';
    var dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var ti = tokens.interface, f = graphFrame(w, h), x, y;

    // Grid and axes
    ctx.save();
    ctx.fillStyle = ti.surface;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ti.border;
    ctx.lineWidth = 1;
    for (x = 0; x <= GRAPH.xMax + 1e-9; x += GRAPH.xStep) { ctx.beginPath(); ctx.moveTo(Math.round(f.px(x)) + 0.5, f.top); ctx.lineTo(Math.round(f.px(x)) + 0.5, f.bottom); ctx.stroke(); }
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
    for (x = 0; x <= GRAPH.xMax; x += 20) ctx.fillText(String(x), f.px(x), f.bottom + 3);
    ctx.fillText(api.t('axisL'), (f.left + f.right) / 2, f.bottom + 16);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (y = 0; y <= GRAPH.yMax; y += 1) ctx.fillText(fmt(y, 1), f.left - 4, f.py(y));
    ctx.save();
    ctx.translate(10, (f.top + f.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(api.t('axisT2'), 0, 0);
    ctx.restore();

    // The points, as small crosses
    ctx.strokeStyle = ti.text;
    ctx.lineWidth = 1.5;
    model.points(state.rows).forEach(function (p) {
        var px = f.px(Math.min(p.x, GRAPH.xMax)), py = f.py(Math.min(p.y, GRAPH.yMax)), s = 4;
        ctx.beginPath();
        ctx.moveTo(px - s, py - s); ctx.lineTo(px + s, py + s);
        ctx.moveTo(px - s, py + s); ctx.lineTo(px + s, py - s);
        ctx.stroke();
    });

    // The best-fit line, once g is found from a line that was not a fair one
    var res = state.result;
    ctx.beginPath();
    ctx.rect(f.left, f.top, f.right - f.left, f.bottom - f.top);
    ctx.clip();
    if (res && !res.fair && res.fit) {
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = ti.good;
        ctx.beginPath();
        ctx.moveTo(f.px(0), f.py(res.fit.c));
        ctx.lineTo(f.px(GRAPH.xMax), f.py(res.fit.c + res.fit.m * GRAPH.xMax));
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // The learner's line, across the whole graph, with its two ends to drag
    if (state.line && state.phase !== 'readings') {
        var a = state.line.a, b = state.line.b;
        var line = model.lineThrough(a, b);
        ctx.strokeStyle = ti.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (line) { ctx.moveTo(f.px(0), f.py(line.c)); ctx.lineTo(f.px(GRAPH.xMax), f.py(line.c + line.m * GRAPH.xMax)); }
        else { ctx.moveTo(f.px(a.x), f.top); ctx.lineTo(f.px(a.x), f.bottom); }
        ctx.stroke();
        if (res) {
            // The gradient triangle, between the two ends
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = ti.textMuted;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(f.px(a.x), f.py(a.y));
            ctx.lineTo(f.px(b.x), f.py(a.y));
            ctx.lineTo(f.px(b.x), f.py(b.y));
            ctx.stroke();
            ctx.setLineDash([]);
        }
        ['a', 'b'].forEach(function (k) {
            var q = state.line[k];
            ctx.fillStyle = graphHeld === k ? ti.accent : ti.surface;
            ctx.strokeStyle = ti.accent;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(f.px(q.x), f.py(q.y), HANDLE_R, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
    }
    ctx.restore();
}
