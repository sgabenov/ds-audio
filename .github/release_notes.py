"""Collect release notes across all builds since the last stable GitHub release."""

import re
import subprocess
import sys
from pathlib import Path


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


VERSION = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+")


def version(tag):
    if not VERSION.fullmatch(tag):
        sys.exit(f"Invalid release version: {tag}")
    return tuple(map(int, tag.split(".")))


previous, current = sys.argv[1:]
start, end = version(previous) if previous else (-1, -1, -1), version(current)
if start >= end:
    sys.exit(f"Expected {current} to be newer than {previous}")
if previous:
    git("merge-base", "--is-ancestor", previous, "HEAD")

changelog = Path("CHANGELOG.md").read_text(encoding="utf-8")
sections = {}
for section in re.split(r"(?m)^## ", changelog)[1:]:
    heading, _, body = section.partition("\n")
    sections[heading.strip()] = body.strip()

# Include untagged changelog entries as well as intermediate prereleases.
tags = set(git("tag", "--merged", "HEAD", "--list", "[0-9]*.[0-9]*.[0-9]*").splitlines())
builds = filter(VERSION.fullmatch, {current} | tags | sections.keys())
changes = []
seen_subjects = set()
base = previous
for tag in sorted(builds, key=version):
    if not start < version(tag) <= end:
        continue
    if sections.get(tag):
        # Releases have no relative repository path. Keep Markdown tables and
        # blank lines intact, and point screenshots at this release's tag.
        changes.append(sections[tag].replace(
            "](docs/screenshots/",
            f"](https://raw.githubusercontent.com/synoapps/ds-audio/{current}/docs/screenshots/",
        ).replace(
            "](design-system/skins/station/references/",
            f"](https://raw.githubusercontent.com/synoapps/ds-audio/{current}/design-system/skins/station/references/",
        ).replace(
            "](design-system/",
            f"](https://github.com/synoapps/ds-audio/blob/{current}/design-system/",
        ))
    else:
        target = "HEAD" if tag == current else tag
        subjects = git("log", "--no-merges", "--format=%s", f"{base}..{target}" if base else target)
        new = list(dict.fromkeys(s for s in subjects.splitlines() if s not in seen_subjects))
        if new:
            changes.append("\n".join(f"- {subject}" for subject in new))
            seen_subjects.update(new)
    if tag in tags:
        base = tag

if not changes:
    sys.exit("No changes found for release")
print("## Changelog\n")
print("\n\n".join(changes))
