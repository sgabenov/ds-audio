# Working on DS Audio

## Scope

- Work in `sgabenov/ds-audio` on GitHub. The default branch is `main`. Keep application code under `desktop/` and GitHub Pages files under `site/`.
- Keep shared changes separate from branding and packaging changes when practical. Preserve unrelated work and use signed commits.

## Product direction

DS Audio is a cross-platform desktop client that connects directly to Synology Audio Station through its APIs. The default skin should look and behave as close to Synology Audio Station as possible. New features should feel familiar to people who already use Audio Station.

- Before proposing or implementing a UI change, identify the corresponding Audio Station screen or the closest existing interaction. Record the reference and a concrete visual or behavioral acceptance check in the issue.
- Preserve navigation, layout, row density, spacing, typography, colors, icons and playback controls. Extend existing menus and settings where possible. Keep optional skins and integrations separate from the default experience.
- Treat exploratory mockups as proposals. When a mockup conflicts with Audio Station, follow Audio Station and flag the discrepancy in the issue. Explain any deviations needed for accessibility or platform conventions. Get agreement before a deliberate redesign.
- Compare the result with the reference in the default skin. Include before and after screenshots with demo data for visible changes. If a reference is unavailable, state what still needs visual review.

## Default desktop UI

- Before generating a screen, mockup, screenshot or UI code, read [the Audio Station UI standard](docs/ui-standards.md). Use its component examples and check the live default skin. Home, the sidebar, Audio settings and Interface are the visual references. The [desktop design inventory](design-system/README.md) shows how the current screens differ. It records observations and open questions, with alignment tracked in [#71](https://github.com/sgabenov/ds-audio/issues/71).
- Prefer the app's own SVG icons. Reuse a matching drawing from `desktop/src/station-icons.ts`. If a drawing is missing, propose a custom SVG matching the main menu first. Lucide SVGs are acceptable when their shape, weight and optical size fit. Never use text characters, emoji or an icon font as controls. Keep the existing sidebar and playback icons intact unless the user explicitly requests a change.
- For new dialogs use `dialogHeading` and `submitFooter` or `dialogFooter`. For equivalent navigation use `.section-tabs`. Preserve immediate rating changes, including multiple selected tracks.
- Capture only the panels affected by a UI change, using demo data. Apply the additional landing page rules below to public website assets.

## Make a change

- Match the conventions of the files you touch. Format changed Go files with gofmt. Keep platform-specific code behind the existing OS file suffixes.
- Edit service types and methods in Go. Run `npm --prefix desktop run generate` to refresh `desktop/src/mygo.ts` and review the generated diff.
- Follow the existing localization helpers for UI strings. Check the default Audio Station skin and any affected optional skins when editing shared components.
- Use demo data for screenshots. Never include user libraries, server addresses, session data, signing keys or credentials in fixtures or logs.

## Landing page refreshes

- For every landing page refresh, capture the current default interface with a separate demo library of popular albums by real artists. Use matching covers and track names in all screenshots and examples. Stage playlists, queues, listening history and statistics independently of any personal account. Check every image for private details before publishing.
- Keep the existing English design. Describe features in general terms. Artist names, album names and song titles belong inside screenshots only. Keep headings, copy, links, alt text and accessible labels independent of the demo library.
- Capture the current light Audio Station interface at 1360 × 860 CSS pixels with a 2× device scale. Save original lossless 2720 × 1720 PNG screenshots in `site/assets/`. Do not upscale or recompress JPEGs. Keep the fullscreen title bar with the DS Audio icon and name at the left edge, without window buttons or their reserved space. Review text and artwork at full size.
- Keep the gallery order Home, All Music, Albums, Artists, Playlists, Queue. Select Albums (`library.png`) on first load, showing two full rows of five covers. Match the initial image, full-size link, alt text and pressed button.
- For `home.png`, place Continue listening and Favorite stations side by side (4 + 8 columns). Follow with a single row of Recently played, then Recommended Genre with stock artwork, then Albums. Match this four-row layout in `layout.png`. Use a separate Home arrangement for `pins.png`.
- Under Connect to your NAS, preserve the carousel order and subjects. Show Make Home yours (`layout.png`), Cast from your desktop (`playing.png`), Pick up where you left off (`queue.png`), then Start with your favorites (`pins.png`). Keep two cards visible on desktop and one at 720px or below. Check both arrows, keyboard, touch scrolling, position indicators, reduced motion and full-size links.
- Preview desktop and mobile widths. Keep all screenshots at the same aspect ratio and check for clipped captions, stale references and private data. Update the gallery script cache key when changing its behavior or image paths.

## Changes reaching main

- Every commit and change that reaches `main` must be covered by a GitHub issue in `sgabenov/ds-audio` and an entry in the root `CHANGELOG.md`. This includes fixes, features, CI, maintenance, documentation and releases, whether pushed directly or merged.
- Before pushing or merging, find or create the relevant issue, reference it in the changelog under the target version or Unreleased, and check coverage for the entire range being published. Related commits may share one issue and entry. Record the outcome, verification and commit or pull request links in the issue. Include before and after screenshots only for panels with visible UI changes.
- If publication or issue updates require permission, obtain it before publishing. These requirements do not grant permission to push or release.

## Verify and ship

- Install dependencies with `npm --prefix desktop ci`. Run `npm --prefix desktop run check` for code changes. For UI or installer changes, use the relevant steps in [the smoke checklist](tests/smoke.md).
- Keep checks proportional to the change. For documentation alone, verify links and commands. Report any platform that was built but could not be exercised.
- Check site changes with `node --check site/gallery.js` and `python3 .github/check_site.py`.
- A push to `main` runs checks. A signed version tag on the tip of `main` triggers a stable release. Publish only on an explicit request. Keep versions in `major.minor.patch` form. See [release operations](docs/releases.md).
- Preserve the GPL license and attribution. Never commit credentials or private server configuration.
