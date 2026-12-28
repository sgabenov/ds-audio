# Contributing to DS Audio

Start with [the development guide](docs/development.md). For an issue, include the platform, architecture, app version, steps to reproduce and expected result. Use the [private reporting process](SECURITY.md) for sensitive findings.

## Preparing a change

1. Start from the latest `main` on GitHub. Keep the change focused on one behavior.
2. Preserve the [desktop layout](desktop/). A shared fix is easier to exchange when branding, generated files and packaging changes are isolated.
3. Run `npm --prefix desktop run check` and the relevant [manual checks](tests/smoke.md). Include a sanitized screenshot for visible changes.
4. Sign your commits. In the pull request, describe the user-visible change, the platforms tested and any migration or rollback considerations.

## Exchanging patches with SynoMusic

Compare the affected files under `desktop/` on both sides. Keep local module names, application identifiers and release infrastructure out of the shared patch. Test the patch against the receiving project.

Contributions to DS Audio use [GPL-3.0-only](LICENSE). Retain existing attribution and identify any added third-party material.
