/* The living frog, made in Rive (design/rive/frog2). The scene knows how to move; this file tells it where to look and what happened.
   Its eyes follow the mouse anywhere on the page, or a finger while it touches the screen. Tap the frog: "?". Tap the fly: it eats it.
   Tap the lily pad: it hops. Sixteen quiet seconds: it naps. */
(function (root) {
  'use strict';
  const EYES = { x: 437 / 800, y: 1078 / 1500 };   // between the two eyes, as shares of the canvas
  const REST = { x: 34, y: 62 };                   // where it looks when nobody is there: at its notepad
  const TICKLE = 400;                              // ms between two "somebody is here" signals

  // Where to look for a pointer at `point`, the canvas being drawn in `box`: -100 to 100 each way. It turns quickly near the frog, then less and less.
  function look(point, box) {
    const reach = box.width * 0.42;
    const turn = (d) => Math.round(Math.tanh(d / reach) * 100);
    return { x: turn(point.x - box.left - box.width * EYES.x), y: turn(point.y - box.top - box.height * EYES.y) };
  }

  function mount(spot, src) {
    const canvas = spot.querySelector('canvas');
    let vm = null, touched = 0;
    const fire = (name) => { if (vm) vm.trigger(name).trigger(); };
    const lookAt = (to) => { if (vm) { vm.number('lookX').value = to.x; vm.number('lookY').value = to.y; } };
    const awake = () => { const now = Date.now(); if (now - touched > TICKLE) { touched = now; fire('touch'); } };
    const seen = (e) => { lookAt(look({ x: e.clientX, y: e.clientY }, canvas.getBoundingClientRect())); awake(); };
    const away = () => lookAt(REST);

    const scene = new root.rive.Rive({ src, canvas, autoplay: true, autoBind: true, stateMachines: 'Frog Machine',
      layout: new root.rive.Layout({ fit: root.rive.Fit.Contain }),
      onLoad() {
        scene.resizeDrawingSurfaceToCanvas();
        vm = scene.viewModelInstance;
        away();
        spot.classList.add('alive');
      },
      onLoadError() { /* the still picture stays */ } });

    root.addEventListener('pointerdown', seen, { passive: true });
    root.addEventListener('pointermove', seen, { passive: true });
    ['pointerup', 'pointercancel'].forEach((type) => root.addEventListener(type, (e) => { if (e.pointerType !== 'mouse') away(); }));
    document.documentElement.addEventListener('mouseleave', away);
    const act = (name, trigger) => spot.querySelector(name).addEventListener('click', () => fire(trigger));
    act('.frog-hit', 'poke'); act('.fly-hit', 'catch'); act('.pad-hit', 'hop');

    return {
      leap(then) { fire('leap'); setTimeout(then, 560); },
      back() { away(); fire('hop'); },
      resize() { if (vm) scene.resizeDrawingSurfaceToCanvas(); },
      state: () => vm && { x: vm.number('lookX').value, y: vm.number('lookY').value },
    };
  }
  root.FermiFrog = { look, mount };
})(typeof globalThis !== 'undefined' ? globalThis : this);
