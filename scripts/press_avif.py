"""Press the AVIF copies of the hills and the timeline sketches from their WebP.

    python3 scripts/press_avif.py    (needs Pillow 11.3 or later)

The city is pressed by print_still_city.py.
Run this again after changing or adding a drawing. A sketch without a copy
still shows its WebP.
"""
from pathlib import Path
from PIL import Image

IMAGES = Path(__file__).resolve().parent.parent / "assets/images"


def press(image, path, quality):
    image.save(path, quality=quality, subsampling="4:4:4", speed=1)


for name in ("side-left", "side-right", "side-right-near"):
    drawing = Image.open(IMAGES / f"sides/{name}.webp").convert("RGBA")
    press(drawing, IMAGES / f"sides/{name}.avif", 64)
    press(drawing.resize((480, 720), Image.LANCZOS), IMAGES / f"sides/{name}-480.avif", 62)
# A sketch is at most 98px wide, so 201 covers a 2x screen in the same 3:2 shape.
for path in sorted((IMAGES / "posts").glob("*-300.webp")):
    sketch = Image.open(path).convert("RGBA").resize((201, 134), Image.LANCZOS)
    press(sketch, path.with_name(path.name.replace("-300.webp", "-200.avif")), 70)
