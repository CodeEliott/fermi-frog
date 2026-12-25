# The realistic home screen (25 Dec 2026)

Eliott's reference is `source/ref.png`. Every other picture in `source/` was made from it with Higgsfield, Nano Banana 3
(about 11 credits in all): the prompt is in the `.txt` beside it, `gen.sh` sends it.

- `cut.py` cuts them into the game's files: the frog's layers (`img/puppet`), the wooden signs, icons and logo (`img/ui`),
  the pond and the map of its water (`img/world/home-*`). It replaces `design/rive/frog2`'s pictures in `img/puppet`.
- `frog-shut` and `frog-joy` are edits of `frog-base`, aligned to the pixel: only the eyes and the mouth differ.
- The signs are painted white in the source; `cut.py` gives them their colours, one Play sign per app colour.
- The water and the reeds move in `water.js`, the frog in `puppet.js`.
- Still pixel art: the round, the tree, the leaderboard, the profile, and the supporters' season ponds.
