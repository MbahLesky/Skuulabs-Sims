// PANEL: the step card, the controls, the messages and the screen-reader text.
// Part of the Rates of reaction sim (see parts/state.js). The table and the review are in
// parts/results.js, the graph in parts/graph.js.
//
// The card gives the PROCEDURE (as a GCE paper words it), never how to do it well: when to
// start and stop the stopwatch exactly, what to read the temperature of, keeping the volumes
// the same, are the learner's to get right. Its buttons are only declarations and choices:
// next temperature, plot the graph, the answers. Every step done by hand on the bench also has
// a button, in the closed "Keyboard controls" group, so the sim works with the keyboard alone.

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
    // First what the learner works with: the water bath and the stopwatch, then the table.
    // The task and the explanations are kept, in the closed Instructions box (the shell's),
    // because an experiment page around the sim gives its own.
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
    ui.equation = el('p', 'hint');
    help.appendChild(ui.equation);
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
    card.classList.add('right');   // the top-right corner is free on this bench
    ui.cardKicker = el('p', 'step-kicker');
    ui.cardTitle = el('p', 'step-title');
    ui.cardTitle.setAttribute('aria-live', 'polite');
    ui.cardHow = el('p', 'step-how');
    card.appendChild(ui.cardKicker);
    card.appendChild(ui.cardTitle);
    card.appendChild(ui.cardHow);
    function section() { var d = el('div', 'btn-row'); d.setAttribute('role', 'group'); card.appendChild(d); return d; }
    ui.secNext = section();
    ui.nextBtn = button(ui.secNext, nextRun);
    ui.plotBtn = button(ui.secNext, toConclusion);
    // The two questions: one button per answer
    ui.secTrend = section();
    ui.trendBtns = model.ANSWERS.trend.map(function (a) {
        var b = button(ui.secTrend, function () { answer('trend', a); });
        b.setAttribute('data-answer', a);
        return b;
    });
    ui.secWhy = section();
    ui.secWhy.style.flexDirection = 'column';
    ui.secWhy.style.alignItems = 'stretch';
    ui.whyBtns = model.ANSWERS.why.map(function (a) {
        var b = button(ui.secWhy, function () { answer('why', a); });
        b.setAttribute('data-answer', a);
        b.style.whiteSpace = 'normal';
        b.style.textAlign = 'left';
        b.style.height = 'auto';
        b.style.paddingTop = b.style.paddingBottom = '5px';
        return b;
    });
    ui.secDone = section();
    ui.moreBtn = button(ui.secDone, moreReadings);
    ui.changeBtn = button(ui.secDone, changeAnswers);
}

// What is always in view: the water bath's setting and the stopwatch (the same as pressing
// the hot plate and the stopwatch on the bench)
function buildBenchControls(container) {
    var box = el('div', 'group bench-controls');
    ui.bathTitle = el('h3', 'group-title');
    box.appendChild(ui.bathTitle);
    var row = btnRow(box);
    row.classList.add('even');
    ui.bathBtns = [0].concat(LIM.baths).map(function (T) {
        var b = button(row, function () { setBath(T); });
        b.setAttribute('data-bath', T);
        return b;
    });
    container.appendChild(box);

    box = el('div', 'group bench-controls');
    ui.watchTitle = el('h3', 'group-title');
    box.appendChild(ui.watchTitle);
    row = btnRow(box);
    ui.watchBtn = button(row, pressWatch);
    container.appendChild(box);
}

// The other bench actions as buttons, for keyboard and screen-reader users. Closed by
// default, so the experiment is done by hand on the bench.
function buildKeyboardControls(container) {
    var box = el('details', 'group keys');
    ui.keysSummary = el('summary', 'group-title');
    box.appendChild(ui.keysSummary);
    ui.keys = {};
    function line(key, specs) {
        var p = el('p', 'hint');
        box.appendChild(p);
        var row = btnRow(box);
        ui.keys[key] = { title: p, btns: specs.map(function (s) { var b = button(row, s.fn); b.setAttribute('data-key', s.key); return b; }) };
    }
    line('A', [
        { key: 'pourA10', fn: function () { pourIntoCylinder('A', 10); soundPour('keyPour', 0.7, state.cyl['A'] / LIM.cylA, 300); changed(); } },
        { key: 'pourA1', fn: function () { pourIntoCylinder('A', 1); soundPour('keyPour', 0.5, state.cyl['A'] / LIM.cylA, 300); changed(); } },
        { key: 'cylAFlask', fn: function () { pourIntoFlask('A'); } },
        { key: 'cylAWaste', fn: function () { emptyCylinder('A'); } }
    ]);
    line('B', [
        { key: 'pourB1', fn: function () { pourIntoCylinder('B', 1); soundPour('keyPour', 0.4, state.cyl['B'] / LIM.cylB, 300); changed(); } },
        { key: 'pourB05', fn: function () { pourIntoCylinder('B', 0.5); soundPour('keyPour', 0.3, state.cyl['B'] / LIM.cylB, 300); changed(); } },
        { key: 'cylBFlask', fn: function () { pourIntoFlask('B'); } },
        { key: 'cylBWaste', fn: function () { emptyCylinder('B'); } }
    ]);
    line('flask', [
        { key: 'toBath', fn: function () { moveFlask('bath'); } },
        { key: 'toCross', fn: function () { moveFlask('cross'); } },
        { key: 'toWaste', fn: function () { emptyFlask(); } }
    ]);
    container.appendChild(box);
}

// The next step of the procedure
function nextStep() {
    if (state.phase === 'done') return { step: 'done' };
    if (state.phase === 'conclusion') return { step: state.answers.trend ? 'why' : 'trend' };
    var r = openRow();
    if (!r) return { step: enoughRows() ? 'plot' : 'full' };
    var k = rowIndex(r) + 1;
    var target = model.nextTarget(usedTemps());
    if (r.time !== null) return r.temp === null ? { step: 'tempAfter', row: k } : { step: 'next', row: k, plot: enoughRows() };
    if (reacting()) return { step: state.watch.running ? 'watch' : 'watchStart', row: k };
    if (flaskUsed()) return { step: 'empty', row: k };
    var f = state.flask;
    if (f.fa1 <= 0) return { step: state.cyl.A > 0 ? 'pour1' : 'fill1', row: k };
    if (f.at === 'bath') return { step: target ? 'warming' : 'warmingAny', row: k, target: target };
    if (target && target > LIM.room + 3 && f.temp < target - 3) return { step: 'warm', row: k, target: target };
    if (r.temp === null) return { step: 'temp', row: k };
    if (f.fa2 <= 0 && state.cyl.B <= 0) return { step: 'fill2', row: k };
    return { step: 'add2', row: k };
}

function showStepCard(t) {
    var ns = nextStep(), step = ns.step;
    var values = { k: ns.row || '', target: ns.target || '', need: settings.readings, n: completeRows().length,
        fa1: LIM.fa1, fa2: LIM.fa2 };
    ui.card.hidden = false;
    ui.cardKicker.textContent = ns.row ? fill(t('kickerRow'), values) : t(state.phase === 'readings' ? 'kicker' : 'kickerGraph');
    var titleKey = 'next_' + step, howKey = 'how_' + step;
    if (step === 'next' && ns.plot) { titleKey = 'next_nextPlot'; howKey = 'how_nextPlot'; }
    ui.cardTitle.textContent = fill(t(titleKey), values);
    ui.cardHow.textContent = howKey in STRINGS.en ? fill(t(howKey), values) : '';
    ui.cardHow.hidden = !ui.cardHow.textContent;

    ui.secNext.hidden = step !== 'next' && step !== 'plot';
    ui.nextBtn.hidden = step !== 'next' || state.rows.length >= LIM.maxReadings;
    ui.plotBtn.hidden = !(step === 'plot' || (step === 'next' && ns.plot));
    ui.secTrend.hidden = step !== 'trend';
    ui.secWhy.hidden = step !== 'why';
    ui.secDone.hidden = step !== 'done';
    ui.moreBtn.hidden = state.rows.length >= LIM.maxReadings;
    setLabel(ui.nextBtn, t('nextRun'), t('nextRunTip'));
    setLabel(ui.plotBtn, t('plot'), t('plotTip'));
    setLabel(ui.moreBtn, t('more'), t('moreTip'));
    setLabel(ui.changeBtn, t('change'), t('changeTip'));
    ui.trendBtns.forEach(function (b) { var a = b.getAttribute('data-answer'); setLabel(b, t('trend_' + a)); b.setAttribute('aria-pressed', String(state.answers.trend === a)); });
    ui.whyBtns.forEach(function (b) { var a = b.getAttribute('data-answer'); setLabel(b, t('why_' + a)); b.setAttribute('aria-pressed', String(state.answers.why === a)); });

    var stepId = step + (ns.row || '');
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
    var f = state.flask;
    var parts = [fill(t('sceneCyl'), { a: fmt(state.cyl.A, 0), b: fmt(state.cyl.B, 1) })];
    parts.push(fill(t(f.at === 'bath' ? 'sceneFlaskBath' : 'sceneFlaskCross'), { v: fmt(f.fa1 + f.fa2, 0) }));
    parts.push(fill(t('sceneTemp'), { T: fmt(Math.round(f.temp * 2) / 2, 1) }));
    if (state.reaction) {
        var c = model.crossContrast(progress());
        parts.push(t(c >= 0.85 ? 'sceneClear' : c > 0 ? 'sceneCloudy' : 'sceneGone'));
    }
    parts.push(state.bath ? fill(t('sceneBath'), { T: state.bath }) : t('sceneBathOff'));
    parts.push(state.watch.running ? t('sceneWatchRunning') : fill(t('sceneWatch'), { s: fmt(watchTime(), 2) }));
    return parts.join(' ');
}
var lastAnnounced = '';

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    ui.task.textContent = fill(t('task'), { need: settings.readings, fa1: LIM.fa1, fa2: LIM.fa2 });
    showStepCard(t);

    ui.bathTitle.textContent = state.bath ? fill(t('bathTitle'), { T: state.bath }) : t('bathTitleOff');
    ui.bathBtns.forEach(function (b) {
        var T = Number(b.getAttribute('data-bath'));
        // "40" on the button (the group's title says °C), "40 °C" for screen readers
        setLabel(b, T ? String(T) : t('bathOffLabel'), T ? fill(t('bathTip'), { T: T }) : t('bathOffTip'));
        b.setAttribute('aria-label', T ? T + ' °C' : t('bathOffLabel'));
        b.setAttribute('aria-pressed', String(state.bath === T));
    });
    ui.watchTitle.textContent = t('watchTitle');
    setLabel(ui.watchBtn, t(state.watch.running ? 'watchStop' : 'watchStart'), t('watchTip'));

    ui.keysSummary.textContent = t('keysTitle');
    Object.keys(ui.keys).forEach(function (k) {
        ui.keys[k].title.textContent = t('keys_' + k);
        ui.keys[k].btns.forEach(function (b) { var key = b.getAttribute('data-key'); setLabel(b, t('key_' + key), t('key_' + key + 'Tip')); });
    });

    ui.hint.textContent = t('dragHint');
    ui.equation.textContent = t('equation');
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
