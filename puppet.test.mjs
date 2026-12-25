// The living frog on the home screen: where it looks, how its eyes glide, when it naps and blinks. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import './puppet.js';

const F = globalThis.FermiPuppet;
const box = { left: 100, top: 200, width: 226, height: 226 }; // the frog as a phone draws it
const eyes = { x: box.left + box.width * F.EYES.x, y: box.top + box.height * F.EYES.y };

test('a pointer on the frog\'s eyes means looking straight ahead', () => {
  assert.deepEqual(F.look(eyes, box), { x: 0, y: 0 });
});

test('a pointer far away pulls the eyes to their edge, never past it', () => {
  for (const far of [-5000, 5000]) {
    const at = F.look({ x: far, y: far }, box);
    assert.ok(Math.abs(at.x) > 0.99 && Math.abs(at.x) <= 1 && Math.abs(at.y) > 0.99 && Math.abs(at.y) <= 1);
    assert.equal(Math.sign(at.x), Math.sign(far));
  }
});

test('the eyes turn quickly near the frog, then less and less', () => {
  const at = (d) => F.look({ x: eyes.x + d, y: eyes.y }, box).x;
  assert.ok(at(50) > 0.2 && at(100) > at(50) && at(400) > at(100));
  assert.ok(at(100) - at(50) > at(400) - at(350));
  assert.ok(F.look({ x: eyes.x, y: eyes.y + 40 }, box).y > 0);
});

test('a frog not drawn yet looks where it rests', () => {
  assert.deepEqual(F.look({ x: 10, y: 10 }, { left: 0, top: 0, width: 0, height: 0 }), F.REST);
});

test('at rest it looks down at its notepad, a little to the right', () => {
  assert.ok(F.REST.x > 0 && F.REST.y > 0 && F.REST.x <= 1 && F.REST.y <= 1);
});

test('the eyes glide towards the finger: no jump, no overshoot, and they arrive', () => {
  const from = { x: 0, y: 0 }, to = { x: 1, y: -1 };
  assert.deepEqual(F.follow(from, to, 0), from);
  const step = F.follow(from, to, 16);
  assert.ok(step.x > 0 && step.x < 0.3 && step.y < 0 && step.y > -0.3);
  let at = from;
  for (let i = 0; i < 60; i++) at = F.follow(at, to, 16);
  assert.ok(Math.abs(at.x - 1) < 0.01 && Math.abs(at.y + 1) < 0.01);
  assert.ok(F.follow({ x: 0.99, y: 0 }, { x: 1, y: 0 }, 5000).x <= 1);
});

test('a long pause in the page (a hidden tab) does not throw the eyes past the finger', () => {
  assert.deepEqual(F.follow({ x: -1, y: 1 }, { x: 0.4, y: 0.2 }, 60000), { x: 0.4, y: 0.2 });
});

test('looking moves the pupils inside their eyes and leans the frog', () => {
  const left = F.shifts({ x: -1, y: -1 }), right = F.shifts({ x: 1, y: 1 });
  assert.deepEqual(F.shifts({ x: 0, y: 0 }), { pupilLeft: { x: 0, y: 0 }, pupilRight: { x: 0, y: 0 }, lean: 0 });
  assert.deepEqual(right.pupilLeft, { x: 6, y: 5.8 });
  assert.deepEqual(right.pupilRight, { x: 4.4, y: 4.6 }); // the right eye is narrower
  assert.deepEqual(left.pupilLeft, { x: -6, y: -5.8 });
  assert.ok(right.lean > 0 && left.lean < 0 && right.lean < 0.05);
});

test('it naps after sixteen quiet seconds, not before', () => {
  assert.equal(F.napDue(1000, 1000 + 15999), false);
  assert.equal(F.napDue(1000, 1000 + 16000), true);
});

test('blinks come every few seconds, and sometimes twice', () => {
  assert.equal(F.nextBlink(() => 0).wait, 2800);
  assert.equal(F.nextBlink(() => 0.999999).wait < 6500, true);
  assert.equal(F.nextBlink(() => 0.1).twice, true);
  assert.equal(F.nextBlink(() => 0.9).twice, false);
});

test('every layer of the frog is in the game', () => {
  for (const name of [...F.LAYERS, 'still', 'fly-up', 'fly-down']) assert.ok(existsSync('img/puppet/' + name + '.webp'), name);
});
