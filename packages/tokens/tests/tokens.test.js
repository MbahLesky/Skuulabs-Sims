// Tests for the interface colours. Run from the project root with:
//   node packages/tokens/tests/tokens.test.js
// The sims' accent is the brand primary (Lab blue), and every pair of colours that carries
// text must stay readable (WCAG 4.5:1), so a later palette change can't make buttons unreadable.

const assert = require('assert');
const tokens = require('../tokens.js');
const ui = tokens.interface;

function luminance(hex) {
  const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function ratio(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok  ' + name); }

test('accent is the Lab blue brand primary', () => {
  assert.strictEqual(ui.accent.toUpperCase(), '#2B4A8B');
});

test('button text on the accent is readable', () => {
  assert.ok(ratio(ui.onAccent, ui.accent) >= 4.5, ratio(ui.onAccent, ui.accent).toFixed(2));
});

test('accent text is readable on the panel and the page', () => {
  assert.ok(ratio(ui.accent, ui.surface) >= 4.5);
  assert.ok(ratio(ui.accent, ui.background) >= 4.5);
});

test('right and wrong colours stay readable on the panel', () => {
  assert.ok(ratio(ui.good, ui.surface) >= 4.5);
  assert.ok(ratio(ui.bad, ui.surface) >= 4.5);
});

test('accent stays apart from right and wrong, so it never reads as a verdict', () => {
  assert.notStrictEqual(ui.accent, ui.good);
  assert.notStrictEqual(ui.accent, ui.bad);
});

console.log(passed + ' passed');
