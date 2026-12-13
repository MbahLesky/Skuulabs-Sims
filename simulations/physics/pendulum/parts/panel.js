// PANEL: the step card, the controls, the messages and the screen-reader text.
// Part of the Simple pendulum sim (see parts/state.js). The table and the review are in
// parts/results.js, the graph in parts/graph.js.
//
// The card gives the PROCEDURE (as a GCE paper words it), never how to do it well: where to
// measure l to, how many oscillations to time, how far to pull the bob aside, are the
// learner's to get right. Its buttons are only declarations: next length, plot the graph,
// find g. Every step done by hand on the bench also has a button, in the closed
// "Keyboard controls" group, so the sim works with the keyboard alone.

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
    // First what the learner works with: the length, the swing and the stopwatch, then the
    // table. The task and the explanations are kept, in the closed Instructions box (the shell's),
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
    ui.reactionNote = el('p', 'hint');
    help.appendChild(ui.reactionNote);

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
    ui.nextBtn = button(ui.secNext, nextLength);
    ui.plotBtn = button(ui.secNext, toGraph);
    ui.secGraph = section();
    ui.findBtn = button(ui.secGraph, findG);
    ui.moreBtn = button(ui.secGraph, moreReadings);
}

// The length and the stopwatch, always in view: the same as doing it on the bench (drag the
// bob up or down, press Release, press the stopwatch, the two switches). The group's title
// shows the length now, so the learner sees what the buttons change.
function buildBenchControls(container) {
    var box = el('div', 'group bench-controls');
    ui.lengthTitle = el('h3', 'group-title');
    box.appendChild(ui.lengthTitle);
    var row = btnRow(box);
    row.classList.add('even');
    ui.lengthBtns = [-1, -0.1, 0.1, 1].map(function (d) {
        var b = button(row, function () { setLength(state.length + d); });
        b.setAttribute('data-step', d);
        return b;
    });
    row = btnRow(box);
    row.classList.add('even');
    ui.releaseBtn = button(row, releaseBob);
    ui.stopBtn = button(row, stopBob);
    container.appendChild(box);

    box = el('div', 'group bench-controls');
    ui.watchTitle = el('h3', 'group-title');
    box.appendChild(ui.watchTitle);
    row = btnRow(box);
    ui.watchBtn = button(row, pressWatch);
    row = btnRow(box);
    row.classList.add('even');
    ui.autoBtn = button(row, toggleAutoStart);
    ui.counterBtn = button(row, toggleCounter);
    container.appendChild(box);
}

// The other bench actions as buttons, for keyboard and screen-reader users: letting go from a
// chosen angle and moving the line's ends. Closed by default, so they are done by hand.
function buildKeyboardControls(container) {
    var box = el('details', 'group keys');
    ui.keysSummary = el('summary', 'group-title');
    box.appendChild(ui.keysSummary);
    ui.swingTitle = el('p', 'hint');
    box.appendChild(ui.swingTitle);
    var row = btnRow(box);
    ui.swingBtns = [5, 10, 20, 30].map(function (deg) {
        var b = button(row, function () { if (swinging()) stopBob(); letGo(deg * Math.PI / 180); });
        b.setAttribute('data-deg', deg);
        return b;
    });
    ui.lineTitle = el('p', 'hint');
    box.appendChild(ui.lineTitle);
    row = btnRow(box);
    ui.lineBtns = [['a', 0.05], ['a', -0.05], ['b', 0.05], ['b', -0.05]].map(function (spec) {
        var b = button(row, function () { nudgeEnd(spec[0], spec[1]); });
        b.setAttribute('data-end', spec[0] + (spec[1] > 0 ? 'Up' : 'Down'));
        return b;
    });
    container.appendChild(box);
}

// The next step of the procedure
function nextStep() {
    if (state.phase === 'done') return { step: 'done' };
    if (state.phase === 'graph') return { step: 'graph' };
    var r = openRow();
    if (!r) return { step: enoughRows() ? 'plot' : 'full' };
    var k = rowIndex(r) + 1;
    if (r.l === null && !r.adjusted && !r.times.length) {
        var target = model.nextTarget(usedLengths());
        return { step: target ? 'length' : 'lengthAny', row: k, target: target };
    }
    if (r.l === null) return { step: 'measure', row: k };
    if (state.watch.running) return { step: 'timing', row: k };
    if (!r.times.length) return { step: swinging() ? 'time' : 'swing', row: k };
    if (r.n === null) return { step: 'count', row: k };
    return { step: 'next', row: k, plot: enoughRows() };
}

function showStepCard(t) {
    var ns = nextStep(), step = ns.step;
    var values = { k: ns.row || '', target: ns.target || '', need: settings.readings,
        g: state.result ? fmt(state.result.g, 2) : '' };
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
    ui.secGraph.hidden = step !== 'graph' && step !== 'done';
    ui.findBtn.hidden = step !== 'graph';
    ui.moreBtn.hidden = state.rows.length >= LIM.maxReadings;
    setLabel(ui.nextBtn, t('nextLength'), t('nextLengthTip'));
    setLabel(ui.plotBtn, t('plot'), t('plotTip'));
    setLabel(ui.findBtn, t('findG'), t('findGTip'));
    setLabel(ui.moreBtn, t('more'), t('moreTip'));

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
    var parts = [fill(t('sceneLength'), { l: fmt(state.length, 1) })];
    if (swinging()) parts.push(fill(t('sceneSwing'), { deg: Math.round(Math.abs(state.swing.theta0) * 180 / Math.PI) }));
    else parts.push(t('sceneRest'));
    var wt = watchTime();
    parts.push(state.watch.running ? t('sceneWatchRunning') : fill(t('sceneWatch'), { s: fmt(wt, 2) }));
    if (state.showCounter && state.watch.passes) parts.push(fill(t('scenePasses'), { n: state.watch.passes }));
    if (state.autoStart) parts.push(t('sceneAuto'));
    return parts.join(' ');
}
var lastAnnounced = '';

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    ui.task.textContent = fill(t('task'), { need: settings.readings });
    showStepCard(t);

    // The keyboard controls
    ui.keysSummary.textContent = t('keysTitle');
    ui.lengthTitle.textContent = fill(t('lengthTitle'), { l: fmt(state.length, 1) });
    ui.watchTitle.textContent = t('watchTitle');
    ui.lengthBtns.forEach(function (b) {
        var d = Number(b.getAttribute('data-step'));
        // "+1" on the button (the group says cm), "+1 cm" for screen readers
        var amount = (d > 0 ? '+' : '−') + fmt(Math.abs(d), Math.abs(d) < 1 ? 1 : 0);
        setLabel(b, amount, t(d > 0 ? 'longerTip' : 'shorterTip'));
        b.setAttribute('aria-label', amount + ' cm');
        b.disabled = !atRest();
    });
    ui.swingTitle.textContent = t('swingTitle');
    ui.swingBtns.forEach(function (b) {
        var deg = b.getAttribute('data-deg');
        setLabel(b, deg + '°', fill(t('letGoTip'), { deg: deg }));
    });
    setLabel(ui.stopBtn, t('stopBob'), t('stopBobTip'));
    ui.stopBtn.disabled = !swinging();
    var w = state.watch;
    setLabel(ui.watchBtn, t(w.running ? 'watchStop' : 'watchStart'), t('watchTip'));
    setLabel(ui.releaseBtn, t('release') + ' (' + RELEASE_DEG + '°)', fill(t('releaseTip'), { deg: RELEASE_DEG }));
    setLabel(ui.autoBtn, t(state.autoStart ? 'autoOnLabel' : 'autoOffLabel'), t('autoTip'));
    ui.autoBtn.setAttribute('aria-pressed', state.autoStart ? 'true' : 'false');
    setLabel(ui.counterBtn, t(state.showCounter ? 'counterOnLabel' : 'counterOffLabel'), t('counterTip'));
    ui.counterBtn.setAttribute('aria-pressed', state.showCounter ? 'true' : 'false');
    ui.lineTitle.textContent = t('lineTitle');
    ui.lineTitle.hidden = state.phase === 'readings';
    ui.lineBtns.forEach(function (b) {
        var key = b.getAttribute('data-end');
        setLabel(b, t('line_' + key), t('lineTip'));
        b.hidden = state.phase === 'readings';
    });

    ui.hint.textContent = t('dragHint');
    ui.reactionNote.textContent = t('reactionNote');
    ui.lockedNote.hidden = !settings.locked;
    ui.lockedNote.textContent = t('lockedNote');
    ui.message.textContent = messageText(t);

    // Tell screen readers what changed on the bench
    var text = describeScene(t);
    if (text !== lastAnnounced) { lastAnnounced = text; ui.announce.textContent = text; }
    if (api.canvas) api.canvas.setAttribute('aria-description', text);

    showResults(t);
}
