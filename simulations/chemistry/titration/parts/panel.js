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
    ui.task = el('p', 'hint');
    ui.equation = el('p', 'hint');
    container.appendChild(ui.task);
    container.appendChild(ui.equation);

    // The reaction (hidden in locked mode). Changing it starts again with a new unknown.
    ui.reaction = el('div', 'group');
    ui.reactionTitle = el('h3', 'group-title');
    ui.reaction.appendChild(ui.reactionTitle);
    var rx = choiceRow(ui.reaction, model.REACTION_IDS, setReaction);
    ui.reactionButtons = rx.buttons;
    rx.title.hidden = true;
    container.appendChild(ui.reaction);

    ui.runTitle = el('h3', 'group-title');
    ui.next = el('p', 'hint next');
    container.appendChild(ui.runTitle);
    container.appendChild(ui.next);

    // The burette: rinse, funnel, fill
    var bur = el('div', 'group');
    ui.burTitle = el('h3', 'group-title');
    bur.appendChild(ui.burTitle);
    ui.rinseBurette = choiceRow(bur, model.RINSES.burette, function (how) { setRinse('burette', how); });
    var bRow = el('div', 'btn-row');
    ui.funnel = button(bRow, function () { setFunnel(!state.funnelOn); });
    ui.pour = button(bRow, pourOnce);
    bur.appendChild(bRow);
    container.appendChild(bur);

    // The pipette: rinse, into FA 2, the filler, into the flask
    var pip = el('div', 'group');
    ui.pipTitle = el('h3', 'group-title');
    pip.appendChild(ui.pipTitle);
    ui.rinsePipette = choiceRow(pip, model.RINSES.pipette, function (how) { setRinse('pipette', how); });
    ui.rinseFlask = choiceRow(pip, model.RINSES.flask, function (how) { setRinse('flask', how); });
    ui.pipIn = button(pip, pipetteToFA2);
    ui.filler = slider(pip, 'ctl-filler', 0, 110, 0.1, function (v) { setFill(v / 100); });
    ui.pipOut = button(pip, pipetteToFlask);
    container.appendChild(pip);

    // The indicator, a drop at a time
    var ind = el('div', 'group');
    ui.indTitle = el('h3', 'group-title');
    ind.appendChild(ui.indTitle);
    var indRow = el('div', 'btn-row');
    indRow.setAttribute('role', 'group');
    ui.indButtons = {};
    model.INDICATOR_IDS.forEach(function (id) {
        ui.indButtons[id] = button(indRow, function () { indicatorDrop(id); });
    });
    ind.appendChild(indRow);
    ui.toTile = button(ind, flaskToTile);
    container.appendChild(ind);

    // The tap and the titration
    var tap = el('div', 'group');
    ui.tap = slider(tap, 'ctl-tap', 0, 100, 1, function (v) { setOpen(v / 100); });
    var tRow = el('div', 'btn-row');
    ui.drop = button(tRow, addDrop);
    ui.swirl = button(tRow, function () { swirl(0.5); });
    ui.stop = button(tRow, stopTitration);
    tap.appendChild(tRow);
    ui.nextRun = button(tap, nextTitration);
    container.appendChild(tap);

    // Reading the burette: the lens and the eye
    var read = el('div', 'group');
    ui.zoom = checkbox(read, 'ctl-zoom', setZoom);
    // The slider goes up as the eye goes up: it holds minus the scale position, times 20
    ui.eye = slider(read, 'ctl-eye', -1000, 40, 1, function (v) { setEye(-v / 20); });
    container.appendChild(read);

    ui.hint = el('p', 'hint');
    container.appendChild(ui.hint);
    ui.lockedNote = el('p', 'hint');
    container.appendChild(ui.lockedNote);

    // A polite live region for the messages
    ui.message = el('p', 'message');
    ui.message.setAttribute('role', 'status');
    ui.message.setAttribute('aria-live', 'polite');
    container.appendChild(ui.message);

    buildResults(container);

    // A second live region, hidden from the eye, for what changed on the bench
    ui.announce = el('p', 'sr-only');
    ui.announce.setAttribute('role', 'status');
    ui.announce.setAttribute('aria-live', 'polite');
    container.appendChild(ui.announce);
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
    if (state.phase === 'done') return currentRun().overshot ? 'redo' : 'read';
    if (!state.rinse.burette) return 'rinseBurette';
    if (!buretteHasLiquid()) return 'fill';
    if (state.burette < 0) return 'runOff';
    if (state.flask <= 0 && !anim) return !state.rinse.pipette ? 'rinsePipette' : state.pipette.at !== 'fa2' ? 'pipetteIn' : 'pipetteFill';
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
    ui.next.textContent = fill(t('nextLabel'), { step: t('next_' + nextStep()) });

    // The burette
    ui.burTitle.textContent = t('burTitle');
    showChoice(ui.rinseBurette, t('rinseBurette'), state.rinse.burette, t, 'rinse_', !prep || state.burette !== null);
    setLabel(ui.funnel, state.funnelOn ? t('funnelOut') : t('funnelIn'), t('funnelTip'));
    setLabel(ui.pour, t('pour'), t('pourTip'));
    ui.pour.disabled = !prep;

    // The pipette and the flask
    ui.pipTitle.textContent = t('pipTitle');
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
    ui.indTitle.textContent = t('indTitle');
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
    var spoiled = currentRun().overshot;
    setLabel(ui.nextRun, spoiled ? t('redo') : t('next'), t('nextTip'));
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
