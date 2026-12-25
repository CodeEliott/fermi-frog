# The realistic pictures (25 Dec 2026)

Eliott's reference is `source/ref.png`. Every other picture in `source/` was made from it with Higgsfield, Nano Banana 3
(about 11 credits for the home, about 32 for the rest): the prompt is in the `.txt` beside it, `gen.sh` sends it.

- `cut.py` cuts them into the game's files: the frog's layers (`img/puppet`), the wooden signs, icons and logo (`img/ui`),
  the pond and the map of its water (`img/world/home-*`). It replaces `design/rive/frog2`'s pictures in `img/puppet`.
- `frog-shut` and `frog-joy` are edits of `frog-base`, aligned to the pixel: only the eyes and the mouth differ.
- The signs are painted white in the source; `cut.py` gives them their colours, one Play sign per app colour.
- The water and the reeds move in `water.js`, the frog in `puppet.js`.
- `source/world`: the tree and the scenes, tall and wide. `source/frogs`: the poses. `source/things`: badges, perches, leaves, keys, wood.
- Their full-size `.png` stay on Eliott's computer (about 210 MB). Git has them as `.webp`; `cut.py` reads either one.
- To rid a repaint of its pixel-art blocks, blur the old picture first and ask for the same scene, sharp: asking for "real leaves" was not enough.
