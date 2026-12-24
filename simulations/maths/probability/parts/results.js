// RESULTS: the results table (each outcome's tally, frequency, relative frequency and, after
// the questions, its probability) and, once the questions are answered, the review.
// Part of the Probability sim (see parts/state.js).
//
// The review explains after, never during: why the probability is what it is, what the trend
// of the relative frequency is, how to work out an expected frequency, and what the number of
// trials did to the estimate. More trials, or the other experiment, are offered, never required.

var COLS = ['colOutcome', 'colTally', 'colFreq', 'colRel', 'colProb'];
var TALLY_MAX = 40;      // more than this and the tally is not written out

function buildResults(container) {
    var box = el('div', 'group');
    ui.tableTitle = el('h3', 'group-title');
    box.appendChild(ui.tableTitle);
    var table = el('table', 'results');
    var head = el('tr');
    ui.colHeads = COLS.map(function () {
        var th = el('th');
        th.setAttribute('scope', 'col');
        head.appendChild(th);
        return th;
    });
    var thead = el('thead');
    thead.appendChild(head);
    table.appendChild(thead);
    ui.tbody = el('tbody');
    table.appendChild(ui.tbody);
    ui.tableKind = null;
    var wrap = el('div', 'table-wrap');
    wrap.appendChild(table);
    box.appendChild(wrap);
    ui.tableNote = el('p', 'hint');
    box.appendChild(ui.tableNote);
    container.appendChild(box);
}

// The rows for the experiment on the bench: one per outcome, then the total
function buildRows(kind) {
    ui.tbody.textContent = '';
    ui.rowEls = EXP[kind].outcomes.concat(['total']).map(function (o, i) {
        var tr = el('tr'), cells = COLS.map(function (c, j) { var e = el(j ? 'td' : 'th'); tr.appendChild(e); return e; });
        cells[0].setAttribute('scope', 'row');
        cells[1].style.textAlign = 'left';
        tr.setAttribute('data-outcome', o);
        if (o === EXP[kind].event) tr.style.fontWeight = '700';
        ui.tbody.appendChild(tr);
        return { tr: tr, cells: cells, total: o === 'total' };
    });
    ui.tableKind = kind;
}

// Tally marks: groups of five (four strokes crossed by a fifth), then the strokes left over
function tally(cell, f, t) {
    cell.textContent = '';
    cell.title = '';
    if (f > TALLY_MAX) { cell.textContent = '–'; cell.title = t('tallyMany'); cell.setAttribute('aria-label', t('tallyMany')); return; }
    for (var g = 0; g < Math.floor(f / 5); g++) {
        var s = el('s', null, '||||');
        s.style.marginRight = '6px';
        cell.appendChild(s);
    }
    if (f % 5) cell.appendChild(el('span', null, '||||'.slice(0, f % 5)));
    cell.setAttribute('aria-label', String(f));
}

function showTable(t) {
    var kind = state.exp, r = run();
    if (ui.tableKind !== kind) buildRows(kind);
    ui.tableTitle.textContent = t('tableTitle_' + kind);
    var n = r.seq.length, c = model.counts(kind, r.seq), probs = model.outcomeProbabilities(kind);
    var done = r.phase === 'done';
    COLS.forEach(function (key, i) { ui.colHeads[i].textContent = t(key === 'colOutcome' ? 'colOutcome_' + kind : key); });
    // In the review the probability column takes the tally's place, so the table stays narrow
    ui.colHeads[4].hidden = !done;
    ui.colHeads[1].hidden = done;
    ui.rowEls.forEach(function (row, i) {
        var e = row.cells, f = row.total ? n : c[i];
        e[0].textContent = row.total ? t('total') : outcomeName(kind, i, t);
        if (row.total) { e[1].textContent = ''; e[1].removeAttribute('aria-label'); } else tally(e[1], f, t);
        e[2].textContent = String(f);
        e[3].textContent = n ? fmt(f / n, 2) : '–';
        e[4].textContent = done ? (row.total ? '1' : fraction(probs[i])) : '';
        e[4].hidden = !done;
        e[1].hidden = done;
        row.tr.title = !row.total && EXP[kind].outcomes[i] === EXP[kind].event ? t('eventRow_' + kind) : '';
    });
    ui.tableNote.textContent = t('tableNote');
}

// A probability as a simple fraction: 0.25 -> 1/4
function fraction(p) {
    for (var d = 1; d <= 12; d++) {
        var n = Math.round(p * d);
        if (Math.abs(n / d - p) < 1e-9) return n + '/' + d;
    }
    return fmt(p, 2);
}

// ---------- The review ----------

function buildReview(container) {
    ui.review = el('div', 'group review');
    ui.reviewTitle = el('h3', 'group-title');
    ui.review.appendChild(ui.reviewTitle);
    ui.reviewList = el('div');
    ui.reviewList.style.display = 'flex';
    ui.reviewList.style.flexDirection = 'column';
    ui.reviewList.style.gap = '6px';
    ui.review.appendChild(ui.reviewList);
    ui.repeatNote = el('p', 'hint');
    ui.review.appendChild(ui.repeatNote);
    container.appendChild(ui.review);
}

// The words of one item of the review
function reviewText(kind, item, t) {
    var p = probText(kind);
    if (item.key === 'predict') {
        var why = t('why_predict_' + kind);
        return item.right ? why : t('wrong_predict_' + kind + '_' + String(item.choice).replace('/', '_')) + ' ' + why;
    }
    if (item.key === 'trend') return item.right ? t('why_trend') : t('wrong_trend_' + item.choice) + ' ' + t('why_trend');
    if (item.key === 'expect') {
        var w = fill(t('why_expect'), { n: EXP[kind].expectN, p: p, e: model.expected(kind) });
        return item.right ? w : fill(t('wrong_expect'), { choice: item.choice }) + ' ' + w;
    }
    return fill(t('note_' + item.key), { n: item.n, rf: item.rf === null || item.rf === undefined ? '–' : fmt(item.rf, 2), diff: item.diff === null || item.diff === undefined ? '–' : fmt(item.diff, 2), p: p + ' ≈ ' + fmt(model.probability(kind), 2) });
}

function showResults(t) {
    showTable(t);
    var kind = state.exp, r = run(), done = r.phase === 'done';
    ui.review.hidden = !done;
    if (!done) return;
    ui.reviewTitle.textContent = t('reviewTitle');
    ui.reviewList.textContent = '';
    var allRight = true;
    model.review(kind, r).forEach(function (item) {
        var text = reviewText(kind, item, t);
        if (item.right !== undefined) {
            if (!item.right) allRight = false;
            text = t(item.right ? 'markRight' : 'markWrong') + ' ' + text;
        }
        var p = el('p', 'hint', text);
        p.setAttribute('data-note', item.key);
        if (item.right !== undefined) p.setAttribute('data-right', String(item.right));
        ui.reviewList.appendChild(p);
    });
    ui.repeatNote.textContent = allRight ? t('wellDone') + ' ' + t('repeatNote') : t('repeatNote');
}
