// RESULTS: the GCE results table the learner types into, the checks, the mean titre, the
// concentration and the worked calculation.
// Part of the Titration sim (see parts/state.js).
//
// The learner READS the burette and TYPES the readings: the sim never fills them in. It only
// checks them against the true readings when asked.

var COLS = ['final', 'initial', 'used'];

// A number to n significant figures, in the language's style (0.00250, 0,00250)
function sig(x, n) {
    if (!x) return fmt(0, n - 1);
    var decimals = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
    return fmt(x, decimals);
}

function textInput(id, onInput) {
    var input = el('input', 'field');
    input.setAttribute('type', 'text');
    input.setAttribute('inputmode', 'decimal');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('id', id);
    input.addEventListener('input', function () { onInput(input.value); });
    return input;
}

function buildResults(container) {
    var box = el('div', 'group');
    ui.tableTitle = el('h3', 'group-title');
    box.appendChild(ui.tableTitle);

    // One row per titration, one column per reading. (A GCE answer paper has them the other
    // way round; this way the table fits the narrow panel.)
    var table = el('table', 'results');
    var head = el('tr');
    head.appendChild(el('th'));
    ui.colHeads = {};
    COLS.forEach(function (col) {
        var th = el('th');
        th.setAttribute('scope', 'col');
        ui.colHeads[col] = th;
        head.appendChild(th);
    });
    var thead = el('thead');
    thead.appendChild(head);
    table.appendChild(thead);
    var tbody = el('tbody');
    ui.runHeads = [];
    ui.cells = RUN_NAMES.map(function (name, i) {
        var tr = el('tr');
        var th = el('th');
        th.setAttribute('scope', 'row');
        ui.runHeads.push(th);
        tr.appendChild(th);
        var cells = {};
        COLS.forEach(function (col) {
            var td = el('td');
            var input = textInput('r-' + col + '-' + name, function (v) {
                entries.rows[i][col] = v;
                entries.checks[i][col] = null;
                entries.meanCheck = entries.concCheck = null;
                showResults(api.t);
            });
            cells[col] = input;
            td.appendChild(input);
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
        return cells;
    });
    table.appendChild(tbody);
    var wrap = el('div', 'table-wrap');
    wrap.appendChild(table);
    box.appendChild(wrap);

    ui.checkReadings = button(box, checkReadings);
    ui.readingMsg = el('p', 'message');
    ui.readingMsg.setAttribute('role', 'status');
    ui.readingMsg.setAttribute('aria-live', 'polite');
    box.appendChild(ui.readingMsg);

    // Mean titre and concentration
    ui.concordant = el('p', 'hint');
    box.appendChild(ui.concordant);
    function answer(id, key) {
        var row = el('div', 'answer');
        var lab = el('label');
        lab.setAttribute('for', id);
        var input = textInput(id, function (v) { entries[key] = v; entries[key + 'Check'] = null; showResults(api.t); });
        row.appendChild(lab);
        row.appendChild(input);
        box.appendChild(row);
        return { label: lab, input: input };
    }
    ui.mean = answer('ctl-mean', 'mean');
    ui.conc = answer('ctl-conc', 'conc');
    ui.checkAnswers = button(box, checkAnswers);
    ui.answerMsg = el('p', 'message');
    ui.answerMsg.setAttribute('role', 'status');
    ui.answerMsg.setAttribute('aria-live', 'polite');
    box.appendChild(ui.answerMsg);

    ui.calc = checkbox(box, 'ctl-calc', function (on) { state.showCalc = on; showResults(api.t); });
    ui.calcBox = el('div', 'calc');
    ui.calcLines = [el('p'), el('p'), el('p'), el('p')];
    ui.calcLines.forEach(function (line) { ui.calcBox.appendChild(line); });
    box.appendChild(ui.calcBox);
    container.appendChild(box);
}

// ---------- Checking ----------

function checkReadings() {
    var allOk = true, any = false;
    state.runs.forEach(function (run, i) {
        var row = entries.rows[i], chk = entries.checks[i];
        if (run.initial !== null) {
            chk.initial = model.checkReading(row.initial, run.initial);
            any = true;
            allOk = allOk && chk.initial.ok;
        }
        if (run.done) {
            chk.final = model.checkReading(row.final, run.final);
            // Volume used is checked against the learner's OWN readings: final - initial
            var used = model.checkReading(row.used, 0);
            if (used.reason === 'empty' || used.reason === 'format') chk.used = used;
            else if (chk.final.ok && chk.initial && chk.initial.ok &&
                Math.abs(Number(String(row.used).replace(',', '.')) - model.titre(chk.final.value, chk.initial.value)) < 1e-6) {
                chk.used = { ok: true, value: model.titre(chk.final.value, chk.initial.value) };
            } else chk.used = { ok: false, reason: 'used' };
            allOk = allOk && chk.final.ok && chk.used.ok;
        }
    });
    entries.readingMsg = any ? (allOk ? 'readingOk' : 'readingBad') : null;
    showResults(api.t);
}

// The accurate titres the learner has got right (overshot ones never count)
function goodTitres() {
    return state.runs.map(function (run, i) {
        var c = entries.checks[i];
        if (i === 0 || run.overshot || !run.done || !c.used || !c.used.ok) return null;
        return c.used.value;
    });
}

function concordantSet() {
    var titres = goodTitres();
    if (titres.filter(function (v) { return v !== null; }).length < 2) return null;
    return model.concordant(titres);
}

function checkAnswers() {
    var c = concordantSet();
    if (!c) return;
    var mean = Number(String(entries.mean).replace(',', '.'));
    entries.meanCheck = { ok: String(entries.mean).trim() !== '' && Math.abs(mean - c.mean) <= 0.0051 };
    entries.concCheck = model.checkAnswer(entries.conc, model.calculation(settings.reaction, c.mean).acidConc);
    showResults(api.t);
}

// ---------- Showing ----------

function mark(input, check, t) {
    input.classList.toggle('ok', !!(check && check.ok));
    input.classList.toggle('bad', !!(check && !check.ok));
    var tip = check && !check.ok ? t('bad_' + check.reason) : '';
    input.title = tip;
    if (tip) input.setAttribute('aria-description', tip); else input.removeAttribute('aria-description');
    input.setAttribute('aria-invalid', String(!!(check && !check.ok)));
}

function showResults(t) {
    if (!ui.tableTitle) return;
    ui.tableTitle.textContent = t('tableTitle');
    RUN_NAMES.forEach(function (name, i) {
        ui.runHeads[i].textContent = i === 0 ? t('rowRough') : name;
    });
    var colNames = { final: t('colFinal'), initial: t('colInitial'), used: t('colUsed') };
    COLS.forEach(function (col) { ui.colHeads[col].textContent = colNames[col]; });

    state.runs.forEach(function (run, i) {
        COLS.forEach(function (col) {
            var input = ui.cells[i][col];
            var open = col === 'initial' ? run.initial !== null : run.done;
            input.disabled = !open;
            if (input.value !== entries.rows[i][col]) input.value = entries.rows[i][col];
            input.setAttribute('aria-label', (i === 0 ? t('rowRough') : name) + ', ' + colNames[col]);
            mark(input, entries.checks[i][col], t);
        });
    });
    setLabel(ui.checkReadings, t('check'), t('checkTip'));
    ui.readingMsg.textContent = entries.readingMsg ? t(entries.readingMsg) : '';

    var c = concordantSet();
    var accurateDone = state.runs.filter(function (r, i) { return i > 0 && r.done && !r.overshot; }).length;
    if (c) {
        var list = c.indices.map(function (i) { return fmt(goodTitres()[i], 2) + ' (' + RUN_NAMES[i] + ')'; }).join(', ');
        ui.concordant.textContent = fill(t('concordantNote'), { list: list });
    } else {
        ui.concordant.textContent = accurateDone >= 3 && goodTitres().filter(function (v) { return v !== null; }).length >= 3
            ? t('noConcordant') : t('needTwo');
    }
    ui.mean.label.textContent = t('meanLabel');
    ui.conc.label.textContent = t('concLabel');
    [['mean', ui.mean], ['conc', ui.conc]].forEach(function (pair) {
        var input = pair[1].input;
        input.disabled = !c;
        if (input.value !== entries[pair[0]]) input.value = entries[pair[0]];
        mark(input, entries[pair[0] + 'Check'], t);
    });
    setLabel(ui.checkAnswers, t('checkAnswers'));
    ui.checkAnswers.disabled = !c;
    var msgs = [];
    if (entries.meanCheck) msgs.push(t(entries.meanCheck.ok ? 'meanOk' : 'meanBad'));
    if (entries.concCheck) msgs.push(entries.concCheck.ok ? fill(t('reveal'), { c: fmt(unknown.acidConc, 4) }) : t('concBad'));
    ui.answerMsg.textContent = msgs.join(' ');

    // The worked calculation, from the concordant mean
    ui.calc.text.textContent = t('showCalc');
    ui.calc.label.title = t('showCalcTip');
    ui.calc.input.checked = state.showCalc;
    ui.calc.input.disabled = !c;
    ui.calcBox.hidden = !(state.showCalc && c);
    if (c) {
        var r = reaction(), k = model.calculation(settings.reaction, c.mean);
        var v = {
            base: r.base, acid: r.acid, cb: fmt(k.baseConc, 3), nb: sig(k.molesBase, 3),
            ratio: k.acidPerBase === 0.5 ? '½' : String(k.acidPerBase), na: sig(k.molesAcid, 3),
            v: fmt(c.mean, 2), ca: sig(k.acidConc, 3), mr: fmt(k.acidMr, 1), g: sig(k.massConc, 3)
        };
        ['calc1', 'calc2', 'calc3', 'calc4'].forEach(function (key, i) { ui.calcLines[i].textContent = fill(t(key), v); });
    }
}
