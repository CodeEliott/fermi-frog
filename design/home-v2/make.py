"""Tree picture for the home mockups: the painting (2048 x 8192), plus more water under it for the menu.
Run: /usr/local/bin/python3 design/home-v2/make.py   (needs Pillow)"""
from pathlib import Path
import random
from PIL import Image, ImageDraw
HERE = Path(__file__).resolve().parent
art = Image.open(HERE / 'tree-original.png').convert('RGB')
W, H = art.size
MORE, CELL = int(W * .3), 8
out = Image.new('RGB', (W, H + MORE))
out.paste(art)
water = art.crop((1040, H - 24, 1200, H)).resize((1, 1), Image.BOX).getpixel((0, 0))
deep = (18, 62, 82)
d, r = ImageDraw.Draw(out), random.Random(7)
mix = lambda a, b, t: tuple(round(x + (y - x) * t) for x, y in zip(a, b))
rows = MORE // CELL + 1
for i in range(rows):
    t = round(i / rows * 9) / 9                       # flat bands, as in the painting
    y = H + i * CELL
    d.rectangle((0, y, W, y + CELL), fill=mix(water, deep, t))
    for _ in range(3):                                # ripples: short flat dashes
        x, n = r.randrange(0, W, CELL), r.randrange(6, 34) * CELL
        d.rectangle((x, y, x + n, y + CELL - 1), fill=mix(mix(water, deep, t), r.choice([(120, 190, 195), deep]), .28))
# The big lily pad, cut out of the painting itself, to cover the edge below.
# A pad is greener than it is blue, the water is bluer than it is green; the largest green patch is the pad.
box = (280, 7560, 1070, 8010)
crop = art.crop(box)
cw, ch = crop.size
px = crop.load()
green = Image.new('L', crop.size, 0)
gp = green.load()
for y in range(ch):
    for x in range(cw):
        c = px[x, y]
        if c[1] > c[2] + 12: gp[x, y] = 255
ImageDraw.floodfill(green, (cw // 2, ch // 2), 128)
green = green.point(lambda v: 255 if v == 128 else 0)
hull = green.load()
for y in range(ch):                                   # fill the holes inside the pad, row by row
    xs = [x for x in range(cw) if hull[x, y]]
    if xs:
        for x in range(xs[0], xs[-1] + 1): hull[x, y] = 255
pad = crop.convert('RGBA')
pad.putalpha(green)
pad = pad.crop(green.getbbox())
# the same pad over the edge where the painting stops, so no leaf is cut in half
for x, size, flip in ((-120, 420, 0), (1350, 380, 1), (1690, 460, 0)):
    leaf = pad.resize((size, round(size * pad.height / pad.width)), Image.LANCZOS)
    if flip: leaf = leaf.transpose(Image.FLIP_LEFT_RIGHT)
    out.paste(leaf, (x, H - leaf.height // 2 - 20), leaf)
out.resize((1536, round((H + MORE) * .75)), Image.LANCZOS).save(HERE / 'tree.webp', quality=84, method=4)
