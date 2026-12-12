from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import json
import re

root = Path(__file__).resolve().parents[1]
docs = root / 'docs'


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.refs = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            self.ids.append(a['id'])
        for k in ('href', 'src'):
            if k in a:
                self.refs.append(a[k])


pages = {}
for f in docs.rglob('*.html'):
    p = Page()
    p.feed(f.read_text(encoding='utf-8'))
    dups = [x for x in set(p.ids) if p.ids.count(x) > 1]
    assert not dups, f'Duplicate IDs in {f.name}: {dups}'
    pages[f.resolve()] = p

for f, p in pages.items():
    for ref in p.refs:
        u = urlsplit(ref)
        if u.scheme or u.netloc:
            continue
        dest = (f.parent / unquote(u.path)).resolve() if u.path else f
        assert dest.exists(), f'Broken link: {f.name} -> {ref}'
        if u.fragment and dest in pages:
            assert unquote(u.fragment) in pages[dest].ids, f'Broken anchor in {f.name}: {ref}'

t = json.loads((root / 'design-tokens.json').read_text(encoding='utf-8'))
css = (docs / 'assets/tokens.css').read_text(encoding='utf-8')
for theme, selector in [('light', ':root'), ('dark', 'html[data-theme="dark"]')]:
    block = css.split(selector + ' {', 1)[1].split('}', 1)[0]
    for key, value in t['themes'][theme].items():
        assert re.search(r'--' + re.escape(key) + r'\s*:\s*' + re.escape(value) + r'\s*;', block), f'{theme}: {key}'

assert (docs / 'assets/design-tokens.json').read_bytes() == (root / 'design-tokens.json').read_bytes()

# Ensure custom stylesheet pong.css introduces zero hardcoded hex colors
pong_css = (docs / 'assets/pong.css').read_text(encoding='utf-8')
hex_matches = re.findall(r'#[0-9a-fA-F]{3,8}\b', pong_css)
assert not hex_matches, f'Hardcoded hex colors found in pong.css: {hex_matches}'

print(f'OK: {len(pages)} pages HTML, liens, ancres, IDs uniques, tokens ADS et zéro couleur arbitraire CSS.')
