/*
 * ASSEMBLE A COMPUTER MODEL: the ICT of the sim, with no drawing and no page in it.
 *
 * ICT (GCE O Level / secondary computer studies): the main parts of a computer and what each
 * one does. The learner fits a processor (CPU), its cooler, memory (RAM), a solid-state drive
 * (SSD) and a power supply (PSU) to a motherboard, connects the power cable, and switches on.
 * What happens at switch-on depends on what is fitted, as on a real computer:
 *   no power supply, or its cable not connected  nothing at all happens
 *   no processor                                 the fans spin, but no picture: nothing runs
 *   no cooler                                    it starts, then switches itself off: too hot
 *   no memory                                    fans, long beeps, no picture
 *   no thermal paste under the cooler           it starts, gets very hot and switches off
 *   no storage                                   it starts, but "No boot device"
 *   everything                                   the operating system loads
 *
 * Only what cannot be done is refused, with the reason: a part in a slot that is not its own,
 * the processor turned the wrong way, a RAM stick the wrong way round, the cooler with no
 * processor under it. What a real build allows but should not be done is let happen, and
 * explained after (never during): parts fitted without the antistatic wrist strap, the
 * cooler fitted with no thermal paste, parts changed while the computer is switched on.
 *
 * In the browser this adds window.SKUU_MODEL; in Node (for the tests) it is require()d.
 */
(function (root) {
    // The parts, in the order the procedure fits them. 'plug' is the power supply's cable.
    var ORDER = ['cpu', 'cooler', 'ram', 'ssd', 'psu', 'plug'];
    // Where each thing goes: an area of the case
    var SLOT = { cpu: 'socket', paste: 'socket', cooler: 'socket', ram: 'ram', ssd: 'm2', psu: 'psu', plug: 'power' };
    var AREAS = ['power', 'ram', 'socket', 'm2', 'psu'];

    var LIMITS = {
        cpuStartTurn: 2,      // the processor lies on the mat turned half round
        ramStartFlipped: true,
        ramSlots: 2,
        tempOk: 38,           // °C: the processor at the desktop, cooled properly
        tempNoPaste: 96,      // °C: with no paste, before it switches itself off
        tempNoBoot: 41,
        tempNoCooler: 105,
        beepsNoRam: 3
    };

    // The questions: what each part does. Each offers three jobs; one is the part's own.
    var QUESTIONS = ['cpu', 'ram', 'ssd', 'psu', 'cooler'];
    var JOB = { cpu: 'process', ram: 'working', ssd: 'store', psu: 'power', cooler: 'cool' };
    var ANSWERS = {
        cpu: ['working', 'process', 'connect'],
        ram: ['store', 'working', 'process'],
        ssd: ['working', 'power', 'store'],
        psu: ['power', 'connect', 'cool'],
        cooler: ['store', 'cool', 'power']
    };

    function freshBuild() {
        return { strap: false, cpu: false, turn: LIMITS.cpuStartTurn, paste: 0, cooler: false,
            ram: [false, false], ramFlipped: LIMITS.ramStartFlipped, ssd: false, psu: false, plug: false, on: false };
    }

    function ramCount(b) { return b.ram.filter(Boolean).length; }

    // Is this thing fitted? ('ram': at least one stick)
    function fitted(b, part) {
        if (part === 'ram') return ramCount(b) > 0;
        if (part === 'paste') return b.paste > 0;
        return !!b[part];
    }

    // Why part cannot go in area, as a reason key, or null if it can
    function fitRefusal(b, part, area) {
        if (SLOT[part] !== area) return 'wrongSlot';
        if (part === 'cpu') {
            if (b.cpu) return 'cpuIn';
            if (b.turn % 4 !== 0) return 'cpuTurn';
        }
        if (part === 'paste') {
            if (!b.cpu) return 'pasteNoCpu';
            if (b.cooler) return 'pasteCooler';
            if (b.paste === 1) return 'pasteAgain';
        }
        if (part === 'cooler') {
            if (!b.cpu) return 'coolerNoCpu';
            if (b.cooler) return 'coolerIn';
        }
        if (part === 'ram') {
            if (ramCount(b) >= LIMITS.ramSlots) return 'ramFull';
            if (b.ramFlipped) return 'ramNotch';
        }
        if (part === 'ssd' && b.ssd) return 'ssdIn';
        if (part === 'psu' && b.psu) return 'psuIn';
        if (part === 'plug') {
            if (!b.psu) return 'plugNoPsu';
            if (b.plug) return 'plugIn';
        }
        return null;
    }

    // Why a fitted part cannot be taken out now, or null if it can
    function removeRefusal(b, part) {
        if (part === 'cpu' && b.cooler) return 'cpuUnderCooler';
        if (part === 'psu' && b.plug) return 'psuPlugged';
        return null;
    }

    // Fit part (already checked): returns the new build
    function fit(b, part) {
        var n = copy(b);
        if (part === 'ram') n.ram[n.ram[0] ? 1 : 0] = true;
        else if (part === 'paste') n.paste = 1;
        else n[part] = true;
        return n;
    }

    // Take a part out. A cooler leaves its paste spread on the processor; a processor taken
    // out takes its paste with it (wiped off); slot k for RAM (the last one filled if none given)
    function remove(b, part, k) {
        var n = copy(b);
        if (part === 'ram') {
            if (k === undefined || !n.ram[k]) k = n.ram[1] ? 1 : 0;
            n.ram[k] = false;
        } else if (part === 'cooler') {
            n.cooler = false;
            if (n.paste) n.paste = 2;
        } else if (part === 'cpu') {
            n.cpu = false;
            n.paste = 0;
        } else n[part] = false;
        return n;
    }

    // What happens when the power button is pressed
    function powerTest(b) {
        if (!b.psu) return { result: 'noPsu', fans: false, picture: false, beeps: 0, temp: null, stays: true };
        if (!b.plug) return { result: 'noPlug', fans: false, picture: false, beeps: 0, temp: null, stays: true };
        if (!b.cpu) return { result: 'noCpu', fans: true, picture: false, beeps: 0, temp: null, stays: true };
        if (!b.cooler) return { result: 'noCooler', fans: true, picture: true, beeps: 0, temp: LIMITS.tempNoCooler, stays: false };
        if (ramCount(b) === 0) return { result: 'noRam', fans: true, picture: false, beeps: LIMITS.beepsNoRam, temp: null, stays: true };
        if (!b.paste) return { result: 'noPaste', fans: true, picture: true, beeps: 1, temp: LIMITS.tempNoPaste, stays: false };
        if (!b.ssd) return { result: 'noBoot', fans: true, picture: true, beeps: 1, temp: LIMITS.tempNoBoot, stays: true };
        return { result: 'ok', fans: true, picture: true, beeps: 1, temp: LIMITS.tempOk, stays: true };
    }

    // The next part the procedure fits, or null when everything is in
    function nextPart(b) {
        for (var i = 0; i < ORDER.length; i++) if (!fitted(b, ORDER[i])) return ORDER[i];
        return null;
    }
    function complete(b) { return nextPart(b) === null; }

    // The technique notes for the review, from what the learner did:
    //   log: { noStrap: [parts fitted without the strap], whileOn: [parts changed while on],
    //          dryCooler: the cooler was ever fitted with no paste }, tests: [results], b: the build
    // now, changed: the build changed after the last test. Each note is { key, parts?, fixed? }
    function review(log, tests, b, changed) {
        var out = [];
        if (log.noStrap.length) out.push({ key: 'strap', parts: unique(log.noStrap) });
        if (log.dryCooler) out.push({ key: 'paste', fixed: !!b.paste && b.cooler });
        if (log.whileOn.length) out.push({ key: 'whileOn', parts: unique(log.whileOn) });
        if (!tests.length) out.push({ key: 'untested' });
        else {
            var now = powerTest(b).result, last = tests[tests.length - 1];
            if (now !== 'ok') out.push({ key: 'notWorking', result: now });
            else if (last !== 'ok' || changed) out.push({ key: 'notRetested' });
        }
        return out;
    }

    function answerRight(part, answer) { return answer === JOB[part]; }

    function normaliseParams(params) {
        params = params || {};
        var warnings = [];
        var locked = params.locked === '1' || params.locked === 'true' || params.locked === true;
        Object.keys(params).forEach(function (k) {
            if (['locked', 'lang', 'panel'].indexOf(k) < 0) warnings.push('unknown parameter "' + k + '" ignored');
        });
        return { locked: locked, warnings: warnings };
    }

    function unique(list) { return list.filter(function (v, i) { return list.indexOf(v) === i; }); }
    function copy(o) { return JSON.parse(JSON.stringify(o)); }

    var model = {
        ORDER: ORDER, SLOT: SLOT, AREAS: AREAS, LIMITS: LIMITS, QUESTIONS: QUESTIONS, JOB: JOB, ANSWERS: ANSWERS,
        freshBuild: freshBuild, ramCount: ramCount, fitted: fitted, fitRefusal: fitRefusal, removeRefusal: removeRefusal,
        fit: fit, remove: remove, powerTest: powerTest, nextPart: nextPart, complete: complete, review: review,
        answerRight: answerRight, normaliseParams: normaliseParams
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = model;
    else root.SKUU_MODEL = model;
})(typeof window !== "undefined" ? window : this);
