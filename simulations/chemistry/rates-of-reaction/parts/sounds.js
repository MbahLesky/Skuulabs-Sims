// SOUNDS: when the bench makes a noise. The sounds themselves are shared, so they are the
// same in every sim: water (pour, splash, drain), glass (put down, touch), the water bath
// (simmer, bubbles, knob) and the stopwatch (click). This part only decides when.
// Part of the Rates of reaction sim (see parts/state.js).

var bathLevelHeard = 0;

function sfx() { return window.SKUU_LAB; }

// Once a frame while the bench moves: a bottle pouring, bubbles in the hot bath
function soundTick(dt) {
    var p = carry && carry.pouring;
    var cap = p === 'A' ? LIM.cylA : LIM.cylB;
    sfx().water.sounds.flow('bottle', p ? (p === 'A' ? 0.7 : 0.4) : 0, p ? state.cyl[p] / cap : 0);
    sfx().waterBath.sounds.bubbles(dt, bathLevel());
}

// How hot the bath is, 0 (off) to 1 (60 °C)
function bathLevel() {
    return state.bath ? Math.max(0, (state.bath - LIM.room) / (LIM.baths[LIM.baths.length - 1] - LIM.room)) : 0;
}

// The bath's setting changed: its knob clicks, and the simmer follows
function soundBath() {
    sfx().waterBath.sounds.knob();
    var level = bathLevel();
    if (level !== bathLevelHeard) sfx().waterBath.sounds.simmer(level);
    bathLevelHeard = level;
}

// A short run of liquid, e.g. a cylinder tipped out or a press of a pour button
function soundPour(name, amount, fullness, ms) {
    var water = sfx().water.sounds;
    water.flow(name, amount, fullness);
    setTimeout(function () { water.flow(name, 0); }, ms);
}

// A cylinder tipped into the flask (glass on glass, then the pour) or away into the waste
function soundTip(id, target) {
    var size = id === 'A' ? 0.6 : 0.2;
    if (target === 'flask') {
        sfx().glass.sounds.touch(size);
        var f = state.flask;
        soundPour('tip', id === 'A' ? 0.8 : 0.5, (f.fa1 + f.fa2) / 125, 450);
    } else sfx().water.sounds.splash(size * 0.6);
}

// The flask put somewhere: on the paper (soft), into the bath's water, or back on the bench
function soundFlaskTo(to) {
    if (to === 'bath') sfx().water.sounds.splash(0.15);
    sfx().glass.sounds.setDown(0.8, to === 'cross');
}

// Something let go of with nowhere to drop it goes home: put down on the shelf or bench
function soundPutBack(item) {
    sfx().glass.sounds.setDown(item === 'flask' ? 0.8 : item === 'A' || item === 'fa1' || item === 'fa2' ? 0.6 : 0.3);
}

// Silence the sounds that keep going (a new start)
function soundStop() {
    sfx().water.sounds.flow('bottle', 0);
    sfx().waterBath.sounds.simmer(0);
    bathLevelHeard = 0;
}
