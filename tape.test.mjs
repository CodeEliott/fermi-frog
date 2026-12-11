// The scale's notches: which tick mark sits under the middle, so dragging can click like a dial. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import './core.js';
import './tape.js';

const T = globalThis.FermiTape;
const NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9];

test('zoomed far out, the only marks are the powers of ten', () => {
  assert.deepEqual(T.notchAt(3.2, [1]), { n: 3, big: true });
  assert.deepEqual(T.notchAt(3.99, [1]), { n: 3, big: true });
  assert.deepEqual(T.notchAt(4, [1]), { n: 4, big: true });
});

test('closer in, every mark between two powers of ten counts', () => {
  // 1000 is a big mark, 2000 the next small one
  assert.deepEqual(T.notchAt(3, NINE), { n: 27, big: true });
  assert.deepEqual(T.notchAt(3 + Math.log10(2.5), NINE), { n: 28, big: false });
  assert.deepEqual(T.notchAt(3 + Math.log10(9.5), NINE), { n: 35, big: false });
  assert.deepEqual(T.notchAt(4, NINE), { n: 36, big: true });
});

test('fewer marks click than are drawn, so dragging is never too busy', () => {
  for (const zoom of [50, 300, 900]) {
    const clicks = T.clickStepsFor(zoom), drawn = T.stepsFor(zoom);
    assert.ok(clicks.every((m) => drawn.includes(m)), 'every click is on a mark you can see');
    assert.ok(clicks.length <= drawn.length);
  }
  assert.equal(T.clickStepsFor(300).length, 5);
  assert.equal(T.clickStepsFor(900).length, 9);
});

test('sliding back gives back the same notches', () => {
  const there = T.notchAt(5.31, NINE), back = T.notchAt(5.31, NINE);
  assert.deepEqual(there, back);
  assert.ok(T.notchAt(5.29, NINE).n <= there.n);
});
