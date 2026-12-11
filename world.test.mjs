// The world's pictures: every scene has a wide picture for a computer's screen. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import './world.js';

const World = globalThis.FermiWorld;

test('every scene has a wide picture, and the file is there', () => {
  assert.deepEqual(Object.keys(World.WIDE).sort(), ['canopy', 'clouds', 'moon', 'pond', 'reeds', 'trunk']);
  for (const name of Object.keys(World.WIDE)) {
    assert.ok(existsSync('img/world/' + name + '-wide.webp'), name + '-wide.webp is missing');
  }
});

test('every zone stands on a perch whose picture is there (the moon on its ground)', () => {
  for (let score = 0; score < 600; score += 100) {
    const kind = World.perchFor(score);
    if (score >= 500) assert.equal(kind, null);
    else assert.ok(existsSync('img/perch/' + kind + '.webp'), kind + '.webp is missing');
  }
  assert.equal(World.perchFor(150), 'reed'); // a clump of reeds from the bottom, no more a leaf on a thin stem
});

test('only the trunk and the canopy have a trunk, nearer the edge in the wide pictures', () => {
  assert.equal(World.trunkEdge(0, false), null);
  assert.equal(World.trunkEdge(1, true), null);
  for (const zone of [2, 3]) assert.ok(World.trunkEdge(zone, true) < World.trunkEdge(zone, false));
});

test('the branch grows out of the trunk and passes under the frog', () => {
  const at = { x: 500, y: 400, frog: 200, trunk: 100 };
  const b = World.branchBox(at);
  assert.equal(b.left, at.trunk);                        // it starts at the trunk's edge
  assert.ok(b.left + b.width > at.x + at.frog / 4);       // and goes on past the frog
  assert.ok(b.top < at.y && b.top + b.height > at.y);     // the frog's feet are on it
  assert.ok(b.tip < b.width);
  // a frog right next to the trunk: the branch still has room for its leafy end
  const close = World.branchBox({ ...at, trunk: 495 });
  assert.ok(close.left <= 495 && close.width >= close.tip - 1e-6);
});

test('the reeds reach from under the frog down to the bottom of the scene', () => {
  const at = { x: 200, y: 300, frog: 150, bottom: 400 };
  const r = World.reedBox(at);
  assert.ok(r.left < at.x && r.left + r.width > at.x);
  assert.ok(r.top < at.y);
  assert.ok(r.top + r.height >= at.bottom - 0.5);
  // a deep scene: the clump grows to reach the bottom
  const deep = World.reedBox({ ...at, bottom: 900 });
  assert.ok(deep.top + deep.height >= 899.5 && deep.width > r.width);
});
