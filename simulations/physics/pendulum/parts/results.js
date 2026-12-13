// RESULTS: the results table the learner types into, and, once g is found, the review of what
// went wrong and why.
// Part of the Simple pendulum sim (see parts/state.js).
//
// The learner READS the metre rule and TYPES l, and COUNTS the oscillations and types n: the
// sim never fills these in. The stopwatch's times are written in for them (reading a digital
// display is not the skill), and T and T² are worked out from what they typed. The check
// compares what they typed with what really happened at the bench, only once g is found.
// Repeating a length is offered in the review, never required.

function textInput(onInput, label) {
    var input = el('input', 'field');
    input.setAttribute('type', 'text');
    input.setAttribute('inputmode', 'decimal');
    input.setAttribute('autocomplete', 'off');
    input.addEventListener('input', function () { onInput(input.value); });
    return input;
}

function buildResults(container) {
    var box = el('div', 'group');
    ui.tableTitle = el('h3', 'group-title');
    box.appendChild(ui.tableTitle);
    var table = el('table', 'results');
    var head = el('tr');
    ui.colHeads = ['colL', 'colN', 'colT', 'colPeriod', 'colT2'].map(function () {
        var th = el('th');
        th.setAttribute('scope', 'col');
        th.style.whiteSpace = 'nowrap';
        head.appendChild(th);
        return th;
    });
    var thead = el('thead');
    thead.appendChild(head);
    table.appendChild(thead);
    ui.tbody = el('tbody');
    table.appendChild(ui.tbody);
    var wrap = el('div', 'table-wrap');
    wrap.appendChild(table);
    box.appendChild(wrap);
    ui.tableNote = el('p', 'hint');
    box.appendChild(ui.tableNote);
    container.appendChild(box);
    ui.rowEls = [];
}

// One table row's cells, built once per row and kept, so typing never loses the focus
function rowEls(i) {
    if (ui.rowEls[i]) return ui.rowEls[i];
    var tr = el('tr');
    var tdL = el('td'), tdN = el('td'), tdT = el('td'), tdP = el('td'), tdP2 = el('td');
    var inL = textInput(function (v) {
        var r = state.rows[i];
        r.lText = v; r.l = model.parseNumber(v);
        tableChanged(); refresh();
    });
    var inN = textInput(function (v) {
        var r = state.rows[i];
        r.nText = v; r.n = model.parseCount(v);
        tableChanged(); refresh();
    });
    inN.setAttribute('inputmode', 'numeric');
    // Narrower than a usual field, so the five columns fit the panel
    inL.style.minWidth = '3.6em';
    inN.style.minWidth = '2.6em';
    tdL.appendChild(inL);
    tdN.appendChild(inN);
    [tdL, tdN, tdT, tdP, tdP2].forEach(function (td) { tr.appendChild(td); });
    ui.rowEls[i] = { tr: tr, inL: inL, inN: inN, t: tdT, p: tdP, p2: tdP2 };
    return ui.rowEls[i];
}

function showTable(t) {
    ui.tableTitle.textContent = t('tableTitle');
    ['colL', 'colN', 'colT', 'colPeriod', 'colT2'].forEach(function (k, i) { ui.colHeads[i].textContent = t(k); });
    // Keep exactly one table row per state row
    while (ui.tbody.children.length > state.rows.length) ui.tbody.removeChild(ui.tbody.lastChild);
    ui.rowEls.length = Math.min(ui.rowEls.length, state.rows.length);
    var res = state.result;
    state.rows.forEach(function (r, i) {
        var e = rowEls(i);
        if (e.tr.parentNode !== ui.tbody) ui.tbody.appendChild(e.tr);
        // Never rewrite a field the learner is typing in
        if (document.activeElement !== e.inL) e.inL.value = r.lText;
        if (document.activeElement !== e.inN) e.inN.value = r.nText;
        e.inL.setAttribute('aria-label', fill(t('lFieldTip'), { k: i + 1 }));
        e.inL.title = fill(t('lFieldTip'), { k: i + 1 });
        e.inN.setAttribute('aria-label', fill(t('nFieldTip'), { k: i + 1 }));
        e.inN.title = fill(t('nFieldTip'), { k: i + 1 });
        e.inL.className = 'field' + (r.lText && r.l === null ? ' bad' : '');
        e.inN.className = 'field' + (r.nText && r.n === null ? ' bad' : '');
        e.t.textContent = r.times.length ? r.times.map(function (x) { return fmt(x, 2); }).join(' / ') : '–';
        var T = model.rowPeriod(r);
        e.p.textContent = T === null ? '–' : fmt(T, 3);
        e.p2.textContent = T === null ? '–' : fmt(T * T, 3);
        // After the check: right and wrong in words too (the tooltip), never by colour alone
        var bad = res ? model.rowMistakes(r).length > 0 : false;
        e.tr.className = res ? (bad ? 'row-bad' : 'row-ok') : (r === openRow() ? 'row-current' : '');
        e.tr.title = res ? t(bad ? 'rowBad' : 'rowOk') : '';
    });
    ui.tableNote.textContent = fill(t('tableNote'), { need: settings.readings });
}

// ---------- The review ----------

function buildReview(container) {
    ui.result = el('div', 'calc');
    ui.resultLines = [el('p'), el('p'), el('p')];
    ui.resultLines.forEach(function (p) { ui.result.appendChild(p); });
    container.appendChild(ui.result);
    ui.review = el('div', 'group');
    ui.reviewTitle = el('h3', 'group-title');
    ui.review.appendChild(ui.reviewTitle);
    ui.reviewList = el('div');
    ui.review.appendChild(ui.reviewList);
    ui.repeatNote = el('p', 'hint');
    ui.review.appendChild(ui.repeatNote);
    container.appendChild(ui.review);
}

// The notes about the graph as a whole: the line, and where it crosses the T² axis
function graphNotes(t) {
    var res = state.result, notes = [];
    var fitG = res.fit ? model.gFromGradient(res.fit.m) : null;
    if (!res.fair) notes.push(fill(t('lineBad'), { g: fitG ? fmt(fitG, 2) : '–' }));
    // A bob's radius (1 cm) moves the line by about 0.04 s²; more than 0.025 s² is a pattern
    if (res.fit && res.fit.c > 0.025) notes.push(t('interceptAbove'));
    else if (res.fit && res.fit.c < -0.025) notes.push(t('interceptBelow'));
    return notes;
}

function showResults(t) {
    showTable(t);
    ui.graphBox.hidden = model.points(state.rows).length === 0 && state.phase === 'readings';
    ui.graphTitle.textContent = t('graphTitle');
    ui.graphHint.textContent = t(state.phase === 'readings' ? 'graphHintPoints' : 'graphHintLine');
    ui.graph.setAttribute('aria-label', graphWords(t));
    drawGraph();

    var res = state.result;
    ui.result.hidden = !res;
    ui.review.hidden = !res;
    if (!res) return;
    var off = Math.abs(res.g - LIM.g) / LIM.g * 100;
    ui.resultLines[0].textContent = fill(t('gradientIs'), { m: sig(res.m, 3) });
    ui.resultLines[1].textContent = fill(t('gIs'), { g: fmt(res.g, 2) });
    ui.resultLines[2].textContent = fill(t('gCompare'), { true: fmt(LIM.g, 2), p: fmt(off, off < 10 ? 1 : 0) });

    ui.reviewTitle.textContent = t('reviewTitle');
    ui.reviewList.textContent = '';
    var anyMistake = false;
    graphNotes(t).forEach(function (line) { ui.reviewList.appendChild(el('p', 'hint', line)); anyMistake = true; });
    state.rows.forEach(function (r, i) {
        var ms = model.rowMistakes(r);
        if (!ms.length) return;
        anyMistake = true;
        var item = el('div', 'review-item');
        item.appendChild(el('p', 'step-title', fill(t('reviewRow'), { k: i + 1, l: r.l === null ? '–' : fmt(r.l, 1) })));
        ms.forEach(function (m) {
            var count = r.times.length ? fmt(model.oscillations(r.times[r.times.length - 1], r.periods[r.periods.length - 1]), 1) : '–';
            item.appendChild(el('p', 'hint', fill(t('why_' + m), {
                lTrue: fmt(r.lTrue, 1), n: r.n, real: count, deg: Math.round(r.angle * 180 / Math.PI),
                pc: r.times.length ? fmt(0.4 / model.meanTime(r) * 100, 1) : '–'
            })));
        });
        var again = button(item, function () { repeatRow(i); });
        setLabel(again, t('repeat'), t('repeatTip'));
        ui.reviewList.appendChild(item);
    });
    if (!anyMistake) ui.reviewList.appendChild(el('p', 'hint', t('allGood')));
    ui.repeatNote.textContent = anyMistake ? t(off < 3 ? 'closeButMistakes' : 'repeatNote') : '';
    ui.repeatNote.hidden = !anyMistake;
}

// The graph in words, for screen readers
function graphWords(t) {
    var pts = model.points(state.rows);
    var words = fill(t('graphPoints'), { n: pts.length });
    if (state.line && state.phase !== 'readings') {
        var line = model.lineThrough(state.line.a, state.line.b);
        if (line) words += ' ' + fill(t('graphLine'), { c: fmt(line.c, 2), m: sig(line.m, 3) });
    }
    return words;
}

// A number to n significant figures, in the language's style (0.0402, 0,0402)
function sig(x, n) {
    if (!x) return fmt(0, n - 1);
    var decimals = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
    return fmt(x, decimals);
}
