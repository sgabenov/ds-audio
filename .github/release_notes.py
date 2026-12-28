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
base = previous
for tag in sorted(builds, key=version):
    if not start < version(tag) <= end:
        continue
    if sections.get(tag):
        changes.extend(sections[tag].splitlines())
    else:
        target = "HEAD" if tag == current else tag
        subjects = git("log", "--no-merges", "--format=%s", f"{base}..{target}" if base else target)
        changes.extend(f"- {subject}" for subject in subjects.splitlines())
    if tag in tags:
        base = tag

if not changes:
    sys.exit("No changes found for release")
print("## Changelog\n")
print("\n".join(dict.fromkeys(changes)))
