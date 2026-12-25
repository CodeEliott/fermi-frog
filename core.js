/* Fermi Frog: the rules.
   Pure functions only: no page, no storage. That way `node --test` can check them.
   The page and the server both read them from `FermiCore`. */
(function (root) {
  'use strict';

  const NAME = 'Fermi Frog';                 // the game's name, wherever code writes it
  const ROUND = 5;                           // questions (flies) in one round
  const LAUNCH_UTC = Date.UTC(2026, 10, 16); // round no. 1 is 16 Nov 2026
  const DAY_MS = 86400000;
  const TIME_LIMIT = 60;                     // seconds to answer one question
  const ESTIMATHON_TIME = 90;                // seconds for one question of the Estimathon mode (estimathon.js)
  // What is kept for a fly that escaped because the time ran out: a real range (so every check accepts it)
  // far below the scale, which starts at 1. It can never hold an answer.
  const ESCAPED = [1e-9, 1e-9];

  // How wide a range can be (its high end divided by its low end), and what a catch is worth.
  // A narrow range is harder to land, so it pays more.
  const WIDTHS = [100, 10, 3, 2, 1.3];
  const POINTS = [10, 25, 50, 70, 100];
  const MAX_SCORE = ROUND * POINTS[POINTS.length - 1];

  // The score is a height. Each height has a place on the tree. (`id` names its pictures and its translations.)
  const ZONES = [
    { id: 'pond', name: 'Pond', from: 0 },
    { id: 'reeds', name: 'Reeds', from: 100 },
    { id: 'trunk', name: 'Trunk', from: 200 },
    { id: 'canopy', name: 'Canopy', from: 300 },
    { id: 'clouds', name: 'Clouds', from: 400 },
    { id: 'moon', name: 'Moon', from: 500 },
  ];

  // The frogs a player can choose as a profile picture. The server accepts only these.
  const AVATARS = ['wink', 'think', 'cheer', 'proud', 'shrug', 'astronaut', 'sleep', 'splash'];
  // Eight more for supporters. They are real frogs everywhere; the leaderboard shows them only on a supporter's line.
  const SUPPORTER_AVATARS = ['scientist', 'wizard', 'pirate', 'detective', 'astronomer', 'chef', 'knight', 'explorer'];
  const cleanAvatar = (value) => (AVATARS.includes(value) || SUPPORTER_AVATARS.includes(value) ? value : AVATARS[0]);

  /* ---------- writing numbers ---------- */

  function roundSig(n, sig) {
    if (!Number.isFinite(n) || n === 0) return n;
    const e = sig - 1 - Math.floor(Math.log10(Math.abs(n)));
    if (e >= 0) { const p = Math.pow(10, e); return Math.round(n * p) / p; }
    const p = Math.pow(10, -e);
    return Math.round(n / p) * p;
  }

  // How each language writes numbers. `big` are the words for the readout, `short` the labels on the scale.
  // Each entry: [from this size, word for one, word for several].
  const NUMBERS = {
    en: {
      locale: 'en-US',
      big: [[1e12, ' trillion', ' trillion'], [1e9, ' billion', ' billion'], [1e6, ' million', ' million']],
      short: [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'k']],
    },
    // French has no everyday word for a million million, so it keeps counting in milliards.
    fr: {
      locale: 'fr-FR',
      big: [[1e9, ' milliard', ' milliards'], [1e6, ' million', ' millions']],
      short: [[1e9, ' Md'], [1e6, ' M'], [1e3, ' k']],
    },
    // In Spanish a "billón" is a million millions, so a thousand millions stay "millones".
    es: {
      locale: 'es-ES',
      big: [[1e12, ' billón', ' billones'], [1e6, ' millón', ' millones']],
      short: [[1e12, ' B'], [1e6, ' M'], [1e3, ' mil']],
    },
  };
  const numbersOf = (lang) => NUMBERS[lang] || NUMBERS.en;

  function digits(n, sig, lang) {
    return n.toLocaleString(numbersOf(lang).locale, { maximumSignificantDigits: sig });
  }

  // 384400 -> "384,400", 2500000 -> "2.5 million". `sig` is how many digits to keep (4 unless told).
  function formatAmount(n, sig, lang) {
    if (!Number.isFinite(n)) return '';
    const keep = sig || 4;
    const r = roundSig(n, keep);
    const a = Math.abs(r);
    if (a >= 1e15) return r.toExponential(2).replace('e+', ' × 10^');
    for (const [size, one, several] of numbersOf(lang).big) {
      if (a >= size) return digits(r / size, keep, lang) + (a / size < 2 ? one : several);
    }
    return digits(r, keep, lang);
  }

  // Short labels for the scale: 1k, 50k, 2M, 1B
  function compactAmount(n, lang) {
    const r = roundSig(n, 3);
    const a = Math.abs(r);
    for (const [size, mark] of numbersOf(lang).short) {
      if (a >= size) return digits(r / size, 3, lang) + mark;
    }
    return digits(r, 3, lang);
  }

  /* ---------- scoring ---------- */

  // ratio = high / low: how many times wide the range is.
  // The points are those of the narrowest width that still holds the range. Wider than the widest: nothing.
  function pointsForRatio(ratio) {
    let points = 0;
    for (let i = 0; i < WIDTHS.length; i++) if (ratio <= WIDTHS[i] * 1.0001) points = POINTS[i];
    return points;
  }

  // The range of width number `widthIndex`, centred on 10^centre. (centre 5 = one hundred thousand)
  function rangeFor(centre, widthIndex) {
    const half = Math.log10(WIDTHS[widthIndex]) / 2;
    return [Math.pow(10, centre - half), Math.pow(10, centre + half)];
  }

  // From this day (11 Dec 2026) a near miss earns a few points: the answer at most NEAR times outside the range.
  // The days before keep the old rule, because a saved round is scored again each time it is shown.
  const NEAR_MISS_DAY = 26;
  const NEAR = 3;
  const NEAR_POINTS = 5; // less than the smallest catch, so a catch always pays more

  // Did the answer land inside [low, high]? If not, by how many times did the range miss?
  // `day` is the round's day number: it says which rule applies. Without it, the old rule (no near misses).
  function scoreRange(low, high, truth, day = 0) {
    const ratio = high / low;
    if (low === ESCAPED[0] && high === ESCAPED[1]) return { hit: false, points: 0, ratio, escaped: true };
    const slack = 1e-9; // the edges count as inside
    const miss = (side, off) => (day >= NEAR_MISS_DAY && off <= NEAR * (1 + slack) && pointsForRatio(ratio) > 0
      ? { hit: false, points: NEAR_POINTS, ratio, side, off, near: true }
      : { hit: false, points: 0, ratio, side, off });
    if (truth < low * (1 - slack)) return miss('high', low / truth);
    if (truth > high * (1 + slack)) return miss('low', truth / high);
    return { hit: true, points: pointsForRatio(ratio), ratio };
  }

  // The range locked when the stopwatch reaches zero: the one on the scale, if the player moved it this question.
  // A scale never touched (or set back to the start by reloading the page) lets the fly escape.
  function rangeAtTimeUp(range, moved) {
    return moved ? range : ESCAPED.slice();
  }

  // Seconds left on the stopwatch of a question asked at `startedAt` (both are clock times, in milliseconds).
  // `limit` is the seconds a question gets: a minute unless told (the Estimathon mode gives 90).
  function secondsLeft(startedAt, now, limit = TIME_LIMIT) {
    return Math.max(0, Math.min(limit, Math.ceil(limit - (now - startedAt) / 1000)));
  }

  function zoneFor(score) {
    let zone = ZONES[0];
    for (const z of ZONES) if (score >= z.from) zone = z;
    return zone;
  }

  /* ---------- the same game for everyone: seeded randomness ---------- */

  function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // A small random generator. The same seed always gives the same numbers.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, seed) {
    const out = list.slice();
    const rng = mulberry32(seed);
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function dayNumber(date) {
    const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.max(1, Math.round((local - LAUNCH_UTC) / DAY_MS) + 1);
  }

  function dateOfDay(day) {
    return new Date(LAUNCH_UTC + (day - 1) * DAY_MS);
  }

  // Until this day (29 Nov 2026) the bank was its first 41 questions, dealt like one deck of cards:
  // shuffle, deal `count` a day, reshuffle when it runs out. Those days keep that deal for good,
  // because a saved round is scored against its day's questions.
  const NEW_DEAL_DAY = 14;
  const OLD_BANK = 41;
  function oldDeal(questions, day, count) {
    const bank = questions.slice(0, OLD_BANK);
    const daysPerCycle = Math.max(1, Math.floor(bank.length / count));
    const cycle = Math.floor((day - 1) / daysPerCycle);
    const position = (day - 1) % daysPerCycle;
    const deck = shuffle(bank, hashString('fermi-cycle-' + cycle));
    return deck.slice(position * count, position * count + count);
  }

  // Since then every day has the same mix: two easy questions, two medium ones and a hard one, easiest first.
  // Each level is its own deck. When a deck runs out it is reshuffled, but the half dealt last goes back
  // under the half dealt first, so a question never returns a few days after it was played.
  const MIX = [[1, 2], [2, 2], [3, 1]]; // [level, how many a day]
  // New questions go in a new bank that starts on a day not dealt yet, like a fresh deck instead of cards
  // shuffled into the one being dealt: the days before it keep their questions. `size` is how many of the
  // first questions in questions.js the bank holds.
  // A bank may also change the day's mix (`mix`, from its first day on) and stop dealing questions (`drop`, ids):
  // the days before it keep theirs.
  const BANKS = [
    { from: NEW_DEAL_DAY, size: 102 },
    { from: 22, size: 113 }, // 7 Dec 2026: questions from around the world
    { from: 26, size: 138 }, // 11 Dec 2026: 25 more hard questions
    { // 12 Dec 2026: 79 more interesting questions, one easy and three medium a day, and the dullest easy ones retire
      from: 27, size: 217, mix: [[1, 1], [2, 3], [3, 1]],
      drop: ['week-hours', 'day-minutes', 'year-minutes', 'life-days', 'piano-keys', 'bones', 'countries', 'france-pop',
        'china-pop', 'earth-round', 'speed-light', 'plane-alt', 'iss-alt', 'earth-age', 'everest', 'deepest',
        'moon-dist', 'mont-blanc'],
    },
    { from: 29, size: 217, drop: ['world-pop'] }, // 14 Dec 2026: "how many people live on Earth" is too well known
    { from: 42, size: 270 }, // 27 Dec 2026: 53 more questions, most of them medium, the deck that ran out first
  ];

  // The bank in use on a day (the newest that has started), the mix of that day, and a bank's cards of one level.
  function bankAt(day) {
    let k = BANKS.length - 1;
    while (k > 0 && day < BANKS[k].from) k--;
    return k;
  }
  function mixFor(day) {
    for (let k = bankAt(day); k >= 0; k--) if (BANKS[k].mix) return BANKS[k].mix;
    return MIX;
  }
  const perDayFor = (level, day) => (mixFor(day).find(([l]) => l === level) || [level, 0])[1];
  function bankCards(questions, k, level) {
    const dropped = new Set(BANKS.slice(0, k + 1).flatMap((b) => b.drop || []));
    return questions.slice(0, BANKS[k].size).filter((q) => q.level === level && !dropped.has(q.id));
  }

  // Each deal is worked out once and remembered: a bank's first shuffle looks back at the days before it, and those
  // look back in turn, so without this every new bank would make the deal several times slower.
  const dealt = new WeakMap(); // questions -> Map of 'level day' -> that day's cards
  function levelDeal(questions, level, day) {
    if (!dealt.has(questions)) dealt.set(questions, new Map());
    const known = dealt.get(questions);
    const key = level + ' ' + day;
    if (!known.has(key)) known.set(key, dealLevel(questions, level, day));
    return known.get(key);
  }

  function dealLevel(questions, level, day) {
    const perDay = perDayFor(level, day);
    // the newest bank that has started and changed this level's deck (its cards, or how many a day): a bank of hard
    // questions leaves the other decks alone
    const ids = (k) => bankCards(questions, k, level).map((q) => q.id).join();
    const changes = (b) => ids(b) !== ids(b - 1) || perDayFor(level, BANKS[b].from) !== perDayFor(level, BANKS[b].from - 1);
    let k = bankAt(day);
    while (k > 0 && !changes(k)) k--;
    const cards = bankCards(questions, k, level);
    const days = Math.max(1, Math.floor(cards.length / perDay));
    const n = day - BANKS[k].from;
    const cycle = Math.floor(n / days);
    // before the first shuffle, the "half dealt last" is what the deal before this bank gave on its last days
    let recent = new Set();
    if (k === 0) {
      for (let d = NEW_DEAL_DAY - 3; d < NEW_DEAL_DAY; d++) for (const q of oldDeal(questions, d, ROUND)) recent.add(q.id);
    } else {
      for (let d = BANKS[k].from - Math.ceil(days / 2); d < BANKS[k].from; d++) for (const q of levelDeal(questions, level, d)) recent.add(q.id);
    }
    let deck = [];
    for (let c = 0; c <= cycle; c++) {
      const mixed = shuffle(cards, hashString('fermi-level-' + level + (k ? '-bank-' + k : '') + '-cycle-' + c));
      deck = mixed.filter((q) => !recent.has(q.id)).concat(mixed.filter((q) => recent.has(q.id)));
      recent = new Set(deck.slice(Math.ceil(days / 2) * perDay).map((q) => q.id));
    }
    const position = n % days;
    return deck.slice(position * perDay, position * perDay + perDay);
  }

  // The questions of a day, the same for everyone. (`count` only matters to the old deal: the mix makes a round.)
  function pickDaily(questions, day, count) {
    if (day < NEW_DEAL_DAY) return oldDeal(questions, day, count);
    return mixFor(day).flatMap(([level]) => levelDeal(questions, level, day));
  }

  // Five practice questions, in the day's mix, from the questions the daily round deals that day, never today's own.
  // `seen` lists the ids already played in practice on this device: those wait until the rest of their level has
  // been played, then that level starts over. Returns the questions and the new `seen`.
  function practiceDeal(questions, day, seen, seed) {
    const k = bankAt(day);
    const today = new Set(pickDaily(questions, day, ROUND).map((q) => q.id));
    const next = new Set(seen || []);
    const qs = [];
    mixFor(day).forEach(([level, count], i) => {
      qs.push(...takeFresh(bankCards(questions, k, level).filter((q) => !today.has(q.id)), count, next, seed + i));
    });
    return { qs, seen: [...next] };
  }

  // `count` questions of `pool` not in `next` (the ids already played), at random, added to `next`.
  // When fewer are left, the pool starts over.
  function takeFresh(pool, count, next, seed) {
    let fresh = pool.filter((q) => !next.has(q.id));
    if (fresh.length < count) { // this level is used up: start it over
      for (const q of pool) next.delete(q.id);
      fresh = pool;
    }
    const taken = shuffle(fresh, seed).slice(0, count);
    for (const q of taken) next.add(q.id);
    return taken;
  }

  // A round of the Estimathon mode, from its own questions (estimathon.js): one or two medium questions, then hard
  // ones, five in all. Like practice, `seen` lists the ids already played on this device, so those wait for the rest.
  function estimathonDeal(questions, seen, seed) {
    const medium = mulberry32(seed)() < 0.5 ? 1 : 2;
    const next = new Set(seen || []);
    const qs = [[2, medium], [3, ROUND - medium]].flatMap(([level, count], i) =>
      takeFresh(questions.filter((q) => q.level === level), count, next, seed + 1 + i));
    return { qs, seen: [...next] };
  }

  /* ---------- names and sharing ---------- */

  // A leaderboard name: no control characters, 16 characters at most.
  function cleanName(name) {
    return String(name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16);
  }

  // One square per fly: green for a narrow catch, yellow for a wide catch, red for a miss.
  function squares(pts) {
    return pts.map((p) => (p >= 70 ? '🟩' : p > 0 ? '🟨' : '🟥')).join('');
  }

  function sum(list) { return list.reduce((a, b) => a + b, 0); }

  // Days played in a row. Today may still be open: the streak stays alive until midnight.
  // With `freeze` (the supporter plan), one missed day a week is bridged: it does not count, but it does not end the streak.
  // Two bridged days must be at least 7 days apart, and two missed days in a row still end it.
  function streak(days, today, freeze = false) {
    const done = (d) => !!(days[d] && Array.isArray(days[d].ranges) && days[d].ranges.length >= ROUND);
    let d = done(today) ? today : today - 1;
    let n = 0, bridged = Infinity;
    while (d >= 1) {
      if (done(d)) { n++; d--; continue; }
      if (!freeze || !done(d - 1) || bridged - d < 7) break;
      bridged = d;
      d--;
    }
    return n;
  }

  root.FermiCore = {
    NAME, ROUND, WIDTHS, POINTS, MAX_SCORE, ZONES, AVATARS, SUPPORTER_AVATARS, cleanAvatar,
    TIME_LIMIT, ESTIMATHON_TIME, ESCAPED, NEW_DEAL_DAY, BANKS, NEAR_MISS_DAY, NEAR, NEAR_POINTS,
    formatAmount, compactAmount, roundSig, localeOf: (lang) => numbersOf(lang).locale,
    pointsForRatio, rangeFor, rangeAtTimeUp, scoreRange, secondsLeft, zoneFor,
    hashString, mulberry32, shuffle, dayNumber, dateOfDay, pickDaily, practiceDeal, estimathonDeal, mixFor,
    cleanName, squares, sum, streak,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
