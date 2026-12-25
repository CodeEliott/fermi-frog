# Home v2: mockups (21 Dec 2026)

One painted tree behind everything, instead of six pictures joined by mist. Not in the game yet.

- Look: `http://localhost:8127/design/home-v2/index.html`, launch config `fermi-mockups`.
- `tree-original.png`: Higgsfield, Nano Banana 3, 1:4 at 4k, 2 credits, prompt in `prompt-tree.txt`, with the pond, trunk,
  canopy, clouds and moon scenes of `design/world/` as references. `tree-alternative.png` is the straight-trunk version.
- `make.py` adds water under it for the menu.
- Menu: the dock (Eliott, 24 Dec 2026; lily pads and a signpost were the other two).
- The frog: `frog.js` plays `rive/fermi-frog.riv`, built from `design/rive/frog2` (`cut.py`, `rig.py`, then
  `rive design/rive/frog2 --publish --output-dir=$PWD/design/home-v2/rive`). On the free Rive plan the file opens with a splash screen.
  `rive/rive.js` and `rive.wasm` are @rive-app/canvas 2.61.0.
- The names and scores on the tree are made up.
