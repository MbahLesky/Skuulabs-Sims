// RESULTS: the results table the learner types into, and, once the questions are answered,
// the review of what went wrong and why.
// Part of the Osmosis sim (see parts/state.js).
//
// The learner READS the balance and TYPES both masses: the sim never fills them in. The
// percentage change is worked out from what they typed. The check compares what they typed
// with what the balance really showed for that tube's strip, only at the end. Repeating a
// concentration is offered in the review, never required.

function textInput(onInput) {
    var input = el('input', 'field');
    input.setAttribute('type', 'text');
    input.setAttribute('inputmode', 'decimal');
    input.setAttribute('autocomplete', 'off');
    input.addEventListener('input', function () { onInput(input.value); });
    return input;
}

var COLS = ['colConc', 'colStart', 'colEnd', 'colChange'];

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
    var wrap = el('div', 'table-wrap');
    wrap.appendChild(table);
    box.appendChild(wrap);
    ui.tableNote = el('p', 'hint');
    box.appendChild(ui.tableNote);
    container.appendChild(box);
    ui.rowEls = CONCS.map(function (c, k) { return rowEls(k); });
}

// One table row's cells, built once and kept, so typing never loses the focus
function rowEls(k) {
    var tr = el('tr');
    var th = el('th');
    th.setAttribute('scope', 'row');
    var td0 = el('td'), td1 = el('td'), tdP = el('td');
    function massInput(which) {
        var input = textInput(function (v) {
            var r = state.rows[k];
            r[which + 'Text'] = v;
            r[which] = model.parseNumber(v);
            tableChanged();
            refresh();
        });
        input.style.minWidth = '3.6em';
        input.style.width = '4.4em';
        input.setAttribute('data-row', k);
        input.setAttribute('data-mass', which);
        return input;
    }
    var in0 = massInput('m0'), in1 = massInput('m1');
    td0.appendChild(in0);
    td1.appendChild(in1);
    [th, td0, td1, tdP].forEach(function (td) { tr.appendChild(td); });
    ui.tbody.appendChild(tr);
    return { tr: tr, head: th, in0: in0, in1: in1, pc: tdP };
}

function showTable(t) {
    ui.tableTitle.textContent = t('tableTitle');
    COLS.forEach(function (key, i) { ui.colHeads[i].textContent = t(key); });
    var done = state.phase === 'done';
    var current = nextStep().row;
    state.rows.forEach(function (r, k) {
        var e = ui.rowEls[k];
        e.head.textContent = fmt(r.c, 1);
        // Never rewrite a field the learner is typing in
        if (document.activeElement !== e.in0) e.in0.value = r.m0Text;
        if (document.activeElement !== e.in1) e.in1.value = r.m1Text;
        [[e.in0, 'm0', 'startFieldTip'], [e.in1, 'm1', 'endFieldTip']].forEach(function (f) {
            var tip = fill(t(f[2]), { c: fmt(r.c, 1) });
            f[0].setAttribute('aria-label', tip);
            f[0].title = tip;
            f[0].className = 'field' + (r[f[1] + 'Text'] && r[f[1]] === null ? ' bad' : '');
        });
        var pc = model.percentChange(r.m0, r.m1);
        e.pc.textContent = pc === null ? '–' : signed(pc, 1);
        // After the check: right and wrong in words too (the tooltip), never by colour alone
        var bad = done && rowMistakes(k).length > 0;
        e.tr.className = done ? (bad ? 'row-bad' : 'row-ok') : (k === current ? 'row-current' : '');
        e.tr.title = done ? t(bad ? 'rowBad' : 'rowOk') : '';
    });
    ui.tableNote.textContent = t('tableNote');
}

// ---------- The review ----------

function buildReview(container) {
    ui.review = el('div', 'group');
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

// The answers to the questions, checked, with the reason
function answerNotes(t) {
    var a = state.answers, out = [];
    var pts = model.points(checkedRows());
    var x = model.crossing(pts);
    var cross = model.checkCross(a.cross, pts);
    var v = { typed: a.cross === null ? '–' : fmt(a.cross, 2), x: x === null ? '–' : fmt(x, 2), ceq: fmt(potato.ceq, 2) };
    out.push({ ok: cross === 'ok', text: fill(t('cross_' + cross), v) });
    out.push({ ok: true, info: true, text: fill(t('ceqNote'), v) });
    out.push({ ok: model.answerRight('why', a.why), text: t(model.answerRight('why', a.why) ? 'whyRight' : 'whyWrong_' + a.why) });
    out.push({ ok: model.answerRight('percent', a.percent), text: t(model.answerRight('percent', a.percent) ? 'percentRight' : 'percentWrong_' + a.percent) });
    return out;
}

function showResults(t) {
    showTable(t);
    var pts = model.points(checkedRows());
    ui.graphBox.hidden = pts.length === 0 && state.phase === 'readings';
    ui.graphTitle.textContent = t('graphTitle');
    ui.graphHint.textContent = t(state.phase === 'readings' ? 'graphHintPoints' : 'graphHintRead');
    ui.graph.setAttribute('aria-label', graphWords(t));
    ui.crossRow.hidden = state.phase === 'readings';
    ui.crossLabel.textContent = t('crossLabel');
    ui.crossInput.setAttribute('aria-label', t('crossLabel'));
    ui.crossInput.title = t('crossTip');
    if (document.activeElement !== ui.crossInput) ui.crossInput.value = state.answers.crossText;
    ui.crossInput.className = 'field' + (state.answers.crossText && model.parseNumber(state.answers.crossText) === null ? ' bad' : '');
    drawGraph();

    var done = state.phase === 'done';
    ui.review.hidden = !done;
    if (!done) return;
    ui.reviewTitle.textContent = t('reviewTitle');
    ui.reviewList.textContent = '';
    var notes = answerNotes(t);
    notes.forEach(function (n) {
        ui.reviewList.appendChild(el('p', 'hint', (n.info ? '' : (n.ok ? t('markRight') : t('markWrong')) + ' ') + n.text));
    });
    var anyMistake = false;
    state.rows.forEach(function (r, k) {
        var ms = rowMistakes(k);
        if (!ms.length) return;
        anyMistake = true;
        var s = rowStrip(k), rs = s ? s.readings : [];
        var item = el('div', 'review-item');
        item.appendChild(el('p', 'step-title', fill(t('reviewRow'), { c: fmt(r.c, 1) })));
        ms.forEach(function (m) {
            var stg = m === 'short' ? 1 : Number(m.slice(-1));
            var last = model.lastReading(rs, stg);
            var match = model.matchReading(stg ? r.m1 : r.m0, rs, stg);
            item.appendChild(el('p', 'hint', fill(t('mistake_' + m), {
                typed: fmt(stg ? r.m1 : r.m0, 2), read: last ? fmt(last.v, 2) : '–',
                soak: Math.floor((match || last || { soak: 0 }).soak + 1e-9), need: LIM.soak
            })));
        });
        var again = button(item, function () { repeatRow(k); });
        setLabel(again, t('repeat'), t('repeatTip'));
        again.setAttribute('data-repeat', k);
        ui.reviewList.appendChild(item);
    });
    if (!anyMistake) ui.reviewList.appendChild(el('p', 'hint', t('allGood')));
    var allRight = notes.every(function (n) { return n.ok; });
    ui.repeatNote.textContent = anyMistake ? t('repeatNote') : (allRight ? t('wellDone') : '');
    ui.repeatNote.hidden = !ui.repeatNote.textContent;
}
