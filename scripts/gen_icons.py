"""Draws the app icon set: a figure holding a front lever under a bar.

Run from the app folder: python scripts/gen_icons.py
Writes assets/images/{icon,android-icon-*,splash-icon,favicon}.png. Shapes are drawn 4x larger
and scaled down for smooth edges.
"""
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "assets", "images"))
BLUE = (31, 95, 209, 255)        # accent (light theme)
WHITE = (255, 255, 255, 255)
SS = 4                           # supersampling


def figure(draw, size, box, color):
    """Draws the figure inside box = (x0, y0, x1, y1) in 0..1 units of a size x size canvas."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0

    def p(x, y):  # figure units (0..1 in both axes) -> pixels
        return ((x0 + x * w) * size, (y0 + y * h) * size)

    line = max(1, round(0.075 * w * size))
    bar = max(1, round(0.06 * w * size))

    def seg(a, b, width):
        draw.line([p(*a), p(*b)], fill=color, width=width)
        for c in (a, b):  # round caps
            cx, cy = p(*c)
            r = width / 2
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color)

    seg((0.10, 0.16), (0.62, 0.16), bar)          # bar
    seg((0.38, 0.16), (0.26, 0.58), line)         # arms, angled from the bar to the shoulders
    seg((0.26, 0.58), (0.64, 0.58), line)         # torso, horizontal
    seg((0.64, 0.58), (0.97, 0.58), line)         # legs, in line with the torso
    hx, hy = p(0.125, 0.58)                       # head, in line with the body
    r = 0.08 * w * size
    draw.ellipse([hx - r, hy - r, hx + r, hy + r], fill=color)


def canvas(size, bg=(0, 0, 0, 0)):
    im = Image.new("RGBA", (size * SS, size * SS), bg)
    return im, ImageDraw.Draw(im)


def save(im, size, name):
    im.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name))
    print("wrote", name)


# store icon: full-bleed blue, figure centred
im, d = canvas(1024, BLUE)
figure(d, 1024 * SS, (0.15, 0.25, 0.85, 0.95), WHITE)
save(im, 1024, "icon.png")

# adaptive icon: the launcher crops to a circle or squircle, keep the figure in the inner 60 %
im, d = canvas(512)
figure(d, 512 * SS, (0.23, 0.31, 0.77, 0.85), WHITE)
save(im, 512, "android-icon-foreground.png")
im, _ = canvas(512, BLUE)
save(im, 512, "android-icon-background.png")
im, d = canvas(432)
figure(d, 432 * SS, (0.23, 0.31, 0.77, 0.85), WHITE)
save(im, 432, "android-icon-monochrome.png")

# splash: blue figure on the light background colour set in app.json
im, d = canvas(512)
figure(d, 512 * SS, (0.08, 0.17, 0.92, 1.0), BLUE)
save(im, 512, "splash-icon.png")

# favicon: rounded blue square
im, d = canvas(48)
d.rounded_rectangle([0, 0, 48 * SS - 1, 48 * SS - 1], radius=10 * SS, fill=BLUE)
figure(d, 48 * SS, (0.12, 0.24, 0.88, 1.0), WHITE)
save(im, 48, "favicon.png")
