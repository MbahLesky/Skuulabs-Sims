// RESULTS: the results table (one small table per food), the check, the review of what went
// wrong and why, and, once every test is recorded and checked, what the foods really were.
// Part of the Food tests sim (see parts/state.js).
//
// The learner chooses what they SEE and what it MEANS: the sim never fills these in. The check
// looks at three things for each row: the colour written is the one the tube showed; the
// conclusion follows from that colour; and the conclusion is true of the food. When only the
// last fails, the test itself was not done properly, and the review says how. Repeating a
// test is offered, never required.

var checks = {};        // 'A.starch': the result of model.checkRow, once checked

function buildResults(container) {
    var box = el('div', 'group');
    ui.tableTitle = el('h3', 'group-title');
    box.appendChild(ui.tableTitle);
    ui.tables = {};
    model.SAMPLES.forEach(function (s) {
        var cap = el('p', 'hint');
        box.appendChild(cap);
        var table = el('table', 'results');
        var head = el('tr');
        var heads = ['colTest', 'colObs', 'colConcl'].map(function () {
            var th = el('th');
            th.setAttribute('scope', 'col');
            head.appendChild(th);
            return th;
        });
        var thead = el('thead');
        thead.appendChild(head);
        table.appendChild(thead);
        var tbody = el('tbody');
        var rows = {};
        model.TESTS.forEach(function (test) {
            var tr = el('tr');
            var th = el('th');
            th.setAttribute('scope', 'row');
            var obs = el('td'), concl = el('td');
            tr.appendChild(th);
            tr.appendChild(obs);
            tr.appendChild(concl);
            tbody.appendChild(tr);
            rows[test] = { tr: tr, th: th, obs: obs, concl: concl };
        });
        table.appendChild(tbody);
        var wrap = el('div', 'table-wrap');
        wrap.appendChild(table);
        box.appendChild(wrap);
        ui.tables[s] = { cap: cap, heads: heads, rows: rows };
    });

    ui.checkBtn = button(box, checkResults);
    ui.checkMsg = el('p', 'message');
    ui.checkMsg.setAttribute('role', 'status');
    ui.checkMsg.setAttribute('aria-live', 'polite');
    box.appendChild(ui.checkMsg);
    container.appendChild(box);

    // The review: one item per wrong row, with the reason and an optional repeat
    ui.review = el('div', 'group');
    ui.reviewTitle = el('h3', 'group-title');
    ui.review.appendChild(ui.reviewTitle);
    ui.reviewList = el('div');
    ui.review.appendChild(ui.reviewList);
    ui.repeatNote = el('p', 'hint');
    ui.review.appendChild(ui.repeatNote);
    container.appendChild(ui.review);

    // What the foods were
    ui.reveal = el('div', 'calc');
    ui.revealLines = [el('p'), el('p'), el('p'), el('p')];
    ui.revealLines.forEach(function (p) { ui.reveal.appendChild(p); });
    container.appendChild(ui.reveal);
}

function checkResults() {
    if (recordCount() === 0) { ui.checkMsg.textContent = api.t('checkNeedOne'); return; }
    checks = {};
    Object.keys(state.records).forEach(function (key) {
        var parts = key.split('.'), rec = state.records[key];
        checks[key] = model.checkRow(parts[1], rec, rec.seen, foods[parts[0]]);
    });
    state.checked = true;
    refresh();
}

function rowOk(c) { return c.obs && c.logic && c.truth; }

// The review's words for one wrong row
function reviewLines(t, sample, test) {
    var rec = state.records[recKey(sample, test)], c = checks[recKey(sample, test)];
    var lines = [];
    var obsName = t('obs_' + rec.obs), conclName = function (k) { return t('concl_' + test + '_' + k); };
    if (!c.obs) {
        lines.push(rec.seen ? fill(t('rowObsBad'), { n: rec.tube + 1, seen: t('obs_' + rec.seen), obs: obsName })
            : fill(t('rowObsMixed'), { n: rec.tube + 1 }));
    } else if (!c.logic) {
        var means = model.conclusionFor(test, rec.obs);
        lines.push(fill(t('rowLogicBad'), { obs: obsName.charAt(0).toUpperCase() + obsName.slice(1), concl: conclName(means) }));
    } else if (!c.truth) {
        lines.push(fill(t(model.contains(foods[sample], test) ? 'rowTruthHas' : 'rowTruthHasNot'), { s: sample, sub: t('sub_' + test) }));
    }
    // The technique mistakes made in that tube, whatever the row's fault
    rec.mistakes.forEach(function (m) { lines.push(t('why_' + m)); });
    return lines;
}

function showResults(t) {
    ui.tableTitle.textContent = t('tableTitle');
    model.SAMPLES.forEach(function (s) {
        var tab = ui.tables[s];
        tab.cap.textContent = fill(t('foodTitle'), { s: s });
        ['colTest', 'colObs', 'colConcl'].forEach(function (k, i) { tab.heads[i].textContent = t(k); });
        model.TESTS.forEach(function (test) {
            var row = tab.rows[test], rec = state.records[recKey(s, test)], c = checks[recKey(s, test)];
            row.th.textContent = t('test_' + test);
            row.obs.textContent = rec ? t('obs_' + rec.obs) : t('notDone');
            row.concl.textContent = rec ? t('concl_' + test + '_' + rec.concl) : t('notDone');
            row.tr.className = c ? (rowOk(c) ? 'row-ok' : 'row-bad') : '';
            // Right and wrong in words too, never by colour alone
            row.tr.title = c ? (rowOk(c) ? t('rowOk') : t('rowBad')) : '';
            if (c) row.th.textContent = (rowOk(c) ? '✓ ' : '✗ ') + t('test_' + test);
        });
    });
    setLabel(ui.checkBtn, t('checkTable'), t('checkTableTip'));
    ui.checkBtn.disabled = recordCount() === 0;

    // The check's summary and the review
    var keys = Object.keys(checks);
    var wrong = keys.filter(function (k) { return !rowOk(checks[k]); });
    if (!keys.length) ui.checkMsg.textContent = ui.checkMsg.textContent === t('checkNeedOne') ? t('checkNeedOne') : '';
    else {
        var left = model.SAMPLES.length * model.TESTS.length - recordCount();
        var msg = wrong.length ? fill(t('checkSome'), { ok: keys.length - wrong.length, n: keys.length }) : t('checkAllOk');
        ui.checkMsg.textContent = msg + (left ? ' ' + fill(t('checkPartial'), { left: left }) : '');
    }
    ui.review.hidden = !wrong.length;
    ui.reviewTitle.textContent = t('reviewTitle');
    ui.reviewList.textContent = '';
    wrong.forEach(function (k) {
        var parts = k.split('.');
        var item = el('div', 'review-item');
        item.appendChild(el('p', 'step-title', fill(t('kickerTest'), { s: parts[0], test: t('test_' + parts[1]) })));
        reviewLines(t, parts[0], parts[1]).forEach(function (line) { item.appendChild(el('p', 'hint', line)); });
        var again = button(item, function () { repeatTest(parts[0], parts[1]); });
        setLabel(again, t('repeat'), t('repeatTip'));
        ui.reviewList.appendChild(item);
    });
    ui.repeatNote.textContent = t('repeatNote');

    // Once everything is recorded and checked: what A and B were
    var reveal = allRecorded() && keys.length === recordCount();
    ui.reveal.hidden = !reveal;
    if (reveal) {
        ui.revealLines[0].textContent = fill(t('reveal'), { a: t('food_' + foods.A), b: t('food_' + foods.B) });
        model.SAMPLES.forEach(function (s, i) {
            var has = model.TESTS.filter(function (k) { return model.contains(foods[s], k); }).map(function (k) { return t('sub_' + k); });
            var name = t('food_' + foods[s]);
            name = name.charAt(0).toUpperCase() + name.slice(1);
            ui.revealLines[i + 1].textContent = has.length ? fill(t('has'), { food: name, list: has.join(t('and')) })
                : fill(t('hasNothing'), { food: name });
        });
        var sucrose = foods.A === 'sucrose' || foods.B === 'sucrose';
        ui.revealLines[3].hidden = !sucrose;
        ui.revealLines[3].textContent = sucrose ? t('sucroseNote') : '';
    }
}
