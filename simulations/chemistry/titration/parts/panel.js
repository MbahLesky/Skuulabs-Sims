// PANEL: the controls, the messages and the screen-reader text.
// Part of the Titration sim (see parts/state.js). The results table is in parts/results.js.
//
// Every step done by hand on the bench (parts/pointer.js) has a control here too, so the sim
// works with the keyboard alone. The hint says what comes next in the PROCEDURE, never how to
// do it well: the technique (rinsing, the funnel, the air in the jet, the mark) is the
// learner's to get right.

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

function checkbox(container, id, onChange) {
    var label = el('label', 'check');
    var input = el('input');
    input.setAttribute('type', 'checkbox');
    input.setAttribute('id', id);
    input.addEventListener('change', function () { onChange(input.checked); });
    var text = el('span');
    label.appendChild(input);
    label.appendChild(text);
    container.appendChild(label);
    return { label: label, input: input, text: text };
}

function slider(container, id, min, max, step, onInput) {
    var label = el('label', 'slider-label');
    label.setAttribute('for', id);
    var name = el('span', 'name'), val = el('span', 'val');
    label.appendChild(name);
    label.appendChild(val);
    var input = el('input', 'slider');
    input.setAttribute('type', 'range');
    input.setAttribute('id', id);
    input.setAttribute('min', min);
    input.setAttribute('max', max);
    input.setAttribute('step', step);
    input.addEventListener('input', function () { onInput(Number(input.value)); });
    container.appendChild(label);
    container.appendChild(input);
    return { name: name, val: val, input: input };
}

// A row of buttons of which one is chosen (aria-pressed)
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

function buildControls(container) {
    // The task, the equation and how to work the bench are kept, in the shell's Instructions
    // box, closed at first: the controls and the results table come first
    var help = api.instructions || container;
    ui.task = el('p', 'hint');
    ui.equation = el('p', 'hint');
    help.appendChild(ui.task);
    help.appendChild(ui.equation);

    // The reaction (hidden in locked mode). Changing it starts again with a new unknown.
    ui.reaction = el('div', 'group');
    ui.reactionTitle = el('h3', 'group-title');
    ui.reaction.appendChild(ui.reactionTitle);
    var rx = choiceRow(ui.reaction, model.REACTION_IDS, setReaction);
    ui.reactionButtons = rx.buttons;
    rx.title.hidden = true;
    container.appendChild(ui.reaction);

    ui.runTitle = el('h3', 'group-title');
    container.appendChild(ui.runTitle);

    buildStepCard(api.step);

    // The equipment: always at hand, whatever the step (the bench does the same by hand)
    var gear = el('div', 'group');
    ui.gearTitle = el('h3', 'group-title');
    gear.appendChild(ui.gearTitle);
    ui.tap = slider(gear, 'ctl-tap', 0, 100, 1, function (v) { setOpen(v / 100); });
    ui.zoom = checkbox(gear, 'ctl-zoom', setZoom);
    // The slider goes up as the eye goes up: it holds minus the scale position, times 20
    ui.eye = slider(gear, 'ctl-eye', -1000, 40, 1, function (v) { setEye(-v / 20); });
    container.appendChild(gear);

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
// It says what to do next and how to do it on the bench. Only choices have buttons in it (what
// to rinse with, the end point, the next titration): everything else is done by hand.

var STEP_SECTIONS = {
    rinseBurette: 'secRinseBurette', rinsePipette: 'secRinsePipette',
    titrate: 'secTitrate', read: 'secNext', redo: 'secNext'
};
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

    ui.secRinseBurette = section();
    ui.rinseBurette = choiceRow(ui.secRinseBurette, model.RINSES.burette, function (how) { setRinse('burette', how); });
    ui.rinseBurette.title.hidden = true;

    ui.secRinsePipette = section();
    ui.rinsePipette = choiceRow(ui.secRinsePipette, model.RINSES.pipette, function (how) { setRinse('pipette', how); });

    ui.secTitrate = section();
    ui.stop = button(ui.secTitrate, stopTitration);

    ui.secNext = section();
    var nRow = el('div', 'btn-row');
    ui.nextRun = button(nRow, nextTitration);
    ui.keepRun = button(nRow, keepRun);
    ui.secNext.appendChild(nRow);

    // The flask rinse goes with the pipette steps until it is chosen (it can be done in any order)
    ui.secRinseFlask = section();
    ui.rinseFlask = choiceRow(ui.secRinseFlask, model.RINSES.flask, function (how) { setRinse('flask', how); });
}

// The bench actions as buttons, for keyboard and screen-reader users. Closed by default, so the
// procedure is done by hand on the bench, not by clicking through buttons.
function buildKeyboardControls(container) {
    var box = el('details', 'group keys');
    ui.keysSummary = el('summary', 'group-title');
    box.appendChild(ui.keysSummary);
    ui.funnel = button(box, function () { setFunnel(!state.funnelOn); });
    ui.pour = button(box, pourOnce);
    ui.pipIn = button(box, pipetteToFA2);
    ui.filler = slider(box, 'ctl-filler', 0, 110, 0.1, function (v) { setFill(v / 100); });
    ui.pipOut = button(box, pipetteToFlask);
    var indRow = el('div', 'btn-row');
    indRow.setAttribute('role', 'group');
    ui.indButtons = {};
    model.INDICATOR_IDS.forEach(function (id) {
        ui.indButtons[id] = button(indRow, function () { indicatorDrop(id); });
    });
    box.appendChild(indRow);
    ui.toTile = button(box, flaskToTile);
    var tRow = el('div', 'btn-row');
    ui.drop = button(tRow, addDrop);
    ui.swirl = button(tRow, function () { swirl(0.5); });
    box.appendChild(tRow);
    container.appendChild(box);
}

// "rinse the burette." -> "Rinse the burette"
function asTitle(text) {
    text = text.replace(/[.]$/, '');
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function showStepCard(t) {
    var step = nextStep();
    var lastRun = state.run >= RUN_NAMES.length - 1;
    if (step === 'read' && lastRun && currentRun().done) step = 'finished';
    ui.card.hidden = false;
    ui.cardKicker.textContent = fill(t('runTitle'), { run: t('run_' + RUN_NAMES[state.run]) });
    ui.cardTitle.textContent = asTitle(t('next_' + step));
    var how = t('how_' + step);
    ui.cardHow.textContent = how === 'how_' + step ? '' : how;   // an empty text comes back as its key
    ui.cardHow.hidden = !ui.cardHow.textContent;
    ['secRinseBurette', 'secRinsePipette', 'secTitrate', 'secNext']
        .forEach(function (key) { ui[key].hidden = STEP_SECTIONS[step] !== key; });
    ui.secRinseFlask.hidden = !(step === 'rinsePipette' || ((step === 'pipetteIn' || step === 'pipetteFill') && !state.rinse.flask));
    if (step !== shownStep) {
        // A new step: the card pops in. If the learner was using the card with the keyboard,
        // the focus moves to the new step's first control instead of being lost.
        var hadFocus = ui.card.contains(document.activeElement) || document.activeElement === document.body;
        shownStep = step;
        ui.card.classList.remove('pop');
        void ui.card.offsetWidth;   // restart the animation
        ui.card.classList.add('pop');
        if (hadFocus && document.activeElement !== document.body) {
            var first = ui.card.querySelector('.group:not([hidden]) button:not([disabled]):not([hidden]), .group:not([hidden]) input:not([disabled])');
            if (first) first.focus();
        }
    }
}

function setReaction(id) {
    if (locked || id === settings.reaction) return;
    settings.reaction = id;
    restart();
}

// Words and a tooltip (also the accessible name) on a button
function setLabel(b, text, tip) {
    b.textContent = text;
    b.title = tip || text;
}

function showChoice(row, title, chosen, t, prefix, disabled) {
    row.title.textContent = title;
    Object.keys(row.buttons).forEach(function (id) {
        setLabel(row.buttons[id], t(prefix + id));
        row.buttons[id].setAttribute('aria-pressed', String(chosen === id));
        row.buttons[id].disabled = disabled;
    });
}

// The next step of the procedure (not of good technique)
function nextStep() {
    if (state.phase === 'titrate') return 'titrate';
    if (state.phase === 'done') return currentRun().overshot && !currentRun().kept ? 'redo' : 'read';
    if (!state.rinse.burette) return 'rinseBurette';
    // Keep the fill step until the burette has been near the top once: one pour is not enough
    if (!buretteHasLiquid() || !state.filled) return 'fill';
    if (state.burette < 0) return 'runOff';
    if (state.flask <= 0 && !anim) {
        if (!state.rinse.pipette) return 'rinsePipette';
        return state.pipette.at !== 'fa2' ? 'pipetteIn' : 'pipetteFill';
    }
    if (anim) return 'wait';
    if (!state.indicator) return 'indicator';
    return 'toTile';
}

// The scene in words, for screen readers: what a sighted learner can see on the bench
function describeScene(t) {
    var parts = [];
    if (state.burette !== null) parts.push(fill(t('sceneBurette'), { r: fmt(model.roundReading(Math.min(state.burette, 50)), 2) }));
    if (state.funnelOn) parts.push(t('sceneFunnel'));
    if (state.jetAir > 0 && buretteHasLiquid()) parts.push(t('sceneAir'));
    if (flaskVolume() > 0) parts.push(fill(t('sceneFlask'), { colour: t('col_' + colourWord()) }));
    else parts.push(t('sceneNoFlask'));
    return parts.join(' ');
}
var lastAnnounced = '';

// Where the pipette's liquid is, in words: what the eye sees against the mark
function fillWord(t) {
    var f = state.pipette.fill;
    if (f <= 0.001) return t('fillEmpty');
    if (Math.abs(f - 1) <= TECH.pipetteSlack) return t('fillMark');
    return f > 1 ? t('fillAbove') : t('fillBelow');
}

function eyeWord(t) {
    var px = lastLayout ? eyeAbove(lastLayout) : 0;
    return model.parallax(px) === 0 ? t('eyeLevel') : px > 0 ? t('eyeAbove') : t('eyeBelow');
}

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    var r = reaction();
    var names = CHEMICALS[lang] || CHEMICALS.en;
    var prep = state.phase === 'prep';

    ui.task.textContent = fill(t('task'), { acid: names[r.acid], base: names[r.base], conc: fmt(r.baseConc, 3) });
    ui.equation.textContent = fill(t('equation'), { eq: r.equation });

    ui.reaction.hidden = locked;
    ui.reactionTitle.textContent = t('reactionTitle');
    model.REACTION_IDS.forEach(function (id) {
        setLabel(ui.reactionButtons[id], t('rx_' + id), t('rxTip'));
        ui.reactionButtons[id].setAttribute('aria-pressed', String(id === settings.reaction));
    });

    ui.runTitle.textContent = fill(t('runTitle'), { run: t('run_' + RUN_NAMES[state.run]) });
    showStepCard(t);

    // The burette
    showChoice(ui.rinseBurette, t('rinseBurette'), state.rinse.burette, t, 'rinse_', !prep || state.burette !== null);
    ui.gearTitle.textContent = t('gearTitle');
    setLabel(ui.funnel, state.funnelOn ? t('funnelOut') : t('funnelIn'), t('funnelTip'));
    ui.keysSummary.textContent = t('keysTitle');
    ui.runTitle.hidden = true;   // the card says which titration this is
    setLabel(ui.pour, t('pour'), t('pourTip'));
    ui.pour.disabled = !prep;

    // The pipette and the flask
    showChoice(ui.rinsePipette, t('rinsePipette'), state.rinse.pipette, t, 'rinse_', !prep || state.flask > 0);
    showChoice(ui.rinseFlask, t('rinseFlask'), state.rinse.flask, t, 'rinse_', !prep || state.flask > 0);
    setLabel(ui.pipIn, t('pipIn'), t('pipInTip'));
    ui.pipIn.disabled = !prep || state.flask > 0 || state.pipette.at === 'fa2' || !!anim;
    ui.filler.name.textContent = t('filler');
    ui.filler.val.textContent = fillWord(t);
    ui.filler.input.value = Math.round(state.pipette.fill * 1000) / 10;
    ui.filler.input.title = t('fillerTip');
    ui.filler.input.setAttribute('aria-valuetext', fillWord(t));
    ui.filler.input.disabled = state.pipette.at !== 'fa2';
    setLabel(ui.pipOut, t('pipOut'), t('pipOutTip'));
    ui.pipOut.disabled = !prep || state.flask > 0 || state.pipette.fill <= 0.01 || !!anim;

    // The indicator
    model.INDICATOR_IDS.forEach(function (id) {
        var name = t('ind_' + id);
        setLabel(ui.indButtons[id], fill(t('indDrop'), { name: name }), fill(t('indTip'), { name: name }));
        ui.indButtons[id].hidden = !!settings.indicator && id !== settings.indicator;
        ui.indButtons[id].disabled = !prep || state.flask <= 0 || !!anim;
    });
    setLabel(ui.toTile, t('toTile'), t('toTileTip'));
    ui.toTile.disabled = !prep || state.flask <= 0 || !!anim;

    // The tap: it also runs the burette into the waste beaker before titrating
    var titrating = state.phase === 'titrate';
    ui.tap.name.textContent = t('tap');
    var tapText = state.open === 0 ? t('tapClosed')
        : flowRate() < DROP_FLOW ? t('tapDrops') : fill(t('tapOpen'), { p: Math.round(state.open * 100) });
    ui.tap.val.textContent = tapText;
    ui.tap.input.value = Math.round(state.open * 100);
    ui.tap.input.title = t('tapTip');
    ui.tap.input.setAttribute('aria-valuetext', tapText);
    ui.tap.input.disabled = state.phase === 'done' || !buretteHasLiquid();
    setLabel(ui.drop, t('addDrop'), t('addDropTip'));
    ui.drop.disabled = !titrating;
    setLabel(ui.swirl, t('swirl'), t('swirlTip'));
    ui.swirl.disabled = flaskVolume() <= 0;
    setLabel(ui.stop, t('stop'), t('stopTip'));
    ui.stop.disabled = !titrating;
    var spoiled = currentRun().overshot && !currentRun().kept;
    setLabel(ui.nextRun, spoiled ? t('redo') : t('next'), t('nextTip'));
    setLabel(ui.keepRun, t('keep'), t('keepTip'));
    ui.keepRun.hidden = !spoiled || state.phase !== 'done';
    ui.nextRun.hidden = state.phase !== 'done' || (!spoiled && state.run >= RUN_NAMES.length - 1);

    // Reading
    ui.zoom.text.textContent = t('zoom');
    ui.zoom.label.title = t('zoomTip');
    ui.zoom.input.checked = state.zoom;
    ui.eye.name.textContent = t('eye');
    ui.eye.val.textContent = state.zoom ? eyeWord(t) : '';
    ui.eye.input.value = state.eyeAt === null ? 0 : Math.round(-state.eyeAt * 20);
    ui.eye.input.title = t('eyeTip');
    ui.eye.input.setAttribute('aria-valuetext', eyeWord(t));
    ui.eye.input.disabled = !state.zoom;

    ui.hint.textContent = t('dragHint');
    ui.lockedNote.hidden = !locked;
    ui.lockedNote.textContent = t('lockedNote');

    var msg = state.message;
    ui.message.textContent = msg ? t(msg) : '';

    // Tell screen readers what changed on the bench, but only when nothing runs: while the
    // tap is open, the reading changes all the time
    if (state.open === 0 && !anim && !pouring) {
        var text = describeScene(t);
        if (text !== lastAnnounced) { lastAnnounced = text; ui.announce.textContent = text; }
    }

    showResults(t);
}
