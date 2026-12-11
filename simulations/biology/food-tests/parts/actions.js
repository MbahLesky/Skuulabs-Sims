// ACTIONS: everything the learner does at the bench. The pointer (parts/pointer.js) and the
// panel's buttons (parts/panel.js) both call these, so the mouse, a finger and the keyboard
// all do the same thing.
// Part of the Food tests sim (see parts/state.js).
//
// Nothing here stops a careless step: Benedict's not heated, or not for long enough, the
// ethanol not shaken, water before ethanol, two samples or two reagents in one tube. They all
// work, and change what the tube shows, as in a real lab. The review explains them after.

function clock() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
}

var messageAt = 0;          // when the message was said: the bench shows it for a while
var MESSAGE_TIME = 6000;

// A message: a key, with values for its {holes}
function say(key, values) {
    state.message = key ? { key: key, values: values || {} } : null;
    messageAt = clock();
    refresh();
    if (key && api) setTimeout(api.redraw, MESSAGE_TIME + 50);
}

function messageText(t) {
    var m = state.message;
    return m ? fill(t(m.key), m.values) : '';
}

var waste = 0;              // cm3 in the waste beaker, for the drawing

// ---------- The droppers ----------

// Hold a dropper over a tube in the rack
function holdOver(id, i) {
    if (state.tubes[i].at !== 'rack') { say('inBathNo'); return false; }
    state.dropper = { id: id, tube: i };
    state.selected = i;
    refresh();
    api.redraw();
    return true;
}

function dropperBack() {
    state.dropper = null;
    api.redraw();
}

var squeezeUntil = 0;   // the dropper's teat looks pressed until then

// One squeeze of a dropper into a tube
function squeeze(id, i) {
    var tb = state.tubes[i];
    if (tb.at !== 'rack') { say('inBathNo'); return; }
    var next = model.add(tb.t, id, LIM.squeeze[id]);
    if (!next) { say('tubeFull'); return; }
    tb.t = next;
    squeezeUntil = clock() + 250;
    window.SKUU_LAB.water.sounds.drip();
    autoActivate(i, id);
    say(null);
    if (api) startLoop();
    api.redraw();
}

// A test reagent added to a tube with one food in it: that is the test being done now
function autoActivate(i, id) {
    var test = model.TEST_OF[id];
    var s = model.samplesIn(state.tubes[i].t);
    if (!test || s.length !== 1 || isRecorded(s[0], test)) return;
    if (state.active && state.active.sample === s[0] && state.active.test === test) return;
    state.active = { sample: s[0], test: test };
    state.pickSample = s[0];
    state.pending = { obs: null, concl: null };
}

// ---------- The tubes ----------

function shakeTube(i) {
    var tb = state.tubes[i];
    if (model.isEmpty(tb.t)) { say('nothingToShake'); return; }
    tb.t = model.shake(tb.t);
    tb.shakeAt = clock();
    state.selected = i;
    window.SKUU_LAB.water.sounds.splash(0.15);
    say('shaken', { n: i + 1 });
    startLoop();
}

function toBath(i) {
    var tb = state.tubes[i];
    if (tb.at === 'bath') return;
    if (model.isEmpty(tb.t)) { say('emptyNoBath'); return; }
    var slot = freeBathSlot();
    if (slot < 0) { say('bathFull'); return; }
    if (state.dropper && state.dropper.tube === i) state.dropper = null;
    tb.at = 'bath';
    tb.bathSlot = slot;
    state.selected = i;
    window.SKUU_LAB.water.sounds.splash(0.2);
    say('intoBath', { n: i + 1 });
    startLoop();
}

function toRack(i) {
    var tb = state.tubes[i];
    if (tb.at === 'rack') return;
    tb.at = 'rack';
    tb.bathSlot = null;
    say('outOfBath', { n: i + 1 });
    api.redraw();
}

// Empty a tube into the waste beaker and wash it: it goes back to its hole, clean
function washTube(i) {
    var tb = state.tubes[i];
    waste = Math.min(80, waste + model.total(tb.t));
    if (state.dropper && state.dropper.tube === i) state.dropper = null;
    state.tubes[i] = freshTube();
    window.SKUU_LAB.water.sounds.drain();
    say('washed', { n: i + 1 });
    api.redraw();
}

// ---------- The step card's choices ----------

function chooseTest(sample, test) {
    if (isRecorded(sample, test)) return;
    state.active = { sample: sample, test: test };
    state.pickSample = sample;
    state.pending = { obs: null, concl: null };
    say(null);
}

function pickSample(sample) {
    state.pickSample = sample;
    refresh();
}

function leaveTest() {
    state.active = null;
    state.pending = { obs: null, concl: null };
    refresh();
}

function setPending(what, value) {
    state.pending[what] = value;
    refresh();
}

// Write the card's observation and conclusion into the table. What the tube really showed
// and the mistakes are kept with them, for the check and the review.
function recordActive() {
    var a = state.active;
    if (!a) return;
    if (!state.pending.obs || !state.pending.concl) return;
    var i = tubeFor(a.sample, a.test);
    if (i < 0) { say('noTube'); return; }
    state.records[recKey(a.sample, a.test)] = {
        obs: state.pending.obs, concl: state.pending.concl,
        seen: seen(i).key, mistakes: model.mistakes(a.test, a.sample, state.tubes[i].t, foods), tube: i
    };
    delete checks[recKey(a.sample, a.test)];
    state.checked = false;
    state.active = null;
    state.pending = { obs: null, concl: null };
    // The next food to offer: the one with tests left
    var left = model.SAMPLES.filter(function (s) { return model.TESTS.some(function (k) { return !isRecorded(s, k); }); });
    if (left.length) state.pickSample = left.indexOf(state.pickSample) >= 0 ? state.pickSample : left[0];
    say('recorded');
}

// Optional, after the review: clear a row and do that test again
function repeatTest(sample, test) {
    delete state.records[recKey(sample, test)];
    delete checks[recKey(sample, test)];
    chooseTest(sample, test);
}
