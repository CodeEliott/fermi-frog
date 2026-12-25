"""Cut the realistic home screen's pictures. Run: /usr/local/bin/python3 design/real/cut.py [frog|parts|scene] (needs Pillow and numpy).
source/: Higgsfield, Nano Banana 3, one prompt per picture beside it (gen.sh). frog-shut and frog-joy are edits of frog-base, aligned to the
pixel, so only the eyes and the mouth differ. Writes into img/puppet, img/ui and img/world."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
HERE = Path(__file__).resolve().parent
SRC, IMG = HERE / 'source', HERE.parents[1] / 'img'
load = lambda n: Image.open(SRC / f'{n}.png').convert('RGBA')
blur = lambda im, r: im.filter(ImageFilter.GaussianBlur(r))
grow = lambda im, n: im.filter(ImageFilter.MaxFilter(n * 2 + 1))
OUT = 1024                                                # every frog layer is the same square

def save(im, path, size=None, q=88):
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(IMG / path, quality=q, method=6); print(path, im.size, (IMG / path).stat().st_size // 1024, 'KB')

def frog():
    base, shut, joy = load('frog-base'), load('frog-shut'), load('frog-joy')
    a = np.asarray(base).astype(int); rgb = a[..., :3]
    pale = ((rgb.max(2) - rgb.min(2) < 42) & (rgb.min(2) > 120) & (a[..., 3] > 200))
    def eye(box, seeds):                                  # the painted eyeball: pale pixels joined to the seeds
        m = Image.new('L', base.size, 0); m.paste(Image.fromarray((pale * 200).astype('uint8')).crop(box), box[:2])
        for s in seeds:
            if m.getpixel(s): ImageDraw.floodfill(m, s, 255)
            else: print('seed off the eye', s)
        return m.point(lambda v: 255 * (v == 255)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3))
    L = eye((690, 440, 990, 730), [(860, 590), (709, 640)]); R = eye((1240, 430, 1452, 700), [(1340, 570)])
    print('eyes', L.getbbox(), R.getbbox())
    holes = blur(ImageChops.lighter(L, R), 1.2)
    # the eyeballs, spread under the glasses and the skin so that no gap ever shows
    ball = np.asarray(base.convert('RGB')).astype(float); m = np.asarray(ImageChops.lighter(L, R).filter(ImageFilter.MinFilter(7))).astype(float) / 255
    whites = ball * m[..., None]; w = m.copy()
    for _ in range(5):
        wb = np.asarray(blur(Image.fromarray((w * 255).astype('uint8')), 9)).astype(float) / 255
        cb = np.stack([np.asarray(blur(Image.fromarray(np.clip(whites[..., k], 0, 255).astype('uint8')), 9)) for k in range(3)], -1).astype(float)
        fill = (w < .5) & (wb > .03); whites[fill] = (cb[fill] / wb[fill][:, None]).clip(0, 255); w[fill] = 1
    whites = Image.fromarray(np.clip(whites * [1, .985, .94], 0, 255).astype('uint8')).convert('RGBA')
    whites.putalpha(ImageChops.multiply(grow(ImageChops.lighter(L, R), 12), base.getchannel('A')))
    body = base.copy(); body.putalpha(ImageChops.multiply(base.getchannel('A'), ImageChops.invert(holes)))
    lids = ImageChops.lighter(blur(grow(ImageChops.lighter(L, R), 7), 3), holes)
    def eyes(other):
        out = other.copy(); out.putalpha(ImageChops.multiply(lids, other.getchannel('A'))); return out
    def lower(img):                                       # the mouth: whatever changed under the nose
        box = (600, 760, 1560, 1130)
        d = ImageChops.difference(base.convert('RGB'), img.convert('RGB')).convert('L').point(lambda v: 255 * (v > 14))
        keep = Image.new('L', d.size, 0); keep.paste(d.crop(box), box[:2])
        keep = keep.filter(ImageFilter.MinFilter(3)); out = img.copy()
        out.putalpha(ImageChops.multiply(blur(grow(keep, 10), 5), img.getchannel('A'))); return out
    half = Image.new('RGBA', base.size)                   # the lids half way down, with the crease as their edge
    for m_ in (L, R):
        x0, y0, x1, y1 = m_.getbbox(); cut = y0 + (y1 - y0) * .47; bow = (y1 - y0) * .1
        edge = Image.new('L', base.size, 0); d = ImageDraw.Draw(edge)
        curve = [(x, cut + bow * (1 - ((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2)) for x in range(x0 - 20, x1 + 21, 4)]
        d.polygon([(x0 - 20, y0 - 30), *curve, (x1 + 20, y0 - 30)], fill=255)
        zone = Image.new('L', base.size, 0); zone.paste(lids.crop((x0 - 20, y0 - 20, x1 + 20, y1 + 20)), (x0 - 20, y0 - 20))
        lid = shut.copy(); lid.putalpha(ImageChops.multiply(ImageChops.multiply(blur(edge, 1), zone), shut.getchannel('A')))
        line = Image.new('L', base.size, 0); ImageDraw.Draw(line).line(curve, fill=235, width=9)
        shade = Image.new('L', base.size, 0); ImageDraw.Draw(shade).line([(x, y + 12) for x, y in curve], fill=110, width=26)
        for mask, c in ((blur(shade, 8), (48, 44, 30)), (blur(line, 1.5), (43, 52, 20))):
            half.paste(Image.new('RGBA', base.size, (*c, 255)), (0, 0), ImageChops.multiply(ImageChops.multiply(mask, holes), base.getchannel('A')))
        half.alpha_composite(lid)
    def pupil(w, h):                                      # brown iris with fine fibres, black pupil, the sun's glint
        S = 4; W, H = w * S, h * S; y, x = np.mgrid[0:H, 0:W]; u, v = (x + .5) / W * 2 - 1, (y + .5) / H * 2 - 1
        r, t = np.hypot(u, v), np.arctan2(v, u); rng = np.random.default_rng(4)
        fib = sum(np.sin(t * k + p) * s for k, p, s in zip(rng.integers(17, 90, 9), rng.uniform(0, 6.3, 9), rng.uniform(.3, 1, 9))) / 5
        lit = .62 + .5 * np.clip(v * .8 - u * .35 + .15, 0, 1) + fib * .13
        col = np.array([134, 82, 36]) * lit[..., None]
        col *= (1 - .8 * np.clip((r - .76) / .22, 0, 1))[..., None]
        k = np.clip((r - .6) / .05, 0, 1)[..., None]; col = col * k + np.array([13, 10, 9]) * (1 - k)
        for cx, cy, s, o in ((.3, -.36, .2, .97), (-.34, .4, .1, .4)):
            g = np.clip((s - np.hypot(u - cx, v - cy)) / .035, 0, 1)[..., None] * o; col = col * (1 - g) + np.array([255, 252, 242]) * g
        al = np.clip((1 - r) / .045, 0, 1) * 255
        return Image.fromarray(np.dstack([col.clip(0, 255), al]).astype('uint8')).resize((w, h), Image.LANCZOS)
    pl, pr = pupil(132, 138), pupil(106, 134)
    for n, im in (('whites', whites), ('body', body), ('lids-shut', eyes(shut)), ('lids-joy', eyes(joy)), ('lids-half', half), ('mouth', lower(joy))):
        save(im, f'puppet/{n}.webp', (OUT, OUT))
    save(pl, 'puppet/pupil-left.webp', q=92); save(pr, 'puppet/pupil-right.webp', q=92)
    c = lambda m: ((m.getbbox()[0] + m.getbbox()[2]) / 2, (m.getbbox()[1] + m.getbbox()[3]) / 2)
    still = whites.copy()                                 # one flat picture: before the layers load, and for less motion
    for p, m, dx, dy in ((pl, L, 6, 24), (pr, R, 4, 24)):
        x, y = c(m); lay = Image.new('RGBA', base.size); lay.paste(p, (round(x + dx - p.width / 2), round(y + dy - p.height / 2))); still.alpha_composite(lay)
    still.alpha_composite(body); save(still, 'puppet/still.webp', (OUT, OUT))
    save(still.crop((440, 300, 1700, 1560)), 'puppet/face.webp', (256, 256))
    print('centres %', [round(v / 20.48, 2) for m in (L, R) for v in c(m)])
    sheet = load('fly'); half_w = sheet.width // 2
    parts = [sheet.crop((0, 0, half_w, sheet.height)), sheet.crop((half_w, 0, sheet.width, sheet.height))]
    bb = [p.getchannel('A').point(lambda v: 255 * (v > 50)).getbbox() for p in parts]; print('flies', bb)
    # the second body is a little lower or higher: line both up by the left eye (the leftmost red pixels)
    red = []
    for p in parts:
        q = np.asarray(p).astype(int); ys, xs = np.nonzero((q[..., 0] > 150) & (q[..., 1] < 90) & (q[..., 2] < 90) & (q[..., 3] > 200)); red.append((np.percentile(xs, 1), np.percentile(ys, 1)))
    off = [round(red[1][k] - red[0][k]) for k in (0, 1)]; b1 = [bb[1][k] - off[k % 2] for k in range(4)]
    x0, y0, x1, y1 = min(bb[0][0], b1[0]), min(bb[0][1], b1[1]), max(bb[0][2], b1[2]), max(bb[0][3], b1[3])
    for p, (dx, dy), n in ((parts[0], (0, 0), 'fly-up'), (parts[1], off, 'fly-down')):
        im = p.crop((x0 + dx, y0 + dy, x1 + dx, y1 + dy)); save(im, f'puppet/{n}.webp', (240, round(240 * im.height / im.width)))

def parts():
    solid = lambda im: im.getchannel('A').point(lambda v: 255 * (v > 40)).getbbox()
    def pieces(name, rows):                               # objects in rows, split at the empty gaps
        im = load(name); A = np.asarray(im.getchannel('A')) > 40; out = []
        runs = lambda on, gap: [(s[0], s[-1] + 1) for s in np.split(np.nonzero(on)[0], np.nonzero(np.diff(np.nonzero(on)[0]) > gap)[0] + 1)]
        for y0, y1 in runs(A.any(1), 8)[:rows]:
            for x0, x1 in runs(A[y0:y1].any(0), 8): 
                if (x1 - x0) * (y1 - y0) > 8000: o = im.crop((x0, y0, x1, y1)); out.append(o.crop(solid(o)))
        return out
    wide, tile = pieces('boards', 9); print('boards', wide.size, tile.size)
    def tint(im, c):                                      # paint the white face; bare wood and moss keep their colours
        a = np.asarray(im).astype(float); rgb = a[..., :3]; sat = (rgb.max(2) - rgb.min(2)) / (rgb.max(2) + 1)
        k = np.clip((.30 - sat) / .14, 0, 1) * np.clip((rgb.max(2) - 110) / 60, 0, 1)
        k = np.asarray(blur(Image.fromarray((k * 255).astype('uint8')), 1.5)).astype(float)[..., None] / 255
        grain = (rgb.mean(2, keepdims=True) / 238).clip(0, 1.04) ** 1.35
        a[..., :3] = rgb * (1 - k) + np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) * grain * k
        return Image.fromarray(a.clip(0, 255).astype('uint8'))
    half = lambda im: (im.width // 2, im.height // 2)
    w, h = tile.size; N, F = 720, 90                       # a narrower tile, as the buttons are: its two mossy ends, joined with a soft seam
    ramp = np.clip((np.arange(N) - (N - F) / 2) / F, 0, 1)[None, :, None]
    ends = [np.asarray(tile.crop(b)).astype(float) for b in ((0, 0, N, h), (w - N, 0, w, h))]
    tile = Image.fromarray((ends[0] * (1 - ramp) + ends[1] * ramp).astype('uint8'))
    for n, c in {'pond': '#BA415C', 'reeds': '#E2A33A', 'lotus': '#EDA0B4', 'dusk': '#DE7C4C', 'moon': '#9DB4D8'}.items():
        save(tint(wide, c), f'ui/board-{n}.webp', half(wide))
    flip = tile.transpose(Image.FLIP_LEFT_RIGHT)
    bare = tile.copy(); w, h = tile.size; bare.paste(flip.crop((w // 2, h // 2, w, h)), (w // 2, h // 2))  # moss on one corner only
    for n, im, c in (('cream', tile, '#F1E8D0'), ('green', flip, '#9DBB62'), ('honey', bare, '#E8BC55')): save(tint(im, c), f'ui/tile-{n}.webp', half(im))
    for n, im in zip(('notepad', 'stopwatch', 'cup', 'lily', 'disc'), sorted(pieces('icons', 2), key=lambda i: 0)):
        if n == 'disc': im = tint(im, '#F1E8D0')
        s = 240 / max(im.size); save(im, f'ui/icon-{n}.webp', (round(im.width * s), round(im.height * s)))
    logo = load('logo'); logo = logo.crop(solid(logo)); save(logo, 'ui/logo-wood.webp', (960, round(960 * logo.height / logo.width)))

def scene():
    for n, (w, h) in (('wide', (2560, 1440)), ('tall', (1296, 2304))):
        save(load(f'pond-{n}').convert('RGB'), f'world/home-{n}.webp', (w, h), 82)
        W, H = w // 2, h // 2
        water = blur(load(f'water-{n}').convert('L').resize((W, H), Image.LANCZOS).point(lambda v: 255 * (v > 128)).filter(ImageFilter.MinFilter(3)), 1.2)
        y, x = np.mgrid[0:H, 0:W]; x, y = x / W, y / H     # green: how much the reeds sway, none at the waterline, most at their tips
        inner, foot = (.17, .56) if n == 'wide' else (.13, .5)
        side = np.clip(1 - np.minimum(x, 1 - x) / inner, 0, 1); side = side * side * (3 - 2 * side); up = np.clip((foot - y) / foot, 0, 1) ** 1.4
        sway = Image.fromarray((side * up * 255).astype('uint8'))
        save(Image.merge('RGB', (water, sway, Image.new('L', (W, H)))), f'world/home-{n}-map.webp', None, 90)

for step in (sys.argv[1:] or ['frog', 'parts', 'scene']): globals()[step]()
