/* Fermi Frog: the living frog on the start screen.
   The realistic frog, cut into layers like a paper puppet (design/real/cut.py): the body has two holes where its
   eyes are, and the eyeballs and the pupils lie behind them, so the pupils can never spill out and the glasses stay in front.
   Lids, an open mouth and a tongue go over it. design/rive/frog2 is the storyboard it follows, made in Rive.

   It breathes and blinks. Its eyes follow the mouse anywhere, or a finger while it touches the screen. Tap the frog: "?".
   Tap the fly: it eats it. Tap the lily pad: it hops. Sixteen quiet seconds: it dozes off. Play: it leaps away.

   The rules come first (no page needed, so node --test can check them), then `mount`, which builds it in the page.
   style.css holds the movements themselves (the "puppet" part). */
(function (root) {
  'use strict';

  // The picture is a square, measured in 188 cells. Distances below are in cells, places in shares of the picture.
  const EYES = { x: 0.534, y: 0.281 }; // the middle of the two eyes
  const REACH = 0.6; // how far a pointer must be, in picture widths, to turn the eyes three quarters of the way
  const REST = { x: 0.34, y: 0.62 }; // where it looks when nobody is there: down at its notepad
  const GLIDE_MS = 90; // how quickly the eyes catch up with the pointer (the larger, the slower)
  const NAP_MS = 16000;
  const TRAVEL = { left: { x: 6, y: 5.8 }, right: { x: 4.4, y: 4.6 } }; // how far each pupil goes; the right eye is narrower
  const PUPIL = { left: { w: 12.1, h: 12.7 }, right: { w: 9.7, h: 12.3 } }; // the pupils' own sizes
  const LAYERS = ['whites', 'pupil-left', 'pupil-right', 'body', 'mouth', 'lids-half', 'lids-shut', 'lids-joy']; // from back to front

  // Where to look for a pointer at `point` (page pixels), the frog being drawn in `box`: -1 to 1 on each side.
  // It turns quickly near the frog, then less and less, so it never hits a hard stop.
  function look(point, box) {
    if (!box.width || !box.height) return { ...REST };
    const turn = (d) => Math.tanh(d / (box.width * REACH)) + 0; // + 0 turns a -0 into 0
    return { x: turn(point.x - (box.left + box.width * EYES.x)), y: turn(point.y - (box.top + box.height * EYES.y)) };
  }

  // One step of the glide after `ms` milliseconds: it slows down as it arrives, and never goes past.
  function follow(from, to, ms) {
    const k = 1 - Math.exp(-Math.max(0, ms) / GLIDE_MS);
    const step = (a, b) => (k > 0.9999 ? b : a + (b - a) * k);
    return { x: step(from.x, to.x), y: step(from.y, to.y) };
  }

  // What looking at `at` does to the layers: the pupils' way in cells, the lean in radians.
  function shifts(at) {
    const go = (by) => ({ x: Math.round(at.x * by.x * 100) / 100 + 0, y: Math.round(at.y * by.y * 100) / 100 + 0 });
    return { pupilLeft: go(TRAVEL.left), pupilRight: go(TRAVEL.right), lean: Math.round(at.x * 0.03 * 10000) / 10000 + 0 };
  }

  const napDue = (lastTouch, now) => now - lastTouch >= NAP_MS;

  // When the next blink comes (ms), and whether it is a double one. `random` is Math.random, or a fixed one in tests.
  function nextBlink(random) {
    const r = random();
    return { wait: 2800 + r * 3700, twice: r < 0.25 };
  }

  /* ---------- in the page ---------- */

  const pic = (name) => 'img/puppet/' + name + '.webp';

  // Builds the frog inside `spot`, a square box with the still frog in it (the home screen places it: app.js).
  // `sound(name)` plays a sound; `hello` makes it hop in; `splash()` is called when it lands on its pad, or pushes off it.
  // `guest`: it plays a part in a round: no fly of its own, no nap. Returns { leap(then) } for the Play button, { act(name) } for a round.
  function mount(spot, options) {
    const doc = spot.ownerDocument;
    const make = (tag, cls, attrs) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      Object.assign(el, attrs || {});
      if (tag === 'img') { el.alt = ''; el.draggable = false; }
      return el;
    };
    const layer = {};
    const breath = make('div', 'p-breath');
    LAYERS.forEach((name) => {
      const kind = name.startsWith('pupil') ? 'p-pupil' : 'p-layer';
      layer[name] = breath.appendChild(make('img', kind + ' p-' + name, { src: pic(name) }));
    });
    const tongue = breath.appendChild(make('div', 'p-tongue'));
    tongue.append(make('i', 'p-strip'), make('i', 'p-tip'));
    const zs = make('div', 'p-zs');
    zs.append(make('i', '', { textContent: 'z' }), make('i', '', { textContent: 'z' }), make('i', '', { textContent: 'z' }));
    breath.append(make('div', 'p-question', { textContent: '?' }), zs);
    const lean = make('div', 'p-lean');
    lean.appendChild(breath);
    const act = make('div', 'p-act');
    act.appendChild(lean);
    const wings = make('div', 'p-wander');
    wings.append(make('img', 'p-up', { src: pic('fly-up') }), make('img', 'p-down', { src: pic('fly-down') }));
    const fly = make('div', 'p-fly');
    fly.appendChild(wings);
    const pad = make('div', 'p-pad'), tummy = make('div', 'p-tummy'); // the two places to tap: the lily pad and the frog
    const el = make('div', 'puppet');
    el.setAttribute('aria-hidden', 'true');
    if (options.guest) el.classList.add('guest');
    el.append(pad, act, tummy, fly);
    spot.appendChild(el);
    // The still frog stays until the body has arrived, then the living one takes its place (and hops hello)
    const appear = () => {
      if (!alive() || spot.classList.contains('alive')) return;
      spot.classList.add('alive');
      if (options.hello) hop();
    };
    if (layer.body.complete) setTimeout(appear, 0); else layer.body.addEventListener('load', appear);

    const alive = () => el.isConnected;
    let busy = '', lastTouch = Date.now(), napTimer = 0, blinkTimer = 0;
    let at = { ...REST }, target = { ...REST }, gliding = 0, lastFrame = 0;

    // the eyes
    function draw() {
      const s = shifts(at);
      const move = (img, d, size) => { img.style.transform = 'translate(' + (d.x / size.w * 100 - 50) + '%,' + (d.y / size.h * 100 - 50) + '%)'; };
      move(layer['pupil-left'], s.pupilLeft, PUPIL.left);
      move(layer['pupil-right'], s.pupilRight, PUPIL.right);
      lean.style.transform = 'rotate(' + s.lean + 'rad)';
    }
    function glide(now) {
      at = follow(at, target, lastFrame ? now - lastFrame : 16);
      lastFrame = now;
      draw();
      const there = Math.abs(at.x - target.x) < 0.002 && Math.abs(at.y - target.y) < 0.002;
      gliding = there || !alive() ? 0 : requestAnimationFrame(glide);
    }
    function lookAt(next) {
      target = next;
      if (!gliding) { lastFrame = 0; gliding = requestAnimationFrame(glide); }
    }

    // the eyelids: open, half shut, shut (a blink, or the nap)
    const eyes = (state) => { if (state) el.dataset.eyes = state; else delete el.dataset.eyes; };
    function blink() {
      if (!alive()) return;
      const next = nextBlink(Math.random);
      if (!busy && !el.classList.contains('napping')) {
        const once = (after) => { eyes('half'); setTimeout(() => eyes('shut'), 60); setTimeout(() => eyes('half'), 190); setTimeout(() => { eyes(''); if (after) after(); }, 270); };
        once(next.twice ? () => setTimeout(() => once(), 120) : null);
      }
      blinkTimer = setTimeout(blink, next.wait);
    }

    // the nap: sixteen quiet seconds, and none of the frog's own movements running
    function waitForNap() {
      if (options.guest) return;
      clearTimeout(napTimer);
      napTimer = setTimeout(function check() {
        if (!alive()) return;
        if (busy || !napDue(lastTouch, Date.now())) { napTimer = setTimeout(check, 1000); return; }
        el.classList.add('napping');
        eyes('shut');
      }, NAP_MS);
    }
    function wake() {
      lastTouch = Date.now();
      if (el.classList.contains('napping')) { el.classList.remove('napping'); eyes(''); }
      waitForNap();
    }

    // the frog's own movements: one at a time; a tap during one is let go
    function perform(name, ms, sound) {
      if (busy) return false;
      busy = name;
      el.classList.add(name);
      if (sound) setTimeout(() => options.sound(sound), 0);
      setTimeout(() => {
        el.classList.remove(name);
        if (busy === name) busy = '';
        lastTouch = Date.now();
      }, ms);
      return true;
    }

    // a hop: the pad dips when the frog lands (58% of the way: p-hop in style.css), and the water rings around it
    function hop(sound) { if (perform('hop', 1430, sound) && options.splash) setTimeout(options.splash, 830); }

    // Somebody is here: look at them. The listeners sit on the window, and go when the frog's screen is gone.
    const gone = new AbortController();
    const listen = (on, type, act) => on.addEventListener(type, (e) => { if (alive()) act(e); else gone.abort(); }, { passive: true, signal: gone.signal });
    const seen = (e) => { wake(); lookAt(look({ x: e.clientX, y: e.clientY }, spot.getBoundingClientRect())); };
    const away = () => lookAt({ ...REST });
    listen(root, 'pointerdown', seen);
    listen(root, 'pointermove', seen);
    ['pointerup', 'pointercancel'].forEach((type) => listen(root, type, (e) => { if (e.pointerType !== 'mouse') away(); }));
    listen(doc.documentElement, 'mouseleave', away);

    tummy.addEventListener('click', () => perform('poke', 1330, 'next'));
    fly.addEventListener('click', () => { if (perform('catching', 2170)) setTimeout(() => options.sound('catch'), 230); });
    pad.addEventListener('click', () => hop('hop'));

    draw();
    blinkTimer = setTimeout(blink, 1500);
    waitForNap();

    return {
      // In a round: catch the fly that has just come near, or jump. It drops whatever it was doing.
      act(name) {
        el.classList.remove('poke', 'catching', 'hop');
        busy = '';
        if (name === 'catch') perform('catching', 2170); else hop();
      },
      // Play: it crouches and leaps out of the picture; `then` opens the round while it is in the air
      leap(then) {
        clearTimeout(blinkTimer);
        clearTimeout(napTimer);
        el.classList.remove('napping', 'poke', 'catching', 'hop');
        eyes('');
        busy = 'leap';
        el.classList.add('leap');
        options.sound('hop');
        setTimeout(options.splash, 220);
        setTimeout(then, 480);
      },
    };
  }

  root.FermiPuppet = { EYES, REST, LAYERS, look, follow, shifts, napDue, nextBlink, mount };
})(typeof globalThis !== 'undefined' ? globalThis : this);
