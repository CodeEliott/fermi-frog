/* Home mockups: one painted tree, and the menu as a dock of big buttons. Every place is in "tree widths" (1 = the picture's width). */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const scroller = $('.scroller'), tower = $('.tower'), art = $('.art'), home = $('.pond-home'), menu = $('.menu'), spot = $('.spot'), players = $('.players');
  const u = (x, y) => [x / 475, y / 475]; // measured on a copy 475 px wide
  const PAD = u(156, 1806);
  const PATH = [[4.3, .328], [3.35, .33], [2.95, .7], [2.32, .27], [1.72, .74], [1, .36], [.45, .66], [0, .66]]; // a phone's camera follows the trunk
  const FROGS = [['shrug', 'Noé 130', 385, 1390], ['cheer', 'Inès 210', 104, 1098], ['proud', 'You 340', 374, 806, 1], ['wink', 'Sam 455', 178, 462], ['astronaut', 'Lila 500', 345, 250]];
  const SIGNS = [['Reeds 100', 190, 1462], ['Trunk 200', 232, 1172], ['Canopy 300', 128, 948], ['Clouds 400', 236, 640], ['Moon 500', 172, 372]];
  const ITEMS = { play: ['Play', '5 flies today'], practice: ['Practice', 'design/rive/frog2/still.webp'], esti: ['Estimathon', 'design/rive/frog2/art/fly-up.png'], tree: ['Leaderboard', 'img/badge/moon.webp'] };
  let W, EXT, vw, vh, wide, homeX, busy = false, puppet;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const px = (n) => Math.round(n) + 'px';
  let hush; const say = (t) => { $('.said').textContent = t; $('.said').classList.add('on'); clearTimeout(hush); hush = setTimeout(() => $('.said').classList.remove('on'), 1700); };

  function buttons() {
    menu.replaceChildren();
    const play = el('button', 'px play', '<b>Play</b><small>5 flies today</small>');
    const add = (id, node) => { node.dataset.id = id; node.addEventListener('click', () => choose(id, node)); menu.append(node); return node; };
    add('play', play);
    ['practice', 'esti', 'tree'].forEach((id) => add(id, el('button', 'px tile ' + ({ esti: 'green', tree: 'yellow' }[id] || ''), `<img src="${ITEMS[id][1]}" alt="">${ITEMS[id][0]}`)));
  }

  const yOf = (y) => vh - (4 + EXT - y) * W; // a height on the tree, in the home screen's own pixels
  function layout() {
    vw = scroller.clientWidth; vh = scroller.clientHeight; wide = vw > 760; document.body.classList.toggle('wide', wide);
    W = wide ? Math.max(vw, vh * 1.15) : vw * 2; EXT = wide ? .05 : .24;
    tower.style.height = px((4 + EXT) * W); home.style.height = px(vh);
    art.style.width = px(W);
    homeX = wide ? PAD[0] * W : vw * .5;
    const f = wide ? Math.min(290, vh * .31) : 182;
    spot.style.setProperty('--f', px(f));
    spot.style.left = px(homeX); spot.style.top = px(yOf(PAD[1]) + f * .06);
    players.style.setProperty('--f2', px(wide ? 150 : 92));
    players.replaceChildren(
      ...SIGNS.map(([t, x, y]) => { const s = el('div', 'zone', t); const p = u(x, y); s.style.left = px(p[0] * W); s.style.top = px(p[1] * W); return s; }),
      ...FROGS.map(([pose, name, x, y, you]) => { const s = el('div', 'who' + (you ? ' you' : ''), `<img src="img/frog-plain/${pose}.webp" alt=""><span>${name}</span>`); const p = u(x, y); s.style.left = px(p[0] * W); s.style.top = px(p[1] * W); return s; }));
    menu.removeAttribute('style');
    if (wide) Object.assign(menu.style, { left: '70%', bottom: '44px' });
    const logo = $('.logo2'), up = $('.uptree');
    logo.style.left = up.style.left = wide ? '74%' : '50%';
    if (puppet) puppet.resize();
    camera();
  }
  function camera() {
    const top = scroller.scrollTop, mid = (top + vh * .5) / W, max = tower.offsetHeight - vh;
    let x = 0;
    if (!wide) {
      let i = PATH.findIndex(([y]) => y <= mid); if (i < 1) i = 1;
      const [a, b] = [PATH[i - 1], PATH[i]], t = Math.max(0, Math.min(1, (a[0] - mid) / (a[0] - b[0]))), s = t * t * (3 - 2 * t);
      const want = (a[1] + (b[1] - a[1]) * s) * W - vw / 2;
      const atHome = PAD[0] * W - homeX, k = Math.max(0, Math.min(1, (max - top) / 200)); // at the bottom the pad must sit exactly under the frog
      x = Math.max(0, Math.min(W - vw, atHome + (want - atHome) * k));
    }
    art.style.transform = players.style.transform = `translateX(${-Math.round(x)}px)`;
    $('.todown').hidden = busy || max - top < vh * .6;
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fly(to, ms, then) { // the camera glides: slow start, slow end
    if (calm) { scroller.scrollTop = to; if (then) then(); return; }
    const from = scroller.scrollTop, t0 = performance.now();
    (function step(now) {
      const t = Math.min(1, Math.max(0, (now - t0) / ms)), s = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      scroller.scrollTop = from + (to - from) * s;
      if (t < 1) requestAnimationFrame(step); else if (then) then();
    })(t0);
  }
  const bottom = () => tower.offsetHeight - vh;

  function choose(id, node) {
    if (busy) return;
    if (id === 'tree') return fly(0, 4200);
    busy = true;
    const free = () => { busy = false; camera(); };
    if (id === 'play') { puppet.leap(() => setTimeout(() => { spot.style.visibility = 'hidden'; }, 120) && fly(bottom() - vh * .9, 1500, () => { say('The first question opens here, up on the tree'); setTimeout(() => fly(bottom(), 1300, () => { spot.style.visibility = ''; puppet.back(); free(); }), 1700); })); return; }
    say(ITEMS[id][0] + ' opens');
    setTimeout(free, 600);
  }

  scroller.addEventListener('scroll', camera, { passive: true });
  $('.uptree').addEventListener('click', () => fly(0, 4200));
  $('.todown').addEventListener('click', () => fly(bottom(), 2200));
  addEventListener('resize', () => { layout(); scroller.scrollTop = bottom(); });
  buttons(); layout(); scroller.scrollTop = bottom(); camera();
  puppet = calm ? { leap: (then) => then(), back() {}, resize() {} } : FermiFrog.mount(spot, 'design/home-v2/rive/fermi-frog.riv');
  window.frog = puppet; // to look at it from the console
})();
