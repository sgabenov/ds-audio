# Working on DS Audio

## Scope

- Work in `sgabenov/ds-audio` on GitHub. The default branch is `main`. Keep application code under `desktop/` and GitHub Pages files under `site/`.
- Keep shared changes separate from branding and packaging changes when practical. Preserve unrelated work and use signed commits.

## Make a change

- Match the conventions of the files you touch. Format changed Go files with gofmt. Keep platform-specific code behind the existing OS file suffixes.
- Edit service types and methods in Go. Run `npm --prefix desktop run generate` to refresh `desktop/src/mygo.ts` and review the generated diff.
- Follow the existing localization helpers for UI strings. Check both Audio Station and Syno Music when editing shared components.
- Use demo data for screenshots. Never include user libraries, server addresses, session data, signing keys or credentials in fixtures or logs.

## Verify and ship

- Install dependencies with `npm --prefix desktop ci`. Run `npm --prefix desktop run check` for code changes. For UI or installer changes, use the relevant steps in [the smoke checklist](tests/smoke.md).
- Keep checks proportional to the change. For documentation alone, verify links and commands. Report any platform that was built but could not be exercised.
- Check site changes with `node --check site/gallery.js` and `python3 .github/check_site.py`.
- A push to `main` runs checks. Publish only on an explicit request. Keep versions in `major.minor.patch` form. See [release operations](docs/releases.md).
- Preserve the GPL license and attribution. Never commit credentials or private server configuration.
