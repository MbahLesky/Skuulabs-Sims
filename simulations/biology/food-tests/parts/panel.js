// PANEL: the step card, the controls, the messages and the screen-reader text.
// Part of the Food tests sim (see parts/state.js). The results table is in parts/results.js.
//
// The card gives the PROCEDURE of the test being done (as a GCE paper words it), never how to
// do it well: how long to heat, shaking before the water, one clean tube per test, are the
// learner's to get right. Its buttons are only for choices: which test, what is seen, what it
// means. Every step done by hand on the bench also has a button, in the closed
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

// A row of buttons of which one is chosen (aria-pressed), with a short title above
function choiceRow(container, ids, onPick) {
    var title = el('p', 'hint');
    container.appendChild(title);
    var row = el('div', 'btn-row');
    row.setAttribute('role', 'group');
    var buttons = {};
    ids.forEach(function (id) { buttons[id] = button(row, function () { onPick(id); }); });
    container.appendChild(row);
    return { title: title, row: row, buttons: buttons };
}

// Words and a tooltip (also the accessible name) on a button
function setLabel(b, text, tip) {
    b.textContent = text;
    b.title = tip || text;
}

function buildControls(container) {
    // The task, the shelf's labels and how to work the bench are kept, in the shell's
    // Instructions box, closed at first: the results table comes first
    var help = api.instructions || container;
    ui.task = el('p', 'hint');
    ui.legend = el('p', 'hint');
    help.appendChild(ui.task);
    help.appendChild(ui.legend);
    buildStepCard(api.step);

    // A polite live region for the messages
    ui.message = el('p', 'message');
    ui.message.setAttribute('role', 'status');
    ui.message.setAttribute('aria-live', 'polite');
    container.appendChild(ui.message);

    buildResults(container);
    ui.lockedNote = el('p', 'hint');
    container.appendChild(ui.lockedNote);
    buildKeyboardControls(container);

    ui.hint = el('p', 'hint');
    help.appendChild(ui.hint);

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
    function section() { var d = el('div', 'group'); card.appendChild(d); return d; }

    // Choosing a test: the food, then the test
    ui.secChoose = section();
    ui.pickSample = choiceRow(ui.secChoose, model.SAMPLES, pickSample);
    ui.pickSample.title.hidden = true;
    ui.pickTest = choiceRow(ui.secChoose, model.TESTS, function (test) { chooseTest(state.pickSample, test); });
    ui.pickTest.title.hidden = true;

    // Recording, in two short steps: what is seen (the choices depend on the test), then what
    // it means. Choosing the meaning writes the row.
    ui.secRecord = section();
    ui.obsRows = {};
    model.TESTS.forEach(function (test) {
        ui.obsRows[test] = choiceRow(ui.secRecord, model.OBSERVATIONS[test], function (k) { setPending('obs', k); });
        ui.obsRows[test].title.hidden = true;
    });
    ui.secConclude = section();
    ui.conclRow = choiceRow(ui.secConclude, model.CONCLUSIONS, function (k) { setPending('concl', k); recordActive(); });
    ui.conclRow.title.hidden = true;
    ui.backBtn = button(ui.secConclude, function () { setPending('obs', null); });

    ui.secChange = section();
    ui.changeBtn = button(ui.secChange, leaveTest);
}

// The bench actions as buttons, for keyboard and screen-reader users. Closed by default, so the
// tests are done by hand on the bench, not by clicking through buttons.
function buildKeyboardControls(container) {
    var box = el('details', 'group keys');
    ui.keysSummary = el('summary', 'group-title');
    box.appendChild(ui.keysSummary);
    ui.tubePick = choiceRow(box, [0, 1, 2, 3], function (i) { state.selected = i; refresh(); });
    ui.addTitle = el('p', 'hint');
    box.appendChild(ui.addTitle);
    var row = el('div', 'btn-row');
    row.setAttribute('role', 'group');
    ui.addButtons = {};
    BOTTLES.forEach(function (id) {
        ui.addButtons[id] = button(row, function () { squeeze(id, state.selected); });
    });
    box.appendChild(row);
    ui.shakeBtn = button(box, function () { shakeTube(state.selected); });
    ui.bathBtn = button(box, function () {
        var i = state.selected;
        if (state.tubes[i].at === 'bath') toRack(i); else toBath(i);
    });
    ui.washBtn = button(box, function () { washTube(state.selected); });
    container.appendChild(box);
}

// Is the card over the bench (a wide screen), or in a strip under it (a narrow one)?
function cardOverBench() {
    return window.getComputedStyle ? window.getComputedStyle(ui.card).position === 'absolute' : true;
}

// The next step of the procedure for the test being done
function nextStep() {
    if (allRecorded()) return { step: 'finished' };
    var a = state.active;
    if (!a) return { step: 'choose' };
    var i = tubeFor(a.sample, a.test);
    if (i < 0) {
        var ready = readyTube(a.sample);
        return ready < 0 ? { step: 'sample' } : { step: 'reagent', tube: ready };
    }
    if (a.test === 'fat' && state.tubes[i].t.waterAfterEthanol === 0) return { step: 'water', tube: i };
    return { step: state.pending.obs ? 'conclude' : 'record', tube: i };
}

function showStepCard(t) {
    var ns = nextStep(), step = ns.step, a = state.active;
    var values = { s: a ? a.sample : '', n: ns.tube === undefined ? '' : ns.tube + 1,
        obs: state.pending.obs ? t('obs_' + state.pending.obs) : '' };
    var key = step;
    if (step === 'reagent') key = 'reagent_' + a.test;
    var titleKey = 'next_' + key, howKey = 'how_' + key;
    if (step === 'record' && a.test === 'sugar') { titleKey = 'next_record_sugar'; howKey = 'how_record_sugar'; }
    ui.card.hidden = false;
    ui.cardKicker.textContent = a ? fill(t('kickerTest'), { s: a.sample, test: t('test_' + a.test) }) : t('kickerChoose');
    ui.cardTitle.textContent = fill(t(titleKey), values);
    // On a short, wide screen the card lies over the bench and would hide the water bath:
    // then the record steps drop their second line (the title already says what to do)
    var tight = (step === 'record' || step === 'conclude') && cardOverBench() && api.canvas.getBoundingClientRect().height < 440;
    ui.cardHow.textContent = howKey in STRINGS.en && !tight ? fill(t(howKey), values) : '';
    ui.cardHow.hidden = !ui.cardHow.textContent;

    ui.secChoose.hidden = step !== 'choose';
    ui.secRecord.hidden = step !== 'record';
    ui.secConclude.hidden = step !== 'conclude';
    ui.secChange.hidden = !a || step === 'conclude';
    if (step === 'choose') {
        model.SAMPLES.forEach(function (s) {
            var b = ui.pickSample.buttons[s];
            setLabel(b, s, fill(t('sampleTip'), { s: s }));
            b.setAttribute('aria-pressed', String(state.pickSample === s));
        });
        model.TESTS.forEach(function (test) {
            var b = ui.pickTest.buttons[test], done = isRecorded(state.pickSample, test);
            setLabel(b, done ? fill(t('doneMark'), { test: t('test_' + test) }) : t('test_' + test),
                fill(t('testTip'), { test: t('test_' + test).toLowerCase(), s: state.pickSample }));
            b.disabled = done;
        });
    }
    if (step === 'record') {
        model.TESTS.forEach(function (test) {
            var row = ui.obsRows[test];
            row.row.hidden = test !== a.test;
            model.OBSERVATIONS[test].forEach(function (k) { setLabel(row.buttons[k], t('obs_' + k)); });
        });
    }
    if (step === 'conclude') {
        model.CONCLUSIONS.forEach(function (k) { setLabel(ui.conclRow.buttons[k], t('concl_' + a.test + '_' + k)); });
        setLabel(ui.backBtn, t('back'), t('backTip'));
    }
    setLabel(ui.changeBtn, t('changeTest'), t('changeTestTip'));

    var stepId = step + (a ? a.sample + a.test : '');
    if (stepId !== shownStep) {
        // A new step: the card pops in. If the learner was using the card with the keyboard,
        // the focus moves to the new step's first control instead of being lost.
        var hadFocus = ui.card.contains(document.activeElement) || document.activeElement === document.body;
        shownStep = stepId;
        ui.card.classList.remove('pop');
        void ui.card.offsetWidth;   // restart the animation
        ui.card.classList.add('pop');
        if (hadFocus && document.activeElement !== document.body) {
            var first = ui.card.querySelector('.group:not([hidden]) .btn-row:not([hidden]) button:not([disabled]), .group:not([hidden]) > button:not([disabled])');
            if (first) first.focus();
        }
    }
}

// The scene in words, for screen readers: what a sighted learner can see on the bench
function describeScene(t) {
    var parts = state.tubes.map(function (tb, i) {
        var what = colourWords(t, i);
        if (tb.at === 'bath') {
            var sec = Math.floor(tb.t.heat);
            return fill(t('sceneTubeBath'), { n: i + 1, time: fill(t('timeFmt'), { m: Math.floor(sec / 60), s: sec % 60 }), what: what });
        }
        return fill(t('sceneTube'), { n: i + 1, what: what });
    });
    if (state.dropper) parts.push(fill(t('sceneDropper'), { name: t('name_' + state.dropper.id), n: state.dropper.tube + 1 }));
    return parts.join(' ');
}
var lastAnnounced = '';

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    ui.task.textContent = t('task');
    ui.legend.textContent = t('legend');
    showStepCard(t);

    // The keyboard controls
    ui.keysSummary.textContent = t('keysTitle');
    ui.tubePick.title.textContent = t('tubePick');
    [0, 1, 2, 3].forEach(function (i) {
        var b = ui.tubePick.buttons[i];
        setLabel(b, fill(t('tubeName'), { n: i + 1 }), fill(t('tubeTip'), { n: i + 1 }));
        b.setAttribute('aria-pressed', String(state.selected === i));
    });
    var sel = state.tubes[state.selected];
    ui.addTitle.textContent = t('addTitle');
    BOTTLES.forEach(function (id) {
        setLabel(ui.addButtons[id], t('add_' + id), fill(t('addTip'), { name: t('name_' + id) }));
        ui.addButtons[id].disabled = sel.at !== 'rack';
    });
    setLabel(ui.shakeBtn, t('shake'), t('shakeTip'));
    ui.shakeBtn.disabled = model.isEmpty(sel.t);
    setLabel(ui.bathBtn, sel.at === 'bath' ? t('fromBath') : t('toBath'), t('bathTip'));
    ui.bathBtn.disabled = model.isEmpty(sel.t);
    setLabel(ui.washBtn, t('wash'), t('washTip'));
    ui.washBtn.disabled = model.isEmpty(sel.t);

    ui.hint.textContent = t('dragHint');
    ui.lockedNote.hidden = !locked;
    ui.lockedNote.textContent = t('lockedNote');
    ui.message.textContent = messageText(t);

    // Tell screen readers what changed on the bench
    var text = describeScene(t);
    if (text !== lastAnnounced) { lastAnnounced = text; ui.announce.textContent = text; }
    if (api.canvas) api.canvas.setAttribute('aria-description', text);

    showResults(t);
}
