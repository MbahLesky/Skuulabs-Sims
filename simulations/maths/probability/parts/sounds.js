// SOUNDS: when the bench makes a noise. The sounds themselves are shared, in the components
// (die: lift, knock, clatter; diceCup: rattle, lift; spinner: flick, ticks), so they are the
// same in every sim. This part only decides when.
// Part of the Probability sim (see parts/state.js).

function sfx() { return window.SKUU_LAB; }

// The die or the cup picked up
function soundPickUp(what) {
    if (what === 'cup') { sfx().diceCup.sounds.lift(); sfx().diceCup.sounds.rattle(0.15); }
    else sfx().die.sounds.lift();
}
// The cup shaken in the hand as it is carried: a rattle now and then, not on every move
var lastShake = 0;
function soundShake() {
    var now = clock();
    if (now - lastShake < 220) return;
    lastShake = now;
    sfx().diceCup.sounds.rattle(0.2);
}
// Let go away from the tray: put back down
function soundPutBack(what) {
    if (what === 'cup') sfx().diceCup.sounds.lift();
    else sfx().die.sounds.knock();
}
// Not now (still moving): a soft knock
function soundRefuse() { sfx().die.sounds.knock(); }
// One die thrown into the tray
function soundThrow(n) { sfx().die.sounds.clatter(n); }
// The cup: a last shake, then the ten dice land
function soundCup() {
    sfx().diceCup.sounds.rattle(0.3);
    setTimeout(function () { sfx().die.sounds.clatter(LIM.cupDice); }, reducedMotion() ? 0 : 260);
}
// The arrow flicked: it clicks round for as long as it turns
function soundSpin(seconds) {
    sfx().spinner.sounds.flick();
    sfx().spinner.sounds.ticks(seconds);
}
// The dice settle (a last soft knock); the arrow stops (a last click)
function soundSettle(kind) {
    if (kind === 'spin') sfx().spinner.sounds.flick();
    else sfx().die.sounds.knock();
}
// The class's results added: the sound of their dice, all together
function soundPool() { sfx().die.sounds.clatter(12); }
// The other experiment brought to the bench
function soundSwitch() { sfx().die.sounds.lift(); }
