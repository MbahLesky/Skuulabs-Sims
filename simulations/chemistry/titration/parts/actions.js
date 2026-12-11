// ACTIONS: everything the learner does at the bench. The pointer (parts/pointer.js) and the
// panel's buttons (parts/panel.js) both call these, so the mouse, a finger and the keyboard
// all do the same thing.
// Part of the Titration sim (see parts/state.js).
//
// Nothing here stops a careless step: rinsing with water, leaving the funnel in, not running
// off the air in the jet, a pipette above the mark. They all work, and quietly change the
// result, as in a real lab. The technique review shows them at the end.

var anim = null;   // { kind, t0, duration, ... } while the pipette runs out

function clock() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
}

var messageAt = 0;          // when the message was said: the bench shows it for a while
var MESSAGE_TIME = 6000;

function say(key) {
    state.message = key;
    messageAt = clock();
    refresh();
    if (key && api) setTimeout(api.redraw, MESSAGE_TIME + 50);
}

// ---------- Rinsing ----------

function setRinse(what, how) {
    if (state.phase !== 'prep' && what !== 'flask') return;
    if (what === 'flask' && state.flask > 0) return;   // too late: FA 2 is already in it
    state.rinse[what] = how;
    window.SKUU_LAB.water.sounds.drain();
    say(null);
}

// ---------- Filling the burette ----------

function setFunnel(on) {
    if (on === state.funnelOn) return;
    state.funnelOn = on;
    // Taken out with liquid still in it: that liquid leaves with the funnel
    if (!on) state.funnelLiquid = 0;
    if (!on && buretteHasLiquid()) state.filled = true;   // the funnel comes out when filling is done
    say(null);
    api.redraw();
}

var pouring = false;        // the FA 1 bottle is tipped over the funnel

// Can FA 1 be poured now? Says why not.
function canPour() {
    if (state.phase === 'titrate') { say('notNow'); return false; }
    if (!state.rinse.burette) { say('chooseRinseBurette'); return false; }
    if (!state.funnelOn) { say('needFunnel'); return false; }
    return true;
}

function startPour() {
    if (pouring || !canPour()) return;
    pouring = true;
    if (state.burette === null || state.burette >= EMPTY_READING - 0.01) {
        state.burette = EMPTY_READING;
        state.jetAir = TECH.jetAir;   // a dry burette: its jet is full of air until run through
    }
    startLoop();
}

function stopPour() {
    if (!pouring) return;
    pouring = false;
    state.funnelLiquid = TECH.funnelHold;   // a little stays in the funnel and drips in slowly
    refresh();
}

// Pour dt seconds' worth (or a set volume) of FA 1 through the funnel
function pourStep(volume) {
    state.burette -= volume;
    if (state.burette <= FILLED_READING) state.filled = true;   // filled near the top: the fill step is done
    if (state.burette < TOP_READING) {
        state.burette = TOP_READING;
        stopPour();
        say('overfilled');
    }
}

// The keyboard's Pour button: 10 cm3 at a time, never over the top
function pourOnce() {
    if (!canPour()) return;
    startPour();
    pouring = false;
    pourStep(Math.min(KEY_POUR, state.burette - (TOP_READING + 1)));
    state.funnelLiquid = TECH.funnelHold;
    window.SKUU_LAB.water.sounds.splash(0.25);
    refresh();
    api.redraw();
    startLoop();
}

// ---------- The pipette ----------

function pipetteToFA2() {
    if (state.pipette.at === 'fa2' || anim) return;
    if (!state.rinse.pipette) { say('chooseRinsePipette'); return; }
    state.pipette.at = 'fa2';
    say('pipetteIn');
    api.redraw();
}

// Draw FA 2 up (or let it down) with the filler. Only works while the tip is in the bottle.
function setFill(fill) {
    if (state.pipette.at !== 'fa2') return;
    state.pipette.fill = model.clamp(fill, 0, 1.1);
    refresh();
    api.redraw();
}

function pipetteToFlask() {
    if (anim || state.pipette.at === 'flask') return;
    if (state.pipette.fill <= 0.01) { say('pipetteEmpty'); return; }
    if (state.flaskAt === 'tile' || state.flask > 0) { say('flaskNotReady'); return; }
    if (!state.rinse.flask) { say('chooseRinseFlask'); return; }
    state.pipette.at = 'flask';
    state.pipetted = state.pipette.fill;
    anim = { kind: 'pipette', t0: clock(), duration: 2400, from: state.pipette.fill };
    startLoop();
    refresh();
}

function animProgress() {
    if (!anim) return null;
    return Math.min(1, (clock() - anim.t0) / anim.duration);
}

// The pipette running out into the flask
function animStep() {
    var p = animProgress();
    if (p === null) return;
    var share = 1 - Math.pow(1 - p, 2);
    state.pipette.fill = anim.from * (1 - share);
    state.flask = model.pipetteVolume(anim.from) * share;
    if (p >= 1) finishAnim();
}

function finishAnim() {
    if (!anim) return;
    state.flask = model.pipetteVolume(anim.from);
    state.pipette = { at: 'home', fill: 0 };
    anim = null;
    say('pipetted');
}

// ---------- The indicator ----------

function dropperOver(id) {
    if (settings.indicator && id !== settings.indicator) return;
    if (state.flaskAt === 'tile') { say('notNow'); return; }
    state.dropper = id;
    api.redraw();
}

function dropperBack() {
    state.dropper = null;
    api.redraw();
}

var squeezeUntil = 0;   // the dropper's teat looks pressed until then

function indicatorDrop(id) {
    id = id || state.dropper;
    if (!id || (settings.indicator && id !== settings.indicator)) return;
    if (state.flask <= 0) { say('pipetteFirst'); return; }
    if (state.indicator && state.indicator !== id) { say('oneIndicator'); return; }
    if (state.flaskAt === 'tile') { say('notNow'); return; }
    state.dropper = id;
    state.indicator = id;
    state.drops++;
    squeezeUntil = clock() + 250;
    window.SKUU_LAB.water.sounds.drip();
    say(state.drops > 5 ? 'tooMuchIndicator' : state.drops >= 2 ? 'enoughIndicator' : null);
    api.redraw();
}

// ---------- The flask ----------

function flaskToTile() {
    if (state.flaskAt === 'tile') return;
    if (state.flask <= 0) { say('pipetteFirst'); return; }
    if (!state.indicator) { say('indicatorFirst'); return; }
    if (!buretteHasLiquid()) { say('fillFirst'); return; }
    if (state.burette < 0) { say('aboveZero'); return; }
    stopPour();
    state.open = 0;
    state.dropper = null;
    state.flaskAt = 'tile';
    state.phase = 'titrate';
    // The titration starts now: the reading to write down, and this flask's own end point
    var run = currentRun();
    run.initial = state.burette;
    run.endPoint = model.endPointFor(settings.reaction, unknown.acidConc, {
        buretteRinse: state.rinse.burette,
        pipetteRinse: state.rinse.pipette,
        flaskRinse: state.rinse.flask,
        pipetteVolume: model.pipetteVolume(state.pipetted)
    });
    run.tech = {
        buretteRinse: state.rinse.burette, pipetteRinse: state.rinse.pipette, flaskRinse: state.rinse.flask,
        pipetteFill: state.pipetted, jetAir: state.jetAir, funnel: false
    };
    state.funnelDripped = false;
    say('initialReading');
    api.redraw();
}

// ---------- Titrating ----------

// Stop at the end point: the learner thinks the colour has changed for good
function stopTitration() {
    if (state.phase !== 'titrate') return;
    setOpen(0);
    state.mixed = state.added;            // a careful swirl before deciding
    // 0.35: methyl orange is clearly orange (its end point colour is half-way, at 0.5, and a
    // learner rightly stops as soon as orange shows); phenolphthalein turns in one drop anyway
    if (acidShare(state.added) < 0.35) {
        say(state.indicator ? 'notChanged' : 'noIndicator');
        api.redraw();
        return;
    }
    var run = currentRun();
    run.final = state.burette;
    run.done = true;
    run.tech.funnel = state.funnelDripped;
    state.phase = 'done';
    var wrongIndicator = state.indicator === 'phenolphthalein' && !reaction().strongBase;
    if (state.run > 0 && model.isOvershot(state.added, run.endPoint)) {
        run.overshot = true;
        say('overshot');
    } else if (wrongIndicator) {
        say('wrongIndicator');
    } else {
        say(state.run === 0 ? 'roughOver' : state.run === RUN_NAMES.length - 1 ? 'allDone' : 'stopped');
    }
    api.redraw();
}

// Empty the flask and get ready for the next titration (or repeat a spoiled one)
// After an overshoot the learner chooses: repeat the titration, or keep the result and go on.
// A kept overshot titre stays in the table but never counts towards the mean.
function keepRun() {
    var run = currentRun();
    if (state.phase !== 'done' || !run.overshot) return;
    run.kept = true;
    say('kept');
    refresh();
    api.redraw();
}

function nextTitration() {
    if (state.phase !== 'done') return;
    var run = currentRun();
    if (run.overshot && !run.kept) {
        state.runs[state.run] = freshRun();
        entries.rows[state.run] = { final: '', initial: '', used: '' };
        entries.checks[state.run] = { final: null, initial: null, used: null };
    } else {
        if (state.run >= RUN_NAMES.length - 1) return;
        state.run++;
    }
    window.SKUU_LAB.water.sounds.drain();
    state.flask = 0;
    state.indicator = null;
    state.drops = 0;
    state.added = 0;
    state.mixed = 0;
    state.pipetted = null;
    state.flaskAt = 'bench';
    state.rinse.flask = null;     // a used flask is washed and rinsed again
    state.phase = 'prep';
    state.filled = false;
    say('nextReady');
    api.redraw();
}

// ---------- Reading ----------

function setZoom(on) {
    state.zoom = on;
    // The eye starts a little above the liquid: the learner has to bring it level
    if (on && state.eyeAt === null) state.eyeAt = (state.burette === null ? 0 : Math.min(state.burette, 50)) - 3;
    refresh();
    api.redraw();
}

function setEye(at) {
    state.eyeAt = model.clamp(at, -2, 50);
    refresh();
    api.redraw();
}

// How far the eye is above the liquid surface, in pixels
function eyeAbove(L) {
    if (state.eyeAt === null || state.burette === null) return 0;
    var b = L.buretteLay;
    return b.yForReading(Math.min(state.burette, 50)) - b.yForReading(state.eyeAt);
}
