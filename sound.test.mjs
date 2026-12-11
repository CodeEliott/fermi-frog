// The sounds' plain rules: the mute setting and the result tune. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import './sound.js';

const S = globalThis.FermiSound;

// a stand-in for the browser's localStorage
function memory(start = {}) {
  const data = { ...start };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
}

test('sound is on until the player mutes it', () => {
  assert.equal(S.readMuted(memory()), false);
});

test('the mute setting is kept next to the game\'s own store', () => {
  const box = memory();
  S.writeMuted(box, true);
  assert.equal(S.KEY, 'fermi-frog:v1-sound');
  assert.equal(box.data[S.KEY], 'off');
  assert.equal(S.readMuted(box), true);
  S.writeMuted(box, false);
  assert.equal(S.readMuted(box), false);
});

test('a strange saved value means sound on', () => {
  assert.equal(S.readMuted(memory({ 'fermi-frog:v1-sound': 'banana' })), false);
});

test('blocked storage never breaks the game', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(S.readMuted(blocked), false);
  assert.doesNotThrow(() => S.writeMuted(blocked, true));
  assert.equal(S.readMuted(null), false);
});

test('the result tune grows with the zone, and always climbs', () => {
  const lengths = [0, 1, 2, 3, 4, 5].map((zone) => S.endTune(zone).length);
  for (let i = 1; i < lengths.length; i++) assert.ok(lengths[i] > lengths[i - 1]);
  for (let zone = 0; zone <= 5; zone++) {
    const tune = S.endTune(zone);
    for (let i = 1; i < tune.length; i++) {
      assert.ok(tune[i].f > tune[i - 1].f, 'each note is higher');
      assert.ok(tune[i].at > tune[i - 1].at, 'each note comes later');
    }
  }
});

test('a narrower width ticks a little higher', () => {
  for (let i = 1; i < 5; i++) assert.ok(S.widthPitch(i) > S.widthPitch(i - 1));
  assert.ok(S.widthPitch(4) < 2 * S.widthPitch(0), 'never more than an octave apart: soft, not shrill');
});

test('the result tune stays short, even from the moon', () => {
  const last = S.endTune(5).at(-1);
  assert.ok(last.at + last.len <= 1.2);
  assert.deepEqual(S.endTune(99), S.endTune(5));
  assert.deepEqual(S.endTune(-1), S.endTune(0));
});
