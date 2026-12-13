// RESULTS: the parts table (fitted or not, and what the learner says each one does), the
// power-on tests, and, once the questions are answered, the review of what went wrong and why.
// Part of the Assemble a computer sim (see parts/state.js).
//
// The review explains the technique after, never during: the wrist strap, the paste, a part
// changed with the power on. Changing the build and testing again is offered, never required.

var ROWS = ['cpu', 'cooler', 'ram', 'ssd', 'psu'];
var COLS = ['colPart', 'colFitted', 'colJob'];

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
    var tbody = el('tbody');
    table.appendChild(tbody);
    ui.rowEls = {};
    ROWS.forEach(function (part) {
        var tr = el('tr'), th = el('th'), fit = el('td'), job = el('td');
        th.setAttribute('scope', 'row');
        tr.setAttribute('data-part', part);
        job.style.textAlign = 'left';
        [th, fit, job].forEach(function (c) { tr.appendChild(c); });
        tbody.appendChild(tr);
        ui.rowEls[part] = { tr: tr, head: th, fit: fit, job: job };
    });
    var wrap = el('div', 'table-wrap');
    wrap.appendChild(table);
    box.appendChild(wrap);
    ui.tableNote = el('p', 'hint');
    box.appendChild(ui.tableNote);
    container.appendChild(box);
}

function showTable(t) {
    ui.tableTitle.textContent = t('tableTitle');
    COLS.forEach(function (key, i) { ui.colHeads[i].textContent = t(key); });
    var done = state.phase === 'done', b = state.build;
    ROWS.forEach(function (part) {
        var e = ui.rowEls[part], a = state.answers[part];
        e.head.textContent = t('name_' + part);
        var n = part === 'ram' ? model.ramCount(b) : 0;
        e.fit.textContent = model.fitted(b, part) ? (part === 'ram' ? fill(t('fittedRam'), { n: n }) : t('yes')) : t('no');
        e.job.textContent = a ? t('short_' + a) : '–';
        var right = model.answerRight(part, a);
        e.tr.className = done ? (right ? 'row-ok' : 'row-bad') : '';
        e.tr.title = done ? t(right ? 'rowOk' : 'rowBad') : '';
    });
    ui.tableNote.textContent = t('tableNote');
}

// ---------- The power-on tests ----------

function buildTests(container) {
    var box = el('div', 'group tests');
    ui.testsTitle = el('h3', 'group-title');
    box.appendChild(ui.testsTitle);
    ui.testsList = el('ol', 'hint');
    ui.testsList.style.margin = '0';
    ui.testsList.style.paddingLeft = '1.4em';
    box.appendChild(ui.testsList);
    ui.testsEmpty = el('p', 'hint');
    box.appendChild(ui.testsEmpty);
    container.appendChild(box);
}

function showTests(t) {
    ui.testsTitle.textContent = t('testsTitle');
    ui.testsList.textContent = '';
    state.tests.forEach(function (r) { ui.testsList.appendChild(el('li', null, t('short_' + r))); });
    ui.testsList.hidden = !state.tests.length;
    ui.testsEmpty.hidden = !!state.tests.length;
    ui.testsEmpty.textContent = t('testsNone');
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

function partList(t, parts) {
    return parts.map(function (p) { return t('name_' + p); }).join(', ');
}

function showResults(t) {
    showTable(t);
    showTests(t);
    var done = state.phase === 'done';
    ui.review.hidden = !done;
    if (!done) return;
    ui.reviewTitle.textContent = t('reviewTitle');
    ui.reviewList.textContent = '';
    // The answers, each with the reason
    var allRight = true;
    model.QUESTIONS.forEach(function (q) {
        var a = state.answers[q], ok = model.answerRight(q, a);
        if (!ok) allRight = false;
        var text = ok ? t('why_' + q) : fill(t('notJob'), { part: t('name_' + q), job: t('short_' + a) }) + ' ' + t('why_' + q);
        var p = el('p', 'hint', (ok ? t('markRight') : t('markWrong')) + ' ' + text);
        p.setAttribute('data-q', q);
        ui.reviewList.appendChild(p);
    });
    // The technique, after
    var notes = model.review(state.log, state.tests, state.build, state.changedSinceTest);
    notes.forEach(function (n) {
        var item = el('div', 'review-item');
        item.setAttribute('data-note', n.key);
        var key = n.key === 'paste' ? (n.fixed ? 'note_pasteFixed' : 'note_paste') : n.key === 'notWorking' ? 'note_notWorking_' + n.result : 'note_' + n.key;
        item.appendChild(el('p', 'hint', fill(t(key), { parts: n.parts ? partList(t, n.parts) : '' })));
        ui.reviewList.appendChild(item);
    });
    if (!notes.length) ui.reviewList.appendChild(el('p', 'hint', t('allGood')));
    var problems = notes.filter(function (n) { return n.key !== 'paste' || !n.fixed; }).length;
    ui.repeatNote.textContent = problems ? t('repeatNote') : (allRight ? t('wellDone') : '');
    ui.repeatNote.hidden = !ui.repeatNote.textContent;
}
