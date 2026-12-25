/* Fermi Frog: the world.
   Six realistic scenes (design/real), one per zone of height: pond, reeds, trunk, canopy, clouds, moon.
   On a computer, every scene shows its wide version instead.

   In a round, the scene behind the frog is the scene of its zone. Inside a zone the picture slides
   slowly: a higher score shows a higher part of it. When the frog climbs into the next zone,
   the next scene comes down from above.

   The result and the leaderboard show the painted tree instead: one tall picture, from the pond to the
   moon, so the trunk is one trunk all the way up. The home screen has its own realistic pond
   (design/real), whose water moves (water.js).

   (Earlier worlds are kept: one drawn in code in design/archive, one made of two pictures in design/world/v1-*.) */
(function (root) {
  'use strict';

  const SCENES = ['pond', 'reeds', 'trunk', 'canopy', 'clouds', 'moon']; // from the bottom of the world to the top
  const ZONE = 100;          // points in one zone
  const TOP = SCENES.length - 1;
  const RATIO = 1920 / 1080; // every scene: height divided by width
  // Every scene also has a wide picture, for a computer's screen (its height divided by width)
  const WIDE = { pond: 1200 / 2800, reeds: 1200 / 2800, trunk: 1200 / 2800, canopy: 1200 / 2800, clouds: 1200 / 2800, moon: 1200 / 2800 };
  const MOON_FEET = 0.68;    // on the moon, the frog's feet are this far down the picture: on the flat ground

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
  // that have one (measured on the pictures, a little inside the bark: the branch's end fades into it). A branch grows out of it there, and the climbing frog holds on to it.
  const TRUNK_EDGE = { trunk: { tall: 0.25, wide: 0.066 }, canopy: { tall: 0.14, wide: 0.055 } };
  const trunkEdge = (zone, wide) => { const e = TRUNK_EDGE[SCENES[zone]]; return e ? (wide ? e.wide : e.tall) : null; };

  // Where the two perches that belong to the scene go. `at` is the frog: its feet (x, y) and its width, in pixels,
  // and either where the trunk's edge is or how far down the scene goes. Everything is in pixels of img/perch.
  // The reeds: a clump that rises from the bottom of the scene, the frog on the blade that bends over (at x, y).
  const REED = { w: 720, h: 1039, x: 425, y: 440 };
  function reedBox(at) {
    const ratio = REED.h / REED.w;
    const width = Math.max(at.frog * 1.25, (at.bottom - at.y) / (ratio * (1 - REED.y / REED.h)));
    return { left: at.x - width * REED.x / REED.w, top: at.y - width * ratio * REED.y / REED.h, width, height: width * ratio };
  }
  // The branch: its left end, cut straight, is laid against the trunk's edge; its middle is plain bark, stretched to
  // reach the frog; its right end (the last `tip` pixels) thins into leaves, with the frog `seat` pixels into it.
  const BRANCH = { h: 290, top: 112, tip: 300, seat: 40 };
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

  /* ---------- the painted tree: result and leaderboard ---------- */

  // Every place is in tree widths (1 = the picture's width), from the picture's top left corner. Measured on the painting.
  const TREE = {
    height: 6604 / 1536,
    cut: 2.5, // the picture is in two files that meet here (design/real/cut.py)
    // where a frog stands in each zone: the lily pad, the mossy ledge, the mushroom, the nest, the cloud, the branch by the moon
    places: [{ x: 0.328, y: 3.81 }, { x: 0.81, y: 2.926 }, { x: 0.219, y: 2.312 }, { x: 0.787, y: 1.697 }, { x: 0.375, y: 0.973 }, { x: 0.726, y: 0.526 }],
    // where each zone begins, and its wooden sign (none for the pond: every frog starts there)
    floors: [3.95, 3.078, 2.467, 1.996, 1.347, 0.783],
    signs: [null, 0.4, 0.488, 0.27, 0.497, 0.362],
    // where a phone's camera looks, from the bottom up: [height, across]. It sways with the trunk and the landing places.
    path: [[4.3, 0.328], [3.35, 0.33], [2.95, 0.7], [2.32, 0.27], [1.72, 0.74], [1, 0.36], [0.45, 0.66], [0, 0.66]],
  };

  // The row of a score on the tree. The player's own score (`mine`, or null) is exactly on its zone's landing place,
  // and the others are spread above and below it, so more points is never lower.
  function treeRows(mine) {
    const stops = TREE.floors.slice(0, TOP).map((y, zone) => [zone * ZONE, y]);
    stops.push([TOP * ZONE, TREE.places[TOP].y]);
    if (mine != null) {
      const at = stops.findIndex(([score]) => score >= mine), own = [mine, TREE.places[zoneOf(mine)].y];
      stops.splice(at < 0 ? stops.length : at, at >= 0 && stops[at][0] === mine ? 1 : 0, own);
    }
    return (score) => {
      const i = stops.findIndex(([top]) => top >= score);
      if (i < 1) return stops[i < 0 ? stops.length - 1 : 0][1];
      const [a, b] = [stops[i - 1], stops[i]];
      return a[1] + (b[1] - a[1]) * ((score - a[0]) / (b[0] - a[0]));
    };
  }

  // Where the camera's path is across the tree, at the height `y`. Smooth from one point to the next.
  function treePath(y) {
    const i = Math.max(1, TREE.path.findIndex(([top]) => top <= y)), [a, b] = [TREE.path[i - 1], TREE.path[i]];
    const t = clamp((a[0] - y) / (a[0] - b[0]), 0, 1);
    return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
  }

  // How far the tree slides to the left when `y` is in the middle of a window `width` pixels wide, the tree being `tree` wide.
  const treeCamera = (y, { width, tree }) => clamp(treePath(y) * tree - width / 2, 0, tree - width);

  // Lay the painted tree inside `el`, for a window `width` pixels wide. A computer shows it from edge to edge;
  // on a phone it is twice as wide as the window, and the camera follows the trunk.
  function buildTree(el, width, wide) {
    const tree = wide ? width : width * 2, cut = Math.round(TREE.cut * tree), height = Math.round(TREE.height * tree);
    if (!el.children.length) el.append(picture('tree-top'), picture('tree-pond'));
    const [top, pond] = el.children;
    Object.assign(top.style, { width: tree + 'px', height: cut + 'px' });
    Object.assign(pond.style, { width: tree + 'px', height: height - cut + 'px', top: cut + 'px' });
    Object.assign(el.style, { width: tree + 'px', height: height + 'px' });
    return { tree, height };
  }

  /* ---------- the home screen's pond: one realistic picture, wide or tall (design/real) ---------- */

  // `ratio`: width divided by height. `pad`: the middle of the big lily pad, in shares of the picture. `across`: the pad's width, `rim`:
  // from its middle down to the water in front of it, `lift`: how high it stands over the water, all in shares of the picture's height.
  const HOME = {
    wide: { ratio: 16 / 9, pad: { x: 0.325, y: 0.64 }, across: 0.644, rim: 0.112, lift: 0.045 },
    tall: { ratio: 9 / 16, pad: { x: 0.5, y: 0.655 }, across: 0.438, rim: 0.075, lift: 0.025 },
  };

  // Where that picture goes so that the frog, on the painted lily pad, sits above the buttons (`dock` pixels, on a phone)
  // and under the title (`head` pixels). On a computer both are on the right, and the frog on the left.
  // Returns the picture's box (left, top, w, h), the frog's feet (x, feet) and its height.
  function pondLayout({ width, height, wide, head, dock }) {
    const { ratio, pad, across, rim } = HOME[wide ? 'wide' : 'tall'];
    let h = Math.max(height, width / ratio), feet = pad.y * h - (h - height) * 0.7;
    if (!wide) { // the pad goes up when the buttons need the room, and the picture grows to still reach the bottom
      for (let i = 0; i < 8; i++) {
        feet = Math.min(pad.y * h, height - dock - rim * h);
        h = Math.max(h, (height - feet) / (1 - pad.y));
      }
    }
    const w = h * ratio, x = wide ? clamp(width * 0.29, width - w + pad.x * w, pad.x * w) : width / 2;
    const frog = clamp((wide ? 0.54 : 0.58) * across * h, 90, wide ? feet * 0.8 : Math.max(90, feet - head));
    return { w, h, left: x - pad.x * w, top: feet - pad.y * h, x, feet, frog };
  }

  // Paint the home screen's pond inside `el`. A supporter's season (setPond) has its own pond, which fills the window
  // instead, and the frog needs a lily pad. Returns true when the pad is already in the picture.
  function buildPond(el, at, wide) {
    const painted = pondName === 'pond', name = painted ? 'home-' + (wide ? 'wide' : 'tall') : pondName + (wide ? '-wide' : '');
    if (el.dataset.name !== name) { el.dataset.name = name; el.replaceChildren(picture(name)); }
    Object.assign(el.firstChild.style, painted
      ? { width: at.w + 'px', height: at.h + 'px', left: at.left + 'px', top: at.top + 'px' }
      : { width: '100%', height: '100%', left: '0', top: '0', objectFit: 'cover', objectPosition: '50% 100%' });
    return painted;
  }

  root.FermiWorld = { createBackdrop, TREE, treeRows, treePath, treeCamera, buildTree, HOME, pondLayout, buildPond, perchFor, setPond, WIDE, trunkEdge, reedBox, branchBox };
})(typeof globalThis !== 'undefined' ? globalThis : this);
