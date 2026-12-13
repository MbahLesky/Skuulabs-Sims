// RESULTS: the results table the learner types into, and, once both questions are answered,
// the review of what went wrong and why.
// Part of the Rates of reaction sim (see parts/state.js).
//
// The learner READS the thermometer and TYPES the temperature: the sim never fills it in. The
// stopwatch's time is written in for them (reading a digital display is not the skill), and
// 1/t is worked out from it. The check compares what they did with what really happened at the
// bench, only at the end. Repeating a temperature is offered in the review, never required.

function textInput(onInput) {
    var input = el('input', 'field');
    input.setAttribute('type', 'text');
    input.setAttribute('inputmode', 'decimal');
    input.setAttribute('autocomplete', 'off');
    input.addEventListener('input', function () { onInput(input.value); });
    return input;
}

var COLS = ['colTemp', 'colTime', 'colRate'];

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
    ui.rowEls = [];
}

// One table row's cells, built once per row and kept, so typing never loses the focus
function rowEls(i) {
    if (ui.rowEls[i]) return ui.rowEls[i];
    var tr = el('tr');
    var tdT = el('td'), tdTime = el('td'), tdRate = el('td');
    var input = textInput(function (v) {
        var r = state.rows[i];
        r.tText = v;
        r.temp = model.parseNumber(v);
        tableChanged();
        refresh();
    });
    input.style.minWidth = '3.6em';
    tdT.appendChild(input);
    [tdT, tdTime, tdRate].forEach(function (td) { tr.appendChild(td); });
    ui.rowEls[i] = { tr: tr, input: input, time: tdTime, rate: tdRate };
    return ui.rowEls[i];
}

function showTable(t) {
    ui.tableTitle.textContent = t('tableTitle');
    COLS.forEach(function (k, i) { ui.colHeads[i].textContent = t(k); });
    while (ui.tbody.children.length > state.rows.length) ui.tbody.removeChild(ui.tbody.lastChild);
    ui.rowEls.length = Math.min(ui.rowEls.length, state.rows.length);
    var done = state.phase === 'done';
    state.rows.forEach(function (r, i) {
        var e = rowEls(i);
        if (e.tr.parentNode !== ui.tbody) ui.tbody.appendChild(e.tr);
        // Never rewrite a field the learner is typing in
        if (document.activeElement !== e.input) e.input.value = r.tText;
        var tip = fill(t('tempFieldTip'), { k: i + 1 });
        e.input.setAttribute('aria-label', tip);
        e.input.title = tip;
        e.input.className = 'field' + (r.tText && r.temp === null ? ' bad' : '');
        e.time.textContent = r.time === null ? '–' : fmt(r.time, 1);
        e.rate.textContent = r.time === null ? '–' : sig(1 / r.time, 3);
        // After the check: right and wrong in words too (the tooltip), never by colour alone
        var bad = done && model.rowMistakes(r).length > 0;
        e.tr.className = done ? (bad ? 'row-bad' : 'row-ok') : (r === openRow() ? 'row-current' : '');
        e.tr.title = done ? t(bad ? 'rowBad' : 'rowOk') : '';
    });
    ui.tableNote.textContent = fill(t('tableNote'), { need: settings.readings });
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

// The answers to the two questions, checked, with the reason
function answerNotes(t) {
    var a = state.answers, out = [];
    var trend = model.trend(model.points(state.rows));
    out.push({ ok: model.answerRight('trend', a.trend), text: t(model.answerRight('trend', a.trend) ? 'trendRight' : 'trendWrong_' + a.trend) });
    if (trend !== 'up') out.push({ ok: false, text: t('pointsNotUp') });
    out.push({ ok: model.answerRight('why', a.why), text: t(model.answerRight('why', a.why) ? 'whyRight' : 'whyWrong_' + a.why) });
    return out;
}

function showResults(t) {
    showTable(t);
    ui.graphBox.hidden = model.points(state.rows).length === 0 && state.phase === 'readings';
    ui.graphTitle.textContent = t('graphTitle');
    ui.graphHint.textContent = t(state.phase === 'readings' ? 'graphHintPoints' : 'graphHintRead');
    ui.graph.setAttribute('aria-label', graphWords(t));
    drawGraph();

    var done = state.phase === 'done';
    ui.review.hidden = !done;
    if (!done) return;
    ui.reviewTitle.textContent = t('reviewTitle');
    ui.reviewList.textContent = '';
    answerNotes(t).forEach(function (n) {
        var p = el('p', 'hint', (n.ok ? t('markRight') : t('markWrong')) + ' ' + n.text);
        ui.reviewList.appendChild(p);
    });
    var anyMistake = false;
    state.rows.forEach(function (r, i) {
        var ms = model.rowMistakes(r);
        if (!ms.length) return;
        anyMistake = true;
        var item = el('div', 'review-item');
        item.appendChild(el('p', 'step-title', fill(t('reviewRow'), { k: i + 1, T: r.temp === null ? '–' : fmt(r.temp, 1) })));
        ms.forEach(function (m) {
            item.appendChild(el('p', 'hint', fill(t('mistake_' + m), {
                v1: fmt(r.v1, 1), v2: fmt(r.v2, 1), fa1: LIM.fa1, fa2: LIM.fa2,
                typed: r.temp === null ? '–' : fmt(r.temp, 1), real: fmt(r.T0, 1), bath: r.bath,
                lag: fmt(Math.abs(r.lag), 1), pc: Math.round(r.tau * 100), late: fmt((r.tau - 1) * r.tTrue, 1)
            })));
        });
        var again = button(item, function () { repeatRow(i); });
        setLabel(again, t('repeat'), t('repeatTip'));
        ui.reviewList.appendChild(item);
    });
    if (!anyMistake) ui.reviewList.appendChild(el('p', 'hint', t('allGood')));
    var allRight = answerNotes(t).every(function (n) { return n.ok; });
    ui.repeatNote.textContent = anyMistake ? t(model.trend(model.points(state.rows)) === 'up' ? 'closeButMistakes' : 'repeatNote') : (allRight ? t('wellDone') : '');
    ui.repeatNote.hidden = !ui.repeatNote.textContent;
}

// A number to n significant figures, in the language's style (0.0402, 0,0402)
function sig(x, n) {
    if (!x) return fmt(0, n - 1);
    var decimals = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
    return fmt(x, decimals);
}
