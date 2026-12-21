"""Check the compiled archive with python3 scripts/check_writing.py after Jekyll builds."""
from pathlib import Path
import sys
import json
from map_sections import extract
from html.parser import HTMLParser
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
site = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root / '_site'


def native_pages(folder):
    """Check against the published sources so retired pages cannot linger in the build."""
    expected = set()
    for source in (root / folder).glob('*.md'):
        header = source.read_text().split('---', 2)[1]
        fields = {}
        for line in header.splitlines():
            key, _, value = line.partition(':')
            fields[key] = value.strip().strip("'\"")
        if fields.get('layout') == 'technical' and fields.get('published') != 'false':
            expected.add(site / fields['permalink'].strip('/') / 'index.html')
    return expected


class Check(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.counts = {}
        self.ids = set()
        self.fragments = []
        self.catalog = set()
        self.mind_links = []
        self.article_links = []
        self.section_links = []
        self.in_reader = False
        self.in_dialog = False
        self.dialog_image = False
        html = path.read_text()
        assert 'ContentMathRecord' not in html and '{% include ' not in html, path
        self.feed(html)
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
        if tag == 'main' and attr.get('class') == 'reader':
            self.in_reader = True
        if self.in_reader and tag == 'dialog':
            self.in_dialog = True
        if self.in_reader and tag == 'img':
            if self.in_dialog:
                self.dialog_image = True
            else:
                assert src and int(attr['width']) > 0 and int(attr['height']) > 0, (self.path, src)
                assert attr.get('alt') or attr.get('aria-hidden') == 'true', (self.path, src)
        if self.in_reader and tag == 'a' and src.startswith(('http:', 'https:')):
            assert attr.get('target') == '_blank' and 'noopener' in attr.get('rel', '').split(), (self.path, src)
        if src.startswith('/'):
            parts = urlsplit(src)
            dest = site / parts.path.lstrip('/')
            if dest.is_dir():
                dest /= 'index.html'
            assert dest.is_file(), (self.path, src)
            if tag == 'a' and 'data-source' in attr:
                self.catalog.add(dest)
            if tag == 'a' and parts.path.startswith('/writing/'):
                if parts.fragment:
                    self.section_links.append((dest, parts.fragment))
                else:
                    self.article_links.append(dest)
            if 'data-mind-post' in attr:
                self.mind_links.append(dest)
            if parts.fragment and parts.path.startswith('/writing/'):
                self.fragments.append((dest, parts.fragment))

    def handle_endtag(self, tag):
        if tag == 'dialog':
            self.in_dialog = False
        if tag == 'main':
            self.in_reader = False


pages = {p: Check(p) for p in site.glob('writing/*/index.html') if 'class="reader"' in p.read_text()}
posts = native_pages('blogs/technical')
expected = posts | native_pages('editions')
assert posts and set(pages) == expected, set(pages) ^ expected
home = Check(site / 'index.html')
chart = Check(site / 'mind/map/index.html')
index = dict(extract(root))
assert index == json.loads((root / '_data/map_sections.json').read_text()), (
    'Refresh section links with python3 scripts/map_sections.py > _data/map_sections.json'
)
assert len(chart.section_links) == sum(map(len, index.values())), 'Missing section links on the map'
assert sorted(chart.article_links) == sorted(posts), 'List each Mind article once in map.html topics'
for path, anchor in chart.section_links:
    assert path in posts and anchor in pages[path].ids, (path, anchor)
assert 'mind-reader' in home.ids
assert home.catalog == set(pages), home.catalog ^ set(pages)
assert sorted(home.mind_links) == sorted(posts), 'Each Mind title should link to its article exactly once'
assert '/assets/writing/' not in home.path.read_text(), 'Article media should load on demand'
assert not (site / 'writing/notes/index.html').exists()
for page in pages.values():
    # Tabs opened before a release may still attach handlers to the initial image.
    assert page.dialog_image, (page.path, 'Missing zoom image for existing reader tabs')
    for dest, fragment in page.fragments:
        assert fragment in pages[dest].ids, (dest, fragment)
for tag in ('img','video','math','pre'):
    print(tag, sum(p.counts.get(tag,0) for p in pages.values()))
feed = ET.parse(site / 'feed.xml')
ET.parse(site / 'sitemap.xml')
assert all(item.text.startswith('https://alibytes.com/') for item in feed.findall('.//item/link'))
print(len(pages), 'native pages verified')
