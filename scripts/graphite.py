"""Turn the brown engravings to warm graphite: python3 scripts/graphite.py

Run once over the drawings listed below; it is not repeatable, since each run
greys the last. Ink loses most of its colour and a fifth of its weight, shapes
stay solid, and paper drawn inside a picture stays the page's own paper.
"""
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / 'assets/images'
PAPER = np.array([243, 238, 228]) / 255
LUM = np.array([.213, .715, .072])


def graphite(image, weight=.80, colour=.34, warm=False):
    paper = PAPER if image.mode == 'RGBA' else np.ones(3)  # some are printed on white and multiplied
    px = np.asarray(image.convert('RGBA')).astype(np.float32) / 255
    # Ink takes the very greys of the live city (INK in city.js); only paper keeps its cream.
    c = px[..., :3]
    ink = np.clip((c * colour + (c @ LUM)[..., None] * (1 - colour)) * 1.02, 0, 1) * weight + paper * (1 - weight)
    d = c - paper
    much = np.clip(-(d @ LUM)[..., None] / .10, 0, 1) * (not warm)
    d = (d * colour + (d @ LUM)[..., None] * (1 - colour)) * weight
    px[..., :3] = np.clip((paper + d) * (1 - much) + ink * much, 0, 1)
    return Image.fromarray((px * 255 + .5).astype(np.uint8), 'RGBA')


def save(image, path, quality=88):
    if image.getextrema()[3][0] == 255:
        image = image.convert('RGB')
    image.save(path, quality=quality, method=6, alpha_quality=92)


if __name__ == '__main__':
    before = after = 0
    sides = IMAGES / 'sides'
    todo = [p for n in ('side-left', 'side-right', 'side-right-near', 'crest-left', 'crest-right') for p in sorted(sides.glob(n + '*.webp'))]
    todo += [sides / n for n in ('car.webp', 'car-side.webp', 'gull.webp')]
    todo += sorted(sides.glob('m-*.webp'))  # the margins of a post
    todo += sorted((IMAGES / 'posts').glob('*.webp')) + sorted((IMAGES / 'map').glob('*.webp')) + sorted((IMAGES / 'windows').glob('a-*.webp'))
    for path in dict.fromkeys(todo):
        before += path.stat().st_size; save(graphite(Image.open(path)), path); after += path.stat().st_size
    for name in ('fog-left', 'fog-right'):  # already pale, and cold if greyed any further
        path = sides / f'{name}.webp'; before += path.stat().st_size; save(graphite(Image.open(path), 1, warm=True), path, 78); after += path.stat().st_size
    print(f'{len(todo)} drawings, {before >> 10} KB -> {after >> 10} KB')
