"""Writes scene.rml: the detailed frog's rig. Run: python3 design/rive/frog2/rig.py, then `rive design/rive/frog2 --publish`.

1 cell of the drawing = 3 units here. The pictures are 188 x 188 cells, saved at 4 px a cell, so they are scaled by 0.75.
The page (not the scene) says where to look and what happens: numbers lookX / lookY, triggers poke, catch, hop, leap, touch.
"""
from pathlib import Path
import json
HERE = Path(__file__).resolve().parent
E = json.loads((HERE / 'eyes.json').read_text())       # written by cut.py, in cells
C, W, H, FX, FY = 3, 800, 1500, 400, 1440               # units per cell, the artboard, the frog's feet
OX, OY = -E['feet'][0] * C, -E['feet'][1] * C           # the pictures' corner, seen from the feet
IO = (.42, 0, .58, 1); OUT = (.2, .6, .4, 1); IN = (.5, 0, .8, .5); POP = (.2, .8, .4, 1.5)

def keys(ks):
    s = ''
    for k in ks:
        f, v, ease = (*k, None)[:3]
        if ease is None: s += f'<KeyFrameDouble value="{v}" frame="{f}"/>'
        elif ease == 'lin': s += f'<KeyFrameDouble value="{v}" frame="{f}" interpolationType="linear"/>'
        else: s += f'<KeyFrameDouble value="{v}" frame="{f}" interpolationType="cubic"><CubicEaseInterpolator x1="{ease[0]}" y1="{ease[1]}" x2="{ease[2]}" y2="{ease[3]}"/></KeyFrameDouble>'
    return s
def anim(name, id, dur, tracks, loop=''):
    by = {}
    for (obj, prop), ks in tracks.items(): by.setdefault(obj, []).append(f'<KeyedProperty property="{prop}">{keys(ks)}</KeyedProperty>')
    l = f' loopValue="{loop}"' if loop else ''
    return f'<LinearAnimation duration="{dur}"{l} name="{name}" id="0:{id}">' + ''.join(f'<KeyedObject objectId="0:{o}">{"".join(p)}</KeyedObject>' for o, p in by.items()) + '</LinearAnimation>\n'

HOP, SQ, BR, SHADOW, PL, PR, HALF, SHUT, JOY, MOUTH, TONGUE, STRIP, TIP, FLY, ORBIT, UP, DOWN, Q, ZS, SPARK = 51, 52, 53, 92, 67, 68, 66, 65, 64, 69, 61, 63, 62, 30, 31, 32, 33, 54, 75, 40
img = lambda name, asset, id, op='': f'<Image x="{OX}" y="{OY}" originX="0" originY="0" scaleX="0.75" scaleY="0.75" assetId="0:{asset}" name="{name}" id="0:{id}"{op}/>'
at = lambda p: (round(OX + p[0] * C, 1), round(OY + p[1] * C, 1))
(lx, ly), (rx, ry), (mx, my) = at(E['left'][:2]), at(E['right'][:2]), at(E['mouth'])
fly = (330, -400)                                        # the fly, from the feet
import math
dx, dy = fly[0] - mx, fly[1] - my
reach, tilt = math.hypot(dx, dy) - 10, math.atan2(dy, dx)
def white(p, x, y, n): return f'<Shape x="{x}" y="{y}" name="White {n}"><Ellipse width="{p[2]*2*C+6}" height="{p[3]*2*C+6}" name="P"/><Fill name="F"><SolidColor colorValue="FFFBF5E4" name="C"/></Fill></Shape>'
spark = lambda x, y, s: f'<Shape x="{x}" y="{y}" rotation="0.785398" name="S"><Rectangle width="{s}" height="{s}" name="P"/><Fill name="F"><SolidColor colorValue="FFFFE08A" name="C"/></Fill></Shape>'

assets = {900: 'body', 902: 'pupil-left', 903: 'pupil-right', 904: 'lids-half', 905: 'lids-shut', 906: 'lids-joy', 907: 'mouth', 909: 'tongue', 910: 'tongue-tip', 913: 'fly-up', 914: 'fly-down', 908: 'question', 936: 'zs'}
(HERE / 'assets.rml').write_text('<Rive version="1" kind="fragment">\n' + ''.join(f'    <ImageAsset file="art/{n}.png" name="{n}" id="0:{i}"/>\n' for i, n in assets.items()) + '</Rive>\n')
trig = {'poke': 803, 'catch': 804, 'hop': 805, 'leap': 811, 'touch': 812}
(HERE / 'data.rml').write_text(f'''<Rive version="1" kind="fragment">
    <ViewModel defaultInstanceId="0:810" name="Frog" id="0:800">
        <ViewModelPropertyNumber name="lookX" id="0:801"/><ViewModelPropertyNumber name="lookY" id="0:802"/>
        {''.join(f'<ViewModelPropertyTrigger name="{n}" id="0:{i}"/>' for n, i in trig.items())}
        <ViewModelInstance exports="true" name="Default" id="0:810">
            <ViewModelInstanceNumber propertyValue="0" viewModelPropertyId="0:801"/><ViewModelInstanceNumber propertyValue="0" viewModelPropertyId="0:802"/>
            {''.join(f'<ViewModelInstanceTrigger viewModelPropertyId="0:{i}"/>' for i in trig.values())}
        </ViewModelInstance>
    </ViewModel>
    <!-- the eyes glide, they never jump -->
    <DataConverterInterpolator interpolationType="cubic" duration="0.3" name="Glide" id="0:820"><CubicEaseInterpolator x1="0.2" y1="0.6" x2="0.3" y2="1"/></DataConverterInterpolator>
</Rive>
''')

go = lambda to, t: f'<StateTransition stateToId="0:{to}"><TransitionViewModelCondition><TransitionPropertyViewModelComparator><BindablePropertyTrigger><DataBindContext sourcePathIds="0:800-0:{trig[t]}" propertyKey="686"/></BindablePropertyTrigger></TransitionPropertyViewModelComparator><TransitionValueTriggerComparator/></TransitionViewModelCondition></StateTransition>'
done = lambda to: f'<StateTransition stateToId="0:{to}" enableExitTime="true" exitTimeIsPercetange="true" exitTime="100"/>'
every = go(122, 'poke') + go(123, 'catch') + go(124, 'hop') + go(125, 'leap')
state = lambda id, a, y, body: f'<AnimationState x="300" y="{y}" animationId="0:{a}" reset="true" id="0:{id}">{body}</AnimationState>\n'
layer = lambda name, a, id: f'<StateMachineLayer name="{name}"><AnyState x="0" y="-80"/><ExitState x="400" y="-80"/><EntryState><StateTransition stateToId="0:{id}"/></EntryState><AnimationState x="200" y="0" animationId="0:{a}" id="0:{id}"/></StateMachineLayer>\n'

calm = {(ZS, 'opacity'): [(0, 0)], (SPARK, 'opacity'): [(0, 0)], (SHUT, 'opacity'): [(0, 0)], (HALF, 'opacity'): [(0, 0)], (JOY, 'opacity'): [(0, 0)], (MOUTH, 'opacity'): [(0, 0)], (TONGUE, 'opacity'): [(0, 0)],
        (Q, 'scaleX'): [(0, 0)], (Q, 'scaleY'): [(0, 0)]}
RX, RY = E['reach']
travel = lambda o, base, p, r: {(o, p): [(0, base - r, 'lin'), (60, base + r)]}
anims = [
    anim('Look X', 600, 60, {**travel(PL, lx, 'x', RX[0] * C), **travel(PR, rx, 'x', RX[1] * C), **travel(BR, 0, 'rotation', .03)}),
    anim('Look Y', 601, 60, {**travel(PL, ly, 'y', RY[0] * C), **travel(PR, ry, 'y', RY[1] * C)}),
    anim('Breathe', 610, 110, {(BR, 'scaleY'): [(0, 1, IO), (110, 1.02)], (BR, 'scaleX'): [(0, 1, IO), (110, .993)]}, 'pingPong'),
    anim('Flap', 611, 8, {(UP, 'opacity'): [(0, 1), (4, 0)], (DOWN, 'opacity'): [(0, 0), (4, 1)]}, 'loop'),
    anim('Fly Wander', 612, 260, {(ORBIT, 'x'): [(0, 0, IO), (65, 16, IO), (180, -14, IO), (260, 0)], (ORBIT, 'y'): [(0, 0, IO), (45, -14, IO), (120, 12, IO), (195, -10, IO), (260, 0)]}, 'loop'),
    anim('Blink', 613, 420, {(HALF, 'opacity'): [(0, 0), (150, 1), (154, 0), (162, 1), (167, 0), (360, 1), (364, 0), (370, 1), (374, 0)], (SHUT, 'opacity'): [(0, 0), (154, 1), (162, 0), (364, 1), (370, 0)]}, 'loop'),
    # sixteen quiet seconds, then the nap. No eyelids here: the blink layer has them
    anim('Waiting', 620, 960, {(ZS, 'opacity'): [(0, 0)], (SPARK, 'opacity'): [(0, 0)], (JOY, 'opacity'): [(0, 0)], (MOUTH, 'opacity'): [(0, 0)], (SQ, 'scaleX'): [(0, 1)], (SQ, 'scaleY'): [(0, 1)], (HOP, 'y'): [(0, 0)]}),
    anim('Nap', 624, 110, {(SHUT, 'opacity'): [(0, 1)], (HALF, 'opacity'): [(0, 0)], (SQ, 'scaleY'): [(0, .955, IO), (110, .985)], (SQ, 'scaleX'): [(0, 1.02, IO), (110, 1)], (ZS, 'opacity'): [(0, .35, 'lin'), (70, 1)], (ZS, 'y'): [(0, -452, IO), (110, -476)]}, 'pingPong'),
    anim('Poked', 621, 80, {**calm, (SQ, 'scaleY'): [(0, 1, OUT), (6, .9, IO), (16, 1.05, IO), (26, .98, IO), (38, 1)], (SQ, 'scaleX'): [(0, 1, OUT), (6, 1.07, IO), (16, .96, IO), (26, 1.015, IO), (38, 1)],
        (SHUT, 'opacity'): [(0, 1), (8, 0)], (HALF, 'opacity'): [(0, 0), (8, 1), (12, 0)], (Q, 'scaleX'): [(0, 0), (10, 0, POP), (24, 1), (66, 1, IN), (76, 0)], (Q, 'scaleY'): [(0, 0), (10, 0, POP), (24, 1), (66, 1, IN), (76, 0)]}),
    anim('Catch', 622, 130, {**calm, (SQ, 'scaleY'): [(0, 1, OUT), (8, .95, IO), (14, 1.03, IO), (30, .93, IO), (42, 1.03, IO), (56, 1)], (SQ, 'scaleX'): [(0, 1, OUT), (8, 1.03, IO), (14, .985, IO), (30, 1.05, IO), (42, .98, IO), (56, 1)],
        (MOUTH, 'opacity'): [(0, 0), (6, 1), (27, 0), (40, 1), (88, 0)], (JOY, 'opacity'): [(0, 0), (28, 1), (88, 0)], (TONGUE, 'opacity'): [(0, 0), (8, 1), (27, 0)],
        (STRIP, 'scaleX'): [(0, 0), (8, 0, OUT), (15, reach / 40), (18, reach / 40, IN), (27, 0)], (TIP, 'x'): [(0, 0), (8, 0, OUT), (15, reach), (18, reach, IN), (27, 0)],
        (FLY, 'x'): [(0, fly[0]), (18, fly[0], IN), (27, mx), (84, 480, OUT), (128, fly[0])], (FLY, 'y'): [(0, fly[1]), (18, fly[1], IN), (27, my), (84, -640, IO), (128, fly[1])], (FLY, 'opacity'): [(0, 1), (27, 0), (84, 1)],
        (SPARK, 'opacity'): [(0, 0), (36, 1), (56, 1, 'lin'), (74, 0)], (SPARK, 'scaleX'): [(36, .6, OUT), (74, 1.12)], (SPARK, 'scaleY'): [(36, .6, OUT), (74, 1.12)]}),
    anim('Hop', 623, 86, {**calm, (HOP, 'y'): [(0, 0, IO), (13, 6, OUT), (32, -150, IN), (50, 0), (86, 0)], (SQ, 'scaleY'): [(0, 1, IO), (13, .85, OUT), (20, 1.08, IO), (49, 1.04, OUT), (56, .86, IO), (68, 1.03, IO), (78, 1)], (SQ, 'scaleX'): [(0, 1, IO), (13, 1.08, OUT), (20, .95, IO), (49, .97, OUT), (56, 1.09, IO), (68, .985, IO), (78, 1)],
        (JOY, 'opacity'): [(0, 0), (15, 1), (70, 0)], (MOUTH, 'opacity'): [(0, 0), (15, 1), (70, 0)], (SHADOW, 'scaleX'): [(0, 1), (13, 1, OUT), (32, .6, IN), (50, 1)]}),
    # Play: a crouch, then out of the picture. It stays away until the page calls it back with a hop
    anim('Leap', 625, 40, {**calm, (HOP, 'y'): [(0, 0, IO), (14, 8, (.25, .5, .6, .95)), (40, -1500)], (SQ, 'scaleY'): [(0, 1, IO), (14, .78, OUT), (21, 1.14)], (SQ, 'scaleX'): [(0, 1, IO), (14, 1.12, OUT), (21, .92)],
        (JOY, 'opacity'): [(0, 0), (15, 1)], (MOUTH, 'opacity'): [(0, 0), (15, 1)], (SHADOW, 'scaleX'): [(0, 1), (14, 1, OUT), (30, 0)]}),
]
(HERE / 'scene.rml').write_text(f'''<Rive version="1" kind="fragment">
    <!-- Written by rig.py: change that file, not this one. What is declared first is drawn in front. -->
    <Artboard defaultStateMachineId="0:7" viewModelId="0:800" clip="true" styleId="0:5" width="{W}" height="{H}" name="Frog" id="0:2">
        <LayoutComponentStyle name="Artboard Style" id="0:5"/>
        <Node name="Look At" id="0:21"><DataBindContext sourcePathIds="0:800-0:801" propertyKey="13" converterId="0:820"/><DataBindContext sourcePathIds="0:800-0:802" propertyKey="14" converterId="0:820"/></Node>
        <!-- lookX and lookY run from -100 to 100 -->
        <Joystick posX="0" posY="0" width="200" height="200" xId="0:600" yId="0:601" handleSourceId="0:21" name="Look" id="0:22"/>
        <Node x="{FX}" y="{FY}" name="Feet" id="0:50">
            <Node x="{fly[0]}" y="{fly[1]}" name="Fly" id="0:{FLY}"><Node name="Fly Orbit" id="0:{ORBIT}">
                <Image assetId="0:913" scaleX="0.75" scaleY="0.75" name="Wings Up" id="0:{UP}"/><Image assetId="0:914" scaleX="0.75" scaleY="0.75" opacity="0" name="Wings Down" id="0:{DOWN}"/></Node></Node>
            <Node x="{(lx+rx)/2}" y="{ly}" opacity="0" name="Sparkles" id="0:{SPARK}">{spark(-180, -60, 18)}{spark(-60, -120, 24)}{spark(90, -110, 15)}{spark(190, -40, 21)}</Node>
            <Node name="Hop" id="0:{HOP}"><Node name="Squash" id="0:{SQ}"><Node name="Breath" id="0:{BR}">
                <Node x="{rx+70}" y="-452" opacity="0" name="Zs" id="0:{ZS}"><Image scaleX="0.75" scaleY="0.75" assetId="0:936" name="Zs Art"/></Node>
                <Node x="{rx+75}" y="{ry-60}" scaleX="0" scaleY="0" name="Question" id="0:{Q}"><Image scaleX="0.75" scaleY="0.75" assetId="0:908" name="Question Art"/></Node>
                <Node x="{mx}" y="{my}" rotation="{tilt:.4f}" opacity="0" name="Tongue" id="0:{TONGUE}"><Image scaleX="0.75" scaleY="0.75" assetId="0:910" name="Tip" id="0:{TIP}"/><Image originX="0" scaleX="0" scaleY="0.75" assetId="0:909" name="Strip" id="0:{STRIP}"/></Node>
                {img('Lids Joy', 906, JOY, ' opacity="0"')}
                {img('Lids Shut', 905, SHUT, ' opacity="0"')}
                {img('Lids Half', 904, HALF, ' opacity="0"')}
                {img('Mouth', 907, MOUTH, ' opacity="0"')}
                {img('Body', 900, 70)}
                <!-- behind the body, seen through its two eye holes: the pupils can never spill out, and the glasses stay in front -->
                <Image x="{lx}" y="{ly}" scaleX="0.75" scaleY="0.75" assetId="0:902" name="Pupil Left" id="0:{PL}"/>
                <Image x="{rx}" y="{ry}" scaleX="0.75" scaleY="0.75" assetId="0:903" name="Pupil Right" id="0:{PR}"/>
                {white(E['left'], lx, ly, 'Left')}{white(E['right'], rx, ry, 'Right')}
            </Node></Node></Node>
            <Shape y="-14" opacity="0.34" name="Shadow" id="0:{SHADOW}"><Ellipse width="430" height="62" name="Path"/><Fill name="Fill"><SolidColor colorValue="FF16301F" name="Color"/></Fill></Shape>
        </Node>
        <StateMachine name="Frog Machine" id="0:7">
            {layer('Breathing', 610, 111)}{layer('Wings', 611, 113)}{layer('Fly Path', 612, 115)}{layer('Blinking', 613, 117)}
            <StateMachineLayer name="Actions"><AnyState x="0" y="-80"/><ExitState x="600" y="-80"/><EntryState><StateTransition stateToId="0:121"/></EntryState>
                {state(121, 620, 0, every + go(126, 'touch') + done(127))}{state(126, 620, 60, every + go(121, 'touch') + done(127))}{state(127, 624, 120, every + go(121, 'touch'))}
                {state(122, 621, 180, go(125, 'leap') + done(121))}{state(123, 622, 240, go(125, 'leap') + done(121))}{state(124, 623, 300, go(125, 'leap') + done(121))}{state(125, 625, 360, go(124, 'hop'))}
            </StateMachineLayer>
        </StateMachine>
        {''.join(anims)}
    </Artboard>
</Rive>
''')
