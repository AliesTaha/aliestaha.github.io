"""Check the compiled archive with python3 scripts/check_writing.py after Jekyll builds."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

site = Path(__file__).resolve().parents[1] / '_site'
class Check(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.counts = {}
        self.ids = set()
        self.fragments = []
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        self.counts[tag] = self.counts.get(tag, 0) + 1
        attr = dict(attrs)
        if attr.get('id'):
            assert attr['id'] not in self.ids, (self.path, attr['id'])
            self.ids.add(attr['id'])
        src = attr.get('src') or attr.get('href') or ''
        if tag in ('img', 'video', 'script') and src:
            assert src.startswith('/') and not src.startswith('//'), src
        if src.startswith('/'):
            parts = urlsplit(src)
            dest = site / parts.path.lstrip('/')
            if dest.is_dir():
                dest /= 'index.html'
            assert dest.is_file(), (self.path, src)
            if parts.fragment and parts.path.startswith('/writing/'):
                self.fragments.append((dest, parts.fragment))

pages = {p: Check(p) for p in site.glob('writing/*/index.html') if 'class="reader"' in p.read_text()}
assert len(pages) >= 18
assert not (site / 'writing/notes/index.html').exists()
for page in pages.values():
    for dest, fragment in page.fragments:
        assert fragment in pages[dest].ids, (dest, fragment)
for tag in ('img','video','math','pre'):
    print(tag, sum(p.counts.get(tag,0) for p in pages.values()))
feed = ET.parse(site / 'feed.xml')
ET.parse(site / 'sitemap.xml')
assert all(item.text.startswith('https://alibytes.com/') for item in feed.findall('.//item/link'))
print(len(pages), 'native pages verified')
