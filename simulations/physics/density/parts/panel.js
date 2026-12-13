// PANEL: building the controls and keeping them, the messages and the screen-reader text
// up to date.
// Part of the Density sim. The build joins every file listed in sim.config.js (parts) into
// ONE function, in that order, so they share their variables: state, model, LIM, api ...
// (see parts/state.js). Nothing here leaks into the page.

// ---------- Controls ----------

function el(tag, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    return node;
}

// A labelled slider: the label shows the name on the left and the value on the right
function buildSlider(container, id, limits, onInput) {
    var group = el('div', 'group');
    var label = el('label', 'slider-label');
    label.setAttribute('for', id);
    var name = el('span', 'name');
    var val = el('span', 'val');
    label.appendChild(name);
    label.appendChild(val);

    var input = el('input', 'slider');
    input.setAttribute('type', 'range');
    input.setAttribute('id', id);
    input.setAttribute('min', limits.min);
    input.setAttribute('max', limits.max);
    input.setAttribute('step', limits.step || 1);
    input.addEventListener('input', function () { onInput(Number(input.value)); });

    group.appendChild(label);
    group.appendChild(input);
    container.appendChild(group);
    return { group: group, input: input, name: name, val: val };
}

function buildButtonGroup(container, ids, attr, onClick) {
    var group = el('div', 'group');
    var title = el('h3', 'group-title');
    var row = el('div', 'btn-row');
    row.setAttribute('role', 'group');
    var buttons = {};
    ids.forEach(function (id) {
        var button = el('button', 'btn');
        button.setAttribute('type', 'button');
        button.setAttribute(attr, id);
        button.addEventListener('click', function () { onClick(id); });
        buttons[id] = button;
        row.appendChild(button);
    });
    group.appendChild(title);
    group.appendChild(row);
    container.appendChild(group);
    return { group: group, title: title, row: row, buttons: buttons };
}

function buildControls(container) {
    ui.material = buildButtonGroup(container, MATERIAL_IDS, 'data-material', setMaterial);
    ui.volume = buildSlider(container, 'ctl-volume', LIM.volume, setVolume);
    ui.mass = buildSlider(container, 'ctl-mass', LIM.customMass, setCustomMass);
    ui.start = buildSlider(container, 'ctl-start', LIM.water, setStartLevel);

    // The tap: a flow-rate slider, and a button that pours all the water away
    ui.flow = buildSlider(container, 'ctl-flow', LIM.flow, setFlow);
    ui.empty = el('button', 'btn');
    ui.empty.setAttribute('type', 'button');
    ui.empty.setAttribute('id', 'ctl-empty');
    ui.empty.addEventListener('click', emptyWater);
    ui.flow.group.appendChild(ui.empty);

    ui.position = buildButtonGroup(container, [POS.bench, POS.balance, POS.cylinder], 'data-pos', place);
    // How to work the bench: kept, in the shell's Instructions box, closed at first
    ui.hint = el('p', 'hint');
    (api.instructions || container).appendChild(ui.hint);

    // Show calculation: a checkbox, and the box it reveals
    ui.lockedNote = el('p', 'hint');
    container.appendChild(ui.lockedNote);

    var check = el('label', 'check');
    ui.calcCheck = check;
    ui.calcInput = el('input');
    ui.calcInput.setAttribute('type', 'checkbox');
    ui.calcInput.setAttribute('id', 'ctl-calc');
    ui.calcInput.addEventListener('change', function () { setShowCalc(ui.calcInput.checked); });
    ui.calcText = el('span');
    check.appendChild(ui.calcInput);
    check.appendChild(ui.calcText);
    container.appendChild(check);

    // Zoom on the water level: shows the meniscus lens. Allowed in locked mode too:
    // it only helps the learner read what is already there.
    var zoom = el('label', 'check');
    ui.zoomCheck = zoom;
    ui.zoomInput = el('input');
    ui.zoomInput.setAttribute('type', 'checkbox');
    ui.zoomInput.setAttribute('id', 'ctl-zoom');
    ui.zoomInput.addEventListener('change', function () { setZoom(ui.zoomInput.checked); });
    ui.zoomText = el('span');
    zoom.appendChild(ui.zoomInput);
    zoom.appendChild(ui.zoomText);
    container.appendChild(zoom);

    ui.calcBox = el('div', 'calc');
    ui.calcLines = [el('p'), el('p'), el('p')];
    ui.calcLines.forEach(function (line) { ui.calcBox.appendChild(line); });
    container.appendChild(ui.calcBox);

    // A polite live region: screen readers announce a refusal without interrupting
    ui.message = el('p', 'message');
    ui.message.setAttribute('role', 'status');
    ui.message.setAttribute('aria-live', 'polite');
    container.appendChild(ui.message);

    // A second live region, hidden from the eye, for the readings after a move.
    // Kept apart from ui.message so a reading never wipes out a refusal (or the reverse).
    ui.announce = el('p', 'sr-only');
    ui.announce.setAttribute('role', 'status');
    ui.announce.setAttribute('aria-live', 'polite');
    container.appendChild(ui.announce);
}

// Put a value and its words on a slider
function showSlider(slider, nameKey, tipKey, value, unit, t, decimals) {
    var text = fmt(value, decimals || 0) + ' ' + unit;
    slider.name.textContent = t(nameKey);
    slider.val.textContent = text;
    slider.input.value = value;
    slider.input.title = t(tipKey);
    slider.input.setAttribute('aria-valuetext', text);
}

// The scene in words, for screen readers: only what a sighted learner can SEE.
// The balance display and the water level on the scale, rounded as they are shown.
// Never the object's volume or mass: in locked mode those are what the learner must find.
function describeScene(t) {
    var where = 'where' + state.position.charAt(0).toUpperCase() + state.position.slice(1);
    var reading = model.balanceReading(state.position, objectMass());
    var text = t(where) + ' ' + t('readings')
        .replace('{mass}', fmt(Math.round(reading), 0))
        .replace('{level}', fmt(Math.round(waterLevel()), 0));
    if (state.caught >= 0.5) text += ' ' + t('caughtReading').replace('{v}', fmt(Math.round(state.caught), 0));
    return text;
}
var announcedPosition = null;   // the position we last told the screen reader about

// Rewrite every label, tooltip and state from the current language and state
function refresh() {
    if (!api || !ui.message) return;
    var t = api.t;
    var materials = window.SKUU_LAB.solidObject.materials;
    var mass = objectMass();

    // Material buttons
    ui.material.title.textContent = t('material');
    ui.material.row.setAttribute('aria-label', t('material'));
    MATERIAL_IDS.forEach(function (id) {
        var button = ui.material.buttons[id];
        var name = materials[id].name[lang];
        var tip = t('materialTip').replace('{name}', name);
        button.textContent = name;
        button.title = tip;
        button.setAttribute('aria-label', tip);
        button.setAttribute('aria-pressed', String(state.material === id));
    });

    // Sliders. The mass slider only works for Custom. For the others it shows the result.
    showSlider(ui.volume, 'volume', 'volumeTip', state.volume, 'cm³', t);
    showSlider(ui.mass, 'mass', 'massTip', Math.round(mass), 'g', t);
    ui.mass.input.disabled = state.material !== 'custom';
    showSlider(ui.start, 'startLevel', 'startLevelTip', state.startLevel, 'cm³', t);
    showSlider(ui.flow, 'flow', 'flowTip', state.flow, 'cm³/s', t, 1);
    ui.empty.textContent = t('emptyWater');
    ui.empty.title = t('emptyTip');
    ui.empty.setAttribute('aria-label', t('emptyTip'));

    // Position buttons
    ui.position.title.textContent = t('position');
    ui.position.row.setAttribute('aria-label', t('position'));
    Object.keys(ui.position.buttons).forEach(function (pos) {
        var button = ui.position.buttons[pos];
        var key = 'pos' + pos.charAt(0).toUpperCase() + pos.slice(1);
        button.textContent = t(key);
        button.title = t(key + 'Tip');
        button.setAttribute('aria-label', t(key + 'Tip'));
        button.setAttribute('aria-pressed', String(state.position === pos));
    });

    ui.hint.textContent = t('dragHint');

    // Locked mode: hide what the learner may not change, and say why
    ui.material.group.hidden = locked;
    ui.volume.group.hidden = locked;
    ui.mass.group.hidden = locked;
    ui.start.group.hidden = locked;
    ui.flow.group.hidden = locked;          // the experiment chose the water too
    ui.calcCheck.hidden = locked;
    ui.lockedNote.hidden = !locked;
    ui.lockedNote.textContent = t('lockedNote');

    // Show calculation. The mass is shown to 1 decimal so the sum below adds up exactly.
    ui.zoomText.textContent = t('zoom');
    ui.zoomInput.title = t('zoomTip');
    ui.zoomInput.setAttribute('aria-label', t('zoom'));
    ui.zoomInput.checked = state.zoom;

    ui.calcText.textContent = t('showCalc');
    ui.calcInput.title = t('showCalcTip');
    ui.calcInput.setAttribute('aria-label', t('showCalc'));
    ui.calcInput.checked = state.showCalc;
    ui.calcBox.hidden = !state.showCalc || locked;
    if (state.showCalc) {
        var v = state.volume;
        var volumeText = fmt(v, 0) + ' cm³';
        if (state.position === POS.cylinder) {
            // The two readings, rounded the way the scale shows them, and their difference
            var before = Math.round(state.startLevel);
            var after = Math.round(waterLevel());
            volumeText = objectCovered()
                ? fmt(after, 0) + ' − ' + fmt(before, 0) + ' = ' + fmt(after - before, 0) + ' cm³'
                : fmt(v, 0) + ' cm³. ' + t('notCovered');
        }
        ui.calcLines[0].textContent = 'm = ' + fmt(mass, 1) + ' g';
        ui.calcLines[1].textContent = 'V = ' + volumeText;
        ui.calcLines[2].textContent = 'ρ = m ÷ V = ' + fmt(mass, 1) + ' ÷ ' + fmt(v, 0) + ' = ' +
            fmt(model.densityOf(mass, v), 2) + ' g/cm³';
    }

    ui.message.textContent = state.message ? t(state.message) : '';

    // The canvas is a picture, so a screen reader only gets its label. Keep the label
    // up to date with the readings, and announce them when the object moves.
    var scene = describeScene(t);
    api.canvas.setAttribute('aria-label', t('canvasLabel') + '. ' + scene);
    if (announcedPosition !== null && announcedPosition !== state.position) {
        ui.announce.textContent = scene;
    }
    announcedPosition = state.position;
}
