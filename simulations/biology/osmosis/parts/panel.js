// PANEL: the step card, the controls, the messages and the screen-reader text.
// Part of the Osmosis sim (see parts/state.js). The table and the review are in
// parts/results.js, the graph in parts/graph.js.
//
// The card gives the PROCEDURE (as a GCE paper words it), never how to do it well: blotting
// both times, reading the balance carefully, leaving the strips long enough, are the learner's
// to get right. Its buttons are only declarations and choices: plot the graph, the answers.
// Every step done by hand on the bench also has a button, in the closed "Keyboard controls"
// group, so the sim works with the keyboard alone.

function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(container, onClick) {
    var b = el('button', 'btn');
    b.setAttribute('type', 'button');
    b.addEventListener('click', onClick);
    container.appendChild(b);
    return b;
}

function btnRow(container) {
    var row = el('div', 'btn-row');
    row.setAttribute('role', 'group');
    container.appendChild(row);
    return row;
}

// Words and a tooltip (also the accessible name) on a button
function setLabel(b, text, tip) {
    b.textContent = text;
    b.title = tip || text;
}

function buildControls(container) {
    // First what the learner works with: the time, then the table and the graph. The task and
    // the explanations are kept in the closed Instructions box (the shell's), because an
    // experiment page around the sim gives its own.
    buildStepCard(api.step);
    buildBenchControls(container);

    // A polite live region for the messages
    ui.message = el('p', 'message');
    ui.message.setAttribute('role', 'status');
    ui.message.setAttribute('aria-live', 'polite');
    container.appendChild(ui.message);

    buildResults(container);
    buildGraph(container);
    buildReview(container);
    ui.lockedNote = el('p', 'hint');
    container.appendChild(ui.lockedNote);
    buildKeyboardControls(container);

    var help = api.instructions || container;
    ui.task = el('p', 'hint');
    help.appendChild(ui.task);
    ui.hint = el('p', 'hint');
    help.appendChild(ui.hint);
    ui.theory = el('p', 'hint');
    help.appendChild(ui.theory);
    ui.fairNote = el('p', 'hint');
    help.appendChild(ui.fairNote);

    // A second live region, hidden from the eye, for what changed on the bench
    ui.announce = el('p', 'sr-only');
    ui.announce.setAttribute('role', 'status');
    ui.announce.setAttribute('aria-live', 'polite');
    container.appendChild(ui.announce);
}

// ---------- The step card ----------

var shownStep = null;

function buildStepCard(card) {
    ui.card = card;
    card.classList.add('right');   // the top-right corner is kept free of tall equipment
    ui.cardKicker = el('p', 'step-kicker');
    ui.cardTitle = el('p', 'step-title');
    ui.cardTitle.setAttribute('aria-live', 'polite');
    ui.cardHow = el('p', 'step-how');
    card.appendChild(ui.cardKicker);
    card.appendChild(ui.cardTitle);
    card.appendChild(ui.cardHow);
    function section() { var d = el('div', 'btn-row'); d.setAttribute('role', 'group'); card.appendChild(d); return d; }
    ui.secPlot = section();
    ui.plotBtn = button(ui.secPlot, toConclusion);
    ui.secAgain = section();
    ui.againBtn = button(ui.secAgain, function () { var ns = nextStep(); if (ns.row !== undefined) repeatRow(ns.row); });
    ui.secCross = section();
    ui.crossBtn = button(ui.secCross, crossDone);
    // The questions: one button per answer
    function question(key) {
        var sec = section();
        sec.style.flexDirection = 'column';
        sec.style.alignItems = 'stretch';
        var btns = model.ANSWERS[key].map(function (a) {
            var b = button(sec, function () { answer(key, a); });
            b.setAttribute('data-answer', a);
            b.style.whiteSpace = 'normal';
            b.style.textAlign = 'left';
            b.style.height = 'auto';
            b.style.paddingTop = b.style.paddingBottom = '5px';
            return b;
        });
        return { sec: sec, btns: btns };
    }
    ui.qWhy = question('why');
    ui.qPercent = question('percent');
    ui.secDone = section();
    ui.changeBtn = button(ui.secDone, changeAnswers);
}

// What is always in view: the time, and the Wait buttons (time passes only when asked)
function buildBenchControls(container) {
    var box = el('div', 'group bench-controls');
    ui.timeTitle = el('h3', 'group-title');
    box.appendChild(ui.timeTitle);
    var row = btnRow(box);
    row.classList.add('even');
    ui.waitBtns = LIM.waits.map(function (m) {
        var b = button(row, function () { wait(m); });
        b.setAttribute('data-wait', m);
        return b;
    });
    ui.timeNote = el('p', 'hint');
    box.appendChild(ui.timeNote);
    container.appendChild(box);
}

// The bench actions as buttons, for keyboard and screen-reader users. Closed by default, so
// the experiment is done by hand on the bench.
function buildKeyboardControls(container) {
    var box = el('details', 'group keys');
    ui.keysSummary = el('summary', 'group-title');
    box.appendChild(ui.keysSummary);
    ui.keys = {};
    function line(key, specs) {
        var p = el('p', 'hint');
        box.appendChild(p);
        var row = btnRow(box);
        ui.keys[key] = { title: p, btns: specs.map(function (s) { var b = button(row, s.fn); b.setAttribute('data-key', s.key); if (s.c !== undefined) b.setAttribute('data-c', s.c); return b; }) };
    }
    line('tile', [
        { key: 'tileTowel', fn: function () { moveFrom('tile', 'towel'); } },
        { key: 'tileBalance', fn: function () { moveFrom('tile', 'balance'); } }
    ]);
    line('towel', [
        { key: 'towelBalance', fn: function () { moveFrom('towel', 'balance'); } },
        { key: 'towelTile', fn: function () { moveFrom('towel', 'tile'); } },
        { key: 'towelWaste', fn: function () { moveFrom('towel', 'waste'); } }
    ]);
    line('balance', [
        { key: 'balanceTowel', fn: function () { moveFrom('balance', 'towel'); } },
        { key: 'balanceWaste', fn: function () { moveFrom('balance', 'waste'); } }
    ].concat(CONCS.map(function (c, k) { return { key: 'balanceTube', c: k, fn: function () { moveFrom('balance', 'tube' + k); } }; })));
    line('tubes', CONCS.map(function (c, k) { return { key: 'tubeOut', c: k, fn: function () { moveFrom('tube' + k, 'towel'); } }; }).concat(
        CONCS.map(function (c, k) { return { key: 'tubeBalance', c: k, fn: function () { moveFrom('tube' + k, 'balance'); } }; })));
    container.appendChild(box);
}

// The next step of the procedure
function nextStep() {
    if (state.phase === 'done') return { step: 'done' };
    if (state.phase === 'conclusion') {
        var a = state.answers;
        return { step: a.cross === null ? 'cross' : !a.why ? 'why' : 'percent' };
    }
    var bal = strip(state.balance), k;
    // Before: a strip blotted, weighed and put in each tube
    for (k = 0; k < CONCS.length; k++) {
        if (state.tubeStrip[k] !== null) continue;
        if (bal && stage(bal) === 0) return { step: state.rows[k].m0 === null ? 'type0' : 'put', row: k };
        if (bal) return { step: 'clear', row: k };
        if (towelStrips().some(function (s) { return stage(s) === 0; })) return { step: 'weigh0', row: k };
        return { step: 'take', row: k };
    }
    // Every tube has its strip: leave them, then after: each strip out, blotted and weighed
    var open = [];
    for (k = 0; k < CONCS.length; k++) if (state.rows[k].m1 === null) open.push(k);
    if (!open.length) {
        for (k = 0; k < CONCS.length; k++) if (state.rows[k].m0 === null) return { step: 'missing0', row: k };
        return { step: 'plot' };
    }
    var soaking = open.every(function (i) { return rowStrip(i).at === 'tube'; });
    var least = Math.min.apply(null, open.map(function (i) { return rowStrip(i).soak; }));
    if (soaking && least < LIM.soak) return { step: 'soak', left: Math.ceil(LIM.soak - least - 1e-9) };
    for (var j = 0; j < open.length; j++) {
        k = open[j];
        var s = rowStrip(k);
        if (s.at === 'balance') return { step: 'type1', row: k };
        if (s.at === 'waste') return { step: 'lost', row: k };
        if (bal) return { step: 'clear', row: k };
        if (s.at === 'towel') return { step: 'weigh1', row: k };
        if (s.at === 'tube') return { step: 'out', row: k };
    }
    return { step: 'plot' };
}

function showStepCard(t) {
    var ns = nextStep(), step = ns.step;
    var values = { c: ns.row !== undefined ? fmt(CONCS[ns.row], 1) : '', soak: LIM.soak, left: ns.left || '' };
    ui.card.hidden = false;
    var before = ['take', 'weigh0', 'type0', 'put'].indexOf(step) >= 0 || (step === 'clear' && state.tubeStrip.indexOf(null) >= 0);
    var after = ['out', 'weigh1', 'type1', 'lost', 'missing0', 'clear'].indexOf(step) >= 0 && !before;
    ui.cardKicker.textContent = t(before ? 'kickerBefore' : step === 'soak' ? 'kickerSoak' : after ? 'kickerAfter' : state.phase === 'readings' ? 'kicker' : 'kickerGraph');
    ui.cardTitle.textContent = fill(t('next_' + step), values);
    var howKey = 'how_' + step;
    ui.cardHow.textContent = howKey in STRINGS.en ? fill(t(howKey), values) : '';
    ui.cardHow.hidden = !ui.cardHow.textContent;

    ui.secPlot.hidden = step !== 'plot';
    setLabel(ui.plotBtn, t('plot'), t('plotTip'));
    ui.secAgain.hidden = step !== 'lost' && step !== 'missing0';
    setLabel(ui.againBtn, t('again'), t('againTip'));
    ui.secCross.hidden = step !== 'cross';
    setLabel(ui.crossBtn, t('crossNext'), t('crossNextTip'));
    ui.crossBtn.disabled = model.parseNumber(state.answers.crossText) === null;
    [['why', ui.qWhy], ['percent', ui.qPercent]].forEach(function (q) {
        q[1].sec.hidden = step !== q[0];
        q[1].btns.forEach(function (b) {
            var a = b.getAttribute('data-answer');
            setLabel(b, t(q[0] + '_' + a));
            b.setAttribute('aria-pressed', String(state.answers[q[0]] === a));
        });
    });
    ui.secDone.hidden = step !== 'done';
    setLabel(ui.changeBtn, t('change'), t('changeTip'));

    var stepId = step + (ns.row !== undefined ? ns.row : '');
    if (stepId !== shownStep) {
        // A new step: the card pops in. If the learner was using the card with the keyboard,
        // the focus moves to the new step's first control instead of being lost.
        var hadFocus = ui.card.contains(document.activeElement);
        shownStep = stepId;
        ui.card.classList.remove('pop');
        void ui.card.offsetWidth;   // restart the animation
        ui.card.classList.add('pop');
        if (hadFocus) {
            var first = ui.card.querySelector('.btn-row:not([hidden]) button:not([hidden]):not([disabled])');
            if (first) first.focus();
        }
    }
}

// The scene in words, for screen readers: what a sighted learner can see on the bench
function describeScene(t) {
    var parts = [fill(t('sceneTile'), { n: freshStrips().length })];
    parts.push(state.towel.length ? fill(t('sceneTowel'), { n: state.towel.length }) : t('sceneTowelEmpty'));
    var bal = strip(state.balance);
    parts.push(bal ? fill(t(bal.wet > 0.005 ? 'sceneBalanceWet' : 'sceneBalance'), { m: fmt(stripReading(bal), 2) }) : t('sceneBalanceEmpty'));
    var inTubes = CONCS.map(function (c, k) {
        var s = strip(state.tubes[k]);
        return s ? fill(t('sceneTube'), { c: fmt(c, 1), m: Math.floor(s.soak + 1e-9) }) : null;
    }).filter(Boolean);
    parts.push(inTubes.length ? fill(t('sceneTubes'), { list: inTubes.join('; ') }) : t('sceneTubesEmpty'));
    if (state.timerFrom !== null) parts.push(fill(t('sceneWatch'), { m: Math.round(state.time - state.timerFrom) }));
    return parts.join(' ');
}
var lastAnnounced = '';

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    ui.task.textContent = fill(t('task'), { soak: LIM.soak });
    showStepCard(t);

    var since = state.timerFrom === null ? null : Math.floor(state.time - state.timerFrom + 1e-9);
    ui.timeTitle.textContent = since === null ? t('timeTitleIdle') : fill(t('timeTitle'), { m: since });
    ui.waitBtns.forEach(function (b) {
        var m = Number(b.getAttribute('data-wait'));
        setLabel(b, fill(t('waitLabel'), { m: m }), fill(t('waitTip'), { m: m }));
    });
    ui.timeNote.textContent = t('timeNote');

    ui.keysSummary.textContent = t('keysTitle');
    Object.keys(ui.keys).forEach(function (k) {
        ui.keys[k].title.textContent = t('keys_' + k);
        ui.keys[k].btns.forEach(function (b) {
            var key = b.getAttribute('data-key'), c = b.getAttribute('data-c');
            var v = { c: c === null ? '' : fmt(CONCS[Number(c)], 1) };
            setLabel(b, fill(t('key_' + key), v), fill(t('key_' + key + 'Tip'), v));
        });
    });

    ui.hint.textContent = t('dragHint');
    ui.theory.textContent = t('theory');
    ui.fairNote.textContent = t('fairNote');
    ui.lockedNote.hidden = !settings.locked;
    ui.lockedNote.textContent = t('lockedNote');
    ui.message.textContent = messageText(t);

    // Tell screen readers what changed on the bench
    var text = describeScene(t);
    if (text !== lastAnnounced) { lastAnnounced = text; ui.announce.textContent = text; }
    if (api.canvas) api.canvas.setAttribute('aria-description', text);

    showResults(t);
}
