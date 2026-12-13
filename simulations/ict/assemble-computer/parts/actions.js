// ACTIONS: everything the learner does at the bench. The pointer (parts/pointer.js) and the
// panel's buttons (parts/panel.js) both call these, so the mouse, a finger and the keyboard
// all do the same thing.
// Part of the Assemble a computer sim (see parts/state.js).
//
// Nothing here stops a careless step that a real build allows: parts fitted without the
// wrist strap, the cooler with no paste, a part changed with the power on. They all work, and
// the review explains them after. Only what cannot work is refused, with the reason.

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

function changed() {
    refresh();
    if (api) api.redraw();
}

// The build changed: a new test is needed to know if it works now
function buildChanged() {
    state.changedSinceTest = true;
}

// A part changed while the computer runs: it switches off (and the review says why not to)
function changedWhileOn(part) {
    if (!state.build.on) return false;
    state.log.whileOn.push(part);
    switchOff();
    return true;
}

// ---------- Fitting and taking out ----------

// Put a part from the mat into an area of the case. Returns true if it went in.
function fitPart(part, area) {
    var b = state.build;
    if (part === 'strap') { wearStrap(true); return true; }
    var no = model.fitRefusal(b, part, area);
    if (no) {
        say(no === 'wrongSlot' ? 'wrong_' + part : no);
        soundRefuse(part);
        changed();
        return false;
    }
    if (!b.strap && part !== 'paste') state.log.noStrap.push(part);
    if (part === 'cooler' && !b.paste) state.log.dryCooler = true;
    var wasOn = changedWhileOn(part);
    state.build = model.fit(state.build, part);
    state.build.on = false;
    buildChanged();
    soundFit(part);
    say(wasOn ? 'cutOff' : null);
    dropAnim = { until: clock() + 220 };
    startLoop();
    changed();
    return true;
}

// Take a fitted part out, back to the mat (the plug: unplugged). Returns true if it came out.
function removePart(part) {
    var b = state.build;
    if (!model.fitted(b, part) || part === 'paste') return false;
    var no = model.removeRefusal(b, part);
    if (no) { say(no); soundRefuse(part); changed(); return false; }
    var wasOn = changedWhileOn(part);
    state.build = model.remove(state.build, part);
    state.build.on = false;
    buildChanged();
    soundRemove(part);
    say(wasOn ? 'cutOff' : null);
    changed();
    return true;
}

// A loose part turned in the hand: the processor a quarter turn, a RAM stick end to end
function turnCpu() {
    if (state.build.cpu) { say('cpuTurnIn'); return; }
    state.build.turn = (state.build.turn + 1) % 4;
    soundTurn();
    say(state.build.turn === 0 ? 'cpuLinedUp' : null);
    changed();
}
function flipRam() {
    if (!onMat('ram')) return;
    state.build.ramFlipped = !state.build.ramFlipped;
    soundTurn();
    changed();
}

// The wrist strap on (and clipped to the case's metal) or off
function wearStrap(on) {
    if (state.build.strap === on) return;
    state.build.strap = on;
    soundStrap();
    say(on ? 'strapOn' : 'strapOff');
    changed();
}

// ---------- The power button ----------

function switchOff() {
    state.build.on = false;
    state.run = null;
    soundFan(0);
}

// Press the power button: off, it starts the computer (a test); on, it switches it off
function pressPower() {
    soundButton();
    if (state.build.on) {
        switchOff();
        say('switchedOff');
        changed();
        return;
    }
    var r = model.powerTest(state.build);
    state.tests.push(r.result);
    state.changedSinceTest = false;
    if (r.fans) {
        state.build.on = true;
        state.run = { result: r.result, start: clock() };
        soundStart(r);
        startLoop();
    }
    // A computer that switches itself off tells its story when it does (parts/flow.js)
    say(r.stays ? 'result_' + r.result : 'starting', { gb: memoryGb() });
    changed();
}

// ---------- The card's declarations ----------

// "Answer the questions": the build is done (working or not); the questions come next
function toQuestions() {
    if (!model.complete(state.build) || !state.tests.length) return;
    state.phase = allAnswered() ? 'done' : 'questions';
    changed();
}

// An answer to one of the questions. All answered: the review shows.
function answer(question, choice) {
    state.answers[question] = choice;
    if (allAnswered()) state.phase = 'done';
    changed();
}

// "Change my answers": back to the first question
function changeAnswers() {
    model.QUESTIONS.forEach(function (q) { state.answers[q] = null; });
    state.phase = 'questions';
    changed();
}

// "Back to the build" (from the review): change the build, switch on again; answers are kept
function backToBuild() {
    state.phase = 'build';
    changed();
}
