"""Generate the Zhijian extension icons: paper tile, ink fluke and full stop."""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "extension" / "assets"
BASE = 1024
SS = 2  # supersample for clean rounded corners and icon curves

INK = (14, 17, 18, 255)        # ink
PAPER = (232, 228, 218, 255)   # warm paper tile
DOT = (113, 112, 108, 255)     # ink at ~55% over paper (from the reference icon)

# Tile geometry (1024 master coordinate space). The reference icon is a
# paper rounded square with the brand fluke and a small full stop beneath it.
PAD = 40
TILE_W = BASE - 2 * PAD
TILE_R = 255
MARK_BOX_FRACTION = 0.5727
MARK_TOP_FRACTION = 0.2197

# Brand mark from icons.js, sampled as cubic Bezier curves in a 24-unit box.
SEGMENTS = [
    ((12, 19.4), (10.2, 17.7), (7.3, 15.2), (5.5, 12.9)),
    ((5.5, 12.9), (3.8, 10.9), (2.8, 8.3), (2.3, 5.8)),
    ((2.3, 5.8), (4.2, 6.8), (7.0, 8.3), (9.0, 9.5)),
    ((9.0, 9.5), (10.2, 10.2), (11.2, 11.2), (11.9, 12.3)),
    ((11.9, 12.3), (12.7, 11.2), (13.7, 10.2), (14.9, 9.5)),
    ((14.9, 9.5), (16.9, 8.3), (19.7, 6.8), (21.6, 5.8)),
    ((21.6, 5.8), (21.1, 8.3), (20.1, 10.9), (18.4, 12.9)),
    ((18.4, 12.9), (16.6, 15.2), (13.7, 17.7), (11.9, 19.4)),
]


def sample_cubic(segment, steps=30):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = segment
    points = []
    for i in range(steps):
        t = i / steps
        m = 1 - t
        points.append(
            (
                m**3 * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t**3 * x3,
                m**3 * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t**3 * y3,
            )
        )
    return points


mark_points = []
for seg in SEGMENTS:
    mark_points.extend(sample_cubic(seg))

box = TILE_W * MARK_BOX_FRACTION
mark_left = PAD + (TILE_W - box) / 2
mark_top = PAD + TILE_W * MARK_TOP_FRACTION


def to_px(point):
    x, y = point
    return ((mark_left + x / 24 * box) * SS, (mark_top + y / 24 * box) * SS)


img = Image.new("RGBA", (BASE * SS, BASE * SS), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle(
    (PAD * SS, PAD * SS, (PAD + TILE_W) * SS, (PAD + TILE_W) * SS),
    radius=TILE_R * SS,
    fill=PAPER,
)
d.polygon([to_px(point) for point in mark_points], fill=INK)

dot_x, dot_y = to_px((12, 21.2))
dot_r = box / 24 * SS
d.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=DOT)

icon = img.resize((BASE, BASE), Image.Resampling.LANCZOS)
OUT.mkdir(parents=True, exist_ok=True)
for size in (16, 32, 48, 128):
    icon.resize((size, size), Image.Resampling.LANCZOS).save(OUT / f"icon-{size}.png")
icon.resize((256, 256), Image.Resampling.LANCZOS).save(OUT / "icon-256.png")
print("icons written to", OUT)
