# Rive mockups (12 Dec 2026)

Three interactive scenes made from our own pixel frog, cut into layers by `cut.py`. Nothing here is in the game yet.

- `friend/`: the frog on its pad. Hold anywhere and its eyes follow; tap the frog, the fly or the pad.
- `answer/`: the play screen. Drag the scale, pick a width, "Catch it". The card and the buttons are pictures.
- `home/`: the screen before Play. It hops hello, dozes after 9 quiet seconds, and leaps away on Play.

Open one (a window that updates when a file is saved): `~/.rive/bin/rive design/rive/friend`

The `.rml` files are the scenes, edited by hand. `cut.py` only makes the pictures in `art/` (needs Pillow).
There are no scripts in the scenes, so the built file needs no signature. Writing it to disk needs `rive login`.
