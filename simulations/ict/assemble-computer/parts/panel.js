// PANEL: the step card, the controls, the messages and the screen-reader text.
// Part of the Assemble a computer sim (see parts/state.js). The table, the tests and the
// review are in parts/results.js.
//
// The card gives the PROCEDURE, never the technique: wearing the wrist strap, putting paste
// on the processor, switching off before changing a part are the learner's to get right.
// Its buttons are only declarations and choices: go on to the questions, the answers.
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
    // First what the learner works with: the parts table and the tests. The task and the
    // explanations are kept in the closed Instructions box (the shell's), because an
    // experiment page around the sim gives its own.
    buildStepCard(api.step);

    // A polite live region for the messages
    ui.message = el('p', 'message');
    ui.message.setAttribute('role', 'status');
    ui.message.setAttribute('aria-live', 'polite');
    container.appendChild(ui.message);

    buildResults(container);
    buildTests(container);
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
    function section() { var d = el('div', 'btn-row'); d.setAttribute('role', 'group'); card.appendChild(d); return d; }
    ui.secQuestions = section();
    ui.questionsBtn = button(ui.secQuestions, toQuestions);
    // The questions: one button per answer
    ui.q = {};
    model.QUESTIONS.forEach(function (key) {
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
        ui.q[key] = { sec: sec, btns: btns };
    });
    ui.secDone = section();
    ui.changeBtn = button(ui.secDone, changeAnswers);
    ui.buildBtn = button(ui.secDone, backToBuild);
}

// The bench actions as buttons, for keyboard and screen-reader users. Closed by default, so
// the computer is built by hand on the bench.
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
    line('strap', [{ key: 'strap', fn: function () { wearStrap(!state.build.strap); } }]);
    line('cpu', [
        { key: 'cpuTurn', fn: turnCpu },
        { key: 'cpuFit', fn: function () { fitPart('cpu', 'socket'); } },
        { key: 'cpuOut', fn: function () { removePart('cpu'); } }
    ]);
    line('paste', [{ key: 'pasteFit', fn: function () { fitPart('paste', 'socket'); } }]);
    line('cooler', [
        { key: 'coolerFit', fn: function () { fitPart('cooler', 'socket'); } },
        { key: 'coolerOut', fn: function () { removePart('cooler'); } }
    ]);
    line('ram', [
        { key: 'ramTurn', fn: flipRam },
        { key: 'ramFit', fn: function () { if (onMat('ram')) fitPart('ram', 'ram'); else say('ramFull'); } },
        { key: 'ramOut', fn: function () { removePart('ram'); } }
    ]);
    line('ssd', [
        { key: 'ssdFit', fn: function () { fitPart('ssd', 'm2'); } },
        { key: 'ssdOut', fn: function () { removePart('ssd'); } }
    ]);
    line('psu', [
        { key: 'psuFit', fn: function () { fitPart('psu', 'psu'); } },
        { key: 'psuOut', fn: function () { removePart('psu'); } }
    ]);
    line('plug', [
        { key: 'plugFit', fn: function () { fitPart('plug', 'power'); } },
        { key: 'plugOut', fn: function () { removePart('plug'); } }
    ]);
    line('power', [{ key: 'power', fn: pressPower }]);
    container.appendChild(box);
}

// The next step of the procedure
function nextStep() {
    if (state.phase === 'done') return { step: 'done' };
    if (state.phase === 'questions') {
        for (var i = 0; i < model.QUESTIONS.length; i++) if (state.answers[model.QUESTIONS[i]] === null) return { step: 'q_' + model.QUESTIONS[i], q: model.QUESTIONS[i] };
        return { step: 'done' };
    }
    var part = model.nextPart(state.build);
    if (part) return { step: 'fit_' + part };
    if (state.run && state.run.result === 'ok') return { step: 'tested' };
    if (state.tests.length && !state.changedSinceTest) return { step: state.tests[state.tests.length - 1] === 'ok' ? 'tested' : 'fix' };
    return { step: 'test' };
}

function showStepCard(t) {
    var ns = nextStep(), step = ns.step;
    ui.card.hidden = false;
    var building = step.indexOf('fit_') === 0;
    ui.cardKicker.textContent = t(building ? 'kickerBuild' : ns.q ? 'kickerQuestions' : step === 'done' ? 'kickerDone' : 'kickerTest');
    ui.cardTitle.textContent = t('next_' + step);
    var howKey = 'how_' + step;
    ui.cardHow.textContent = howKey in STRINGS.en ? t(howKey) : '';
    ui.cardHow.hidden = !ui.cardHow.textContent;

    ui.secQuestions.hidden = step !== 'tested' && step !== 'fix';
    setLabel(ui.questionsBtn, t('toQuestions'), t('toQuestionsTip'));
    model.QUESTIONS.forEach(function (q) {
        var sec = ui.q[q];
        sec.sec.hidden = ns.q !== q;
        sec.btns.forEach(function (b) {
            var a = b.getAttribute('data-answer');
            setLabel(b, t('job_' + a));
            b.setAttribute('aria-pressed', String(state.answers[q] === a));
        });
    });
    ui.secDone.hidden = step !== 'done';
    setLabel(ui.changeBtn, t('change'), t('changeTip'));
    setLabel(ui.buildBtn, t('backToBuild'), t('backToBuildTip'));

    if (step !== shownStep) {
        // A new step: the card pops in. If the learner was using the card with the keyboard,
        // the focus moves to the new step's first control instead of being lost.
        var hadFocus = ui.card.contains(document.activeElement);
        shownStep = step;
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
    var b = state.build, parts = [];
    var loose = MAT.filter(function (k) { return k !== 'paste' && onMat(k); }).map(function (k) { return t('name_' + k); });
    parts.push(loose.length ? fill(t('sceneMat'), { list: loose.join(', ') }) : t('sceneMatEmpty'));
    if (onMat('cpu')) parts.push(t(b.turn === 0 ? 'sceneCpuLined' : 'sceneCpuTurned'));
    if (onMat('ram')) parts.push(t(b.ramFlipped ? 'sceneRamFlipped' : 'sceneRamLined'));
    var inCase = [];
    if (b.cpu) inCase.push(t('name_cpu'));
    if (b.paste === 1 && !b.cooler) inCase.push(t('scenePaste'));
    if (b.cooler) inCase.push(t('name_cooler'));
    if (model.ramCount(b)) inCase.push(fill(t('sceneRam'), { n: model.ramCount(b) }));
    if (b.ssd) inCase.push(t('name_ssd'));
    if (b.psu) inCase.push(t(b.plug ? 'scenePsuPlugged' : 'scenePsu'));
    parts.push(inCase.length ? fill(t('sceneCase'), { list: inCase.join(', ') }) : t('sceneCaseEmpty'));
    parts.push(t(b.strap ? 'sceneStrapOn' : 'sceneStrapOff'));
    var s = screenNow(clock(), t);
    var words = s.lines.map(function (l) { return typeof l === 'string' ? l : l.text; }).join('. ');
    parts.push(b.on ? fill(t('sceneOn'), { screen: words || t('sceneBlank') }) : t('sceneOff'));
    return parts.join(' ');
}
var lastAnnounced = '';

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    showStepCard(t);

    ui.keysSummary.textContent = t('keysTitle');
    Object.keys(ui.keys).forEach(function (k) {
        ui.keys[k].title.textContent = t('keys_' + k);
        ui.keys[k].btns.forEach(function (b) {
            var key = b.getAttribute('data-key');
            if (key === 'strap') key = state.build.strap ? 'strapOff' : 'strapOn';
            setLabel(b, t('key_' + key), t('key_' + key + 'Tip'));
        });
    });

    ui.task.textContent = t('task');
    ui.hint.textContent = t('dragHint');
    ui.theory.textContent = t('theory');
    ui.lockedNote.hidden = !settings.locked;
    ui.lockedNote.textContent = t('lockedNote');
    ui.message.textContent = messageText(t);

    // Tell screen readers what changed on the bench
    var text = describeScene(t);
    if (text !== lastAnnounced) { lastAnnounced = text; ui.announce.textContent = text; }
    if (api.canvas) api.canvas.setAttribute('aria-description', text);

    showResults(t);
}
