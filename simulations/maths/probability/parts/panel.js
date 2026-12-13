// PANEL: the experiment choice, the step card, the controls, the messages and the
// screen-reader text. Part of the Probability sim (see parts/state.js). The table and the
// review are in parts/results.js, the graph in parts/graph.js.
//
// The card gives the PROCEDURE: predict, throw (or spin) at least so many times, answer.
// Its buttons are only choices and declarations: the prediction, "Answer the questions",
// adding the class's results, the answers. Every throw and spin is done by hand on the
// bench, and also has a button in the closed "Keyboard controls" group.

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
    // First what the learner works with: the experiment, the results table and the graph. The
    // task and the explanations are kept in the closed Instructions box (the shell's), because
    // an experiment page around the sim gives its own.
    buildStepCard(api.step);

    var exp = el('div', 'group');
    ui.expTitle = el('h3', 'group-title');
    exp.appendChild(ui.expTitle);
    var row = btnRow(exp);
    row.classList.add('even');
    ui.expBtns = model.KINDS.map(function (kind) {
        var b = button(row, function () { setExperiment(kind); });
        b.setAttribute('data-exp', kind);
        return b;
    });
    container.appendChild(exp);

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
    ['task', 'hint', 'theory'].forEach(function (k) {
        ui[k] = el('p', 'hint');
        help.appendChild(ui[k]);
    });

    // A second live region, hidden from the eye, for what changed on the bench
    ui.announce = el('p', 'sr-only');
    ui.announce.setAttribute('role', 'status');
    ui.announce.setAttribute('aria-live', 'polite');
    container.appendChild(ui.announce);
}

// ---------- The step card ----------

var shownStep = null;

// A column of answer buttons in the card, each wrapping its words
function answerColumn(card) {
    var sec = el('div', 'btn-row');
    sec.setAttribute('role', 'group');
    sec.style.flexDirection = 'column';
    sec.style.alignItems = 'stretch';
    card.appendChild(sec);
    return sec;
}
function answerButton(sec, value, fn) {
    var b = button(sec, fn);
    b.setAttribute('data-answer', String(value));
    b.style.whiteSpace = 'normal';
    b.style.textAlign = 'left';
    b.style.height = 'auto';
    b.style.paddingTop = b.style.paddingBottom = '5px';
    return b;
}

function buildStepCard(card) {
    ui.card = card;
    card.classList.add('right');   // the top-right corner is kept free of equipment
    ui.cardKicker = el('p', 'step-kicker');
    ui.cardTitle = el('p', 'step-title');
    ui.cardTitle.setAttribute('aria-live', 'polite');
    ui.cardHow = el('p', 'step-how');
    card.appendChild(ui.cardKicker);
    card.appendChild(ui.cardTitle);
    card.appendChild(ui.cardHow);
    function section() { var d = btnRow(card); return d; }
    // The prediction and the expected frequency: one row of choices for each experiment
    ui.predict = {};
    ui.expect = {};
    model.KINDS.forEach(function (kind) {
        var sec = section();
        ui.predict[kind] = { sec: sec, btns: EXP[kind].predict.map(function (c) {
            var b = button(sec, function () { predict(c); });
            b.setAttribute('data-answer', c);
            return b;
        }) };
        var sec2 = section();
        ui.expect[kind] = { sec: sec2, btns: EXP[kind].expect.map(function (c) {
            var b = button(sec2, function () { answer('expect', c); });
            b.setAttribute('data-answer', String(c));
            return b;
        }) };
    });
    ui.secEnough = answerColumn(card);
    ui.questionsBtn = button(ui.secEnough, toQuestions);
    ui.questionsBtn.setAttribute('data-act', 'questions');
    ui.poolBtn = button(ui.secEnough, poolClass);
    ui.poolBtn.setAttribute('data-act', 'pool');
    ui.secTrend = answerColumn(card);
    ui.trendBtns = model.TREND.map(function (c) { return answerButton(ui.secTrend, c, function () { answer('trend', c); }); });
    ui.secDone = answerColumn(card);
    ui.changeBtn = button(ui.secDone, changeAnswers);
    ui.changeBtn.setAttribute('data-act', 'change');
    ui.moreBtn = button(ui.secDone, moreTrials);
    ui.moreBtn.setAttribute('data-act', 'more');
    ui.otherBtn = button(ui.secDone, otherExperiment);
    ui.otherBtn.setAttribute('data-act', 'other');
}

// The bench actions as buttons, for keyboard and screen-reader users. Closed by default, so
// the experiment is done by hand on the bench.
function buildKeyboardControls(container) {
    var box = el('details', 'group keys');
    ui.keysSummary = el('summary', 'group-title');
    box.appendChild(ui.keysSummary);
    ui.keys = {};
    function line(kind, specs) {
        var p = el('p', 'hint');
        box.appendChild(p);
        var row = btnRow(box);
        ui.keys[kind] = { title: p, row: row, btns: specs.map(function (s) { var b = button(row, s.fn); b.setAttribute('data-key', s.key); return b; }) };
    }
    line('die', [{ key: 'throw', fn: function () { throwDie(); } }, { key: 'cup', fn: throwCup }]);
    line('spinner', [{ key: 'spin', fn: spin }]);
    container.appendChild(box);
}

// The next step of the procedure, for the experiment on the bench
function nextStep() {
    var r = run();
    if (r.phase === 'done') return { step: 'done' };
    if (r.phase === 'questions') {
        if (r.trend === null) return { step: 'q_trend', q: 'trend' };
        if (r.expect === null) return { step: 'q_expect', q: 'expect' };
        return { step: 'done' };
    }
    if (r.predict === null) return { step: 'predict' };
    if (r.seq.length < minTrials()) return { step: 'trials' };
    return { step: 'enough' };
}

function showStepCard(t) {
    var ns = nextStep(), step = ns.step, kind = state.exp, r = run();
    ui.card.hidden = false;
    ui.cardKicker.textContent = t('kicker_' + kind);
    var title = step === 'done' ? 'next_done' : 'next_' + step + '_' + kind;
    ui.cardTitle.textContent = fill(t(title), { n: r.seq.length, min: minTrials() });
    var how = { predict: 'how_predict', trials: 'how_trials_' + kind, enough: 'how_enough_' + kind, q_trend: 'how_q', q_expect: 'how_q', done: 'how_done' }[step];
    ui.cardHow.textContent = t(how);

    model.KINDS.forEach(function (k) {
        ui.predict[k].sec.hidden = !(k === kind && step === 'predict');
        ui.predict[k].btns.forEach(function (b) {
            var c = b.getAttribute('data-answer');
            setLabel(b, c, fill(t('choiceTip'), { c: c }));
            b.setAttribute('aria-pressed', String(state.runs[k].predict === c));
        });
        ui.expect[k].sec.hidden = !(k === kind && step === 'q_expect');
        ui.expect[k].btns.forEach(function (b) {
            var c = Number(b.getAttribute('data-answer'));
            setLabel(b, String(c));
            b.setAttribute('aria-pressed', String(state.runs[k].expect === c));
        });
    });
    ui.secEnough.hidden = step !== 'enough';
    setLabel(ui.questionsBtn, t('toQuestions'), t('toQuestionsTip'));
    setLabel(ui.poolBtn, fill(t('pool_' + kind), { n: LIM.classTrials }), t('poolTip'));
    ui.poolBtn.hidden = !!r.pooled;
    ui.secTrend.hidden = step !== 'q_trend';
    ui.trendBtns.forEach(function (b) {
        var c = b.getAttribute('data-answer');
        setLabel(b, t('trend_' + c));
        b.setAttribute('aria-pressed', String(r.trend === c));
    });
    ui.secDone.hidden = step !== 'done';
    setLabel(ui.changeBtn, t('change'), t('changeTip'));
    setLabel(ui.moreBtn, t('more_' + kind), t('moreTip'));
    setLabel(ui.otherBtn, t('other_' + kind), t('otherTip'));

    var key = kind + ':' + step;
    if (key !== shownStep) {
        // A new step: the card pops in. If the learner was using the card with the keyboard,
        // the focus moves to the new step's first control instead of being lost.
        var hadFocus = ui.card.contains(document.activeElement);
        shownStep = key;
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
    var b = state.bench, parts = [], r = run();
    if (state.exp === 'spinner') {
        parts.push(t('sceneSpinner'));
        parts.push(fill(t('sceneArrow'), { colour: colourWord(window.SKUU_LAB.spinner.sectorAt(EXP.spinner.weights.map(function (w) { return { size: w }; }), b.angle), t) }));
    } else {
        parts.push(t('sceneDie'));
        if (b.dieIn) parts.push(fill(t('sceneDieIn'), { face: b.dieFace }));
        if (b.cup) parts.push(fill(t('sceneCupOut'), { list: b.cup.faces.join(', ') }));
    }
    if (state.roll) parts.push(t('sceneMoving'));
    parts.push(fill(t('sceneCounts'), { n: r.seq.length, f: model.eventCount(state.exp, r.seq) }));
    return parts.join(' ');
}
var lastAnnounced = '';

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    showStepCard(t);

    ui.expTitle.textContent = t('expTitle');
    ui.expBtns.forEach(function (b) {
        var k = b.getAttribute('data-exp');
        setLabel(b, t('exp_' + k), t('expTip_' + k));
        b.setAttribute('aria-pressed', String(state.exp === k));
    });

    ui.keysSummary.textContent = t('keysTitle');
    Object.keys(ui.keys).forEach(function (k) {
        var on = k === state.exp;
        ui.keys[k].title.hidden = ui.keys[k].row.hidden = !on;
        ui.keys[k].title.textContent = t('keys_' + k);
        ui.keys[k].btns.forEach(function (b) {
            var key = b.getAttribute('data-key');
            setLabel(b, t('key_' + key), t('key_' + key + 'Tip'));
        });
    });

    ui.task.textContent = t('task');
    ui.hint.textContent = t('dragHint');
    ui.theory.textContent = t('theory');
    ui.lockedNote.hidden = !settings.locked;
    ui.lockedNote.textContent = t('lockedNote');
    ui.message.textContent = messageText(t);

    // Tell screen readers what changed on the bench (not every frame of a roll)
    var text = describeScene(t);
    if (text !== lastAnnounced) { lastAnnounced = text; ui.announce.textContent = text; }
    if (api.canvas) api.canvas.setAttribute('aria-description', text);

    showResults(t);
    drawGraph();
}
