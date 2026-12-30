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

## Make a change

- Match the conventions of the files you touch. Format changed Go files with gofmt. Keep platform-specific code behind the existing OS file suffixes.
- Edit service types and methods in Go. Run `npm --prefix desktop run generate` to refresh `desktop/src/mygo.ts` and review the generated diff.
- Follow the existing localization helpers for UI strings. Check the default Audio Station skin and any affected optional skins when editing shared components.
- Use demo data for screenshots. Never include user libraries, server addresses, session data, signing keys or credentials in fixtures or logs.
- For every landing page refresh, capture the current default interface with a separate demo library of popular albums by real artists. Use matching covers and track names in all screenshots and examples. Stage playlists, queues, listening history and statistics independently of any personal account. Check every image for private details before publishing.

## Verify and ship

- Install dependencies with `npm --prefix desktop ci`. Run `npm --prefix desktop run check` for code changes. For UI or installer changes, use the relevant steps in [the smoke checklist](tests/smoke.md).
- Keep checks proportional to the change. For documentation alone, verify links and commands. Report any platform that was built but could not be exercised.
- Check site changes with `node --check site/gallery.js` and `python3 .github/check_site.py`.
- A push to `main` runs checks. Publish only on an explicit request. Keep versions in `major.minor.patch` form. See [release operations](docs/releases.md).
- Preserve the GPL license and attribution. Never commit credentials or private server configuration.
