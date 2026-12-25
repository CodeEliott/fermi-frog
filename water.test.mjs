// The home screen's water: which ring makes room for a new one, and where a touch falls in the picture. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import './water.js';

const W = globalThis.FermiWater;

test('a new ring takes a free place, then the oldest one', () => {
  assert.equal(W.slot([null, null]), 0);
  assert.equal(W.slot([{ born: 5 }, null]), 1);
  assert.equal(W.slot([{ born: 9 }, { born: 3 }, { born: 7 }]), 1);
});

test('a touch is found in the picture even when the picture is larger than the window', () => {
  const box = { left: -100, top: -50, w: 1000, h: 500 };
  assert.deepEqual(W.share({ x: 400, y: 200 }, box), { x: 0.5, y: 0.5 });
  assert.deepEqual(W.share({ x: -100, y: -50 }, box), { x: 0, y: 0 });
});
