"""Cut the "think" frog into layers for the Rive mockups, like the parts of a paper puppet.

Every layer is saved on the same 334 x 337 canvas, so all of them sit at the same x and y in the scene.
Run: /usr/local/bin/python3 design/rive/cut.py   (needs Pillow)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / 'friend' / 'art'
CELL = 2.9  # one "pixel" of the drawing, in real pixels

NAVY, GREEN, LIME = (4, 5, 36, 255), (0, 181, 62, 255), (95, 231, 83, 255)
TEAL, SHADE, WHITE = (4, 122, 89, 255), (5, 150, 62, 255), (252, 254, 252, 255)
MAROON, RED, PINK = (74, 13, 43, 255), (226, 62, 66, 255), (255, 120, 128, 255)

still = Image.open(ROOT / 'img/frog-plain/think.webp').convert('RGBA')
W, H = still.size

# the eyes: centre and half sizes of the white
EYES = [(142.5, 83.5, 20.5, 20.5), (231.5, 81, 14.6, 20)]


def paint(image, rule, box):
    """Colour whole cells: rule(x, y) gives a colour, or None to leave the cell alone."""
    px = image.load()
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            cx, cy = (int(x / CELL) + .5) * CELL, (int(y / CELL) + .5) * CELL
            colour = rule(cx, cy)
            if colour:
                px[x, y] = colour


def blank():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))


def inside(x, y, eye, grow=0.0):
    cx, cy, rx, ry = eye
    return ((x - cx) / (rx + grow)) ** 2 + ((y - cy) / (ry + grow)) ** 2 <= 1


def save(image, name):
    image.save(OUT / (name + '.png'), optimize=True)


# 1. the glasses, lifted off the face: rims, glass and bridge
glasses = blank()
LENSES = [(177, 102.3, 16.5, 16.2), (230, 102.5, 14.2, 14.5)]
src, dst = still.load(), glasses.load()
for y in range(84, 122):
    for x in range(156, 248):
        r, g, b, a = src[x, y]
        lens = any(inside(x, y, l) for l in LENSES)
        bridge = 190 <= x <= 219 and 93 <= y <= 102 and r + g + b < 190
        if lens or bridge:
            dst[x, y] = src[x, y]

# 2. the body without pupils and glasses
body = still.copy()
px = body.load()
for y in range(0, 75):           # the question mark becomes its own layer
    for x in range(262, W):
        px[x, y] = (0, 0, 0, 0)
grown = glasses.getchannel('A').filter(ImageFilter.MaxFilter(9)).load()
for y in range(84, 124):
    for x in range(152, 245):
        if grown[x, y]:
            px[x, y] = GREEN


def eyes_open(x, y):
    for eye in EYES:
        if inside(x, y, eye):
            return WHITE
        if inside(x, y, eye, 4.2):
            return NAVY


paint(body, eyes_open, (110, 55, 250, 112))
save(body, 'body')
save(glasses, 'glasses')

# 3. the question mark
question = still.crop((262, 0, W, 75))
layer = blank()
layer.paste(question, (262, 0))
save(layer, 'question')


# 4. the pupils, drawn at the centre of each eye, with the little bite of light
def pupil(eye, rx, ry):
    cx, cy = eye[0], eye[1]

    def rule(x, y):
        if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1:
            return None
        return WHITE if x < cx - rx * .3 and y < cy - ry * .38 else NAVY
    return rule


for name, eye, rx, ry in (('pupil-left', EYES[0], 11, 12), ('pupil-right', EYES[1], 9, 12)):
    layer = blank()
    paint(layer, pupil(eye, rx, ry), (100, 40, 260, 125))
    save(layer, name)


# 5. the lids: half shut, shut, and shut with joy
def lids(kind):
    def rule(x, y):
        for eye in EYES:
            cx, cy, rx, ry = eye
            if not inside(x, y, eye, 6):
                continue
            if kind == 'half':
                if y > cy - 2:
                    return None
                return NAVY if y > cy - 5.5 else (GREEN if inside(x, y, eye, 1) else None)
            curve = ((x - cx) / rx) ** 2
            line = cy + 7 - 7 * curve if kind == 'shut' else cy - 4 + 10 * curve
            return NAVY if abs(y - line) < 2.7 and abs(x - cx) < rx * .95 else GREEN
    layer = blank()
    paint(layer, rule, (100, 40, 260, 125))
    save(layer, 'lids-' + kind)


for kind in ('half', 'shut', 'joy'):
    lids(kind)


# 6. the open mouth: it hangs from the line of the closed one
def mouth(x, y):
    top = 147 - (x - 130) * .18 if x < 192 else 135.5
    u = (x - 193) / 57
    if abs(u) > 1 or y < top - 3:
        return None
    bottom = top + 40 * (1 - abs(u) ** 2.4)
    if y > bottom + 3:
        return None
    if y < top + 1 or y > bottom - 1 or abs(u) > .94:
        return NAVY
    tongue = ((x - 197) / 30) ** 2 + ((y - 177) / 15) ** 2
    return RED if tongue < 1 else MAROON


layer = blank()
paint(layer, mouth, (120, 120, 260, 190))
# the pencil and the hand stay in front of the mouth
front = layer.load()
for y in range(155, 190):
    for x in range(143, 184):
        if y > 158 + (x - 168) * .9 and x < 184 and y > 157:
            front[x, y] = (0, 0, 0, 0)
save(layer, 'mouth')


# 7. the tongue: a strip that Rive stretches, and its round tip
strip = Image.new('RGBA', (30, 18), (0, 0, 0, 0))
paint(strip, lambda x, y: NAVY if y < 3 or y > 14.5 else (PINK if y < 6 else RED), (0, 0, 30, 18))
save(strip, 'tongue')
tip = Image.new('RGBA', (29, 29), (0, 0, 0, 0))
paint(tip, lambda x, y: None if (d := ((x - 14.5) ** 2 + (y - 14.5) ** 2) ** .5) > 14.6
      else NAVY if d > 11.2 else PINK if x + y < 26 else RED, (0, 0, 29, 29))
save(tip, 'tongue-tip')

# 8. scenery from the game, made small
pond = Image.open(ROOT / 'img/world/pond.webp').convert('RGB')
pond.save(OUT / 'pond.webp', quality=82)
for source, name, width in (('perch/pad', 'pad', 538), ('bugs/fly-up', 'fly-up', 90), ('bugs/fly-down', 'fly-down', 90)):
    im = Image.open(ROOT / f'img/{source}.webp').convert('RGBA')
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(OUT / (name + '.png'), optimize=True)

# 9. mockup 2 ("Answer") borrows the buttons of the real play screen, from a screenshot at twice the size.
# The picture is kept in design/rive/answer/screen.jpg (a practice round on the test server).
SCREEN = OUT.parents[1] / 'answer' / 'screen.jpg'
if SCREEN.exists():
    PLAY = SCREEN.parent / 'art'
    PLAY.mkdir(exist_ok=True)
    CREAM, INK = (247, 243, 227), (27, 35, 64)
    shot = Image.open(SCREEN).convert('RGB')
    card = shot.crop((19, 82, 731, 293)).convert('RGBA')
    round_corners = Image.new('L', card.size, 0)
    ImageDraw.Draw(round_corners).rounded_rectangle((0, 0, card.width - 1, card.height - 1), 17, fill=255)
    card.putalpha(round_corners)
    card.save(PLAY / 'card.png', optimize=True)
    deck = shot.crop((0, 1336, 750, 1624))
    px = deck.load()
    for y in range(20, 136):     # the chosen width's yellow goes away: in the mockup the yellow slides
        for x in range(20, 138):
            r, g, b = px[x, y]
            if r > 150 and b < r * .75:
                px[x, y] = CREAM
    deck.save(PLAY / 'deck.png', optimize=True)
    # the scale: cream paper, with the labels and marks of the real one, wide enough to slide
    tape = Image.new('RGB', (1500, 168), CREAM)
    for i, middle in enumerate((65, 223, 380, 537, 695)):
        at = 750 + (i - 2) * 250
        tape.paste(shot.crop((middle - 36, 1178, middle + 36, 1214)), (at - 36, 14))
        tape.paste(INK, (at - 3, 118, at + 3, 168))
    for at in range(0, 1500, 125):
        if (at - 750) % 250:
            tape.paste((137, 139, 146), (at - 2, 142, at + 2, 168))
    tape.save(PLAY / 'tape.png', optimize=True)

# 10. mockup 3 ("Home") borrows the title, the corner buttons and the panel of the real home screen, the same way
SCREEN = OUT.parents[1] / 'home' / 'screen.jpg'
if SCREEN.exists():
    HOME = SCREEN.parent / 'art'
    HOME.mkdir(exist_ok=True)
    shot = Image.open(SCREEN).convert('RGB')
    deck = shot.crop((0, 926, 750, 1624))
    deck.paste(shot.getpixel((375, 1190)), (20, 1196 - 926, 730, 1324 - 926))  # an empty place: the Play button moves
    deck.save(HOME / 'deck.png', optimize=True)

    def lifted(box, radius, name):
        part = shot.crop(box).convert('RGBA')
        shape = Image.new('L', part.size, 0)
        ImageDraw.Draw(shape).rounded_rectangle((0, 0, part.width - 1, part.height - 1), radius, fill=255)
        part.putalpha(shape)
        part.save(HOME / (name + '.png'), optimize=True)

    lifted((24, 1199, 726, 1321), 18, 'play')
    lifted((19, 18, 106, 110), 43, 'chip-profile')
    lifted((644, 18, 731, 110), 43, 'chip-pond')
    lifted((660, 120, 731, 196), 35, 'chip-sound')
    logo = Image.open(ROOT / 'img/ui/logo.webp').convert('RGBA')
    logo.resize((544, round(logo.height * 544 / logo.width)), Image.LANCZOS).save(HOME / 'logo.png', optimize=True)
    # the Zs of the sleeping frog: everything blue and above its head
    sleep = Image.open(ROOT / 'img/frog-plain/sleep.webp').convert('RGBA')
    zs = sleep.crop((round(sleep.width * .62), 0, sleep.width, round(sleep.height * .24)))
    px = zs.load()
    for y in range(zs.height):
        for x in range(zs.width):
            r, g, b, a = px[x, y]
            px[x, y] = (247, 243, 227, a) if x > 10 and b > 110 and b > g else (0, 0, 0, 0)  # cream: blue is lost on the water
    zs.crop(zs.getbbox()).save(HOME / 'zs.png', optimize=True)

# 11. the layers the game used for its first living frog (img/puppet now holds the detailed frog of frog2/): small lossless webp
GAME = ROOT / 'design' / 'rive' / 'puppet-v1'
GAME.mkdir(exist_ok=True)
for name in ('body', 'mouth', 'pupil-left', 'pupil-right', 'lids-half', 'lids-shut', 'lids-joy',
             'tongue', 'tongue-tip', 'glasses', 'question'):
    Image.open(OUT / (name + '.png')).save(GAME / (name + '.webp'), lossless=True, quality=100, method=6)
zs = OUT.parents[1] / 'home' / 'art' / 'zs.png'
if zs.exists():
    Image.open(zs).save(GAME / 'zs.webp', lossless=True, quality=100, method=6)
