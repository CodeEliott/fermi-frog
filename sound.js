/* Fermi Frog: the sounds.
   Every sound is made here, in code, by the browser's own synthesizer (the Web Audio API): no sound files.
   Each one is a soft little blip: a wave that slides from one pitch to another and fades out.

   The synthesizer is only switched on by the player's first tap or key, so nothing can play before that,
   and nothing here listens to the mouse merely passing over things.
   The mute setting is kept in this browser, next to the game's own store ('fermi-frog:v1'). */
(function (root) {
  'use strict';

  const KEY = 'fermi-frog:v1-sound';

  // Is the sound off? Anything but a saved 'off' means on. Blocked storage (a private window) means on.
  function readMuted(storage) {
    try { return !!storage && storage.getItem(KEY) === 'off'; } catch (e) { return false; }
  }
  function writeMuted(storage, muted) {
    try { if (storage) storage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) { /* blocked storage: muted for this visit only */ }
  }

  // The result tune: one rising note for each zone reached, two in the pond up to seven on the moon.
  // The notes walk up a major pentatonic scale (the "nothing can sound wrong" scale), the last one a little longer.
  // Each note: f its pitch in hertz, at when it starts and len how long it lasts, in seconds.
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]; // C5 D5 E5 G5 A5 C6 D6
  function endTune(zone) {
    const count = 2 + Math.max(0, Math.min(5, zone));
    const gap = 0.13;
    return SCALE.slice(0, count).map((f, i) => ({ f, at: i * gap, len: i === count - 1 ? 0.35 : 0.12 }));
  }

  // The tick of a width button: the narrower the range, the higher the tick, a whole tone apart (five steps, under an octave).
  const widthPitch = (i) => 440 * Math.pow(2, (2 * i) / 12);

  root.FermiSound = { KEY, readMuted, writeMuted, endTune, widthPitch };

  /* ---------- in the browser ---------- */
  if (typeof window === 'undefined' || !window.addEventListener) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const storage = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  let muted = readMuted(storage);
  let ctx = null;

  // The first tap or key switches the synthesizer on. Browsers refuse to make sound before that anyway.
  function wake() {
    if (!Ctx) return;
    if (!ctx) { try { ctx = new Ctx(); } catch (e) { return; } }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  window.addEventListener('pointerdown', wake, true);
  window.addEventListener('keydown', wake, true);

  // One blip: a wave from pitch `from` to pitch `to`, starting `at` seconds from now, fading out over `len` seconds.
  function blip(from, to, at, len, wave, loud) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + len * 0.6);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(loud, t + 0.008);  // a quick, soft start: no click
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);  // then it fades away
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + len + 0.02);
  }

  const SOUNDS = {
    catch: () => blip(660, 1180, 0, 0.18, 'sine', 0.09),        // plip, bouncing up
    near: () => blip(560, 760, 0, 0.14, 'sine', 0.05),          // a smaller, quieter plip
    miss: () => blip(330, 150, 0, 0.32, 'triangle', 0.07),      // bloop, sliding down
    hop: () => blip(420, 640, 0, 0.09, 'sine', 0.045),          // a light tick
    zone: () => [523.25, 659.25, 783.99].forEach((f, i) => blip(f, f, i * 0.11, 0.2, 'triangle', 0.06)), // a little chime
    next: () => blip(500, 720, 0, 0.08, 'sine', 0.03),         // a little pop, on to the next fly
    width: (i) => blip(widthPitch(i), widthPitch(i), 0, 0.06, 'triangle', 0.03), // a tick, higher for a narrower range
    notch: (big) => blip(big ? 300 : 360, big ? 270 : 330, 0, 0.03, 'triangle', big ? 0.03 : 0.018), // the scale's dial click
    key: () => blip(620, 560, 0, 0.035, 'triangle', 0.02),      // the faintest tap, for the calculator's keys
    end: (zone) => endTune(zone).forEach((n) => blip(n.f, n.f, n.at, n.len, 'triangle', 0.055)),
  };

  // A fast flick passes many marks at once: the dial clicks at most once every 45 ms, so it never buzzes.
  let lastNotch = 0;
  root.FermiSound.play = function (name, arg) {
    if (muted || !ctx || ctx.state !== 'running' || !SOUNDS[name]) return;
    if (name === 'notch') {
      const now = ctx.currentTime;
      if (now - lastNotch < 0.045) return;
      lastNotch = now;
    }
    try { SOUNDS[name](arg); } catch (e) { /* a sound must never break the game */ }
  };
  root.FermiSound.muted = () => muted;
  root.FermiSound.setMuted = (value) => { muted = !!value; writeMuted(storage, muted); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
