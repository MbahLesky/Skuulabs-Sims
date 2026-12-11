// FLOW: everything that moves by itself. Pouring into the burette, the funnel dripping, the
// burette running (into the waste beaker or the flask), the drops, mixing and swirling, and
// the sounds that go with them.
// Part of the Titration sim (see parts/state.js).
//
// One loop runs once per screen frame while anything moves, and stops when all is still.

var running = false;
var lastTick = 0;
var swirlUntil = 0;       // the flask swirls until this time
var swirlPower = 0.5;     // how hard: faster circles mix faster
var falling = [];         // drops on their way down: { t0 }
var DROP_TIME = 280;      // ms for a drop to fall from the jet to the liquid
var dripCarry = 0;        // liquid run out since the last drawn drop, cm3
var lastPanel = '';       // what the panel last showed, so it is not rewritten every frame

function flowRate() { return MAX_FLOW * state.open * state.open; }
function isSwirling(now) { return now < swirlUntil; }

// Run dt seconds. Separate from the loop, so the tests can call it directly.
function flowStep(dt, now) {
    if (anim) animStep();

    // Pouring FA 1 through the funnel
    if (pouring) pourStep(POUR_RATE * dt);

    // The funnel drips into the burette: the level rises, the reading goes DOWN
    if (state.funnelOn && state.funnelLiquid > 0 && !pouring) {
        var left = model.funnelLeft(state.funnelLiquid, dt);
        var drained = state.funnelLiquid - left;
        state.funnelLiquid = left < 0.002 ? 0 : left;
        if (state.burette !== null) state.burette = Math.max(TOP_READING, state.burette - drained);
        if (state.burette !== null && state.burette <= FILLED_READING) state.filled = true;   // near the top: the fill step is done
        if (state.phase === 'titrate' && drained > 0) state.funnelDripped = true;
    }

    // The burette tap: the jet fills first, then liquid comes out
    var rate = flowRate();
    if (rate > 0 && buretteHasLiquid()) {
        var v = Math.min(rate * dt, EMPTY_READING - state.burette);
        state.burette += v;
        var j = model.throughJet(v, state.jetAir);
        state.jetAir = j.air;
        if (state.flaskAt === 'tile') state.added += j.out;
        else state.waste += j.out;
        if (rate < DROP_FLOW && j.out > 0) {
            dripCarry += j.out;
            while (dripCarry >= LIM.drop) { dripCarry -= LIM.drop; falling.push({ t0: now }); }
        }
        if (!buretteHasLiquid()) {
            setOpen(0);
            state.jetAir = TECH.jetAir;
            say('empty');
        }
    }

    // The acid mixes in: fast while swirling, slowly when the flask is left alone
    var tau = isSwirling(now) ? 0.6 / (0.5 + swirlPower) : 2.5;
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
    return !!anim || pouring || flowRate() > 0 || falling.length > 0 || isSwirling(now) ||
        state.added - state.mixed > 1e-4 || (state.funnelOn && state.funnelLiquid > 0) || now < squeezeUntil;
}

function tick() {
    var now = clock();
    var dt = Math.min(0.1, (now - lastTick) / 1000);   // never a big jump (after the tab was hidden)
    lastTick = now;
    flowStep(dt, now);
    flowSounds();
    // The panel shows the tap and the steps, not the readings: only rewrite it when they change
    var shown = state.open.toFixed(2) + state.phase + state.message + (anim ? 'a' : '') + state.pipette.at + (state.jetAir > 0);
    if (shown !== lastPanel) { lastPanel = shown; refresh(); }
    api.redraw();
    if (busy(now) && window.requestAnimationFrame) window.requestAnimationFrame(tick);
    else { running = false; flowSounds(); refresh(); api.redraw(); }
}

function startLoop() {
    if (running || !window.requestAnimationFrame) return;
    running = true;
    lastTick = clock();
    window.requestAnimationFrame(tick);
}

// ---------- The burette tap and the flask ----------

function setOpen(value) {
    var v = model.clamp(Math.round(value * 100) / 100, 0, 1);
    if (v > 0 && !buretteHasLiquid()) {
        state.open = 0;
        if (state.message !== 'fillFirst') say('fillFirst');
        return;
    }
    if (v > 0) state.filled = true;   // opening the tap means the learner has finished filling
    state.open = v;
    if (v === 0) dripCarry = 0;
    refresh();
    startLoop();
}

function addDrop() {
    if (state.phase !== 'titrate' || !buretteHasLiquid()) { say('notNow'); return; }
    state.burette += LIM.drop;
    var j = model.throughJet(LIM.drop, state.jetAir);
    state.jetAir = j.air;
    state.added += j.out;
    if (j.out > 0) falling.push({ t0: clock() });
    refresh();
    startLoop();
}

// power: 0 (gentle) to 1 (fast circles)
function swirl(power) {
    if (flaskVolume() <= 0) return;
    swirlPower = power === undefined ? 0.5 : model.clamp(power, 0, 1);
    swirlUntil = Math.max(swirlUntil, clock() + 900);
    startLoop();
}

// ---------- Sounds ----------
// Running liquid, matched to what is drawn: the burette's stream (not its drops), pouring into
// the funnel, the pipette running out, and the swirl.
function flowSounds() {
    var water = window.SKUU_LAB.water.sounds;
    var rate = flowRate();
    var stream = running && rate >= DROP_FLOW && state.jetAir <= 0 ? Math.min(1, rate / MAX_FLOW) : 0;
    var full = flaskVolume() / 100;
    water.flow('burette', stream, state.flaskAt === 'tile' ? full : 0.3);
    water.flow('pour', running && pouring ? 0.6 : 0, state.burette === null ? 0 : 1 - state.burette / EMPTY_READING);
    water.flow('pipette', running && anim ? 0.35 : 0, full);
    water.flow('swirl', running && isSwirling(clock()) ? 0.15 + 0.2 * swirlPower : 0, full);
}
