"""Cut the detailed frog into layers. Run: /usr/local/bin/python3 design/rive/frog2/cut.py (needs Pillow), then rig.py.
source/: Higgsfield, Nano Banana 3. base has blank eyeballs; shut and joy are edits of base, so only the eyes and mouth differ."""
from pathlib import Path
import json
from PIL import Image, ImageChops, ImageDraw, ImageFilter
HERE = Path(__file__).resolve().parent
ART = HERE / 'art'
N, PX = 188, 4                                            # cells across the picture, pixels per cell
load = lambda n: Image.open(HERE / f'source/{n}.png').convert('RGBA').resize((N * PX,) * 2, Image.LANCZOS)
base, shut, joy = load('base'), load('shut'), load('joy')
base.putalpha(base.getchannel('A').point(lambda v: 0 if v < 40 else v))

def flood(x, y):
    im = base.convert('RGB'); ImageDraw.floodfill(im, (int(x * PX), int(y * PX)), (255, 0, 255), thresh=70)
    r, g, b = im.split()
    return ImageChops.multiply(ImageChops.multiply(r.point(lambda v: 255 * (v == 255)), g.point(lambda v: 255 * (v == 0))), b.point(lambda v: 255 * (v == 255)))
left, right = flood(79, 47), flood(128, 40)
L, R = left.getbbox(), right.getbbox()
print('eyes, in cells', [round(v / PX, 1) for v in L], [round(v / PX, 1) for v in R])
holes = ImageChops.lighter(left, right)
body = base.copy()
body.putalpha(ImageChops.multiply(base.getchannel('A'), ImageChops.invert(holes)))
body.save(ART / 'body.png')

def changed(other, box):
    d = ImageChops.difference(base.convert('RGB'), other.convert('RGB')).convert('L').point(lambda v: 255 if v > 22 else 0)
    keep = Image.new('L', d.size, 0); keep.paste(d.crop(box), box[:2])
    keep = keep.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(3))
    out = other.copy(); out.putalpha(ImageChops.multiply(keep, base.getchannel('A'))); return out
pad = lambda b, n: (b[0] - n, b[1] - n, b[2] + n, b[3] + n)
def eyes(other):
    out = Image.new('RGBA', base.size); 
    for b in (L, R): out.alpha_composite(changed(other, pad(b, 5)))
    hole = other.copy(); hole.putalpha(holes); out.alpha_composite(hole); return out
eyes(shut).save(ART / 'lids-shut.png'); eyes(joy).save(ART / 'lids-joy.png')
changed(joy, tuple(v * PX for v in (55, 64, 150, 101))).save(ART / 'mouth.png')
half = Image.new('RGBA', base.size)
for m, b in ((left, L), (right, R)):                      # the lid's plain top, down to the middle, with a dark edge
    cut, mask = b[1] + round((b[3] - b[1]) * .5), Image.new('L', base.size, 0)
    mask.paste(m.crop((0, 0, base.width, cut)), (0, 0))
    lid = shut.copy(); lid.putalpha(mask); half.alpha_composite(lid)
    line = Image.new('L', base.size, 0); line.paste(m.crop((0, cut, base.width, cut + PX)), (0, cut))
    half.paste((52, 66, 34, 255), (0, 0), line)
half.save(ART / 'lids-half.png')

def cells(w, h, rule):
    im = Image.new('RGBA', (w, h)); 
    for y in range(h):
        for x in range(w):
            c = rule(x, y)
            if c: im.putpixel((x, y), c)
    return im.resize((w * PX, h * PX), Image.NEAREST)
INK, IRIS, GLINT = (30, 26, 24, 255), (92, 62, 30, 255), (255, 248, 226, 255)
def pupil(rx, ry):
    w, h = round(rx * 2), round(ry * 2)
    def rule(x, y):
        d = ((x + .5 - w / 2) / rx) ** 2 + ((y + .5 - h / 2) / ry) ** 2
        if d > 1: return None
        if w * .55 <= x < w * .55 + 3 and 2 <= y < 5: return GLINT
        if x == round(w * .3) and y == h - 4: return GLINT
        return IRIS if d > .66 and y > h * .5 else INK
    return cells(w, h, rule)
pupil(6.5, 7).save(ART / 'pupil-left.png'); pupil(4.5, 6).save(ART / 'pupil-right.png')
PINK, LIT, EDGE = (222, 112, 108, 255), (240, 150, 140, 255), (110, 44, 48, 255)
Image.new('RGBA', (40, 24), EDGE).save(ART / 'tongue.png')
t = Image.open(ART / 'tongue.png'); t.paste(PINK, (0, 4, 40, 20)); t.paste(LIT, (0, 4, 40, 8)); t.save(ART / 'tongue.png')
cells(10, 10, lambda x, y: (lambda d: None if d > 25 else EDGE if d > 15 else LIT if y < 4 else PINK)((x - 4.5) ** 2 + (y - 4.5) ** 2)).save(ART / 'tongue-tip.png')
def glyph(rows):                                          # cream letters with a dark edge all around
    w, h = max(map(len, rows)), len(rows)
    on = lambda x, y: 0 <= y < h and 0 <= x < len(rows[y]) and rows[y][x] == '#'
    return cells(w + 2, h + 2, lambda x, y: GLINT if on(x - 1, y - 1) else (38, 48, 30, 255) if any(on(x - 1 + a, y - 1 + b) for a in (-1, 0, 1) for b in (-1, 0, 1)) else None)
glyph([' ##### ', '#######', '##   ##', '     ##', '    ###', '   ### ', '  ###  ', '  ##   ', '       ', '  ##   ', '  ##   ']).save(ART / 'question.png')
z = lambda n: glyph(['#' * n] + [' ' * (n - 1 - i - 1) + '##' for i in range(n - 2)] + ['#' * n])
zs = Image.new('RGBA', (30 * PX, 30 * PX))
for n, x, y in ((5, 0, 22), (6, 8, 12), (8, 18, 0)): zs.alpha_composite(z(n), (x * PX, y * PX))
zs.save(ART / 'zs.png')
fly = Image.open(HERE / 'source/fly.png').convert('RGBA'); half_w = fly.width // 2
one, two = fly.crop((0, 0, half_w, fly.height)), fly.crop((half_w, 0, half_w * 2, fly.height))
solid = lambda im: im.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
a, b = solid(one), solid(two); print('fly', a, b)
box = (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))
for im, n in ((one, 'fly-up'), (two, 'fly-down')):
    im = im.crop(box); im = im.resize((36, round(36 * im.height / im.width)), Image.LANCZOS)
    im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 70 else min(255, v + 60)))
    im.resize((im.width * PX, im.height * PX), Image.NEAREST).save(ART / f'{n}.png')

c = lambda b: [(b[0] + b[2]) / 2 / PX, (b[1] + b[3]) / 2 / PX, (b[2] - b[0]) / 2 / PX, (b[3] - b[1]) / 2 / PX]
(HERE / 'eyes.json').write_text(json.dumps({'left': c(L), 'right': c((R[0], R[1], R[2], R[1] + round((R[2] - R[0]) * 1.25))), 'mouth': [106, 82], 'feet': [91.5, 168], 'reach': [[6, 4.4], [5.8, 4.6]]}))
print((HERE / 'eyes.json').read_text())
# the frog as one still picture, looking at its notepad: shown until Rive has loaded, and to players who ask for less motion
E_ = json.loads((HERE / 'eyes.json').read_text())
still = Image.new('RGBA', base.size); still.paste((251, 245, 228, 255), (0, 0), holes)
for side, i, dx, dy in (('left', 0, 2, 2.5), ('right', 1, 1.5, 2)):
    p = Image.open(ART / f'pupil-{side}.png'); layer = Image.new('RGBA', base.size)
    layer.paste(p, (round((E_[side][0] + dx) * PX - p.width / 2), round((E_[side][1] + dy) * PX - p.height / 2)))
    still.alpha_composite(layer)
still.alpha_composite(body)
still.save(HERE / 'still.webp', quality=92)
