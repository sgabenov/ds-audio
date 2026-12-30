"""Check the static site and README without contacting external services."""

import re
from html.parser import HTMLParser
from pathlib import Path

site = Path("site")
ids, anchors, files = set(), set(), {"index.html"}


class Website(HTMLParser):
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
            files.add("assets/" + fields["data-view"] + ".jpg")
        for key in ("href", "src"):
            url = fields.get(key, "")
            if url.startswith("#"):
                anchors.add(url[1:])
            elif url and not url.startswith("https://"):
                files.add(url.partition("?")[0])


page = Website()
page.feed((site / "index.html").read_text(encoding="utf-8"))
page.close()
assert not anchors - ids, f"Missing page sections: {anchors - ids}"
for name in files:
    asset = site / name
    assert asset.resolve().is_relative_to(site.resolve()), name
    assert asset.is_file() and asset.stat().st_size, f"Missing asset: {name}"
    if asset.suffix == ".png":
        assert asset.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"), name
    if asset.suffix == ".jpg":
        assert asset.read_bytes().startswith(b"\xff\xd8\xff"), name
for name in re.findall(r'site/assets/[\w.-]+', Path("README.md").read_text(encoding="utf-8")):
    assert Path(name).is_file(), f"Broken README image: {name}"
print(f"Checked {len(files)} site files and {len(anchors)} internal links.")
