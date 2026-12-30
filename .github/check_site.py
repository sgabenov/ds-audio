"""Check the static site and README without contacting external services."""

import re
import struct
from html.parser import HTMLParser
from pathlib import Path

site = Path("site")
ids, anchors, files = set(), set(), {"index.html"}


class Website(HTMLParser):
    def __init__(self):
        super().__init__()
        self.screenshots = set()
        self.selected = []
        self.player = None

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "html":
            assert fields.get("lang") == "en", "Set the page language to English"
        if "id" in fields:
            assert fields["id"] not in ids, f"Duplicate ID on {tag}"
            ids.add(fields["id"])
        if tag == "img":
            assert "alt" in fields, "Missing image alt attribute"
        if "data-view" in fields:
            self.screenshots.add("assets/" + fields["data-view"] + ".png")
            if fields.get("aria-pressed") == "true":
                self.selected.append(fields["data-view"])
        if fields.get("id") == "player":
            self.player = fields["src"]
        if tag == "a" and fields.get("href", "").startswith("assets/"):
            self.screenshots.add(fields["href"])
        for key in ("href", "src"):
            url = fields.get(key, "")
            if url.startswith("#"):
                anchors.add(url[1:])
            elif url and not url.startswith("https://"):
                files.add(url.partition("?")[0])


page = Website()
page.feed((site / "index.html").read_text(encoding="utf-8"))
page.close()
assert page.selected == ["library"] and page.player == "assets/library.png", "Open on Albums"
files.update(page.screenshots)
assert not anchors - ids, f"Missing page sections: {anchors - ids}"
for name in files:
    asset = site / name
    assert asset.resolve().is_relative_to(site.resolve()), name
    assert asset.is_file() and asset.stat().st_size, f"Missing asset: {name}"
    if name in page.screenshots:
        assert asset.suffix == ".png", f"Capture a lossless PNG: {name}"
    if asset.suffix == ".png":
        with asset.open("rb") as image:
            header = image.read(24)
        assert header.startswith(b"\x89PNG\r\n\x1a\n"), name
        if name in page.screenshots:
            assert struct.unpack(">II", header[16:24]) == (2720, 1720), f"Expected 2720 × 1720: {name}"
for name in re.findall(r'site/assets/[\w.-]+', Path("README.md").read_text(encoding="utf-8")):
    assert Path(name).is_file(), f"Broken README image: {name}"
print(f"Checked {len(files)} site files and {len(anchors)} internal links.")
