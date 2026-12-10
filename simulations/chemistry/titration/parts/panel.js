// PANEL: the controls, the step buttons, the messages and the screen-reader text.
// Part of the Titration sim (see parts/state.js). The results table is in parts/results.js.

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

function buildControls(container) {
    ui.task = el('p', 'hint');
    ui.equation = el('p', 'hint');
    container.appendChild(ui.task);
    container.appendChild(ui.equation);

    // The reaction (hidden in locked mode). Changing it starts again with a new unknown.
    ui.reaction = el('div', 'group');
    ui.reactionTitle = el('h3', 'group-title');
    var row = el('div', 'btn-row');
    row.setAttribute('role', 'group');
    ui.reactionButtons = {};
    model.REACTION_IDS.forEach(function (id) {
        ui.reactionButtons[id] = button(row, function () { setReaction(id); });
    });
    ui.reaction.appendChild(ui.reactionTitle);
    ui.reaction.appendChild(row);
    container.appendChild(ui.reaction);

    // The steps of one titration
    var steps = el('div', 'group');
    ui.runTitle = el('h3', 'group-title');
    steps.appendChild(ui.runTitle);
    ui.fill = button(steps, fillBurette);
    ui.pipette = button(steps, pipetteFA2);
    ui.indTitle = el('p', 'hint');
    steps.appendChild(ui.indTitle);
    var indRow = el('div', 'btn-row');
    indRow.setAttribute('role', 'group');
    ui.indButtons = {};
    model.INDICATOR_IDS.forEach(function (id) {
        ui.indButtons[id] = button(indRow, function () { addIndicator(id); });
    });
    steps.appendChild(indRow);
    container.appendChild(steps);

    // The burette tap, as a slider, and the titration buttons
    var tap = el('div', 'group');
    var label = el('label', 'slider-label');
    label.setAttribute('for', 'ctl-tap');
    ui.tapName = el('span', 'name');
    ui.tapVal = el('span', 'val');
    label.appendChild(ui.tapName);
    label.appendChild(ui.tapVal);
    ui.tap = el('input', 'slider');
    ui.tap.setAttribute('type', 'range');
    ui.tap.setAttribute('id', 'ctl-tap');
    ui.tap.setAttribute('min', 0);
    ui.tap.setAttribute('max', 100);
    ui.tap.setAttribute('step', 1);
    ui.tap.addEventListener('input', function () { setOpen(Number(ui.tap.value) / 100); });
    tap.appendChild(label);
    tap.appendChild(ui.tap);
    var tRow = el('div', 'btn-row');
    ui.drop = button(tRow, addDrop);
    ui.swirl = button(tRow, swirl);
    ui.stop = button(tRow, stopTitration);
    tap.appendChild(tRow);
    ui.next = button(tap, nextTitration);
    container.appendChild(tap);

    ui.zoom = checkbox(container, 'ctl-zoom', function (on) { state.zoom = on; refresh(); api.redraw(); });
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

// The scene in words, for screen readers: what a sighted learner can see on the bench
function describeScene(t) {
    var parts = [];
    if (state.burette !== null) parts.push(fill(t('sceneBurette'), { r: fmt(model.roundReading(state.burette), 2) }));
    if (flaskVolume() > 0) parts.push(fill(t('sceneFlask'), { colour: t('col_' + colourWord()) }));
    else parts.push(t('sceneNoFlask'));
    return parts.join(' ');
}
var lastAnnounced = '';

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    var r = reaction();
    var names = CHEMICALS[lang] || CHEMICALS.en;

    ui.task.textContent = fill(t('task'), { acid: names[r.acid], base: names[r.base], conc: fmt(r.baseConc, 3) });
    ui.equation.textContent = fill(t('equation'), { eq: r.equation });

    ui.reaction.hidden = locked;
    ui.reactionTitle.textContent = t('reactionTitle');
    model.REACTION_IDS.forEach(function (id) {
        setLabel(ui.reactionButtons[id], t('rx_' + id), t('rxTip'));
        ui.reactionButtons[id].setAttribute('aria-pressed', String(id === settings.reaction));
    });

    ui.runTitle.textContent = fill(t('runTitle'), { run: t('run_' + RUN_NAMES[state.run]) });
    var busyNow = !!anim;
    setLabel(ui.fill, t('stepFill'), t('stepFillTip'));
    ui.fill.disabled = state.step !== 'fill' || busyNow;
    setLabel(ui.pipette, t('stepPipette'), t('stepPipetteTip'));
    ui.pipette.disabled = state.step !== 'pipette' || busyNow;
    ui.indTitle.textContent = t('stepIndicator');
    model.INDICATOR_IDS.forEach(function (id) {
        var name = t('ind_' + id);
        setLabel(ui.indButtons[id], name, fill(t('indTip'), { name: name }));
        ui.indButtons[id].hidden = !!settings.indicator && id !== settings.indicator;
        ui.indButtons[id].disabled = state.step !== 'indicator' || busyNow;
        ui.indButtons[id].setAttribute('aria-pressed', String(state.indicator === id));
    });

    var titrating = state.step === 'titrate';
    ui.tapName.textContent = t('tap');
    var tapText = state.open === 0 ? t('tapClosed')
        : flowRate() < DROP_FLOW ? t('tapDrops') : fill(t('tapOpen'), { p: Math.round(state.open * 100) });
    ui.tapVal.textContent = tapText;
    ui.tap.value = Math.round(state.open * 100);
    ui.tap.title = t('tapTip');
    ui.tap.setAttribute('aria-valuetext', tapText);
    ui.tap.disabled = !titrating;
    setLabel(ui.drop, t('addDrop'), t('addDropTip'));
    ui.drop.disabled = !titrating;
    setLabel(ui.swirl, t('swirl'), t('swirlTip'));
    ui.swirl.disabled = flaskVolume() <= 0;
    setLabel(ui.stop, t('stop'), t('stopTip'));
    ui.stop.disabled = !titrating;
    var spoiled = currentRun().overshot;
    setLabel(ui.next, spoiled ? t('redo') : t('next'), t('nextTip'));
    ui.next.hidden = state.step !== 'done' || (!spoiled && state.run >= RUN_NAMES.length - 1);

    ui.zoom.text.textContent = t('zoom');
    ui.zoom.label.title = t('zoomTip');
    ui.zoom.input.checked = state.zoom;
    ui.hint.textContent = t('dragHint');
    ui.lockedNote.hidden = !locked;
    ui.lockedNote.textContent = t('lockedNote');

    var msg = state.message;
    if (state.step === 'done' && !spoiled && state.run >= RUN_NAMES.length - 1 && msg === 'stopped') msg = 'allDone';
    ui.message.textContent = msg ? t(msg) : '';

    // Tell screen readers what changed on the bench, but only when the tap is closed: while
    // it runs, the reading changes all the time
    if (state.open === 0 && !anim) {
        var text = describeScene(t);
        if (text !== lastAnnounced) { lastAnnounced = text; ui.announce.textContent = text; }
    }

    showResults(t);
}
