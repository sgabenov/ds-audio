# DS Audio plugins and skins

A plugin is a small ZIP archive with the extension `.dsplugin`. Use it to add actions to the player, process track metadata, change how a queue is built, or install a color theme. Packages work in the desktop app without rebuilding it.

To add a filtered track selection to Home, use a [Home module](home-modules.md).

For a phone, shell script or external controller, use the [remote control API and CLI](remote-control.md). Those clients run separately from plugins.

## Install and try a plugin

1. Open **Settings → Plugins**. Choose **Add plugin** or drop a single `.dsplugin` or `.zip` file onto the drop area.
2. Review the package ID, version and permissions. Confirm the installation, then switch the plugin on. Only install packages from sources you trust. DS Audio does not verify publisher signatures.
3. For a track tool, select tracks in **All Music** and click the puzzle button in the toolbar. For a missing album action, open an artist, turn on **Online discography** and click a missing album. For a skin, choose it under **Settings → Appearance**.
4. Switch the plugin off to stop using it. The trash button removes its package after confirmation. Disabling an active skin restores its base layout.

**Open folder** reveals the per-user Plugins directory. To install manually, copy the archive there as `<id>.dsplugin`, for example `example.track-tools.dsplugin`. Click **Refresh** in Plugins or restart the app. The filename must match the manifest ID. Remove malformed files from this folder if the app cannot read them.

Importing a different package with the same ID prompts for replacement. Enabling a plugin grants permission to that exact archive on this device. A changed archive starts disabled, even with the same version. A content hash detects changes but does not identify the author.

## Build a package

Start with [Track Tools](../desktop/examples/plugins/track-tools), [Album Search](../desktop/examples/plugins/album-search) or [Midnight](../desktop/examples/plugins/midnight). These are examples for manual installation. On macOS or Linux, run the following from the repository root.

```sh
cd desktop/examples/plugins/track-tools
zip -X example.track-tools.dsplugin manifest.json main.js
```

With PowerShell in that same directory, create a ZIP that the file picker can import directly.

```powershell
Compress-Archive -LiteralPath manifest.json,main.js -DestinationPath example.track-tools.zip
```

Place **manifest.json** and, for commands or filters, **main.js** at the archive root. Use UTF-8. Omit main.js for a skin alone. Folders, symlinks, duplicate entries, hidden files and other assets are rejected. The archive and its total expanded contents must each fit in 256 KiB. The manifest limit is 32 KiB. The app scans up to 64 packages in filename order.

### Minimal track command

Save this as `manifest.json`.

```json
{
  "apiVersion": 1,
  "id": "example.track-count",
  "name": "Track Count",
  "version": "1.0.0",
  "description": "Count the selected tracks.",
  "permissions": ["tracks.read"],
  "commands": [
    {"id": "count", "target": "tracks", "title": "Count tracks"}
  ]
}
```

Save this as `main.js`. Package the files as above, using the new ID for the filename.

```js
function run({command, tracks}) {
  if (command === "count") {
    return {type: "message", text: String(tracks.length) + " tracks"};
  }
}
```

The ID has two to five dot-separated segments. Each segment starts with a lowercase ASCII letter and contains up to 31 lowercase letters, digits or hyphens. Use a unique prefix and keep the ID stable across updates. Use three numeric version components. Names and command titles allow up to 60 characters, the optional description up to 240. Declare up to 16 commands. Each command ID must be unique within the package, start with a lowercase letter and use up to 40 lowercase ASCII letters, digits or hyphens.

## Plugin API v1

DS Audio calls a synchronous global `run(input)` function in a fresh QuickJS worker. Return a JSON-serializable object. There is no persistent guest state, module loader, DOM, network client, filesystem or native bridge. Scripts cannot access server sessions, play arbitrary streams or write audio tags. A tag checker can report issues. A service integration can suggest a search URL. Additional access requires a new host capability.

| Permission | Input or effect |
| --- | --- |
| `tracks.read` | Required for target `tracks`. Receives `{command, tracks}` for the selection or current playback list. |
| `album.read` | Required for target `missingAlbum`. Receives `{command, album}` with `artist`, `album` (title), `year` and `kind`. |
| `links.open` | Allows a command to propose an HTTPS link. The user sees the destination and confirms before opening it. |
| `queue.write` | Allows a track command to propose a queue change. The user confirms each change. |
| `queue.filter` | With `tracks.read`, runs an automatic filter before Play all and Shuffle. Enabling the plugin authorizes this hook. |

Track fields are `title`, `artist`, `album`, `genre`, `composer`, `year`, `trackNumber`, `discNumber` and `duration` in seconds. Some may be empty or absent. Track IDs, paths, artwork URLs and account data are excluded. A command receives only the data for its target.

| Result | Behavior |
| --- | --- |
| `{type: "message", text: "Done"}` | Display plain text. |
| `{type: "link", url: "https://example.org/"}` | Prompt to open a website. Credentials in URLs are rejected. Encode search terms with `encodeURIComponent`. Opening a link shares its query with that site. |
| `{type: "queue", mode: "append", indices: [1, 0]}` | Append the second and first input tracks, in that order. Use `next` to insert after the current track or `play` to replace the queue and start playback. |

Indices are zero-based, unique, in range and nonempty. The host resolves them back to its own tracks. Commands accept at most 1,000 tracks. Serialized input and result limits are 1,048,576 and 32,768 JavaScript string units respectively. The engine allows 12 MiB of guest memory and a 256 KiB stack, interrupts long scripts after about 150 ms and terminates the worker after four seconds.

### Automatic queue filter

Declare `"permissions": ["tracks.read", "queue.filter"]`. A filter-only package can omit `commands`. This example places shorter tracks first.

```js
function run({command, tracks}) {
  if (command === "filterQueue") {
    const indices = tracks.map((_, i) => i);
    indices.sort((a, b) => tracks[a].duration - tracks[b].duration);
    return {indices};
  }
}
```

The toolbar runs enabled filters in filename order, each receiving the previous result. Shuffle randomizes the filtered list afterward. Empty lists, lists above 1,000 tracks and recursive folder playback bypass the hook. A failed filter leaves the input for that step intact.

### Skin format

Use the [Midnight manifest](../desktop/examples/plugins/midnight/manifest.json) as a template. A skin alone needs only the basic identity fields and `skin`. A package can also combine a skin with commands.

- `base` selects `station` (Audio Station) or `syno` (Syno Music).
- `radius` is a whole number from 0 to 24 pixels.
- `light` and `dark` each contain nine `#RRGGBB` colors in order — background, surface, sidebar, divider, text, muted text, accent, soft highlight and text on accent.
- `bar` optionally supplies the Audio Station player bar colors for light and dark mode. The accent is the fallback.

Skins use the existing layouts. Custom CSS and HTML are excluded. Check contrast and focus visibility in both modes.
