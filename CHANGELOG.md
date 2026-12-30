# Changelog

<!-- Include screenshots of changed main panels in each release entry. Use demo data and pair existing panels with their previous versions. -->

## 0.3.0

### Make Home your own

- Open **Customize Home** beside **Action** to show, hide or restore sections. It replaces the library-wide Play All, Shuffle and rating filter controls on Home. Selecting Home always returns you to the top.
- Drag the six-dot handle at the left edge of a section to move it. Open **…** to preview its settings. **See all** and **Add pin** stay within reach.
- Choose from ten built-in modules, including Playlists, Recently Added, Listening stats and Favorite stations. Listening stats keeps plays, tracks, artists and albums on one line.
- Artwork, lists and carousels adapt to the space available. Now Playing and empty cells can be as narrow as two columns. Narrow windows stack sections when necessary.

Screenshots use demo data. The new Home shows one possible arrangement.

| Home in 0.2.0 | Customized Home in 0.3.0 |
| --- | --- |
| ![Previous Home](docs/screenshots/0.3.0/home-before.jpg) | ![Home with favorite stations and listening stats](docs/screenshots/0.3.0/home.jpg) |

### Edit layout

- Build each row on a 12-column grid. Add, move or remove rows, split cells, drag dividers and adjust the number of content rows. Each module declares which sizes and views it supports.
- Switch between **Settings** and **Modules** on the right. Selecting an empty cell opens the searchable catalog. Already placed modules have a checkmark. The catalog scrolls independently of the grid.
- Click or drag to place a module, swap compatible cells or remove a module without losing its options. Undo, redo or restore defaults before saving the layout.

| Settings and grid | Searchable module catalog |
| --- | --- |
| ![Editing widths and content rows](docs/screenshots/0.3.0/layout-settings.jpg) | ![Choosing modules alongside the grid](docs/screenshots/0.3.0/layout-modules.jpg) |

### Interface preferences

- Choose which sidebar entries to show in **Settings → Interface**. The default order and icons are preserved.
- Manage built-in and custom modules together. **Enabled** controls availability and **Show on Home** controls visibility. Use **…** to preview display options such as artwork size, list style and metadata.
- DS Audio reads custom JSON modules from the profile’s `HomeModules` folder at startup. The included **On repeat** example starts disabled and can be enabled in the interface.

| Sidebar visibility | Home and module controls |
| --- | --- |
| ![Choosing sidebar entries](docs/screenshots/0.3.0/interface-sidebar.jpg) | ![Managing built-in and custom modules](docs/screenshots/0.3.0/interface-modules.jpg) |

![Module settings with a live preview](docs/screenshots/0.3.0/module-preview.jpg)

### Radio

- Play, stop and switch between favorite stations on Home. Choose a two-row strip of icons with horizontal scrolling, a vertically scrolling list or compact controls. Streams that provide ICY metadata show the current title.
- Search Radio Browser by station name directly in the filter panel and narrow results by country, tag, minimum bitrate or codec.

| Radio Browser in 0.2.0 | Radio Browser in 0.3.0 |
| --- | --- |
| ![Previous radio filters](docs/screenshots/0.3.0/radio-before.jpg) | ![Station name and country filters](docs/screenshots/0.3.0/radio.jpg) |

### Downloads

- New downloads default to `~/Music/DS Station`. Choose another folder or restore the default in **Settings → Library**. Changing the destination leaves existing files in place.
- Open the download folder from **Downloads** or reveal an individual file in the system file manager. New files use readable names and avoid overwriting names already in use.

| In 0.2.0 | In 0.3.0 |
| --- | --- |
| ![Previous Downloads view](docs/screenshots/0.3.0/downloads-before.jpg) | ![Downloads with Open folder](docs/screenshots/0.3.0/downloads.jpg) |
| ![Previous Library preferences](docs/screenshots/0.3.0/library-before.jpg) | ![Choosing the download folder](docs/screenshots/0.3.0/library.jpg) |

### Updates, playback and search

- An icon beside Settings appears when a newer version is available. Select it to review the version and start the update or open the installer.
- The bottom player’s Play/Pause button keeps its size on hover.
- Changing tracks preserves unsaved preference edits and focus. Library search keeps the caret and text selection, including with the sidebar collapsed. Advanced Search keeps the rule editor in place while typing. Background refreshes preserve the query and scroll position.

The update offer for 0.3.1 below is simulated for the screenshots.

| Update indicator | Update dialog |
| --- | --- |
| ![Update available beside Settings](docs/screenshots/0.3.0/update-indicator.jpg) | ![Example update prompt](docs/screenshots/0.3.0/update-dialog.jpg) |

## 0.1.0

- Browse and play music from Synology Audio Station and local libraries on macOS, Windows and Linux.
- Save playlists, ratings, listening history and playback queues in a single SQLite database.
- Browse online discographies with cached artist profiles and album covers.
- Use synchronized lyrics, the mini player, remote controls and optional extensions.
- Start with a fresh profile. This version does not import data from previous builds.
