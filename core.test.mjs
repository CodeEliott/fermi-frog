// The rules of Fermi Frog, written as checks. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import './core.js';
import './questions.js';

const C = globalThis.FermiCore;
const QUESTIONS = globalThis.FERMI_QUESTIONS;
const close = (a, b) => Math.abs(a - b) <= Math.abs(b) * 1e-9;

test('formatAmount writes numbers the way a person says them', () => {
  assert.equal(C.formatAmount(12), '12');
  assert.equal(C.formatAmount(8.3), '8.3');
  assert.equal(C.formatAmount(384400), '384,400');
  assert.equal(C.formatAmount(2.5e6), '2.5 million');
  assert.equal(C.formatAmount(31536000), '31.54 million');
  assert.equal(C.formatAmount(3e9), '3 billion');
  assert.equal(C.formatAmount(9.46e12), '9.46 trillion');
  assert.equal(C.formatAmount(999999999), '1 billion');
});

test('formatAmount can round harder, for the ends of a range', () => {
  assert.equal(C.formatAmount(79432, 2), '79,000');
  assert.equal(C.formatAmount(251188, 2), '250,000');
  assert.equal(C.formatAmount(2.137e6, 3), '2.14 million');
  assert.equal(C.formatAmount(0.316, 2), '0.32');
});

test('numbers are written in French too', () => {
  const sp = '\u202f'; // French puts a narrow space between thousands
  assert.equal(C.formatAmount(12, 4, 'fr'), '12');
  assert.equal(C.formatAmount(8.3, 4, 'fr'), '8,3');
  assert.equal(C.formatAmount(384400, 4, 'fr'), '384' + sp + '400');
  assert.equal(C.formatAmount(1e6, 4, 'fr'), '1 million');
  assert.equal(C.formatAmount(2.5e6, 4, 'fr'), '2,5 millions');
  assert.equal(C.formatAmount(1.2e9, 4, 'fr'), '1,2 milliard');
  assert.equal(C.formatAmount(3e9, 4, 'fr'), '3 milliards');
  // French has no everyday word for a million million: it counts in milliards
  assert.equal(C.formatAmount(9.46e12, 4, 'fr'), '9' + sp + '460 milliards');
  assert.equal(C.compactAmount(50000, 'fr'), '50 k');
  assert.equal(C.compactAmount(2e6, 'fr'), '2 M');
  assert.equal(C.compactAmount(1e9, 'fr'), '1 Md');
  assert.equal(C.compactAmount(1e12, 'fr'), '1' + sp + '000 Md');

  // Spanish: a dot between thousands (from five digits), a comma for decimals.
  // A Spanish "billón" is a million millions: a thousand millions stay "millones".
  assert.equal(C.formatAmount(8.3, 4, 'es'), '8,3');
  assert.equal(C.formatAmount(7200, 4, 'es'), '7200');
  assert.equal(C.formatAmount(384400, 4, 'es'), '384.400');
  assert.equal(C.formatAmount(1e6, 4, 'es'), '1 millón');
  assert.equal(C.formatAmount(2.5e6, 4, 'es'), '2,5 millones');
  assert.equal(C.formatAmount(2.9e9, 4, 'es'), '2900 millones');
  assert.equal(C.formatAmount(26e9, 4, 'es'), '26.000 millones');
  assert.equal(C.formatAmount(1e12, 4, 'es'), '1 billón');
  assert.equal(C.formatAmount(9.46e12, 4, 'es'), '9,46 billones');
  assert.equal(C.compactAmount(50000, 'es'), '50 mil');
  assert.equal(C.compactAmount(2e6, 'es'), '2 M');
  assert.equal(C.compactAmount(1e9, 'es'), '1000 M');
  assert.equal(C.compactAmount(1e12, 'es'), '1 B');
  assert.equal(C.formatAmount(2.5e6, 4, 'xx'), '2.5 million', 'an unknown language falls back to English');
});

test('compactAmount makes short labels for the scale', () => {
  assert.equal(C.compactAmount(1), '1');
  assert.equal(C.compactAmount(1000), '1k');
  assert.equal(C.compactAmount(50000), '50k');
  assert.equal(C.compactAmount(2e6), '2M');
  assert.equal(C.compactAmount(1e9), '1B');
  assert.equal(C.compactAmount(1e12), '1T');
});

test('the five widths: a narrower range is worth more', () => {
  assert.deepEqual(C.WIDTHS, [100, 10, 3, 2, 1.3]);
  assert.deepEqual(C.POINTS, [10, 25, 50, 70, 100]);
  C.WIDTHS.forEach((width, i) => assert.equal(C.pointsForRatio(width), C.POINTS[i]));
  assert.equal(C.pointsForRatio(1), 100, 'an exact guess gets the top prize');
  assert.equal(C.pointsForRatio(1.7), 70, 'between two widths, the wider one counts');
  assert.equal(C.pointsForRatio(100.5), 0, 'wider than the widest: no points');
  let last = 101;
  for (let r = 1; r < 300; r *= 1.07) {
    const p = C.pointsForRatio(r);
    assert.ok(p <= last, 'points never go up when the range gets wider');
    last = p;
  }
});

test('rangeFor gives a range of the chosen width around the centre', () => {
  for (let i = 0; i < C.WIDTHS.length; i++) {
    const [low, high] = C.rangeFor(5, i); // centred on 100,000
    assert.ok(close(high / low, C.WIDTHS[i]), 'width ' + i);
    assert.ok(close(Math.sqrt(low * high), 1e5), 'centre ' + i);
    assert.equal(C.scoreRange(low, high, 1e5).points, C.POINTS[i]);
  }
});

test('scoreRange: a catch scores, a miss scores nothing', () => {
  const hit = C.scoreRange(50000, 100000, 86400);
  assert.equal(hit.hit, true);
  assert.equal(hit.points, 70);

  const tooHigh = C.scoreRange(200000, 400000, 100000);
  assert.deepEqual(tooHigh, { hit: false, points: 0, ratio: 2, side: 'high', off: 2 });

  const tooLow = C.scoreRange(10, 20, 60);
  assert.equal(tooLow.hit, false);
  assert.equal(tooLow.side, 'low');
  assert.equal(tooLow.off, 3);
});

test('scoreRange: from day 26, a near miss (within 3 times) still earns a few points', () => {
  const day = C.NEAR_MISS_DAY;
  assert.equal(day, 26, '11 Dec 2026');
  // the range 100–200; the answer 3 times above or below it is near, a bit more is not
  assert.deepEqual(C.scoreRange(100, 200, 600, day), { hit: false, points: C.NEAR_POINTS, ratio: 2, side: 'low', off: 3, near: true });
  assert.equal(C.scoreRange(100, 200, 34, day).points, C.NEAR_POINTS, 'too high, but near');
  assert.equal(C.scoreRange(100, 200, 601, day).points, 0, 'more than 3 times off: nothing');
  assert.equal(C.scoreRange(100, 200, 601, day).near, undefined);
  assert.ok(C.NEAR_POINTS > 0 && C.NEAR_POINTS < Math.min(...C.POINTS), 'a catch always pays more than a near miss');
  assert.equal(C.scoreRange(...C.ESCAPED, 1, day).points, 0, 'a fly that escaped on time still earns nothing');
  assert.equal(C.scoreRange(1, 101, 300, day).points, 0, 'a range too wide to score earns nothing when near either');
});

test('scoreRange: days before 26 keep the old rule, so past scores do not change', () => {
  assert.equal(C.scoreRange(100, 200, 600, C.NEAR_MISS_DAY - 1).points, 0);
  assert.equal(C.scoreRange(100, 200, 600).points, 0, 'no day given: the old rule');
});

test('scoreRange: the edges of the range count as inside', () => {
  assert.equal(C.scoreRange(100, 200, 100).hit, true);
  assert.equal(C.scoreRange(100, 200, 200).hit, true);
  assert.equal(C.scoreRange(12, 12, 12).points, 100);
});

test('the score is a height, and each height has a place on the tree', () => {
  assert.deepEqual(C.ZONES.map((z) => z.name), ['Pond', 'Reeds', 'Trunk', 'Canopy', 'Clouds', 'Moon']);
  assert.deepEqual(C.ZONES.map((z) => z.id), ['pond', 'reeds', 'trunk', 'canopy', 'clouds', 'moon']);
  assert.equal(C.zoneFor(0).name, 'Pond');
  assert.equal(C.zoneFor(99).name, 'Pond');
  assert.equal(C.zoneFor(100).name, 'Reeds');
  assert.equal(C.zoneFor(245).name, 'Trunk');
  assert.equal(C.zoneFor(499).name, 'Clouds');
  assert.equal(C.zoneFor(500).name, 'Moon', 'only a perfect day reaches the moon');
  assert.equal(C.MAX_SCORE, 500);
});

test('day numbers start at 1 on launch day', () => {
  assert.equal(C.dayNumber(new Date(2026, 10, 16, 9, 0)), 1);
  assert.equal(C.dayNumber(new Date(2026, 10, 16, 23, 59)), 1);
  assert.equal(C.dayNumber(new Date(2026, 10, 17, 0, 1)), 2);
  assert.equal(C.dayNumber(new Date(2027, 0, 1)), 47);
  assert.equal(C.dayNumber(new Date(2020, 0, 1)), 1); // a wrong clock never breaks the game
  const d = C.dateOfDay(2);
  assert.deepEqual([d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()], [2026, 10, 17]);
});

test('everyone gets the same five questions on the same day', () => {
  const a = C.pickDaily(QUESTIONS, 3, 5).map((q) => q.id);
  const b = C.pickDaily(QUESTIONS, 3, 5).map((q) => q.id);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, 5);
  assert.notDeepEqual(a, C.pickDaily(QUESTIONS, 4, 5).map((q) => q.id));
});

test('the days already played keep the questions they were played with', () => {
  // Saved rounds are scored against that day's questions, so a bigger bank must never change an old day.
  const ids = (day) => C.pickDaily(QUESTIONS, day, 5).map((q) => q.id);
  assert.deepEqual(ids(1), ['paper-eiffel', 'deepest', 'languages', 'heart-day', 'genome']);
  assert.deepEqual(ids(5), ['light-year', 'count-billion', 'mcdo', 'walk-equator', 'heart-life']);
  assert.deepEqual(ids(10), ['heart-pump', 'genome', 'stade', 'great-wall', 'light-year']);
  assert.deepEqual(ids(11), ['cells', 'wheel', 'sec-year', 'universe', 'wikipedia']);
  assert.deepEqual(ids(12), ['eiffel-mass', 'heart-day', 'mcdo', 'heart-life', 'everest']);
});

test('questions added to the bank never change a day that was already dealt', () => {
  // the days dealt from the 102-question bank, recorded before the questions from around the world were added
  const ids = (day) => C.pickDaily(QUESTIONS, day, 5).map((q) => q.id);
  assert.deepEqual(ids(14), ['life-meals', 'hen-eggs', 'elephant-pregnancy', 'concorde', 'a380']);
  assert.deepEqual(ids(17), ['paris-marseille', 'sleep-years', 'count-billion', 'blue-whale', 'pyramid']);
  assert.deepEqual(ids(19), ['speed-sound', 'burj', 'sun-dist', 'louvre', 'earth-in-sun']);
  assert.deepEqual(ids(21), ['plane-speed', 'speed-light', 'tdf', 'births-day', 'genome']);
  // the days dealt from the 113-question bank, recorded before the 25 hard questions were added
  assert.deepEqual(ids(22), ['countries', 'blinks-day', 'boulangeries', 'full-moons', 'lakes-finland']);
  assert.deepEqual(ids(23), ['life-days', 'china-pop', 'poland-parishes', 'walk-equator', 'voyager']);
  assert.deepEqual(ids(24), ['deepest', 'dinosaurs', 'universe', 'hair', 'birds']);
  assert.deepEqual(ids(25), ['day-minutes', 'week-hours', 'titanic', 'heart-life', 'islands-sweden']);
  assert.deepEqual(ids(26), ['world-pop', 'sheep-nz', 'sec-year', 'mcdo', 'alveoli']);
  assert.deepEqual(ids(27), ['cheese-france', 'around-the-world', 'wikipedia', 'wc-2022-crowd', 'ocean-volume']);
  assert.deepEqual(ids(28), ['berlin-wall', 'isner-mahut', 'languages', 'tern-lifetime', 'golden-gate-wire']);
  // the days dealt from the 217-question bank, recorded before the 53 questions of 27 Dec 2026 were added
  assert.deepEqual(ids(29), ['paris-medals', 'olympians', 'antarctic-melt', 'honey-flowers', 'neurons']);
  assert.deepEqual(ids(33), ['cattle-world', 'vending-japan', 'serve', 'whale-breath', 'proxima']);
  assert.deepEqual(ids(37), ['oldest-person', 'bolero-drum', 'leaky-tap', 'saffron-flowers', 'venus-day']);
  assert.deepEqual(ids(40), ['moon-walkers', 'model-t-line', 'ants-per-person', 'great-fire-london', 'bitcoin-max']);
  assert.deepEqual(ids(41), ['friends-episodes', 'pubs-uk', 'home-water-france', 'brain-watts', 'rain-year']);
});

test('the hard deck lasts at least six weeks', () => {
  assert.ok(QUESTIONS.filter((q) => q.level === 3).length >= 42);
});

test('every question belongs to a bank, and joins the deal from that bank\'s first day', () => {
  // To add questions: put them at the end of questions.js and add a bank that starts on a day not dealt yet.
  const last = C.BANKS[C.BANKS.length - 1];
  assert.equal(last.size, QUESTIONS.length, 'the newest bank holds every question: add a bank for the new ones');
  for (let k = 1; k < C.BANKS.length; k++) {
    // a bank brings new questions, or only retires some
    assert.ok(C.BANKS[k].from > C.BANKS[k - 1].from && (C.BANKS[k].size > C.BANKS[k - 1].size || (C.BANKS[k].size === C.BANKS[k - 1].size && C.BANKS[k].drop)), 'bank ' + k + ' comes later, and is bigger or retires questions');
    const fresh = QUESTIONS.slice(C.BANKS[k - 1].size, C.BANKS[k].size).map((q) => q.id);
    const before = new Set();
    for (let day = 1; day < C.BANKS[k].from; day++) for (const q of C.pickDaily(QUESTIONS, day, 5)) before.add(q.id);
    for (const id of fresh) assert.ok(!before.has(id), id + ' is dealt before its bank starts');
    // each level is its own deck, so a new question comes up within one pass through its level's deck
    const perDay = (level, day) => C.mixFor(day).find(([l]) => l === level)[1];
    // (a newer bank that starts before that pass ends reshuffles the deck: then one pass through the newer deck)
    const pass = (b, level) => Math.ceil(QUESTIONS.slice(0, C.BANKS[b].size).filter((q) => q.level === level).length / perDay(level, C.BANKS[b].from));
    const deadline = (level) => {
      let b = k;
      while (b + 1 < C.BANKS.length && C.BANKS[b + 1].from < C.BANKS[b].from + pass(b, level)) b++;
      return C.BANKS[b].from + pass(b, level);
    };
    const firstDay = {};
    for (let day = C.BANKS[k].from + 120; day >= C.BANKS[k].from; day--) for (const q of C.pickDaily(QUESTIONS, day, 5)) firstDay[q.id] = day;
    for (const q of QUESTIONS.filter((q) => fresh.includes(q.id))) {
      assert.ok(firstDay[q.id] < deadline(q.level), q.id + ' is dealt within one pass through its deck');
    }
  }
});

test('from the new deal on, every day is two easy, two medium and one hard question, easiest first', () => {
  for (let day = C.NEW_DEAL_DAY; day < C.NEW_DEAL_DAY + 400; day++) {
    const round = C.pickDaily(QUESTIONS, day, 5);
    // from 12 Dec 2026 (day 27): one easy, three medium, one hard
    assert.deepEqual(round.map((q) => q.level), day < 27 ? [1, 1, 2, 2, 3] : [1, 2, 2, 2, 3], 'day ' + day);
    assert.equal(new Set(round.map((q) => q.id)).size, 5, 'day ' + day + ' has five different questions');
  }
});

test('a question does not come back for at least 10 days, even when a deck is reshuffled', () => {
  const lastSeen = new Map();
  // the last old days count too: the first new days must not repeat them
  for (let day = C.NEW_DEAL_DAY - 3; day < C.NEW_DEAL_DAY + 400; day++) {
    for (const q of C.pickDaily(QUESTIONS, day, 5)) {
      if (lastSeen.has(q.id) && day >= C.NEW_DEAL_DAY) {
        assert.ok(day - lastSeen.get(q.id) >= 10, `${q.id} is back on day ${day}, after day ${lastSeen.get(q.id)}`);
      }
      lastSeen.set(q.id, day);
    }
  }
});

test('the new deal gives 20 days without any repeat', () => {
  const seen = new Set();
  for (let day = C.NEW_DEAL_DAY; day < C.NEW_DEAL_DAY + 20; day++) {
    for (const q of C.pickDaily(QUESTIONS, day, 5)) {
      assert.ok(!seen.has(q.id), `${q.id} repeats on day ${day}`);
      seen.add(q.id);
    }
  }
});


const RETIRED = ['world-pop', 'week-hours', 'day-minutes', 'year-minutes', 'life-days', 'piano-keys', 'bones', 'countries', 'france-pop',
  'china-pop', 'earth-round', 'speed-light', 'plane-alt', 'iss-alt', 'earth-age', 'everest', 'deepest', 'moon-dist', 'mont-blanc'];

test('from 12 Dec 2026 the dullest easy questions are no longer dealt, and no question comes back within 2 weeks', () => {
  const lastSeen = new Map();
  for (let day = 27; day < 27 + 400; day++) {
    for (const q of C.pickDaily(QUESTIONS, day, 5)) {
      assert.ok(!RETIRED.includes(q.id), q.id + ' is retired but dealt on day ' + day);
      if (lastSeen.has(q.id)) assert.ok(day - lastSeen.get(q.id) >= 14, q.id + ' comes back after ' + (day - lastSeen.get(q.id)) + ' days');
      lastSeen.set(q.id, day);
    }
  }
});

test('the decks from 12 Dec 2026: easy and hard last about two months, medium about four weeks', () => {
  const count = (level) => QUESTIONS.filter((q) => q.level === level && !RETIRED.includes(q.id)).length;
  assert.ok(count(1) >= 58, 'easy: ' + count(1));
  assert.ok(count(2) >= 3 * 27, 'medium: ' + count(2));
  assert.ok(count(3) >= 58, 'hard: ' + count(3));
});

test('practice deals the day\'s mix, never today\'s questions, and no repeat until a level is used up', () => {
  const day = 30;
  const today = new Set(C.pickDaily(QUESTIONS, day, 5).map((q) => q.id));
  const played = { 1: [], 2: [], 3: [] };
  let seen = [];
  for (let n = 0; n < 15; n++) {
    const dealt = C.practiceDeal(QUESTIONS, day, seen, 1000 + n);
    assert.deepEqual(dealt.qs.map((q) => q.level), [1, 2, 2, 2, 3]);
    for (const q of dealt.qs) {
      assert.ok(!today.has(q.id), q.id + ' is one of today\'s questions');
      assert.ok(!RETIRED.includes(q.id), q.id + ' is retired');
      assert.ok(!played[q.level].includes(q.id), q.id + ' repeats in practice before its level is used up');
      played[q.level].push(q.id);
    }
    seen = dealt.seen;
  }
});

test('practice starts a level over once every question of it has been played', () => {
  const day = C.BANKS[C.BANKS.length - 1].from; // a day when every question is in the deal
  const pool = (level) => QUESTIONS.filter((q) => q.level === level && !RETIRED.includes(q.id)).length;
  let seen = [];
  const hard = [];
  for (let n = 0; n < pool(3) + 5; n++) {
    const dealt = C.practiceDeal(QUESTIONS, day, seen, 7 + n);
    assert.equal(dealt.qs.length, 5, 'always five questions');
    hard.push(dealt.qs[4].id);
    seen = dealt.seen;
  }
  const firstPass = hard.slice(0, pool(3) - 1); // today's hard question is never dealt
  assert.equal(new Set(firstPass).size, firstPass.length, 'every hard question once before any comes back');
});

test('a fly that escaped when the time ran out is a real range that never scores', () => {
  assert.equal(C.TIME_LIMIT, 60);
  const [low, high] = C.ESCAPED;
  assert.ok(low > 0 && high >= low && Number.isFinite(high), 'the leaderboard and the saved rounds accept it as a range');
  assert.deepEqual(JSON.parse(JSON.stringify(C.ESCAPED)), C.ESCAPED, 'it survives being saved');
  for (const q of QUESTIONS) {
    const s = C.scoreRange(low, high, q.answer);
    assert.equal(s.hit, false);
    assert.equal(s.points, 0);
    assert.equal(s.escaped, true);
  }
  assert.equal(C.scoreRange(10, 20, 60).escaped, undefined, 'an ordinary miss is not an escape');
});

test('the stopwatch counts down from a minute and stops at zero', () => {
  assert.equal(C.secondsLeft(1000, 1000), 60);
  assert.equal(C.secondsLeft(1000, 1000 + 500), 60, 'a started second still shows');
  assert.equal(C.secondsLeft(1000, 1000 + 59001), 1);
  assert.equal(C.secondsLeft(1000, 1000 + 60000), 0);
  assert.equal(C.secondsLeft(1000, 1000 + 999999), 0);
  assert.equal(C.secondsLeft(5000, 1000), 60, 'a clock set back never gives more than a minute');
});

test('a leaderboard name is cleaned and cut to 16 characters', () => {
  assert.equal(C.cleanName('  Léa  '), 'Léa');
  assert.equal(C.cleanName('a'.repeat(40)).length, 16);
  assert.equal(C.cleanName('Sam\u0000\n'), 'Sam');
  assert.equal(C.cleanName(null), '');
});

test('one square per fly: green for a narrow catch, yellow for a wide one, red for a miss', () => {
  assert.equal(C.squares([100, 25, 0, 70, 50]), '🟩🟨🟥🟩🟨');
});

test('a profile picture is one of the known frogs', () => {
  assert.ok(C.AVATARS.length >= 6);
  assert.equal(C.cleanAvatar('astronaut'), 'astronaut');
  for (const bad of ['', 'dragon', '../secret', 42, null, undefined, {}]) assert.equal(C.cleanAvatar(bad), C.AVATARS[0]);
});

test('the streak counts days played in a row', () => {
  const full = { ranges: [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2]] };
  const half = { ranges: [[1, 2]] };
  assert.equal(C.streak({}, 5), 0);
  assert.equal(C.streak({ 5: full }, 5), 1);
  assert.equal(C.streak({ 3: full, 4: full, 5: full }, 5), 3);
  assert.equal(C.streak({ 3: full, 4: full }, 5), 2, 'today not played yet: the streak is still alive');
  assert.equal(C.streak({ 3: full, 4: full, 5: half }, 5), 2, 'a half-played day does not count yet');
  assert.equal(C.streak({ 2: full, 3: full }, 5), 0, 'a missed day ends it');
});

test('a supporter can miss one day a week and keep the streak', () => {
  const full = { ranges: [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2]] };
  const played = (...list) => Object.fromEntries(list.map((d) => [d, full]));
  const upTo = (last, ...missed) => played(...Array.from({ length: last }, (_, i) => i + 1).filter((d) => !missed.includes(d)));

  assert.equal(C.streak(played(1, 2, 4, 5), 5), 2, 'without the plan, a missed day still ends it');
  assert.equal(C.streak(played(1, 2, 4, 5), 5, true), 4, 'the missed day is bridged, but does not count');
  assert.equal(C.streak(played(1, 2, 5), 5, true), 1, 'two missed days in a row end it');
  assert.equal(C.streak(played(3, 4), 6, true), 2, 'missed yesterday, today still open: the streak waits');
  assert.equal(C.streak(upTo(20, 15, 8), 20, true), 18, 'two misses 7 days apart are both bridged');
  assert.equal(C.streak(upTo(20, 15, 10), 20, true), 9, 'a second miss within 7 days ends it');
  assert.equal(C.streak(played(2, 3), 3, true), 2, 'day 1 missed: nothing before it to bridge to');
});

test('supporter frogs are known frogs, kept apart from the free ones', () => {
  assert.equal(C.SUPPORTER_AVATARS.length, 8);
  for (const frog of C.SUPPORTER_AVATARS) {
    assert.ok(!C.AVATARS.includes(frog));
    assert.equal(C.cleanAvatar(frog), frog, 'a supporter frog is a real frog, so the board can show it');
  }
  assert.equal(C.cleanAvatar('dragon'), 'wink');
});

test('every question in the bank is complete', () => {
  assert.ok(QUESTIONS.length >= 100, 'at least 20 days of questions');
  for (const [level, days] of [[1, 2], [2, 2], [3, 1]]) {
    const count = QUESTIONS.filter((q) => q.level === level).length;
    assert.ok(count >= 20 * days, `level ${level} has ${count} questions, not enough for 20 days`);
  }
  const ids = new Set();
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    assert.ok(typeof q.answer === 'number' && q.answer > 0, `${q.id} answer`);
    assert.ok([1, 2, 3].includes(q.level), `${q.id} needs a level: 1 easy, 2 medium, 3 hard`);
    for (const field of ['id', 'short', 'q', 'text', 'how', 'source']) {
      assert.ok(typeof q[field] === 'string' && q[field].trim().length > 0, `${q.id} needs ${field}`);
    }
    assert.ok(q.q.trim().endsWith('?'), `${q.id} is a question`);
    assert.ok(q.answer >= 1 && q.answer <= 1e15, `${q.id} fits on the scale`);
  }
});

test('when the time runs out, the range on the scale still counts if the player set one', () => {
  const set = [100, 1000];
  assert.deepEqual(C.rangeAtTimeUp(set, true), set, 'a range the player moved to is locked as it is');
  assert.equal(C.scoreRange(...C.rangeAtTimeUp(set, true), 500).hit, true, 'and it can catch the fly');
  assert.deepEqual(C.rangeAtTimeUp(set, false), C.ESCAPED, 'a scale never touched (or reset by a reload) lets the fly escape');
  assert.notEqual(C.rangeAtTimeUp(set, false), C.ESCAPED, 'a copy, so saving it cannot change ESCAPED');
});
