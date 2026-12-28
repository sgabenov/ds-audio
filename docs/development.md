# Desktop development

Run the commands below from the repository root. The application lives in [desktop/](../desktop/).

## First run

Use Go 1.27.3 or newer and Node.js 24 or newer with npm. The Go module and npm lockfile pin the application dependencies. Native development also needs the platform toolchain. The macOS build uses Xcode Command Line Tools, Swift and Python 3 with venv. For a full local release build, install NSIS as well. In CI, Ubuntu packages the Windows installers.

```sh
npm --prefix desktop ci
npm --prefix desktop run check
```

For a browser preview, start the Vite server and open [the demo library](http://127.0.0.1:5173/?demo&skin=station). The demo uses sample records. It does not exercise NAS login, native menus or audio output.

```sh
npm --prefix desktop run dev:web
```

Stop the preview before starting the native app. Both use port 5173. On a fresh Mac checkout, first build the Swift bridge with `npm --prefix desktop run build:native`.

```sh
npm --prefix desktop run dev
```

## Code map

| Area | Start here |
| --- | --- |
| App lifecycle and native services | [main.go](../desktop/main.go), [service.go](../desktop/service.go) |
| Synology login and library | [dsm_auth.go](../desktop/dsm_auth.go), [library.go](../desktop/library.go), [folders.go](../desktop/folders.go) |
| Interface and localization | [main.ts](../desktop/src/main.ts), [station-view.ts](../desktop/src/station-view.ts), [i18n.ts](../desktop/src/i18n.ts) |
| Queue and playback state | [playback.ts](../desktop/src/playback.ts), [playback.go](../desktop/playback.go) |
| Radio and discographies | [radio_directory.go](../desktop/radio_directory.go), [discography.go](../desktop/discography.go), [release-matching.ts](../desktop/src/release-matching.ts) |
| Native integrations and packages | [native resources](../desktop/resources/native/), [MyGo configuration](../desktop/mygo.config.ts), [installers](../desktop/installers/) |

After changing the Go interface exposed to the web view, run `npm --prefix desktop run generate`. Review the changes to the generated [bindings](../desktop/src/mygo.ts) alongside the Go change.

## Check a change

`npm --prefix desktop run check` runs TypeScript checks, the Node test suites and Go tests. To run one group at a time, use these commands from the root.

```sh
npm --prefix desktop run typecheck
npm --prefix desktop test
go -C desktop test ./...
```

Place Go tests beside the code they cover, frontend tests in [desktop/tests](../desktop/tests/) and release tests in [tests](../tests/). Use [the smoke checklist](../tests/smoke.md) for behavior that depends on native windows or an installer.

## Build one platform

| Command | Output under `desktop/build/` |
| --- | --- |
| `npm --prefix desktop run build:mac` | Universal app and DMG in `darwin-universal/` |
| `npm --prefix desktop run build:windows` | Executables in `windows-amd64/` and `windows-arm64/` |
| `npm --prefix desktop run build:linux` | Debian packages in `linux-amd64/` and `linux-arm64/` |

Build the DMG on macOS. Python dependencies for the disk image are installed into a build-local environment. The Windows setup wizard requires `makensis`. Without it, a cross-build may produce only portable executables. See [Releases](releases.md) for the complete packaging flow.
