// GRAPH: the relative frequency of the event against the number of trials, in the panel,
// under the table. Drawn after every trial: the learner's prediction is a dashed line across
// it from the start, so they see the results settle towards it (or away from it). The
// probability itself is drawn only in the review, after the questions.
// Part of the Probability sim (see parts/state.js).

// A round number of trials for the end of the axis: 30, 50, 100, 200, 500 ...
function niceMax(n) {
    var steps = [10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000];
    for (var i = 0; i < steps.length; i++) if (n <= steps[i]) return steps[i];
    return steps[steps.length - 1];
}

function graphFrame(w, h, xMax) {
    var f = { left: 40, right: w - 12, top: 10, bottom: h - 32, xMax: xMax };
    f.px = function (x) { return f.left + x / xMax * (f.right - f.left); };
    f.py = function (y) { return f.bottom - y * (f.bottom - f.top); };
    return f;
}

function buildGraph(container) {
    ui.graphBox = el('div', 'group');
    ui.graphTitle = el('h3', 'group-title');
    ui.graphBox.appendChild(ui.graphTitle);
    ui.graph = el('canvas');
    ui.graph.style.width = '100%';
    ui.graph.style.display = 'block';
    ui.graph.setAttribute('role', 'img');
    ui.graphBox.appendChild(ui.graph);
    ui.legend = el('p', 'hint');
    ui.graphBox.appendChild(ui.legend);
    container.appendChild(ui.graphBox);
    if (window.ResizeObserver) new ResizeObserver(function () { drawGraph(); }).observe(ui.graph);
}

function drawGraph() {
    if (!ui.graph || !api) return;
    var t = api.t, kind = state.exp, r = run();
    ui.graphTitle.textContent = t('graphTitle_' + kind);
    var c = ui.graph, rect = c.getBoundingClientRect();
    if (!rect.width) return;
    var w = rect.width, h = Math.round(Math.min(230, Math.max(170, w * 0.62)));
    c.style.height = h + 'px';
    var dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var ti = tokens.interface, n = r.seq.length, xMax = niceMax(Math.max(n, minTrials()));
    var f = graphFrame(w, h, xMax), y, i;

    ctx.save();
    ctx.fillStyle = ti.surface;
    ctx.fillRect(0, 0, w, h);
    // The grid: tenths up the side, five steps along
    ctx.strokeStyle = ti.border;
    ctx.lineWidth = 1;
    for (y = 0; y <= 1.0001; y += 0.1) { ctx.beginPath(); ctx.moveTo(f.left, Math.round(f.py(y)) + 0.5); ctx.lineTo(f.right, Math.round(f.py(y)) + 0.5); ctx.stroke(); }
    for (i = 0; i <= 5; i++) { var gx = Math.round(f.px(xMax * i / 5)) + 0.5; ctx.beginPath(); ctx.moveTo(gx, f.top); ctx.lineTo(gx, f.bottom); ctx.stroke(); }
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
    for (i = 0; i <= 5; i++) ctx.fillText(String(xMax * i / 5), f.px(xMax * i / 5), f.bottom + 3);
    ctx.fillText(t('axisTrials_' + kind), (f.left + f.right) / 2, f.bottom + 16);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (y = 0; y <= 1.0001; y += 0.2) ctx.fillText(fmt(y, 1), f.left - 4, f.py(y));
    ctx.save();
    ctx.translate(9, (f.top + f.bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(t('axisRel'), 0, 0);
    ctx.restore();

    // The learner's prediction, dashed, from the start
    var pred = model.fraction(r.predict);
    if (pred !== null) {
        ctx.strokeStyle = ti.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(f.left, f.py(pred));
        ctx.lineTo(f.right, f.py(pred));
        ctx.stroke();
        ctx.setLineDash([]);
    }
    // The probability, once the questions are answered
    var done = r.phase === 'done', p = model.probability(kind);
    if (done) {
        ctx.strokeStyle = ti.good;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(f.left, f.py(p));
        ctx.lineTo(f.right, f.py(p));
        ctx.stroke();
    }
    // The relative frequency after each trial
    var pts = model.running(kind, r.seq, Math.round(f.right - f.left));
    if (pts.length) {
        ctx.strokeStyle = ti.text;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        pts.forEach(function (q, k) { var x = f.px(q.n), yy = f.py(q.rf); if (k) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); });
        ctx.stroke();
        var last = pts[pts.length - 1];
        ctx.fillStyle = ti.text;
        ctx.beginPath();
        ctx.arc(f.px(last.n), f.py(last.rf), 3, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // The key, and the graph in words for screen readers
    var key = [t('legendRf') + ': —'];
    if (pred !== null) key.push(t('legendPredict') + ' (' + r.predict + '): - - -');
    if (done) key.push(t('legendProb') + ' (' + probText(kind) + '): —');
    ui.legend.textContent = n ? key.join(' · ') : t('graphNone');
    var words = t('graphTitle_' + kind) + '. ';
    if (n) words += fill(t('graphWords'), { n: n, rf: fmt(model.eventCount(kind, r.seq) / n, 2) });
    else words += t('graphNone');
    if (pred !== null) words += ' ' + fill(t('graphPredictWords'), { p: r.predict });
    c.setAttribute('aria-label', words);
}
