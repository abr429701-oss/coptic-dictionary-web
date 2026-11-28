#!/usr/bin/env python3
"""فحص مخرجات صفحات الكلمات: الروابط، XML، JSON-LD، العناوين، الترميز."""
import json, os, re, sys, glob
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

OUT = sys.argv[1] if len(sys.argv) > 1 else "_site"
BASE = "https://abr429701-oss.github.io/coptic-dictionary-web"
WORDS = os.path.join(OUT, "w")
problems = []

pages = sorted(glob.glob(os.path.join(WORDS, "*.html")))
print(f"pages: {len(pages)}")

class Scan(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.title = ""
        self.desc = None
        self.canonical = None
        self.robots = None
        self.h1 = 0
        self.jsonld = []
        self._in = None
        self._buf = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        elif tag == "link" and a.get("rel") == "canonical":
            self.canonical = a.get("href")
        elif tag == "meta" and a.get("name") == "description":
            self.desc = a.get("content")
        elif tag == "meta" and a.get("name") == "robots":
            self.robots = a.get("content")
        elif tag == "h1":
            self.h1 += 1
        elif tag == "title":
            self._in = "title"
        elif tag == "script" and a.get("type") == "application/ld+json":
            self._in = "ld"
        elif tag == "html":
            self.lang = a.get("lang"); self.dir = a.get("dir")
    def handle_endtag(self, tag):
        if tag == self._in:
            body = "".join(self._buf).strip()
            if tag == "title": self.title = body
            else: self.jsonld.append(body)
            self._in = None; self._buf = []
    def handle_data(self, data):
        if self._in: self._buf.append(data)

titles = {}
descs = {}
links_checked = 0
missing = 0
for path in pages:
    rel = os.path.relpath(path, OUT)
    s = Scan()
    with open(path, encoding="utf-8") as f:
        s.feed(f.read())
    name = os.path.basename(path)
    if s.h1 != 1: problems.append(f"{name}: h1 count {s.h1}")
    if not s.title: problems.append(f"{name}: no title")
    if not s.desc: problems.append(f"{name}: no description")
    if not s.canonical or not s.canonical.startswith(BASE): problems.append(f"{name}: bad canonical {s.canonical}")
    if s.canonical and not s.canonical.endswith(name): problems.append(f"{name}: canonical mismatch {s.canonical}")
    if s.robots and "noindex" in s.robots: problems.append(f"{name}: noindex")
    if len(s.title) > 100: problems.append(f"{name}: title long {len(s.title)}")
    if s.desc and len(s.desc) > 170: problems.append(f"{name}: desc long {len(s.desc)}")
    for t in (s.title, s.desc):
        if t: titles.setdefault(t, []).append(name)
    for body in s.jsonld:
        try:
            json.loads(body)
        except Exception as e:
            problems.append(f"{name}: jsonld {e}")
    for href in s.links:
        if href.startswith("http") or href.startswith("#") or href.startswith("mailto:"):
            continue
        target = os.path.normpath(os.path.join(WORDS, href.split("#")[0].split("?")[0]))
        links_checked += 1
        if not os.path.exists(target):
            missing += 1
            if missing < 6: problems.append(f"{name}: broken link {href}")

dups = {t: v for t, v in titles.items() if len(v) > 1}
print(f"internal links checked: {links_checked}, missing: {missing}")
print(f"duplicate titles: {len(dups)}")

# sitemap
tree = ET.parse(os.path.join(OUT, "sitemap.xml"))
ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
locs = [e.text for e in tree.getroot().findall("s:url/s:loc", ns)]
print(f"sitemap urls: {len(locs)}, unique: {len(set(locs))}")
bad = [u for u in locs if not u.startswith(BASE + "/")]
if bad: problems.append(f"sitemap: {len(bad)} urls off-host, e.g. {bad[:2]}")
sm_paths = set()
for u in locs:
    rel = u[len(BASE) + 1:]
    if rel == "":
        continue
    sm_paths.add(rel)
for rel in sm_paths:
    p = os.path.join(OUT, rel)
    if not (os.path.exists(p) or os.path.exists(p + "index.html")):
        problems.append(f"sitemap: no file for {rel}")
page_rels = {os.path.relpath(p, OUT) for p in pages}
not_in_sitemap = page_rels - sm_paths
if not_in_sitemap:
    problems.append(f"sitemap: {len(not_in_sitemap)} pages missing from sitemap")

# encoding: كل صفحة لازم تحتوي على حروف قبطية
import re as _re
cop = _re.compile(r"[\u2C80-\u2CFF]")
no_cop = 0
for _p in pages:
    with open(_p, encoding="utf-8") as _f:
        if not cop.search(_f.read()):
            no_cop += 1
if no_cop:
    problems.append(f"{no_cop} pages without coptic glyphs")

print(f"problems: {len(problems)}")
for p in problems[:40]:
    print("  -", p)
sys.exit(1 if problems else 0)
