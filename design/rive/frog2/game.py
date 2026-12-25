"""The pictures the game itself uses: the living frog's layers (puppet.js) and the painted tree in two parts (world.js).
Run after cut.py and design/home-v2/make.py: /usr/local/bin/python3 design/rive/frog2/game.py   (needs Pillow)"""
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
FROG, WORLD = ROOT / 'img' / 'puppet', ROOT / 'img' / 'world'
FROG.mkdir(exist_ok=True)
for f in sorted((HERE / 'art').glob('*.png')):
    big = f.stem in ('body', 'mouth', 'lids-half', 'lids-shut', 'lids-joy')   # painted: a light compression does not show
    Image.open(f).save(FROG / (f.stem + '.webp'), quality=88, alpha_quality=100, lossless=not big, method=6)
Image.open(HERE / 'still.webp').save(FROG / 'still.webp', quality=88, alpha_quality=100, method=6)
# The home screen shows only the pond, so the tree is cut in two: the pond part is loaded alone there.
CUT = 2.5                                                 # in tree widths from the top: TREE.cut in world.js
tree = Image.open(ROOT / 'design' / 'home-v2' / 'tree.webp').convert('RGB')
W, H = tree.size
y = round(CUT * W)
tree.crop((0, 0, W, y)).save(WORLD / 'tree-top.webp', quality=84, method=6)
tree.crop((0, y, W, H)).save(WORLD / 'tree-pond.webp', quality=84, method=6)
print(W, H, y, tree.getpixel((W // 2, H - 2)))
