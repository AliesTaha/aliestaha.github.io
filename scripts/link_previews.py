"""Draw the 1200x630 link previews: python3 scripts/link_previews.py [slug ...]

Each one is the post's own engraving and its exact title on the site's paper, saved to
assets/og/<slug>.png. Run it after adding a post or changing a title, and describe the
drawing in _data/previews.yml. Needs Pillow, NumPy, Playwright and Chrome.
"""
import base64
import html
import io
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
drawings = root / 'assets/images/posts'
out = root / 'assets/og'
# Second editions share the drawing of the first, as in _layouts/technical.html.
SHARED = {'turboquant-x': 'turboquant', '22580-x': '22580-from-gpt2-to-kimi3-explained'}

PAPER, TITLE, NAME = (243, 238, 228), (54, 43, 34), (120, 98, 76)  # as in og.png

PAGE = '''<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Alegreya; src: url(data:font/woff2;base64,%(font)s); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: #f3eee4; color: #362b22;
  font-family: Alegreya; display: flex; overflow: hidden; }
h1 { font-weight: 400; line-height: 1.06; letter-spacing: -.012em; text-wrap: balance; }
p { font-size: 36px; line-height: 1; color: #78624c; }
img { display: block; }
.mind { align-items: center; padding: 0 44px 0 64px; gap: 40px; }
h1 span { display: block; }
.mind .words { flex: 1; min-width: 0; }
.mind p { margin-top: 30px; }
.soul { flex-direction: column; align-items: center; justify-content: space-between;
  padding: 60px 0 50px; text-align: center; }
.soul p { margin-top: 18px; }
</style><body class="%(kind)s"><div class="words"><h1>%(title)s</h1><p>Ali Taha</p></div>
<img src="data:image/png;base64,%(art)s" width="%(w)d" height="%(h)d">'''

# The largest title that keeps every word whole, leaves no tiny word alone on a line
# and stays within the given height.
FIT = '''async ([most, tall]) => {
  await document.fonts.load('40px Alegreya'); await document.fonts.ready;
  const h = document.querySelector('h1'), box = h.parentElement;
  for (let size = most; size > 40; size--) {
    h.style.fontSize = size + 'px';
    if (h.offsetHeight > tall || h.scrollWidth > box.clientWidth) continue;
    const text = document.createRange(), lines = {};
    text.selectNodeContents(h);
    for (const r of text.getClientRects()) if (r.height < size * 1.5) lines[r.top] = Math.max(lines[r.top] || 0, r.width);
    if (Math.min(...Object.values(lines)) > size * 1.3) return size;
  }
  return 0;
}'''


def ramp(ink, steps):
    return [round(p + (i - p) * n / (steps - 1)) for n in range(steps) for p, i in zip(PAPER, ink)]


def b64(data):
    return base64.b64encode(data).decode()


def posts():
    for source in sorted([*root.glob('blogs/*/*.md'), *root.glob('editions/*.md')]):
        header = source.read_text().split('---', 2)[1]
        field = lambda key: re.search(rf'^{key}: *(.+?) *$', header, re.M)
        title = field('title')[1]
        if title[0] in '\'"':
            title = title[1:-1].replace("''", "'") if title[0] == "'" else title[1:-1]
        yield field('permalink')[1].strip('/').split('/')[-1], title


def drawing(slug):
    for width, kind in ((1050, 'mind'), (760, 'soul')):
        path = drawings / f'{SHARED.get(slug, slug)}-{width}.webp'
        if path.exists():
            art = Image.open(path).convert('RGBA')
            # Clear the faint haze left around the drawing, then trim the empty margin.
            art.putalpha(art.getchannel('A').point(lambda a: max(0, a - 20) * 255 // 235))
            return art.crop(art.getchannel('A').getbbox()), kind
    return None, None


font = b64((root / 'assets/fonts/alegreya/alegreya-latin-400-normal.woff2').read_bytes())
wanted = set(sys.argv[1:])
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width': 1200, 'height': 630})
    for slug, title in posts():
        if wanted and slug not in wanted:
            continue
        art, kind = drawing(slug)
        if not art:
            print(f'{slug}: no drawing, so it keeps assets/og.png')
            continue
        room = (610, 530) if kind == 'mind' else (1080, 316)
        scale = min(room[0] / art.width, room[1] / art.height)
        png = io.BytesIO()
        art.save(png, 'PNG')
        # The same non-breaking hyphens and part numbers as the page's own heading.
        words = html.escape(title).replace('Part ', 'Part&nbsp;')
        # Keep a name such as "Inkling 2 Small" on one line.
        words = re.sub(r' (\d) (?=[A-Z])', r'&nbsp;\1&nbsp;', words)
        if kind == 'mind':  # A title with a colon turns there.
            words = ''.join(f'<span>{part}</span>' for part in re.split('(?<=:) ', words))
        # Break at a hyphen only when a long compound would make the whole title small.
        for text in (words.replace('-', '&#8209;'), words):
            page.set_content(PAGE % dict(font=font, kind=kind, title=text, art=b64(png.getvalue()),
                                         w=art.width * scale, h=art.height * scale))
            size = page.evaluate(FIT, [104, 440] if kind == 'mind' else [96, 110])
            if size >= 56:
                break
        assert size, f'{slug}: the title does not fit'
        page.evaluate("Promise.all([...document.images].map(i => i.decode()))")
        shot = Image.open(io.BytesIO(page.screenshot())).convert('RGB')
        # One ink on one paper needs few colours. Keep exact ramps for smooth lettering.
        few = shot.quantize(48, method=Image.Quantize.MEDIANCUT).getpalette()[:144]
        few = np.array(ramp(TITLE, 14) + ramp(NAME, 8) + few).reshape(-1, 3)
        # Match by hand: Pillow's own matching is approximate and tints the paper.
        seen, where = np.unique(np.asarray(shot).reshape(-1, 3), axis=0, return_inverse=True)
        nearest = ((seen[:, None].astype(int) - few) ** 2).sum(2).argmin(1)
        shot = Image.fromarray(nearest[where].reshape(630, 1200).astype('uint8'))
        shot.putpalette(few.astype('uint8').tobytes())
        shot.save(out / f'{slug}.png', optimize=True)
        print(f'{slug}: {size}px title, {(out / f"{slug}.png").stat().st_size // 1024} KB, {scale:.2f}x')
    browser.close()
