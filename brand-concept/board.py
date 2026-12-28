#!/usr/bin/env python3
"""Builds the HiBiscuit naive-style brand board (HTML + inline SVG)."""
import base64, math, random, sys, pathlib

FONTS = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])
R = random.Random(8)

PAPER, INK, PINK, SUN, LEAF, SKY = "#F8F6EF", "#2B2150", "#EC1E6E", "#FFC528", "#23875A", "#3D6FD6"
W = 1200
out = []
add = out.append


def smooth(pts, closed=True):
    n = len(pts)
    g = lambda i: pts[i % n] if closed else pts[max(0, min(n - 1, i))]
    d = f"M{pts[0][0]:.1f},{pts[0][1]:.1f}"
    for i in range(n if closed else n - 1):
        a, b, c, e = g(i - 1), g(i), g(i + 1), g(i + 2)
        d += (f"C{b[0]+(c[0]-a[0])/6:.1f},{b[1]+(c[1]-a[1])/6:.1f} "
              f"{c[0]-(e[0]-b[0])/6:.1f},{c[1]-(e[1]-b[1])/6:.1f} {c[0]:.1f},{c[1]:.1f}")
    return d + ("Z" if closed else "")


def path(d, fill="none", stroke=None, sw=0, extra=""):
    s = f' stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"' if stroke else ""
    add(f'<path d="{d}" fill="{fill}"{s} {extra}/>')


def blob(cx, cy, rx, ry, fill, stroke=None, sw=0, j=.05, n=11, extra=""):
    pts = []
    for i in range(n):
        a = math.tau * i / n
        k = 1 + R.uniform(-j, j)
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    path(smooth(pts), fill, stroke, sw, extra)


def poly(pts, fill, stroke=None, sw=0, j=3):
    """Straight-ish edged shape with a hand wobble."""
    full = []
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        for t in (0, .08, .5, .92):
            w = j if t == .5 else j * .3
            full.append((a[0] + (b[0] - a[0]) * t + R.uniform(-w, w), a[1] + (b[1] - a[1]) * t + R.uniform(-w, w)))
    path(smooth(full), fill, stroke, sw)


def line(pts, stroke=INK, sw=5, j=1.5):
    path(smooth([(x + R.uniform(-j, j), y + R.uniform(-j, j)) for x, y in pts], False), "none", stroke, sw)


def text(x, y, s, size=24, fill=INK, fam="A", wt=400, anchor="start", extra=""):
    f = "Shantell" if fam == "S" else "Andika"
    add(f'<text x="{x}" y="{y}" font-family="{f}" font-size="{size}" font-weight="{wt}" fill="{fill}" text-anchor="{anchor}" {extra}>{s}</text>')


def flower(cx, cy, r, petal=PINK, heart=INK, stamen=SUN, rot=-90):
    for i in range(5):
        a = math.radians(rot + 36 + i * 72)
        blob(cx + math.cos(a) * r * .55, cy + math.sin(a) * r * .55, r * .52, r * .5, petal, j=.1, n=8)
    blob(cx, cy, r * .24, r * .24, heart, j=.12, n=7)
    tx, ty = cx + r * .55, cy - r * .72
    line([(cx, cy), (cx + r * .2, cy - r * .42), (tx, ty)], stamen, max(2.5, r * .09), .8)
    for dx, dy in ((0, 0), (-.2, -.04), (.08, .18)):
        blob(tx + dx * r, ty + dy * r, r * .09, r * .09, stamen, n=6)


def biscuit(cx, cy, r, fill="#E9A23B", dot=INK):
    pts = []
    for i in range(24):
        a = math.tau * i / 24
        k = (1.1 if i % 2 else .94) + R.uniform(-.03, .03)
        pts.append((cx + math.cos(a) * r * k, cy + math.sin(a) * r * k))
    path(smooth(pts), fill)
    for dx, dy in ((-.34, -.25), (.3, -.32), (0, .05), (-.25, .37), (.36, .3)):
        blob(cx + dx * r, cy + dy * r, r * .09, r * .09, dot, j=.15, n=6)


# ---- hand-drawn wordmark: every letter is strokes on a 100-unit-high grid ----
GLYPHS = {
    "H": (70, [[(6, 2), (4, 50), (7, 100)], [(60, 0), (63, 52), (59, 99)], [(6, 54), (33, 47), (61, 50)]]),
    "i": (18, [[(9, 42), (7, 72), (10, 100)]]),
    "B": (68, [[(8, 3), (5, 52), (8, 99)], [(8, 4), (48, 2), (56, 24), (40, 45), (9, 49)],
               [(9, 49), (48, 48), (64, 70), (52, 96), (8, 98)]]),
    "s": (48, [[(43, 48), (24, 40), (7, 51), (17, 66), (38, 74), (42, 90), (24, 101), (4, 93)]]),
    "c": (50, [[(46, 50), (27, 40), (7, 55), (5, 80), (22, 99), (47, 91)]]),
    "u": (56, [[(7, 43), (6, 77), (18, 99), (40, 92), (47, 72)], [(48, 41), (46, 72), (52, 100)]]),
    "t": (44, [[(19, 14), (17, 66), (22, 93), (40, 96)], [(2, 45), (21, 41), (39, 43)]]),
}


def wordmark(x, y, scale, c_hi=PINK, c_rest=INK, sw=17, deco=True):
    cx, dots = x, []
    for idx, ch in enumerate("HiBiscuit"):
        w, strokes = GLYPHS[ch]
        lift = [0, 3, -4, 2, 5, -2, 3, -3, 1][idx] * scale
        for s in strokes:
            line([(cx + px * scale, y + py * scale + lift) for px, py in s], c_hi if idx < 2 else c_rest, sw * scale, 1.6 * scale)
        if ch == "i":
            dots.append((cx + 9 * scale, y + 12 * scale + lift))
        cx += (w + 22) * scale
    if not deco:
        for n, (dx, dy) in enumerate(dots):
            blob(dx, dy + 6 * scale, 11 * scale, 11 * scale, c_hi if n == 0 else c_rest, n=7)
    if deco:
        flower(dots[0][0], dots[0][1] - 4 * scale, 27 * scale, PINK if c_hi != PAPER else PAPER, c_rest if c_hi != PAPER else PINK)
        biscuit(dots[1][0], dots[1][1], 14 * scale)
        biscuit(dots[2][0], dots[2][1], 12 * scale)
    return cx - x


def cup(x, y, s, fill=PAPER, tea=PINK):
    line([(x + 40 * s, y + 8 * s), (x + 58 * s, y + 12 * s), (x + 54 * s, y + 30 * s), (x + 36 * s, y + 32 * s)], INK, 4.5 * s)
    poly([(x, y), (x + 46 * s, y - 2 * s), (x + 36 * s, y + 42 * s), (x + 10 * s, y + 43 * s)], fill, INK, 4 * s, 2 * s)
    blob(x + 23 * s, y, 22 * s, 6 * s, tea, INK, 3.5 * s, .04)


def arc(cx, cy, w, up=True, stroke=INK, sw=3.5):
    line([(cx - w, cy), (cx, cy - w * .6 if up else cy + w * .6), (cx + w, cy)], stroke, sw, .5)


def lady(kind, x, y):
    """Naive tea drinker, 250 x 300 tile. Keeps each portrait's signature trait."""
    spec = {
        "Hibiscus": ("#EC1E6E", "#6E1A3C", "#F7A1D3", "#FF9BD8"),
        "Orange": ("#FF6120", "#A9501D", "#84280F", "#FFB08A"),
        "Mint": ("#12CFB4", "#F4F0A8", "#B9F5A6", "#1F8F76"),
        "Lavender": ("#8247E5", "#D9C4FF", "#4C55C9", "#B39BF2"),
        "Lemongrass": ("#B8EE2E", "#EDF08C", "#5C8A1E", "#2D4A16"),
        "Liquorice": ("#2A2733", "#D5742F", "#0E0D12", "#B29A7C"),
        "Fig": ("#96246F", "#E0526B", "#5E1622", "#F4798C"),
        "Galangal": ("#FFB512", "#D98C3A", "#F2CF7E", "#A93B17"),
    }
    bg, skin, hair, dress = spec[kind]
    cx = x + 125
    poly([(x, y), (x + 250, y + 3), (x + 247, y + 300), (x + 2, y + 297)], bg, j=4)
    # hair behind the head
    if kind == "Hibiscus":
        for dx, dy, r in ((-48, 80, 34), (-22, 52, 36), (24, 54, 36), (50, 86, 33), (-60, 122, 30), (58, 130, 32), (-52, 164, 26), (54, 172, 26)):
            blob(cx + dx, y + dy, r, r, hair, "#FFFFFF", 3, .08)
    if kind == "Liquorice":
        poly([(cx - 30, y + 44), (cx + 34, y + 46), (cx + 62, y + 110), (cx + 66, y + 208), (cx - 64, y + 204), (cx - 58, y + 104)], hair, PAPER, 3)
    if kind == "Orange":
        for dx, dy in ((-44, 72), (-18, 50), (20, 50), (46, 74), (-54, 106), (54, 108), (-44, 138), (46, 140)):
            blob(cx + dx, y + dy, 24, 24, hair, INK, 3.5, .13, 9)
    if kind == "Galangal":
        blob(cx, y + 48, 30, 28, hair, INK, 4)
    # body, neck, head
    poly([(cx - 36, y + 158), (cx + 36, y + 158), (cx + 74, y + 252), (cx - 76, y + 252)], dress, INK, 4)
    poly([(cx - 12, y + 138), (cx + 12, y + 138), (cx + 13, y + 166), (cx - 13, y + 166)], skin, INK, 3.5, 1)
    blob(cx, y + 104, 40, 49, skin, INK, 4, .03)
    # hair in front
    if kind == "Mint":
        poly([(cx - 46, y + 96), (cx - 54, y + 62), (cx - 34, y + 68), (cx - 30, y + 38), (cx - 8, y + 58), (cx + 8, y + 32), (cx + 20, y + 58), (cx + 44, y + 42), (cx + 38, y + 70), (cx + 56, y + 72), (cx + 42, y + 98), (cx + 24, y + 74), (cx - 20, y + 76)], hair, INK, 3.5, 2)
        for i in (0, 1):
            line([(cx - 14, y + 154 + i * 9), (cx, y + 158 + i * 9), (cx + 14, y + 154 + i * 9)], PAPER, 6)
    if kind == "Lemongrass":
        for i in range(11):
            a = math.radians(175 + i * 19)
            sx, sy = cx + math.cos(a) * 30, y + 92 + math.sin(a) * 36
            line([(sx, sy), (cx + math.cos(a) * 58, y + 90 + math.sin(a) * 55), (cx + math.cos(a) * 62, y + 108 + math.sin(a) * 52)], hair, 12, 2)
        blob(cx, y + 67, 36, 17, hair, j=.1)
        for dx in (-17, 17):
            poly([(cx + dx - 13, y + 94), (cx + dx + 13, y + 94), (cx + dx + 12, y + 110), (cx + dx - 12, y + 110)], "#F2A9A9", INK, 3, 1)
        line([(cx - 4, y + 99), (cx + 4, y + 99)], INK, 3)
    if kind == "Lavender":
        poly([(cx - 42, y + 104), (cx - 38, y + 66), (cx, y + 50), (cx + 40, y + 66), (cx + 43, y + 100), (cx + 8, y + 72)], hair, INK, 3.5)
        for i in range(8):
            blob(cx + 44 + math.sin(i) * 5, y + 106 + i * 18, 17 - i, 13, hair, INK, 3, .08)
    if kind == "Fig":
        poly([(cx - 41, y + 96), (cx - 34, y + 66), (cx, y + 52), (cx + 36, y + 66), (cx + 42, y + 96), (cx, y + 74)], hair, INK, 3.5)
        for sign in (-1, 1):
            for ang in (200, 240, 285, 330, 15):
                a = math.radians(ang)
                line([(cx + sign * 38, y + 56), (cx + sign * 38 + math.cos(a) * 30, y + 56 + math.sin(a) * 30)], hair, 7, 1.5)
        for i in range(11):
            a = math.radians(20 + i * 14)
            blob(cx + math.cos(a) * 34, y + 162 + math.sin(a) * 30, 5, 5, PAPER, INK, 1.5, n=6)
    if kind == "Liquorice":
        # hijab: one cloth framing the face, closed under the chin and over the shoulders
        outer = smooth([(cx, y + 42), (cx + 44, y + 58), (cx + 58, y + 104), (cx + 50, y + 146), (cx + 70, y + 188),
                        (cx + 20, y + 196), (cx - 30, y + 192), (cx - 68, y + 184), (cx - 50, y + 144), (cx - 58, y + 102), (cx - 42, y + 58)])
        face = smooth([(cx, y + 66), (cx + 27, y + 78), (cx + 34, y + 106), (cx + 23, y + 136), (cx, y + 148),
                       (cx - 23, y + 136), (cx - 34, y + 105), (cx - 27, y + 78)])
        path(outer + face, hair, PAPER, 3.5, 'fill-rule="evenodd"')
        line([(cx - 30, y + 140), (cx + 4, y + 164), (cx + 44, y + 182)], PAPER, 3)
        for dx in (-44, 44):
            blob(cx + dx, y + 134, 9, 11, "none", PAPER, 3.5)
    if kind == "Galangal":
        poly([(cx - 42, y + 100), (cx - 32, y + 64), (cx + 4, y + 56), (cx + 38, y + 72), (cx + 42, y + 102), (cx + 10, y + 76)], hair, INK, 3.5)
        for dx in (-44, -34, 38, 47):
            line([(cx + dx, y + 96), (cx + dx + 6, y + 118), (cx + dx - 4, y + 140), (cx + dx + 3, y + 164)], hair, 9, 1.5)
    # closed eyes, nose, mouth, cheeks
    if kind != "Lemongrass":
        arc(cx - 16, y + 104, 9)
        arc(cx + 16, y + 102, 9)
    else:
        arc(cx - 17, y + 103, 7)
        arc(cx + 17, y + 103, 7)
    line([(cx + 1, y + 108), (cx - 4, y + 119), (cx + 4, y + 120)], INK, 3, .4)
    arc(cx + 1, y + 131, 10, False)
    # table, cup, hand
    poly([(x + 4, y + 236), (x + 246, y + 232), (x + 243, y + 293), (x + 7, y + 294)], PAPER, INK, 4)
    cup(cx + 6, y + 212, 1.15, tea=bg if kind != "Liquorice" else "#D5742F")
    blob(cx + 68, y + 229, 15, 12, skin, INK, 3.5)
    blob(cx - 54, y + 238, 17, 11, skin, INK, 3.5)
    biscuit(x + 38, y + 266, 16)
    flower(x + 82, y + 268, 17, bg if kind != "Liquorice" else INK, SUN if kind == "Liquorice" else INK)
    text(cx, y + 330, "Liquorice &amp; star anise" if kind == "Liquorice" else kind, 24, INK, "S", 800, "middle")


def heading(y, s, note):
    text(60, y, s, 44, INK, "S", 800)
    text(60, y + 36, note, 21, INK)
    line([(62, y + 52), (150, y + 56), (250, y + 50)], PINK, 7)


# ================= 1. logo =================
add(f'<rect width="{W}" height="4000" fill="{PAPER}"/>')
width = wordmark(0, -999, 2.0, deco=False)  # measure only
out.pop() if False else None
del out[1:]
wordmark((W - (width - 44)) / 2, 150, 2.0)
text(W / 2, 438, "tea, syrup and jam, made in Joburg", 40, INK, "S", 500, "middle")
for fx, fy, fr, c in ((85, 90, 46, SUN), (1110, 105, 56, PINK), (120, 405, 34, SKY), (1085, 410, 36, LEAF)):
    flower(fx, fy, fr, c, INK, SUN if c != SUN else PINK, rot=R.randint(-120, -60))

# ---- logo lockups ----
y = 500
poly([(60, y), (420, y + 5), (415, y + 300), (64, y + 295)], PINK, j=5)
flower(240, y + 118, 98, PAPER, INK, SUN)
wordmark(84, y + 220, .52, PAPER, PAPER, 18, deco=False)
poly([(440, y + 4), (780, y), (776, y + 298), (444, y + 294)], INK, j=5)
biscuit(610, y + 148, 128, SUN, SUN)
poly([(500, y + 110), (722, y + 106), (726, y + 190), (496, y + 194)], PAPER, j=4)
wordmark(513, y + 132, .34, PINK, INK, 19, deco=False)
poly([(800, y), (1140, y + 6), (1136, y + 296), (804, y + 300)], SUN, j=5)
cup(892, y + 128, 2.9, PAPER, PINK)
for i, dx in enumerate((-20, 24, 66)):
    line([(960 + dx, y + 104), (950 + dx, y + 80), (968 + dx, y + 58), (956 + dx, y + 34)], INK, 6, 2)

# ================= 2. colour =================
heading(880, "Poster paint colours", "Flat, loud, no gradients. Paper and ink do most of the work.")
cols = [("Hibiscus", PINK), ("Ink", INK), ("Paper", PAPER), ("Marigold", SUN), ("Leaf", LEAF), ("Sky", SKY)]
for i, (n, c) in enumerate(cols):
    cx = 140 + i * 184
    blob(cx, 1050, 80, 76, c, INK if n == "Paper" else None, 4, .11, 9)
    text(cx, 1164, n, 27, INK, "S", 800, "middle")
    text(cx, 1194, c, 18, INK, anchor="middle")

# ================= 3. type =================
heading(1268, "Type", "The logo is drawn by hand. Everything else uses two free Google fonts.")
text(60, 1420, "Africa knows hibiscus.", 82, PINK, "S", 800)
text(62, 1466, "Shantell Sans ExtraBold, for headlines. Built from an artist's own handwriting.", 20)
text(62, 1532, "Bissap in Senegal, zobo in Nigeria, karkadé in Egypt. Pour it hot,", 30)
text(62, 1575, "pour it over ice, or spoon the jam straight from the jar.", 30)
text(62, 1614, "Andika, for reading. Drawn for people learning to read, so it stays clear on a small label.", 20)

# ================= 4. characters =================
heading(1698, "The eight at the table", "Your tea ladies redrawn in the naive style, one signature detail each. Concept only.")
names = ["Hibiscus", "Orange", "Mint", "Lavender", "Lemongrass", "Liquorice", "Fig", "Galangal"]
for i, n in enumerate(names):
    lady(n, 60 + (i % 4) * 277, 1782 + (i // 4) * 362)

# ================= 5. in use =================
heading(2558, "In the hand", "Jam jar, tea box, market sign.")
# jar
poly([(92, 2702), (330, 2698), (352, 2750), (350, 3010), (318, 3036), (104, 3034), (72, 3008), (70, 2750)], "#A8154F", INK, 6)
poly([(104, 2650), (318, 2646), (324, 2704), (98, 2708)], SUN, INK, 6)
for gx in range(128, 310, 36):
    line([(gx, 2654), (gx + 2, 2700)], PINK, 11)
poly([(92, 2784), (332, 2780), (328, 2968), (96, 2972)], PAPER, INK, 4)
wordmark(112, 2814, .34, PINK, INK, 19)
text(212, 2892, "Fig jam", 40, INK, "S", 800, "middle")
text(212, 2928, "with hibiscus", 21, INK, anchor="middle")
flower(128, 2945, 18, LEAF)
biscuit(298, 2946, 14)
# box
poly([(450, 2668), (720, 2660), (724, 3032), (454, 3038)], "#8247E5", INK, 6)
poly([(720, 2660), (774, 2690), (776, 3004), (724, 3032)], "#5B2BB5", INK, 6)
wordmark(474, 2704, .46, PAPER, PAPER, 19, deco=False)
for fx, fy, fr in ((520, 2838, 40), (640, 2820, 54), (584, 2915, 34)):
    line([(fx, fy), (fx + 6, fy + 60), (590, 3000)], LEAF, 7)
    flower(fx, fy, fr, "#D9C4FF", INK)
text(588, 2990, "Lavender tea", 34, PAPER, "S", 800, "middle")
# sign
line([(905, 2900), (888, 3044)], INK, 12)
line([(1070, 2898), (1092, 3044)], INK, 12)
poly([(832, 2662), (1140, 2670), (1134, 2922), (838, 2914)], SUN, INK, 6)
text(986, 2744, "Taste first,", 48, INK, "S", 800, "middle")
text(986, 2804, "buy after!", 48, PINK, "S", 800, "middle")
cup(948, 2838, 1.35, PAPER, PINK)
flower(880, 2868, 26, PINK)
biscuit(1086, 2868, 24, "#E9822B")

H = 3090
fonts = ""
for fam, wt, f in (("Andika", 400, "Andika-1.ttf"), ("Shantell", 500, "Shantell+Sans-3.ttf"), ("Shantell", 800, "Shantell+Sans-4.ttf")):
    b = base64.b64encode((FONTS / f).read_bytes()).decode()
    fonts += f"@font-face{{font-family:{fam};font-weight:{wt};src:url(data:font/ttf;base64,{b})}}"
# crayon grain: speckle of paper colour over everything
grain = ('<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/>'
         '<feColorMatrix values="0 0 0 0 1  0 0 0 0 .98  0 0 0 0 .93  0 0 0 -3.2 1.85"/></filter>')
OUT.write_text(f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>HiBiscuit naive brand concept</title>'
               f'<style>{fonts}body{{margin:0;background:{PAPER}}}svg{{display:block;width:100%;max-width:{W}px;height:auto;margin:auto}}</style>'
               f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg"><defs>{grain}</defs>{"".join(out)}'
               f'<rect width="{W}" height="{H}" filter="url(#g)" opacity=".28"/></svg>')
