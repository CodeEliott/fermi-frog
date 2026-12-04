/* Wide-screen mockups. One tiny game (five questions, a ruler, a bet) shown two ways:
     A, panorama: the phone game stretched over the whole pond;
     B, the crossing: each answer hops the frog one lily pad further across.
   The pond is painted here in code, at one painted pixel for every 5 screen pixels, so it fits any width.
   Nothing is kept and nothing is sent: this page never talks to the game's server. */
(() => {
  const IMG = '../../../img/';
  const $ = (id) => document.getElementById(id);
  const scene = $('scene'), canvas = $('sky'), frog = $('frog');

  const QUESTIONS = [
    { text: 'How many kilometres long is one light-year?', unit: 'km', answer: 9.46e12 },
    { text: 'How many times does a heart beat in a lifetime?', unit: 'beats', answer: 3e9 },
    { text: 'How many litres of water fill an Olympic pool?', unit: 'litres', answer: 2.5e6 },
    { text: 'How many seconds are there in a year?', unit: 'seconds', answer: 3.15e7 },
    { text: 'How many babies are born in the world each day?', unit: 'babies', answer: 3.6e5 },
  ];
  const STAKES = [[100, 10], [10, 25], [3, 50], [2, 70], [1.3, 100]]; // how wide the range is, and what it wins
  const DECADES = 15;                                                  // the ruler runs from 1 to 10^15
  const FROG_H = { think: 337, jump: 520, cheer: 461, splash: 396, shrug: 346, catch: 485 }; // each picture's height, so the frog keeps one size

  const state = { mode: 'A', q: 0, stake: 0, centre: 3, pond: 0, results: [], busy: false };

  /* ---------- the painted pond ---------- */
  const P = 5;
  const horizon = () => (state.mode === 'B' ? 0.36 : 0.47); // where the water starts, as a share of the scene's height
  const random = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

  function paint(t) {
    const W = Math.ceil(scene.clientWidth / P), H = Math.ceil(scene.clientHeight / P);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const g = canvas.getContext('2d');
    const rnd = random(7);
    const box = (x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const disc = (cx, cy, r, colour) => { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); box(cx - w, cy + y, 2 * w, 1, colour); } };

    const water = Math.round(H * horizon());           // first row of water
    const bank = water - Math.max(6, Math.round(H * 0.07)); // first row of the far bank
    const sunX = Math.round(W * (state.mode === 'B' ? 0.66 : 0.7));
    const sunR = Math.round(H * 0.1);

    // sky, in bands like the phone's backdrop
    const sky = ['#a9d5cd', '#b0d9ce', '#b6dccf', '#c7dfc7', '#dde0b8', '#f3dfa6', '#f9d3a0', '#fdc799'];
    sky.forEach((colour, i) => box(0, Math.floor(bank * i / sky.length), W, Math.ceil(bank / sky.length) + 1, colour));
    for (let i = 0; i < 9; i++) { // thin streaks of cloud
      const y = Math.floor(bank * (0.12 + 0.6 * rnd())), w = W * (0.15 + 0.3 * rnd());
      box(rnd() * W - w / 4, y, w, 1, rnd() < 0.5 ? '#d9e8cf' : '#f8e9bd');
    }
    // the sun, half behind the far bank
    disc(sunX, bank - 1, Math.round(sunR * 1.45), '#fbd9a2');
    disc(sunX, bank - 1, sunR, '#fde49c');
    disc(sunX, bank - 1, Math.round(sunR * 0.68), '#ffebcb');

    // far trees in the mist
    for (let i = 0, n = Math.round(W / 20); i < n; i++) {
      const x = rnd() * W, r = 5 + Math.round(rnd() * 7), colour = rnd() < 0.5 ? '#9dafa2' : '#8b9b91', lift = 4 + Math.round(rnd() * 4);
      if (Math.abs(x - sunX) < sunR * 1.2) continue;
      box(x - 1, bank - r - lift, 2, r + lift, colour);
      disc(x, bank - r - lift, r, colour);
      disc(x + r * 0.6, bank - r - lift + 2, Math.round(r * 0.7), colour);
      disc(x - r * 0.6, bank - r - lift + 3, Math.round(r * 0.6), colour);
    }
    for (let x = 0; x < W; x++) { // two rolls of mist
      const a = 5 + 3 * Math.sin(x / 17) + 2 * Math.sin(x / 7 + 1), b = 3 + 2 * Math.sin(x / 11 + 2);
      box(x, bank - a, 1, a, '#bfc7be');
      box(x, bank - b, 1, b, '#afc2b2');
    }
    // the far bank
    for (let x = 0; x < W; x++) {
      const tuft = rnd() < 0.35 ? 1 : 0, mid = bank + Math.round((water - bank) * 0.45) - (rnd() < 0.4 ? 1 : 0);
      box(x, bank - tuft, 1, water - bank + tuft, '#5d7f68');
      box(x, mid, 1, water - mid, '#3e5e51');
    }

    // water: darker toward the bottom
    const deep = ['#4b8c91', '#478b91', '#458b91', '#408289', '#3a7780', '#346c75', '#326771'];
    deep.forEach((colour, i) => box(0, water + Math.floor((H - water) * i / deep.length), W, Math.ceil((H - water) / deep.length) + 1, colour));
    box(0, water, W, 1, '#76b3b3');
    box(0, water + 1, W, 2, '#3f7f84');
    // the sun's path on the water
    for (let y = water + 3, k = 0; y < water + (H - water) * 0.6; y += 2, k++) {
      const fade = 1 - (y - water) / ((H - water) * 0.6);
      const w = sunR * 1.5 * fade * (0.6 + 0.6 * rnd()) + 2, shift = Math.round(Math.sin(t / 700 + k) * 1.5);
      g.globalAlpha = 0.25 + 0.45 * fade;
      box(sunX - w / 2 + shift, y, w, 1, '#f8e2ad');
    }
    g.globalAlpha = 1;
    // ripples: short near the bank, long near us
    for (let i = 0, n = Math.round(W * (H - water) / 190); i < n; i++) {
      const depth = rnd() * rnd(), y = water + 4 + depth * (H - water - 4), len = 3 + depth * 16 + rnd() * 4;
      const x = rnd() * W + Math.round(Math.sin(t / 900 + i) * 1.5);
      box(x, y, len, 1, rnd() < 0.5 ? '#5c9ea1' : '#377680');
    }

    // near us, left: the old tree and its root
    const trunkW = Math.max(14, Math.round(W * (state.mode === 'B' ? 0.045 : 0.065))), foot = water + Math.round(H * 0.07);
    for (let y = 0; y < foot; y++) {
      const flare = Math.pow(Math.max(0, y - foot * 0.55) / (foot * 0.45), 2) * trunkW * 0.9;
      box(0, y, trunkW + flare, 1, '#644c34');
      box(0, y, trunkW * 0.3, 1, '#543e2a');
    }
    for (let i = 0; i < trunkW; i += 3) box(i + (rnd() < 0.5 ? 1 : 0), rnd() * foot * 0.5, 1, foot * (0.3 + 0.4 * rnd()), rnd() < 0.5 ? '#543e2a' : '#6f5540');
    for (let i = 0, n = Math.round(trunkW * 1.3); i < n; i++) box(trunkW * 1.6 + i, foot - 9 + i * 0.32, 1, Math.max(1, 7 - i * 0.16), i % 5 ? '#644c34' : '#543e2a'); // the root
    for (let i = 0, n = Math.round(W * 0.13); i < n; i++) box(trunkW - 2 + i, H * 0.13 - i * 0.55, 2, Math.max(2, 5 - i * 0.08), '#644c34'); // a branch

    // reeds and cattails at both edges, swaying a little
    const reed = (x, base, h, lean, i, head) => {
      const colour = ['#0c3028', '#1d4636', '#2e5244'][i % 3], sway = Math.sin(t / 1400 + i) * 0.012;
      let px = x;
      for (let k = 0; k < h; k++) { px = x + (lean + sway) * k + lean * 0.006 * k * k; box(px, base - k, k < h * 0.55 ? 2 : 1, 1, colour); }
      if (head) { box(px, base - h - 3, 1, 3, colour); box(px - 1, base - h + 1, 3, 9, '#302217'); box(px, base - h + 2, 1, 6, '#6a4f3d'); }
    };
    const clump = (from, to, n, seed) => {
      const r = random(seed);
      for (let i = 0; i < n; i++) {
        const x = from + (to - from) * r(), base = water + H * (0.05 + 0.13 * r()), h = H * (0.16 + 0.22 * r());
        reed(x, base, h, (r() - 0.5) * 0.5, i + seed, r() < 0.22);
      }
    };
    clump(0, W * 0.1, Math.round(W * 0.09), 11);
    clump(W * 0.9, W, Math.round(W * 0.1), 23);
  }

  /* ---------- things on the water ---------- */
  const DECOR = { // [picture, x %, y %] of the scene; sized by how near they are
    A: [['pond/flower-1', 21, 70], ['pond/flower-2', 79, 66], ['pond/flower-1', 67, 92], ['perch/pad', 14, 84], ['perch/pad', 86, 86], ['perch/pad', 30, 60], ['perch/pad', 72, 58], ['perch/pad', 34, 93]],
    B: [['pond/flower-2', 22, 46], ['pond/flower-1', 52, 43], ['pond/flower-1', 36, 92], ['pond/flower-2', 81, 90], ['perch/pad', 66, 47], ['perch/pad', 8, 90], ['perch/pad', 96, 52]],
  };
  const SPOTS = { // where the frog can sit: [x %, y %]
    A: [[50, 80]],
    B: [[14, 64], [29, 76], [44, 62], [59, 77], [74, 63], [89, 74]], // five questions, then home
  };
  const spots = () => SPOTS[state.mode];
  const frogHeight = () => (state.mode === 'A' ? Math.min(scene.clientHeight * 0.4, 270) : Math.min(scene.clientHeight * 0.25, 175));
  const near = (y) => 0.45 + 0.75 * Math.max(0, y / 100 - horizon()) / (1 - horizon()); // further away, smaller

  function furnish() {
    const decor = $('decor'), pads = $('pads');
    decor.replaceChildren(); pads.replaceChildren();
    for (const [name, x, y] of DECOR[state.mode]) {
      const img = new Image();
      img.src = IMG + name + '.webp'; img.alt = '';
      img.style.left = x + '%'; img.style.top = y + '%';
      img.style.width = (name.startsWith('perch') ? 150 : 62) * near(y) * (scene.clientHeight / 620) + 'px';
      decor.append(img);
    }
    for (let n = 0; n < 2; n++) {
      const fly = document.createElement('div'); fly.className = 'fly';
      for (const wing of ['up', 'down']) { const img = new Image(); img.src = `${IMG}bugs/${n ? 'gold' : 'fly'}-${wing}.webp`; img.alt = ''; fly.append(img); }
      decor.append(fly);
    }
    spots().forEach(([x, y], i) => {
      const pad = document.createElement('div'); pad.className = 'pad';
      pad.style.left = x + '%'; pad.style.top = y + '%'; pad.style.width = frogHeight() * 1.5 + 'px';
      const img = new Image(); img.src = IMG + 'perch/pad.webp'; img.alt = ''; pad.append(img);
      if (state.mode === 'B') {
        const tag = document.createElement('span'); tag.className = 'tag'; pad.append(tag);
        if (i === QUESTIONS.length) { const flower = new Image(); flower.src = IMG + 'pond/flower-1.webp'; flower.alt = ''; flower.className = 'flower'; pad.append(flower); }
      }
      pads.append(pad);
    });
  }

  const spotOf = () => (state.mode === 'B' ? Math.min(state.q, QUESTIONS.length) : 0);
  function placeFrog(x, y, lift = 0) {
    frog.style.left = x + '%';
    frog.style.top = `calc(${y}% + ${frogHeight() * 0.06 - lift}px)`;
  }
  function pose(name) {
    frog.src = `${IMG}frog-plain/${name}.webp`;
    frog.style.height = frogHeight() * FROG_H[name] / FROG_H.think + 'px';
  }

  /* ---------- the ruler ---------- */
  const span = () => Math.log10(STAKES[state.stake][0]);
  const at = (log) => 2 + 96 * log / DECADES; // a power of ten, as a % across the ruler
  const short = (d) => ['1', '10', '100'][d % 3] + ['', 'k', 'M', 'B', 'T', 'Qa'][Math.floor(d / 3)];
  function words(n) {
    const tidy = Number(n.toPrecision(2));
    if (tidy < 1e6) return tidy.toLocaleString('en');
    const step = Math.min(3, Math.floor(Math.log10(tidy) / 3) - 2);
    return Number((tidy / 10 ** (6 + 3 * step)).toPrecision(2)).toLocaleString('en') + ' ' + ['million', 'billion', 'trillion', 'quadrillion'][step];
  }
  function buildRuler() {
    const ticks = $('ticks');
    for (let d = 0; d <= DECADES; d++) {
      const big = document.createElement('i'); big.className = 'tick big'; big.style.left = at(d) + '%';
      const label = document.createElement('span'); label.className = 'label'; label.textContent = short(d); label.style.left = at(d) + '%';
      ticks.append(big, label);
      for (let m = 2; m < 10 && d < DECADES; m++) { const tick = document.createElement('i'); tick.className = 'tick'; tick.style.left = at(d + Math.log10(m)) + '%'; ticks.append(tick); }
    }
    STAKES.forEach(([times, points], i) => {
      const button = document.createElement('button');
      const small = document.createElement('small'); small.textContent = '×' + times;
      button.append(small, String(points));
      button.addEventListener('click', () => { state.stake = i; show(); });
      $('stakes').append(button);
    });
    const ruler = $('ruler');
    const drag = (event) => {
      const box = ruler.getBoundingClientRect();
      state.centre = ((event.clientX - box.left) / box.width * 100 - 2) / 96 * DECADES;
      show();
    };
    ruler.addEventListener('pointerdown', (event) => { ruler.setPointerCapture(event.pointerId); drag(event); });
    ruler.addEventListener('pointermove', (event) => { if (ruler.hasPointerCapture(event.pointerId)) drag(event); });
  }

  /* ---------- showing the state ---------- */
  function show() {
    const half = span() / 2, over = state.q >= QUESTIONS.length;
    state.centre = Math.max(half, Math.min(DECADES - half, state.centre));
    const lo = state.centre - half, hi = state.centre + half, question = QUESTIONS[Math.min(state.q, QUESTIONS.length - 1)];
    $('lo').textContent = words(10 ** lo); $('hi').textContent = words(10 ** hi); $('unit').textContent = question.unit;
    const win = $('win');
    win.style.left = at(lo) + '%'; win.style.width = at(hi) - at(lo) + '%';
    win.classList.toggle('narrow', span() < 1);
    [...$('stakes').children].forEach((button, i) => button.classList.toggle('on', i === state.stake));

    $('sign').textContent = over ? (state.mode === 'B' ? 'Across the pond!' : 'Done for today!') + ` ${state.pond} points` : question.text;
    $('go').textContent = over ? 'Play again' : 'Catch it';
    $('go').disabled = state.busy;
    $('pond').textContent = state.pond;
    $('squares').replaceChildren(...QUESTIONS.map((_, i) => {
      const square = document.createElement('i');
      square.className = i < state.results.length ? (state.results[i] ? 'done' : 'miss') : i === state.q ? 'now' : '';
      return square;
    }));
    if (state.mode === 'B') {
      [...$('pads').children].forEach((pad, i) => {
        const won = state.results[i];
        pad.classList.toggle('won', won !== undefined);
        pad.classList.toggle('here', i === state.q && !over);
        pad.querySelector('.tag').textContent = i === QUESTIONS.length ? 'home' : won !== undefined ? (won ? '+' + won : 'splash') : String(i + 1);
      });
    }
  }

  /* ---------- playing ---------- */
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  function hop(from, to) { // the frog's arc from one pad to the next
    return new Promise((done) => {
      const start = performance.now(), height = frogHeight() * 0.9;
      const step = (now) => {
        const k = Math.min(1, (now - start) / 650);
        placeFrog(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, Math.sin(Math.PI * k) * height);
        k < 1 ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    });
  }

  async function go() {
    if (state.busy) return;
    if (state.q >= QUESTIONS.length) { Object.assign(state, { q: 0, pond: 0, results: [] }); settle(); return; }
    state.busy = true; show();
    const log = Math.log10(QUESTIONS[state.q].answer), half = span() / 2;
    const won = Math.abs(log - state.centre) <= half ? STAKES[state.stake][1] : 0;
    if (state.mode === 'B') {
      const from = spots()[state.q], to = spots()[state.q + 1];
      pose('jump');
      await hop(from, to);
    } else {
      pose('catch');
      await wait(450);
    }
    state.results.push(won); state.pond += won; state.q++;
    pose(won ? 'cheer' : state.mode === 'B' ? 'splash' : 'shrug');
    show();
    await wait(1100);
    state.busy = false;
    settle();
  }

  function settle() { // everything back at rest, wherever the game is
    pose(state.q >= QUESTIONS.length ? 'cheer' : 'think');
    placeFrog(...spots()[spotOf()]);
    show();
  }
  function setMode(mode) {
    if (state.busy) return;
    state.mode = mode; document.body.dataset.mode = mode;
    furnish(); settle(); paint(performance.now());
  }

  buildRuler();
  document.querySelectorAll('[data-pick]').forEach((button) => button.addEventListener('click', () => setMode(button.dataset.pick)));
  addEventListener('keydown', (event) => { const key = event.key.toUpperCase(); if (key === 'A' || key === 'B') setMode(key); });
  addEventListener('resize', () => setMode(state.mode));
  $('go').addEventListener('click', go);
  setMode(location.hash === '#B' ? 'B' : 'A');
  setInterval(() => paint(performance.now()), 250);
})();
