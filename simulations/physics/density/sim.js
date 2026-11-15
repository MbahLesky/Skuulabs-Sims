/*
 * DENSITY SIM
 *
 * Part 2: the state, the scene, and the full control panel
 * (material, volume, mass, starting level, position, show calculation).
 * The science lives in model.js. The equipment lives in lab-components.
 * This file only holds the state, arranges the scene, and wires the controls.
 */
window.SKUU_SIM = (function () {
    var model = window.SKUU_MODEL;
    var tokens = window.SKUU_TOKENS;
    var POS = model.POSITIONS;
    var LIM = model.LIMITS;
    var MATERIAL_IDS = ['aluminium', 'iron', 'copper', 'glass', 'custom'];
    var lang = 'en';                                // set by the shell through onLang

    // ---------- State: everything that can change, in one place ----------

    var DEFAULTS = {
        material: 'aluminium',
        volume: 20,                                  // object volume, cm3
        customMass: 60,                              // mass for the Custom material, g
        startLevel: model.LIMITS.startLevel.default, // water level before the object goes in, cm3
        position: model.POSITIONS.bench,             // bench, balance or cylinder
        showCalc: false,
        message: null                                // key of a message to show, or null
    };
    var state = copyOf(DEFAULTS);

    function copyOf(obj) {
        var copy = {};
        Object.keys(obj).forEach(function (k) { copy[k] = obj[k]; });
        return copy;
    }

    // ---------- Derived values: worked out by the model, never stored ----------

    function materialData() {
        return window.SKUU_LAB.solidObject.materials[state.material];
    }

    function objectMass() {
        if (state.material === 'custom') return model.clampCustomMass(state.customMass, state.volume);
        return model.massFromDensity(materialData().density, state.volume);
    }

    // The level the cylinder shows right now
    function waterLevel() {
        return state.position === model.POSITIONS.cylinder
            ? model.levelAfter(state.startLevel, state.volume)
            : state.startLevel;
    }

    // ---------- Words ----------

    var STRINGS = {
        en: {
            material: 'Material',
            materialTip: 'Material: {name}',
            volume: 'Object volume',
            volumeTip: 'Change the volume of the object',
            mass: 'Object mass',
            massTip: 'Set the mass of a Custom object. For the other materials the mass follows from the material and the volume.',
            startLevel: 'Starting water level',
            startLevelTip: 'Change how much water is in the cylinder before the object goes in',
            position: 'Object position',
            posBench: 'Bench',
            posBalance: 'Balance',
            posCylinder: 'Cylinder',
            posBenchTip: 'Put the object on the bench',
            posBalanceTip: 'Put the object on the balance to read its mass',
            posCylinderTip: 'Drop the object into the cylinder',
            showCalc: 'Show calculation',
            showCalcTip: 'Show or hide the calculation of mass, volume and density',
            overflow: 'The water would overflow the cylinder (above 100 cm³). Lower the volume or the starting level.'
        },
        fr: {
            material: 'Matériau',
            materialTip: 'Matériau : {name}',
            volume: 'Volume de l’objet',
            volumeTip: 'Modifier le volume de l’objet',
            mass: 'Masse de l’objet',
            massTip: 'Régler la masse d’un objet personnalisé. Pour les autres matériaux, la masse découle du matériau et du volume.',
            startLevel: 'Niveau d’eau initial',
            startLevelTip: 'Modifier la quantité d’eau dans l’éprouvette avant d’y plonger l’objet',
            position: 'Position de l’objet',
            posBench: 'Paillasse',
            posBalance: 'Balance',
            posCylinder: 'Éprouvette',
            posBenchTip: 'Poser l’objet sur la paillasse',
            posBalanceTip: 'Poser l’objet sur la balance pour lire sa masse',
            posCylinderTip: 'Plonger l’objet dans l’éprouvette',
            showCalc: 'Afficher le calcul',
            showCalcTip: 'Afficher ou masquer le calcul de la masse, du volume et de la masse volumique',
            overflow: 'L’eau déborderait de l’éprouvette (plus de 100 cm³). Diminuez le volume ou le niveau initial.'
        }
    };

    // Numbers: a decimal point in English, a comma in French
    function fmt(value, decimals) {
        var text = Number(value).toFixed(decimals);
        return lang === 'fr' ? text.replace('.', ',') : text;
    }

    // ---------- Layout: one function says where everything is ----------
    // Drawing and (later) dragging both use it, so they always agree.
    // The bench runs across the bottom, and EVERYTHING stands on it:
    // the object's resting place, the balance and the cylinder, left to right.

    function sceneLayout(w, h) {
        var lab = window.SKUU_LAB;
        var benchY = Math.round(h * 0.82);                 // the line things stand on
        var benchTop = Math.max(8, Math.round(h * 0.04));  // thickness of the bench top
        var avail = benchY - h * 0.06;                     // height above the bench we can use

        var spot = { x: w * 0.04, w: w * 0.21 };           // where the object rests on the bench
        var balBox = { x: w * 0.27, y: 0, w: w * 0.33, h: 0 };
        balBox.h = Math.min(avail, balBox.w * 0.8);
        var cylBox = { x: w * 0.62, y: 0, w: w * 0.35, h: avail };

        // Slide each box up or down until its feet are on the bench line
        cylBox.y = benchY - lab.graduatedCylinder.layout(cylBox).baseBottom;
        balBox.y = benchY - lab.massBalance.layout(balBox).shadow.y;

        var bal = lab.massBalance.layout(balBox);
        // ONE size for the object everywhere. The cylinder works it out (so it matches the water
        // rise exactly), and the object keeps that size on the bench, on the balance and in the water.
        var size = lab.graduatedCylinder.objectBox(
            lab.graduatedCylinder.layout(cylBox), model.LIMITS.capacity, { volume: state.volume });

        return {
            benchY: benchY, benchTop: benchTop, spot: spot, balBox: balBox, cylBox: cylBox, bal: bal,
            objW: size.w, objH: size.h
        };
    }

    // Where the object is drawn when it is NOT in the cylinder
    function looseObjectRect(L) {
        var w = L.objW;
        var h = L.objH;
        if (state.position === model.POSITIONS.balance) {
            return { x: L.bal.pan.x + L.bal.pan.w / 2 - w / 2, y: L.bal.panTop - h, w: w, h: h };
        }
        return { x: L.spot.x + L.spot.w / 2 - w / 2, y: L.benchY - h, w: w, h: h };
    }

    // ---------- Drawing ----------

    function drawBench(ctx, L, w, h) {
        var t = tokens.apparatus;
        var top = L.benchY;
        ctx.save();
        ctx.fillStyle = t.benchTop;
        ctx.fillRect(0, top, w, L.benchTop);
        ctx.fillStyle = t.benchFront;
        ctx.fillRect(0, top + L.benchTop, w, h - top - L.benchTop);
        ctx.strokeStyle = t.glassOutline;
        ctx.lineWidth = parseFloat(t.outlineWidth);
        ctx.beginPath();
        ctx.moveTo(0, top);
        ctx.lineTo(w, top);
        ctx.moveTo(0, top + L.benchTop);
        ctx.lineTo(w, top + L.benchTop);
        ctx.stroke();
        ctx.restore();
    }

    function draw(ctx, w, h, t) {
        var lab = window.SKUU_LAB;
        var L = sceneLayout(w, h);
        var inCylinder = state.position === model.POSITIONS.cylinder;

        drawBench(ctx, L, w, h);

        lab.massBalance.draw(ctx, L.balBox, {
            mass: model.balanceReading(state.position, objectMass()),
            decimals: 0
        });

        lab.graduatedCylinder.draw(ctx, L.cylBox, {
            volume: waterLevel(),
            capacity: model.LIMITS.capacity,
            object: inCylinder ? { material: state.material, volume: state.volume } : undefined
        });

        if (!inCylinder) {
            var r = looseObjectRect(L);
            if (state.position === model.POSITIONS.bench) {
                lab.shapes.softShadow(ctx, r.x + r.w / 2, L.benchY, r.w * 0.6, Math.min(L.benchTop * 0.8, r.w * 0.15));
            }
            lab.solidObject.draw(ctx, r, { material: state.material });
        }
    }

    // ---------- Actions ----------

    var api = null;   // what the shell gave us: canvas, redraw, controls, t
    var ui = {};      // the controls we build

    // Called after any change. An object in the cylinder that would now overflow goes
    // back to the bench, with a message.
    function afterChange() {
        if (state.position === POS.cylinder && model.wouldOverflow(state.startLevel, state.volume, LIM.capacity)) {
            state.position = POS.bench;
            state.message = 'overflow';
        } else {
            state.message = null;
        }
        refresh();
        api.redraw();
    }

    function setMaterial(id) {
        if (id === state.material) return;
        // Switching to Custom starts from the mass the object has now, so nothing jumps
        if (id === 'custom') state.customMass = model.clampCustomMass(Math.round(objectMass()), state.volume);
        state.material = id;
        afterChange();
    }

    function setVolume(value) {
        state.volume = model.clamp(Math.round(value), LIM.volume.min, LIM.volume.max);
        if (state.material === 'custom') state.customMass = model.clampCustomMass(state.customMass, state.volume);
        afterChange();
    }

    function setCustomMass(value) {
        state.customMass = model.clampCustomMass(value, state.volume);   // too light? raised so it sinks
        afterChange();
    }

    function setStartLevel(value) {
        state.startLevel = model.clamp(Math.round(value), LIM.startLevel.min, LIM.startLevel.max);
        afterChange();
    }

    function setShowCalc(on) {
        state.showCalc = on;
        refresh();                                    // the scene does not change, so no redraw
    }

    // Move the object. A drop that would overflow is refused with a message.
    function place(position) {
        if (position === POS.cylinder && model.wouldOverflow(state.startLevel, state.volume, LIM.capacity)) {
            state.message = 'overflow';
            refresh();
            return;
        }
        state.position = position;
        state.message = null;
        refresh();
        api.redraw();
    }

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
        return { input: input, name: name, val: val };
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
        return { title: title, row: row, buttons: buttons };
    }

    function buildControls(container) {
        ui.material = buildButtonGroup(container, MATERIAL_IDS, 'data-material', setMaterial);
        ui.volume = buildSlider(container, 'ctl-volume', LIM.volume, setVolume);
        ui.mass = buildSlider(container, 'ctl-mass', LIM.customMass, setCustomMass);
        ui.start = buildSlider(container, 'ctl-start', LIM.startLevel, setStartLevel);
        ui.position = buildButtonGroup(container, [POS.bench, POS.balance, POS.cylinder], 'data-pos', place);

        // Show calculation: a checkbox, and the box it reveals
        var check = el('label', 'check');
        ui.calcInput = el('input');
        ui.calcInput.setAttribute('type', 'checkbox');
        ui.calcInput.setAttribute('id', 'ctl-calc');
        ui.calcInput.addEventListener('change', function () { setShowCalc(ui.calcInput.checked); });
        ui.calcText = el('span');
        check.appendChild(ui.calcInput);
        check.appendChild(ui.calcText);
        container.appendChild(check);

        ui.calcBox = el('div', 'calc');
        ui.calcLines = [el('p'), el('p'), el('p')];
        ui.calcLines.forEach(function (line) { ui.calcBox.appendChild(line); });
        container.appendChild(ui.calcBox);

        // A polite live region: screen readers announce a refusal without interrupting
        ui.message = el('p', 'message');
        ui.message.setAttribute('role', 'status');
        ui.message.setAttribute('aria-live', 'polite');
        container.appendChild(ui.message);
    }

    // Put a value and its words on a slider
    function showSlider(slider, nameKey, tipKey, value, unit, t) {
        var text = fmt(value, 0) + ' ' + unit;
        slider.name.textContent = t(nameKey);
        slider.val.textContent = text;
        slider.input.value = value;
        slider.input.title = t(tipKey);
        slider.input.setAttribute('aria-valuetext', text);
    }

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

        // Show calculation. The mass is shown to 1 decimal so the sum below adds up exactly.
        ui.calcText.textContent = t('showCalc');
        ui.calcInput.title = t('showCalcTip');
        ui.calcInput.setAttribute('aria-label', t('showCalc'));
        ui.calcInput.checked = state.showCalc;
        ui.calcBox.hidden = !state.showCalc;
        if (state.showCalc) {
            var v = state.volume;
            var volumeText = state.position === POS.cylinder
                ? fmt(model.levelAfter(state.startLevel, v), 0) + ' − ' + fmt(state.startLevel, 0) + ' = ' + fmt(v, 0)
                : fmt(v, 0);
            ui.calcLines[0].textContent = 'm = ' + fmt(mass, 1) + ' g';
            ui.calcLines[1].textContent = 'V = ' + volumeText + ' cm³';
            ui.calcLines[2].textContent = 'ρ = m ÷ V = ' + fmt(mass, 1) + ' ÷ ' + fmt(v, 0) + ' = ' +
                fmt(model.densityOf(mass, v), 2) + ' g/cm³';
        }

        ui.message.textContent = state.message ? t(state.message) : '';
    }

    // ---------- What the shell calls ----------

    return {
        strings: STRINGS,
        init: function (shellApi) {
            api = shellApi;
            buildControls(api.controls);
            refresh();
        },
        onLang: function (newLang) {
            lang = newLang;
            refresh();
        },
        draw: draw,
        reset: function () {
            state = copyOf(DEFAULTS);
            refresh();
        }
    };
})();