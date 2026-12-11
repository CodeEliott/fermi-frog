// The Estimathon mode: a training round of harder questions, in the style of Jane Street's Estimathon.
import test from 'node:test';
import assert from 'node:assert/strict';
import './core.js';
import './questions.js';
import './estimathon.js';
import './estimathon-fr.js';
import './profile.js';
import './i18n.js';

const C = globalThis.FermiCore;
const DAILY = globalThis.FERMI_QUESTIONS;
const BANK = globalThis.FERMI_ESTIMATHON;
const FR = globalThis.FERMI_ESTIMATHON_TEXT.fr;
const ROUNDS = 21; // three weeks of one round a day without a repeat

test('an Estimathon question gets 90 seconds, a daily one still 60', () => {
  assert.equal(C.ESTIMATHON_TIME, 90);
  assert.equal(C.secondsLeft(1000, 1000, C.ESTIMATHON_TIME), 90);
  assert.equal(C.secondsLeft(1000, 1000 + 60000, C.ESTIMATHON_TIME), 30, 'still 30 seconds when a daily fly would have escaped');
  assert.equal(C.secondsLeft(1000, 1000 + 90000, C.ESTIMATHON_TIME), 0);
  assert.equal(C.secondsLeft(5000, 1000, C.ESTIMATHON_TIME), 90, 'a clock set back never gives more');
  assert.equal(C.secondsLeft(1000, 1000), 60, 'without a limit, the daily minute');
});

test('a round is one or two medium questions, then hard ones: five in all', () => {
  const mediums = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const { qs } = C.estimathonDeal(BANK, [], seed);
    const levels = qs.map((q) => q.level);
    assert.equal(qs.length, 5);
    const m = levels.filter((l) => l === 2).length;
    assert.ok(m === 1 || m === 2, 'seed ' + seed + ': ' + levels);
    assert.deepEqual(levels, [...levels].sort(), 'medium first');
    assert.equal(new Set(qs.map((q) => q.id)).size, 5, 'five different questions');
    mediums.add(m);
  }
  assert.deepEqual([...mediums].sort(), [1, 2], 'some rounds have one medium question, some two');
});

test(`${ROUNDS} rounds in a row never repeat a question`, () => {
  let seen = [];
  const played = new Set();
  for (let n = 0; n < ROUNDS; n++) {
    const dealt = C.estimathonDeal(BANK, seen, 100 + n);
    for (const q of dealt.qs) {
      assert.ok(!played.has(q.id), q.id + ' repeats in round ' + (n + 1));
      played.add(q.id);
    }
    seen = dealt.seen;
  }
});

test('once a level is used up it starts over, and a round is still five questions', () => {
  let seen = [];
  for (let n = 0; n < 80; n++) {
    const dealt = C.estimathonDeal(BANK, seen, 9 + n);
    assert.equal(dealt.qs.length, 5);
    assert.equal(new Set(dealt.qs.map((q) => q.id)).size, 5);
    seen = dealt.seen;
  }
});

test('every Estimathon question is complete, and none is a daily question', () => {
  const daily = new Set(DAILY.map((q) => q.id));
  const ids = new Set();
  for (const q of BANK) {
    assert.ok(/^est-[a-z0-9-]+$/.test(q.id), q.id + ' starts with est-');
    assert.ok(!ids.has(q.id), 'duplicate id ' + q.id);
    assert.ok(!daily.has(q.id), q.id + ' is also a daily question');
    ids.add(q.id);
    assert.ok([2, 3].includes(q.level), q.id + ' is medium (2) or hard (3)');
    for (const field of ['short', 'q', 'text', 'how', 'source']) {
      assert.ok(typeof q[field] === 'string' && q[field].trim().length > 0, q.id + ' needs ' + field);
      assert.ok(!q[field].includes("'"), q.id + ' ' + field + ' uses the curly apostrophe ’');
    }
    assert.ok(q.q.trim().endsWith('?'), q.id + ' is a question');
    assert.ok(typeof q.answer === 'number' && q.answer >= 1 && q.answer <= 1e15, q.id + ' fits on the scale');
  }
  const count = (level) => BANK.filter((q) => q.level === level).length;
  assert.ok(count(2) >= Math.ceil(ROUNDS * 1.5), `${count(2)} medium questions: not enough for ${ROUNDS} rounds`);
  assert.ok(count(3) >= Math.ceil(ROUNDS * 3.5), `${count(3)} hard questions: not enough for ${ROUNDS} rounds`);
});

test('every Estimathon question is written in French too', () => {
  assert.deepEqual(Object.keys(FR).sort(), BANK.map((q) => q.id).sort(), 'the same questions as English, no more, no less');
  for (const q of BANK) {
    for (const field of ['short', 'q', 'text', 'how', 'source']) {
      const text = FR[q.id][field];
      assert.ok(typeof text === 'string' && text.trim().length > 0, 'fr ' + q.id + ' ' + field);
      assert.ok(!text.includes("'"), 'fr ' + q.id + ' ' + field + ' uses the curly apostrophe ’');
      if (/\d/.test(q[field])) assert.ok(/\d/.test(text), 'fr ' + q.id + ' ' + field + ' keeps its numbers');
    }
    assert.ok(FR[q.id].q.trim().endsWith('?'), 'fr ' + q.id + ' is a question');
  }
});

test('every unit an Estimathon question names has its word in English and French', () => {
  for (const q of BANK.filter((q) => q.unit)) {
    for (const lang of ['en', 'fr']) {
      const word = globalThis.FermiI18n.t(lang, 'unit.' + q.unit);
      assert.ok(word && !word.startsWith('unit.'), lang + ' has no word for ' + q.unit + ' (' + q.id + ')');
    }
  }
});
