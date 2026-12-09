// STEPS: the guided actions of one titration, and their short animations.
// Part of the Titration sim (see parts/state.js).
//
// Each titration goes: fill the burette, pipette FA 2, add the indicator, titrate, stop.
// Then the next titration starts again from a clean flask and a refilled burette, as a
// careful learner does in the lab.

var anim = null;   // { kind, t0, duration, ... } while an animation plays

function clock() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
}

function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }

// How far through the animation we are, 0 to 1 (null when none plays)
function animProgress() {
    if (!anim) return null;
    return Math.min(1, (clock() - anim.t0) / anim.duration);
}

function startAnim(kind, duration, extra) {
    anim = { kind: kind, t0: clock(), duration: duration };
    if (extra) Object.keys(extra).forEach(function (k) { anim[k] = extra[k]; });
    startLoop();
}

// What the animation changes on screen at this moment
function animFrame() {
    var p = animProgress();
    if (p === null) return null;
    var f = { kind: anim.kind, p: p };
    if (anim.kind === 'fill') {
        f.burette = anim.from + (anim.to - anim.from) * ease(p);
    } else if (anim.kind === 'pipette') {
        // 0-0.3 draw up past the mark, 0.3-0.4 let down to the mark, 0.4-0.52 move over the
        // flask, 0.52-0.85 run out into the flask, 0.85-1 move back
        if (p < 0.3) { f.fill = 1.08 * ease(p / 0.3); f.move = 0; f.flask = 0; }
        else if (p < 0.4) { f.fill = 1.08 - 0.08 * ease((p - 0.3) / 0.1); f.move = 0; f.flask = 0; }
        else if (p < 0.52) { f.fill = 1; f.move = ease((p - 0.4) / 0.12); f.flask = 0; }
        else if (p < 0.85) { var q = ease((p - 0.52) / 0.33); f.fill = 1 - q; f.move = 1; f.flask = LIM.pipette * q; f.running = true; }
        else { f.fill = 0; f.move = 1 - ease((p - 0.85) / 0.15); f.flask = LIM.pipette; }
    } else if (anim.kind === 'indicator') {
        f.drops = [0, 0.3, 0.6].map(function (start) { return (p - start) / 0.3; })
            .filter(function (d) { return d >= 0 && d <= 1; });
    }
    return f;
}

function finishAnim() {
    if (!anim) return;
    var kind = anim.kind, a = anim;
    anim = null;
    if (kind === 'fill') {
        state.burette = a.to;
        state.step = 'pipette';
        state.message = 'filled';
    } else if (kind === 'pipette') {
        state.flask = LIM.pipette;
        state.step = 'indicator';
        state.message = 'pipetted';
    } else if (kind === 'indicator') {
        state.indicator = a.indicator;
        state.step = 'titrate';
        state.message = 'indicatorAdded';
    }
    refresh();
}

// ---------- The actions ----------

function fillBurette() {
    if (state.step !== 'fill' || anim) return;
    var to = model.initialReading(rand);
    currentRun().initial = to;
    var from = state.burette === null ? 55 : state.burette;
    window.SKUU_LAB.water.sounds.splash(0.2);
    startAnim('fill', 1600, { from: from, to: to });
    refresh();
}

function pipetteFA2() {
    if (state.step !== 'pipette' || anim) return;
    startAnim('pipette', 4200);
    refresh();
}

function addIndicator(id) {
    if (state.step !== 'indicator' || anim) return;
    if (settings.indicator && id !== settings.indicator) return;   // locked to the teacher's choice
    startAnim('indicator', 1000, { indicator: id, dripped: 0 });
    refresh();
}

// Stop at the end point: the learner thinks the colour has changed for good
function stopTitration() {
    if (state.step !== 'titrate') return;
    setOpen(0);
    state.mixed = state.added;            // a careful swirl before deciding
    // 0.35: methyl orange is clearly orange (its end point colour is half-way, at 0.5, and a
    // learner rightly stops as soon as orange shows); phenolphthalein turns in one drop anyway
    if (acidShare(state.added) < 0.35) {
        state.message = 'notChanged';
        refresh();
        api.redraw();
        return;
    }
    var run = currentRun();
    run.final = state.burette;
    run.done = true;
    state.step = 'done';
    var wrongIndicator = state.indicator === 'phenolphthalein' && !reaction().strongBase;
    if (state.run > 0 && model.isOvershot(state.added, unknown.endPoint)) {
        run.overshot = true;
        state.message = 'overshot';
    } else if (wrongIndicator) {
        state.message = 'wrongIndicator';
    } else {
        state.message = state.run === 0 ? 'roughOver' : 'stopped';
    }
    refresh();
    api.redraw();
}

// Empty the flask and get ready for the next titration (or repeat a spoiled one)
function nextTitration() {
    if (state.step !== 'done' || anim) return;
    var run = currentRun();
    if (run.overshot) {
        state.runs[state.run] = freshRun();
        entries.rows[state.run] = { final: '', initial: '', used: '' };
        entries.checks[state.run] = { final: null, initial: null, used: null };
    } else {
        if (state.run >= RUN_NAMES.length - 1) return;
        state.run++;
    }
    if (flaskVolume() > 0) window.SKUU_LAB.water.sounds.drain();
    state.flask = 0;
    state.indicator = null;
    state.added = 0;
    state.mixed = 0;
    state.step = 'fill';
    state.message = null;
    refresh();
    api.redraw();
}
