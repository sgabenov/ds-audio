# Home modules

## Arrange Home

Choose **Home → Customize Home → Edit layout**. Each horizontal row has 12 columns. Use **Add row** to make an empty row. The split button beside a row divides the selected cell or the first cell with enough space. Drag a divider to resize two neighbors. Drag the numbered grip to move a row. The arrow keys also work on these handles.

Drag a module from **Available modules** to a cell, or select the empty cell and click a module. Dropping a module from the shelf onto an occupied cell sends the old module back to the shelf. Dragging between occupied cells swaps the modules if both fit. A red target indicates incompatible widths. Each module can appear once.

Select a module to see its limits. **Content rows** sets how many lines of items can appear inside the module. The lower grip adjusts this value. The number of items also depends on the available data, item limit, artwork size and window width. Carousels scroll horizontally in one line. Narrow windows stack the modules.

The × on a module or a drop onto the trash area hides the module and preserves its options. The × on an empty cell merges it with another cell when space permits. Removing a row returns its modules to the shelf. Empty rows are omitted on Home.

## Edit a module

Hover over a Home heading and click **…**, or select its cell in the grid and choose **Module settings**. The preview uses your current library. For example, Now Playing allows 4–12 columns and one line of content. Choose Track, Artwork or Text only, then choose whether to show the second metadata line, codec, duration and play button.

**Edit layout** returns to the grid with your changes. **Save** applies the entire draft. **Cancel** or Escape discards the draft. **Restore defaults** resets the selected module's display options in Module settings, or the entire layout in the grid. Undo and Redo work across both screens.

## Install a custom module

1. Open **Settings → Interface → Home → Open modules folder**. DS Audio uses the profile's `HomeModules` directory. With a custom data directory this is `$DSAUDIO_DATA_DIR/HomeModules`.
2. Open [custom.replays.json](../desktop/internal/homemodules/example/custom.replays.json). DS Audio supplies this disabled example when it creates the folder. It lists tracks with at least two plays, most played first. Change `"enabled": false` to `true` and save the file. To make your own copy, also change its ID and filename.
3. Quit and restart DS Audio. Select **On repeat** in **Customize Home** or place it from **Available modules**. If there are no matching tracks, try changing the threshold to `"1"` and restart.
4. Uncheck the module in **Customize Home** to hide it immediately. Set `enabled` to `false` and restart to remove it from the catalog and menus.

## JSON format, version 1

The backend loads the [bundled definitions](../desktop/internal/homemodules/builtin) first. It then reads up to 32 valid, enabled custom modules in filename order. Place one regular UTF-8 JSON file per module directly inside the folder. Files larger than 16 KiB, symlinks, unknown properties, invalid manifests and disabled modules are skipped. Built-in IDs are reserved.

Custom modules use the player's smart playlist engine over the active library and the built-in track renderer. They can select and order tracks and restrict the display options. They have no script, HTML, network or file access. Dedicated renderers such as Now Playing and statistics ship inside DS Audio. For programmable commands, see [Plugins](plugins.md).

| Property | Supported values |
| --- | --- |
| `version`, `enabled` | Integer `1` and a boolean. Only `true` registers a module. New custom modules start hidden on Home. |
| `id` | `custom.` followed by 1–48 lowercase ASCII letters, digits, underscores or hyphens. Start the suffix with a letter or digit. Name the file `<id>.json`. |
| `label` | Plain display name, 1–120 UTF-8 bytes. Avoid angle brackets and line breaks. |
| `glyph` | `music`, `headphones`, `repeat`, `heart`, `history`, `star`, `disc-3`, `list-music` or `sparkles`. |
| `minWidth`, `width`, `maxWidth` | Integer columns with `3 ≤ minWidth ≤ width ≤ maxWidth ≤ 12`. A new row needs room for a neighbor of at least three columns, so choose 3–9 or 12 for the initial width. |
| `maxRows` | 1–6 content rows. Carousel always uses one. |
| `views` | A nonempty list of distinct values from `List`, `Artwork`, `Carousel`. The first is the default. |
| `detail` | Optional. Set to `Duration` to offer a duration checkbox. |
| `limit` | 1–48 tracks when Items is Automatic. A user-selected item count overrides this default. |
| `query` | Object with `match` (`all` or `any`), `rules` (0–12), `sort` (a field below or `default`) and `descending` (boolean). An empty rules array includes all tracks. |

Each rule uses string properties `field`, `operator` and `value`. Add `upper` for the inclusive upper bound of `between`.

| Fields | Operators |
| --- | --- |
| `title`, `artist`, `album`, `albumArtist`, `genre`, `composer`, `codec` | `contains`, `notContains`, `equals`, `notEquals`, `startsWith`, `endsWith` |
| `year`, `duration` (seconds), `rating`, `playCount` | `equals`, `notEquals`, `atLeast`, `atMost`, `greater`, `less`, `between` |
| `lastPlayed` | `withinDays`, `olderDays` |
| `favorite`, `downloaded` | `equals` or `notEquals` with `"true"` or `"false"` |

For example, replace the sample's query with this selection of rock tracks from the 1990s, newest first.

```json
{
  "match": "all",
  "rules": [
    {"field": "genre", "operator": "contains", "value": "rock"},
    {"field": "year", "operator": "between", "value": "1990", "upper": "1999"}
  ],
  "sort": "year",
  "descending": true
}
```
