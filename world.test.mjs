// The world's pictures: every scene has a wide picture for a computer's screen. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import './world.js';

const World = globalThis.FermiWorld;

test('every scene has a wide picture, and the file is there', () => {
  assert.deepEqual(Object.keys(World.WIDE).sort(), ['canopy', 'clouds', 'moon', 'pond', 'reeds', 'trunk']);
  for (const name of Object.keys(World.WIDE)) {
    assert.ok(existsSync('img/world/' + name + '-wide.webp'), name + '-wide.webp is missing');
  }
});

test('every zone stands on a perch whose picture is there (the moon on its ground)', () => {
  for (let score = 0; score < 600; score += 100) {
    const kind = World.perchFor(score);
    if (score >= 500) assert.equal(kind, null);
    else assert.ok(existsSync('img/perch/' + kind + '.webp'), kind + '.webp is missing');
  }
  assert.equal(World.perchFor(150), 'reed'); // a clump of reeds from the bottom, no more a leaf on a thin stem
});

test('only the trunk and the canopy have a trunk, nearer the edge in the wide pictures', () => {
  assert.equal(World.trunkEdge(0, false), null);
  assert.equal(World.trunkEdge(1, true), null);
  for (const zone of [2, 3]) assert.ok(World.trunkEdge(zone, true) < World.trunkEdge(zone, false));
});

test('the branch grows out of the trunk and passes under the frog', () => {
  const at = { x: 500, y: 400, frog: 200, trunk: 100 };
  const b = World.branchBox(at);
  assert.equal(b.left, at.trunk);                        // it starts at the trunk's edge
  assert.ok(b.left + b.width > at.x + at.frog / 4);       // and goes on past the frog
  assert.ok(b.top < at.y && b.top + b.height > at.y);     // the frog's feet are on it
  assert.ok(b.tip < b.width);
  // a frog right next to the trunk: the branch still has room for its leafy end
  const close = World.branchBox({ ...at, trunk: 495 });
  assert.ok(close.left <= 495 && close.width >= close.tip - 1e-6);
});

test('the reeds reach from under the frog down to the bottom of the scene', () => {
  const at = { x: 200, y: 300, frog: 150, bottom: 400 };
  const r = World.reedBox(at);
  assert.ok(r.left < at.x && r.left + r.width > at.x);
  assert.ok(r.top < at.y);
  assert.ok(r.top + r.height >= at.bottom - 0.5);
  // a deep scene: the clump grows to reach the bottom
  const deep = World.reedBox({ ...at, bottom: 900 });
  assert.ok(deep.top + deep.height >= 899.5 && deep.width > r.width);
});

/* ---- the painted tree (home, result, leaderboard) ---- */

const { TREE } = World;

test('the painted tree is there, in two pictures', () => {
  for (const name of ['tree-top', 'tree-pond']) assert.ok(existsSync('img/world/' + name + '.webp'), name);
  assert.ok(TREE.cut > 0 && TREE.cut < TREE.places[0].y && TREE.places[0].y < TREE.height);
});

test('every zone has its place to land, higher than the zone below', () => {
  assert.equal(TREE.places.length, 6);
  TREE.places.forEach((place, i) => {
    assert.ok(place.x > 0 && place.x < 1);
    if (i) assert.ok(place.y < TREE.places[i - 1].y);
  });
});

test('on the tree, the player\'s frog stands on its zone\'s landing place', () => {
  for (const mine of [0, 60, 100, 199, 200, 340, 455, 500]) {
    assert.equal(World.treeRows(mine)(mine), TREE.places[Math.min(5, Math.floor(mine / 100))].y, String(mine));
  }
});

test('more points is never lower on the tree, whoever is looking', () => {
  for (const mine of [null, 0, 60, 100, 199, 340, 499, 500]) {
    const row = World.treeRows(mine);
    for (let s = 0; s < 500; s += 5) assert.ok(row(s + 5) <= row(s), mine + ': ' + s);
  }
});

test('the camera follows the trunk but never shows past the picture', () => {
  const view = { width: 390, tree: 780 };
  for (let y = 0; y <= 4.3; y += 0.05) {
    const x = World.treeCamera(y, view);
    assert.ok(x >= 0 && x <= 390, String(y));
  }
  for (const place of TREE.places) { // each landing place is well inside the window when it is in the middle of it
    const x = place.x * 780 - World.treeCamera(place.y, view);
    assert.ok(x > 50 && x < 340, JSON.stringify(place));
  }
  assert.equal(World.treeCamera(2, { width: 1280, tree: 1280 }), 0); // on a computer the whole width shows
});

test('the pond of the home screen keeps the frog above the buttons and under the title', () => {
  for (const [w, h, wide, head, dock] of [[390, 844, false, 260, 250], [375, 667, false, 240, 250], [320, 568, false, 210, 235], [390, 844, false, 260, 310], [1280, 900, true, 300, 260], [900, 544, true, 220, 250]]) {
    const p = World.pondLayout({ width: w, height: h, wide, head, dock });
    assert.ok(p.w >= w && p.h >= h, 'the picture covers the window');
    assert.ok(p.feet - p.frog > 0 && p.frog >= 90);
    const home = World.HOME[wide ? 'wide' : 'tall'];
    if (!wide) {
      assert.ok(p.feet + home.rim * p.h <= h - dock + 1, 'the whole pad is above the buttons');
      assert.ok(p.feet - p.frog >= head - 1 || p.frog === 90, 'the head is under the title');
    }
    assert.ok(Math.abs(p.left + home.pad.x * p.w - p.x) < 1, 'the painted pad is under the frog');
    assert.ok(p.left <= 0.5 && p.left + p.w >= w - 0.5 && p.top <= 0.5 && p.top + p.h >= h - 0.5, 'no edge of the picture shows');
  }
});

test('the home screen has its pond and the map of its water, wide and tall', () => {
  for (const name of ['home-wide', 'home-wide-map', 'home-tall', 'home-tall-map']) assert.ok(existsSync('img/world/' + name + '.webp'), name);
});
