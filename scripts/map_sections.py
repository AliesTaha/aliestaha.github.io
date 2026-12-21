from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import sys


class Sections(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = []
        self.active = None
        self.levels = []

    def handle_starttag(self, tag, attrs):
        if tag in ('h2', 'h3', 'h4', 'h5', 'h6') and 'id' in dict(attrs):
            self.active = (tag, dict(attrs)['id'])
            self.label = []

    def handle_data(self, text):
        if self.active:
            self.label.append(text)

    def handle_endtag(self, tag):
        if not self.active or self.active[0] != tag:
            return
        level = int(tag[1])
        while self.levels and self.levels[-1] >= level:
            self.levels.pop()
        self.entries.append([len(self.levels), self.active[1], ' '.join(''.join(self.label).split())])
        self.levels.append(level)
        self.active = None


def extract(root):
    for post in sorted((root / 'blogs/technical').glob('*.md')):
        manuscript = re.search(r'^manuscript:\s*(\S+)', post.read_text(), re.M)
        if manuscript:
            index = Sections()
            index.feed((root / '_includes' / manuscript[1]).read_text())
            index.close()
            parents = []
            counts = Counter(row[2] for row in index.entries)
            for row in index.entries:
                depth, _, title = row
                del parents[depth:]
                if parents and counts[title] > 1:
                    row.append(parents[-1])
                parents.append(title)
            if index.entries:
                yield post.stem, index.entries


if __name__ == '__main__':
    root = Path(sys.argv[1]) if sys.argv[1:] else Path(__file__).resolve().parents[1]
    print('{')
    for i, (slug, entries) in enumerate(extract(root)):
        if i:
            print(',')
        print(f'  {json.dumps(slug)}: [')
        print(',\n'.join('    ' + json.dumps(row, ensure_ascii=False) for row in entries))
        print('  ]', end='')
    print('\n}')
