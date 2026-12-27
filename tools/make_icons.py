"""Generate the Zhijian extension icons (whale fluke over ink water)."""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "extension" / "assets"
S = 1024

INK = (15, 46, 45, 255)       # deep pine-teal
INK_2 = (22, 64, 61, 255)
PAPER = (244, 240, 230, 255)  # warm paper
TIDE = (127, 200, 192, 255)   # moonlit tide

img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# rounded square field
pad = 40
radius = 220
d.rounded_rectangle((pad, pad, S - pad, S - pad), radius=radius, fill=INK)

# subtle second tone disc behind the fluke
d.ellipse((190, 150, 834, 794), fill=INK_2)

# whale fluke: two sweeping lobes joined at a tapered stem
fluke = [
    (512, 700),   # stem base
    (392, 602),
    (260, 470),
    (150, 286),   # left tip
    (300, 330),
    (432, 392),
    (512, 492),   # centre notch
    (592, 392),
    (724, 330),
    (874, 286),   # right tip
    (764, 470),
    (632, 602),
]
d.polygon(fluke, fill=PAPER)

# rounded lobe tips / smooth belly overdraw
for tip_r, tip_c in ((72, (150, 286)), (72, (874, 286))):
    x, y = tip_c
    d.ellipse((x - tip_r, y - tip_r, x + tip_r, y + tip_r), fill=PAPER)
# cover seam near stem
d.ellipse((446, 650, 578, 748), fill=PAPER)

# two small tide lines beneath the tail
d.arc((252, 742, 512, 862), start=200, end=340, fill=TIDE, width=20)
d.arc((512, 742, 772, 862), start=200, end=340, fill=TIDE, width=20)

# notch cut-out accent to separate the lobes
d.line([(512, 500), (512, 610)], fill=INK_2, width=22)

# small paper dot like a full stop / bookmark
d.ellipse((494, 196, 530, 232), fill=(179, 69, 45, 255))

icon = img.resize((160, 160), Image.LANCZOS)
OUT.mkdir(parents=True, exist_ok=True)
for size in (16, 32, 48, 128):
    icon.resize((size, size), Image.LANCZOS).save(OUT / f"icon-{size}.png")
img.resize((256, 256), Image.LANCZOS).save(OUT / "icon-256.png")
print("icons written to", OUT)
