// FLOW: the burette running into the flask, the drops, mixing and swirling, and the sounds.
// Part of the Titration sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves: the tap is open, a drop is
// falling, the flask is being swirled, the acid is still mixing in, or an animation plays.

var running = false;
var lastTick = 0;
var swirlUntil = 0;       // the flask swirls until this time
var falling = [];         // drops on their way down: { t0 }
var DROP_TIME = 280;      // ms for a drop to fall from the jet to the liquid
var dripCarry = 0;        // acid run out since the last drawn drop, cm3
var lastPanel = '';       // what the panel last showed, so it is not rewritten every frame

function flowRate() { return MAX_FLOW * state.open * state.open; }
function isSwirling(now) { return now < swirlUntil; }

// Run dt seconds of the burette. Separate from the loop, so the tests can call it directly.
function flowStep(dt, now) {
    var rate = flowRate();
    if (rate > 0 && state.step === 'titrate' && state.burette !== null) {
        var v = rate * dt;
        state.added += v;
        state.burette += v;
        // Slow flow comes out as separate drops: draw one for every 0.05 cm3
        if (rate < DROP_FLOW) {
            dripCarry += v;
            while (dripCarry >= LIM.drop) { dripCarry -= LIM.drop; falling.push({ t0: now }); }
        }
        if (state.burette >= LIM.burette + 0.5) {
            setOpen(0);
            state.message = 'empty';
            refresh();
        }
    }
    // The acid mixes in: fast while swirling, slowly when the flask is left alone
    var tau = isSwirling(now) ? 0.3 : 2.5;
    state.mixed += (state.added - state.mixed) * (1 - Math.exp(-dt / tau));
    if (state.added - state.mixed < 1e-4) state.mixed = state.added;
    // Drops that reached the liquid: a drip
    falling = falling.filter(function (d) {
        if (now - d.t0 < DROP_TIME) return true;
        window.SKUU_LAB.water.sounds.drip();
        return false;
    });
}

function busy(now) {
    return !!anim || flowRate() > 0 || falling.length > 0 || isSwirling(now) || state.added - state.mixed > 1e-4;
}

function tick() {
    var now = clock();
    var dt = Math.min(0.1, (now - lastTick) / 1000);   // never a big jump (after the tab was hidden)
    lastTick = now;
    if (anim && animProgress() >= 1) finishAnim();
    flowStep(dt, now);
    if (anim && anim.kind === 'indicator') indicatorSounds();
    flowSounds();
    // The panel shows the tap, not the readings, so only rewrite it when that changes
    var shown = state.open.toFixed(2) + state.step + state.message;
    if (shown !== lastPanel) { lastPanel = shown; refresh(); }
    api.redraw();
    if (busy(now) && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; flowSounds(); api.redraw(); }
}

function startLoop() {
    if (running || !window.requestAnimationFrame) return;
    running = true;
    lastTick = clock();
    window.requestAnimationFrame(tick);
}

// ---------- The controls of the burette and the flask ----------

function setOpen(value) {
    var v = model.clamp(Math.round(value * 100) / 100, 0, 1);
    if (v > 0 && state.step !== 'titrate') {
        state.open = 0;
        if (state.message !== 'notReady') { state.message = 'notReady'; refresh(); }
        return;
    }
    state.open = v;
    if (v === 0) dripCarry = 0;
    refresh();
    startLoop();
}

function addDrop() {
    if (state.step !== 'titrate') { state.message = 'notReady'; refresh(); return; }
    state.added += LIM.drop;
    state.burette += LIM.drop;
    falling.push({ t0: clock() });
    startLoop();
}

function swirl() {
    if (flaskVolume() <= 0) return;
    swirlUntil = clock() + 1200;
    window.SKUU_LAB.water.sounds.flow('swirl', 0.25, 0.2);
    startLoop();
}

// The three drops of indicator, as they land
function indicatorSounds() {
    var f = animFrame();
    var landed = Math.min(3, Math.floor((f ? f.p : 1) / 0.3));
    while (anim && anim.dripped < landed) { anim.dripped++; window.SKUU_LAB.water.sounds.drip(); }
}

// Running liquid, matched to what is drawn: the burette's stream (not its drops), the pipette
// running out, the burette being filled, and the swirl.
function flowSounds() {
    var water = window.SKUU_LAB.water.sounds;
    var rate = flowRate();
    var stream = rate >= DROP_FLOW && state.step === 'titrate' ? Math.min(1, rate / MAX_FLOW) : 0;
    var f = animFrame();
    var filling = f && f.kind === 'fill' ? 0.6 : 0;
    var pipetting = f && f.running ? 0.35 : 0;
    var full = flaskVolume() / 100;
    water.flow('burette', running ? Math.max(stream, filling) : 0, f && f.kind === 'fill' ? 0.8 : full);
    water.flow('pipette', running ? pipetting : 0, full);
    water.flow('swirl', running && isSwirling(clock()) ? 0.2 : 0, full);
}
