# Desktop releases

[Desktop](../.github/workflows/desktop.yml) runs checks on pull requests and pushes to `main`. Publishing requires a manual run. [Website](../.github/workflows/site.yml) handles Pages separately.

## Prepare the version

The app reads its version from [desktop/package.json](../desktop/package.json). Use three numbers separated by dots. Keep the lockfile in sync. For the next unused patch, fetch the tags and run `node scripts/version.mjs` locally. Review the diff and commit the version change and changelog before starting the release.

## Run the workflow

1. Open [Actions → Desktop](https://github.com/synoapps/ds-audio/actions/workflows/desktop.yml) and choose **Run workflow** on `main`.
2. Enter the exact package version. Choose **build-only** to keep the installers in Actions, **prerelease** for a preview or **stable** for the latest public release. The default is **prerelease**.
3. Check the run and the [release page](https://github.com/synoapps/ds-audio/releases). Verify the tag points to the intended commit. Download the installers and compare their hashes with `SHA256SUMS`. Run the relevant [smoke checks](../tests/smoke.md).

## What the workflow produces

- **Build on macOS.** Run TypeScript, Node and Go checks. Create the universal DMG, Debian packages for x64 and ARM64, Windows binaries and five update archives.
- **Package on Ubuntu.** Build the two Windows installers with NSIS from the same binaries as the updates. For stable and preview releases on `main`, sign and verify the update manifests. Keep packages and `SHA256SUMS` in the `ds-audio` artifact for 14 days. A build-only run ends here without signing or publishing.
- **Publish on GitHub.** Collect the changelog since the previous stable release. Verify all 15 checksums, confirm the revision is still the tip of `main` and refuse to reuse a tag. Only the release job can write repository contents.
- **Refresh the website.** A stable run deploys GitHub Pages with the new version and five download links. Check the [live download page](https://synoapps.github.io/ds-audio/#platforms) after deployment.

To promote an existing preview, edit the verified release on GitHub, clear the prerelease flag and mark it as latest. Keep its tag and packages intact. After a manual promotion, run [Website](https://github.com/synoapps/ds-audio/actions/workflows/site.yml) on `main` with publishing enabled and the promoted version as the expected version.

## Local packaging

On a Mac with the [development tools](development.md) and NSIS installed, run `npm --prefix desktop ci` followed by `bash scripts/package.sh`. Packages appear under `desktop/build/artifacts/`. Local builds do not publish anything.
