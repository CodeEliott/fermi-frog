/* Fermi Frog: the world.
   Six scenes painted with Gemini, one per zone of height: pond, reeds, trunk, canopy, clouds, moon.
   On a computer, every scene shows its wide version instead.

   In a round, the scene behind the frog is the scene of its zone. Inside a zone the picture slides
   slowly: a higher score shows a higher part of it. When the frog climbs into the next zone,
   the next scene comes down from above.

   On the leaderboard, the six scenes are stacked into one tall tree.

   (Earlier worlds are kept: one drawn in code in design/archive, one made of two pictures in design/world/v1-*.) */
(function (root) {
  'use strict';

  const SCENES = ['pond', 'reeds', 'trunk', 'canopy', 'clouds', 'moon']; // from the bottom of the world to the top
  const ZONE = 100;          // points in one zone
  const TOP = SCENES.length - 1;
  const RATIO = 1376 / 768;  // every scene: height divided by width
  // Every scene also has a wide picture, for a computer's screen (from Higgsfield, see design/desktop): its height divided by width
  const WIDE = { pond: 1344 / 3168, reeds: 1344 / 3168, trunk: 1344 / 3168, canopy: 1344 / 3168, clouds: 1344 / 3168, moon: 1344 / 3168 };
  const MOON_FEET = 0.68;    // on the moon, the frog's feet are this far down the picture: on the flat ground
  const BAND = 1.25;         // on the leaderboard, each scene is a band this many times taller than wide
  // How each scene meets the scene below it on the leaderboard (style.css): how far it runs into that scene's band,
  // and how it ends. Mist fades out, starting `from` this far down the picture: never above the band's own bottom,
  // or the top edge of the scene below would show as a line. Bumps is a hard leafy edge, for leaves over open sky,
  // which would show through as ghosts if they faded.
  const JOINS = [null, { run: 0, from: 0.77 }, { run: 0.3, from: 0.77 }, { run: 0.2, edge: 'bumps' }, { run: 0.2, from: 0.84 }, { run: 0.2, from: 0.84 }];
  // In the wide pictures the reeds end in a strip of water and the pond starts with its own sky: the reeds run
  // further down over the pond and fade out sooner, or the two would meet in a hard line.
  const WIDE_JOINS = { 1: { run: 0.35, from: 0.6 } };
  const MOON_SPOT = 0.72;    // the moon's frogs stand this far down their band
  // Which part of each picture its band shows, from its top (0) to its bottom (1): the pond shows its water,
  // the reeds hide their low sun, so the tree never has two suns; the clouds show their darkest sky, for the moon to fade into.
  const SHOWS = [1, 0, 0.45, 0.45, 0, 0.45];

  // The pond at the bottom of the world can be another season (a supporter choice, see profile.js): 'pond-autumn' and so on.
  // Every season has a tall and a wide picture of the same sizes as the pond's.
  let pondName = 'pond';
  const setPond = (season) => { pondName = !season || season === 'pond' ? 'pond' : 'pond-' + season; };
  const sceneName = (zone) => (zone === 0 ? pondName : SCENES[zone]);

  const zoneOf = (score) => Math.max(0, Math.min(TOP, Math.floor(score / ZONE)));
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function picture(name) {
    const img = document.createElement('img');
    img.src = 'img/world/' + name + '.webp';
    img.alt = '';
    img.draggable = false;
    return img;
  }

  // What the frog sits on in each zone. On the moon it stands on the ground.
  const PERCHES = ['pad', 'reed', 'branch', 'branch', 'cloud', null];
  const perchFor = (score) => PERCHES[zoneOf(score)];

  // How far across its picture the trunk's right edge is (a share of the picture's width), tall and wide, in the zones
  // that have one (measured on the pictures). A branch grows out of it there, and the climbing frog holds on to it.
  const TRUNK_EDGE = { trunk: { tall: 0.27, wide: 0.072 }, canopy: { tall: 0.2, wide: 0.06 } };
  const trunkEdge = (zone, wide) => { const e = TRUNK_EDGE[SCENES[zone]]; return e ? (wide ? e.wide : e.tall) : null; };

  // Where the two perches that belong to the scene go. `at` is the frog: its feet (x, y) and its width, in pixels,
  // and either where the trunk's edge is or how far down the scene goes. Everything is in pixels of img/perch.
  // The reeds: a clump that rises from the bottom of the scene, the frog on the blade that bends over (at x, y).
  const REED = { w: 515, h: 730, x: 340, y: 318 };
  function reedBox(at) {
    const ratio = REED.h / REED.w;
    const width = Math.max(at.frog * 1.25, (at.bottom - at.y) / (ratio * (1 - REED.y / REED.h)));
    return { left: at.x - width * REED.x / REED.w, top: at.y - width * ratio * REED.y / REED.h, width, height: width * ratio };
  }
  // The branch: its left end, cut straight, is laid against the trunk's edge; its middle is plain bark, stretched to
  // reach the frog; its right end (the last `tip` pixels) thins into leaves, with the frog `seat` pixels into it.
  const BRANCH = { h: 285, top: 109, tip: 443, seat: 80 };
  function branchBox(at) {
    const height = at.frog * 0.7, s = height / BRANCH.h;
    const left = Math.min(at.trunk, at.x - BRANCH.seat * s);
    return { left, top: at.y - BRANCH.top * s, width: at.x - left + (BRANCH.tip - BRANCH.seat) * s, height, tip: BRANCH.tip * s };
  }

  /* ---------- the backdrop of a round ---------- */

  // `el` is an empty box that fills the scene window. `feet` is how far down that window the frog's feet are (0 to 1),
  // or a function that says it (the frog stands lower on a computer).
  function createBackdrop(el, feet) {
    let shown = null; // { zone, img, y }
    let size = null;  // the window and the picture, in screen pixels

    function measure() {
      size = { windowW: el.clientWidth, windowH: el.clientHeight };
    }
    // The picture of a zone, at the size that covers the window. A window wider than tall (a computer)
    // takes the zone's wide picture, when it has one.
    function art(zone) {
      const name = sceneName(zone);
      const wide = size.windowW > size.windowH * 1.3 && WIDE[SCENES[zone]];
      const ratio = wide || RATIO;
      const w = Math.max(size.windowW, Math.ceil(size.windowH / ratio)); // the picture always covers the window
      const edge = trunkEdge(zone, !!wide);
      // a scene with a trunk keeps it on screen, on the left, for the branch to grow out of: on a computer the wide
      // picture is wider than the window, and centring it would cut the trunk off
      const left = edge == null ? Math.round((size.windowW - w) / 2) : 0;
      return { name: wide ? name + '-wide' : name, w, h: Math.round(w * ratio), left, trunk: edge == null ? null : left + edge * w };
    }
    function fit(img, look) {
      img.style.width = look.w + 'px';
      img.style.height = look.h + 'px';
      img.style.left = look.left + 'px';
    }
    function move(img, y, animate, opacity) {
      img.classList.toggle('instant', !animate);
      img.style.transform = 'translateY(' + Math.round(y) + 'px)';
      img.style.opacity = opacity == null ? '1' : String(opacity);
    }
    // How far the picture of this score's zone is slid. 0 shows its top, `spare` (a negative number) shows its bottom.
    function slide(score, look) {
      const zone = zoneOf(score), spare = size.windowH - look.h;
      if (zone === TOP) return clamp(size.windowH * (typeof feet === 'function' ? feet() : feet) - MOON_FEET * look.h, spare, 0);
      return spare * (1 - (score - zone * ZONE) / ZONE);
    }

    function show(score, animate) {
      if (!size) measure();
      if (!size.windowW) return;
      const zone = zoneOf(score), look = art(zone), y = slide(score, look);
      if (shown && shown.zone === zone) {
        move(shown.img, y, animate);
        shown.y = y;
        return;
      }
      const img = picture(look.name);
      fit(img, look);
      if (!shown || !animate) {
        el.replaceChildren(img);
        move(img, y, false);
      } else {
        // The frog climbs into another zone: both pictures slide by half a window, the new one from above,
        // and one fades into the other, so no hard edge crosses the screen.
        const old = shown, way = zone > old.zone ? 1 : -1, travel = size.windowH * 0.5;
        move(img, y - way * travel, false, 0);
        el.append(img);
        void img.offsetWidth; // the browser must see the starting place before the slide begins
        move(old.img, old.y + way * travel, true, 0);
        move(img, y, true, 1);
        setTimeout(() => old.img.remove(), 1100);
      }
      shown = { zone, img, y, trunk: look.trunk };
    }

    return {
      show,
      // where the trunk's edge is across the window, in pixels (null in a zone without a trunk)
      trunkX: () => (shown ? shown.trunk : null),
      // call when the window changes size
      layout(score) { measure(); shown = null; show(score, false); },
    };
  }

  /* ---------- the tree of the leaderboard ---------- */

  // Stack the six scenes inside `el`: the moon on top, the pond at the bottom.
  // On a phone each scene is a band 1.25 times taller than wide. On a computer (`wide`) the tree takes the wide pictures,
  // and each band is `band` pixels tall: one band fills the window, so the player's frog is as big as in a round.
  // Returns where things are: yOf(score) is the row of a frog with that score, floorOf(score) is the bottom of its zone,
  // trunkX(score) is how far across the trunk's edge is in that zone (null without a trunk).
  function buildTree(el, width, wide, wideBand) {
    const band = wide ? Math.round(wideBand) : Math.round(width * BAND);
    const kind = wide ? 'wide' : 'tall';
    if (el.dataset.kind !== kind) {
      el.dataset.kind = kind;
      el.replaceChildren();
      for (let zone = TOP; zone >= 0; zone--) el.append(picture(sceneName(zone) + (wide ? '-wide' : '')));
    }
    const ratioOf = (zone) => (wide ? WIDE[SCENES[zone]] : RATIO);
    el.style.width = width + 'px';
    el.style.height = band * SCENES.length + 'px';
    const looks = [];
    [...el.children].forEach((img, i) => {
      const zone = TOP - i, join = (wide && WIDE_JOINS[zone]) || JOINS[zone];
      // The pond, at the bottom, shows its whole picture: its sky reaches up behind the reeds, which fade out over it.
      const tall = zone ? Math.round(band * (1 + join.run)) : Math.max(band, Math.round(width * ratioOf(zone)));
      // a scene with a trunk keeps it in view, on the left (on a computer, centring the wide picture would cut it off)
      const edge = trunkEdge(zone, wide), shown = Math.max(width, tall / ratioOf(zone)); // the picture's width on screen
      looks[zone] = edge == null ? null : edge * shown;
      img.style.top = (zone ? i * band : (i + 1) * band - tall) + 'px';
      img.style.height = tall + 'px';
      img.style.zIndex = String(zone + 1);                                  // a higher scene lies over the one below
      img.style.objectPosition = (edge == null ? '50% ' : '0 ') + Math.round(SHOWS[zone] * 100) + '%';
      if (zone) {
        img.className = join.edge || 'mist';
        if (join.from) img.style.setProperty('--from', join.from * 100 + '%');
      }
    });
    const topOf = (zone) => (TOP - zone) * band;
    return {
      band,
      height: band * SCENES.length,
      floorOf: (score) => topOf(zoneOf(score)) + band,
      trunkX: (score) => looks[zoneOf(score)],
      yOf(score) {
        const zone = zoneOf(score);
        if (zone === TOP) return topOf(zone) + band * MOON_SPOT;
        const low = wide ? 0.84 : 0.92; // on a computer the frog stands on its perch: the pad must not hang off the tree's bottom
        return topOf(zone) + band * (low - (low - 0.14) * ((score - zone * ZONE) / ZONE));
      },
    };
  }

  root.FermiWorld = { createBackdrop, buildTree, perchFor, setPond, WIDE, trunkEdge, reedBox, branchBox };
})(typeof globalThis !== 'undefined' ? globalThis : this);
