"""Resolve all download links together before packaging GitHub Pages."""

import hashlib
import json
import os
import re
import sys
from pathlib import Path

release = json.load(sys.stdin)
version = release["tag_name"]
if release["draft"] or release["prerelease"] or not re.fullmatch(r"\d+\.\d+\.\d+", version):
    sys.exit("Expected a stable desktop release")

expected = os.environ.get("EXPECTED_VERSION")
if expected and version != expected:
    sys.exit(f"GitHub reports {version} as latest, waiting for {expected}")

page = Path("site/index.html")
html = page.read_text(encoding="utf-8")
start = html.index('<section class="platforms"')
end = html.index("</section>", start)
section = html[start:end]
previous = re.search(r'data-release="(\d+\.\d+\.\d+)"', section).group(1)
section = section.replace(previous, version)

if section.count(f"Version {version} ·") != 3:
    sys.exit("Each platform must show the release version")

prefix = f"https://github.com/synoapps/ds-audio/releases/download/{version}/"
platforms = {
    "macOS": [f"dsaudio-{version}.dmg"],
    "Windows": [f"dsaudio-setup-{version}-amd64.exe", f"dsaudio-setup-{version}-arm64.exe"],
    "Linux": [f"dsaudio_{version}_amd64.deb", f"dsaudio_{version}_arm64.deb"],
}
links = set()
for name, files in platforms.items():
    card = next((item for item in section.split("<li>") if f"<h3>{name}</h3>" in item), "")
    urls = [prefix + filename for filename in files]
    # Each platform icon downloads the same installer as its first button.
    if re.findall(r'<a [^>]*href="([^"]+)"', card) != [urls[0], *urls]:
        sys.exit(f"Incorrect {name} download buttons for version {version}")
    links.update(urls)
assets = {a["browser_download_url"] for a in release["assets"]
          if a["state"] == "uploaded" and a["size"] > 0}
if links - assets:
    sys.exit(f"Expected five published installers for {version}. Missing: {sorted(links - assets)}")

# Returning visitors may have a cached stylesheet from an earlier deployment.
css = page.with_name("style.css")
digest = hashlib.sha256(css.read_bytes()).hexdigest()[:12]
html = html[:start] + section + html[end:]
page.write_text(html.replace('href="style.css"', f'href="style.css?v={digest}"'), encoding="utf-8")
print(f"Prepared five downloads for DS Audio {version}")
