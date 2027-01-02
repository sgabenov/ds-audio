# Changelog

<!-- Include screenshots of changed main panels in each release entry. Use demo data and pair existing panels with their previous versions. -->

## Unreleased

### Distribution

- Debian and Ubuntu users with APT 2.4 or later can install the [SynoApps repository file](https://synoapps.github.io/ds-audio/apt/synoapps-dsaudio.sources) under `/etc/apt/sources.list.d/` and install `dsaudio` on amd64 or arm64. The signing key is scoped to this source. [#80](https://github.com/synoapps/ds-audio/issues/80)
- Future GitHub releases will include build attestations, immutable downloads and standalone Flatpak bundles. CI also prepares separate MSIX packages and supports optional SignPath signing for Windows. Managed installations leave updates to their package manager. [#80](https://github.com/synoapps/ds-audio/issues/80) · [#23](https://github.com/synoapps/ds-audio/issues/23)

### Repository

- The SynoApps website now points to DS Audio and publishes a sitemap index. The landing page uses the SynoApps favicon and identifies the publisher in search metadata. [#79](https://github.com/synoapps/ds-audio/issues/79)
- DS Audio now lives at [SynoApps](https://github.com/synoapps/ds-audio). The [website](https://synoapps.github.io/ds-audio/), release tooling and Go module use the new address. The old GitHub download paths remain in signed updates for existing installations. [#78](https://github.com/synoapps/ds-audio/issues/78)

## 0.3.13

### Automatic updates

- DS Audio is moving to [SynoApps](https://github.com/synoapps). This release checks the new repository first and can still download from the original location. Signed updates keep the original download paths for earlier versions that skip this release. No reinstall or settings changes are needed. [#78](https://github.com/sgabenov/ds-audio/issues/78)

### Current track

- Track tables and Playing Queue show the entire row of the track in the bottom player in bold. The emphasis stays on pause, follows the next track and clears when the player has no current track. Selecting other rows does not change the emphasis. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Playback indicator](design-system/skins/station/references/current-track-before.png) | ![Current track with bold text across all columns](design-system/skins/station/references/current-track-after.png) |

### Repository

- The README opens with the DS Audio logo and the same Albums screenshot as the project website. [#42](https://github.com/sgabenov/ds-audio/issues/42)

## 0.3.12

### Library icons

- Resizing the window changes the number of columns while library covers keep their size. In Interface → Behavior, drag Icon size to preview covers from 112 to 224 px. Save applies the size to library and Favorites grids. Default returns the slider to 144 px. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Flexible track covers](design-system/skins/station/references/grid-size-tracks-before.png) | ![Fixed track covers](design-system/skins/station/references/grid-size-tracks-after.png) |
| ![Behavior settings](design-system/skins/station/references/grid-size-prefs-before.png) | ![Icon size with live preview](design-system/skins/station/references/grid-size-prefs-after.png) |

### Desktop window

- The main player can shrink to 980 logical pixels. Below 1,100 px the sidebar becomes a 56 px strip of icons. Hover or use keyboard navigation to see labels without moving the library. Thin dividers keep groups distinct. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Enable **Always use compact sidebar** in Interface → Sidebar to keep the strip at any width. The toolbar button still hides the entire sidebar and restores the appropriate view.
- Preferences keeps its full form and insets at the minimum width. The mini player keeps its own dimensions.
- The [Audio Station design system](design-system/skins/station/components.md#compact-sidebar) now defines the thin dividers, overlay and sidebar visibility rules. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Standard sidebar | Compact sidebar | On hover |
| --- | --- | --- |
| ![Standard sidebar](design-system/skins/station/references/sidebar-menu-before.png) | ![Compact sidebar](design-system/skins/station/references/sidebar-menu-after.png) | ![Expanded overlay](design-system/skins/station/references/sidebar-hover-after.png) |

| Before | After |
| --- | --- |
| ![Sidebar preferences](design-system/skins/station/references/sidebar-prefs-before.png) | ![Compact mode switch](design-system/skins/station/references/sidebar-prefs-after.png) |

| Before at 1,100 px | After at 1,100 px |
| --- | --- |
| ![General with reduced insets](design-system/skins/station/references/prefs-insets-before.png) | ![General with stable insets](design-system/skins/station/references/prefs-insets-after.png) |

## 0.3.11

### Smart mixes

- New releases shows tracks from this calendar year and the previous one, newest year first. All eight mixes stay visible even when a file share lacks import dates. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Saved smart playlists appear below the built-in mixes in both Icons and List, including playlists with no matches. Closing a playlist opened here returns to Smart mixes. [#61](https://github.com/sgabenov/ds-audio/issues/61)

| Before | After |
| --- | --- |
| ![Built-in mixes](design-system/skins/station/references/smart-sections-icons-before.png) | ![Eight mixes and saved smart playlists](design-system/skins/station/references/smart-sections-icons-after.png) |
| ![Mix list](design-system/skins/station/references/smart-sections-list-before.png) | ![Mix and smart playlist lists](design-system/skins/station/references/smart-sections-list-after.png) |

- Hovering a mix highlights its icon in List and Icons. Point directly at the icon for a solid accent background. The row stays in place and keeps its normal background. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Card hover](design-system/skins/station/references/mix-icons-hover-before.png) | ![Icon hover in Icons](design-system/skins/station/references/mix-icons-hover-after.png) |
| ![Row hover](design-system/skins/station/references/mix-list-hover-before.png) | ![Icon hover in List](design-system/skins/station/references/mix-list-hover-after.png) |

### Explanatory notes

- Possible duplicates now explains the two-second tolerance and confirms that original files stay unchanged. Smart mixes, preferences and dialogs use the same neutral information row. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Previous duplicate explanation](design-system/skins/station/references/duplicates-note-before.png) | ![Duplicate matching criteria](design-system/skins/station/references/duplicates-note-after.png) |
| ![Previous Smart mixes description](design-system/skins/station/references/mixes-note-before.png) | ![Smart mixes note beside New smart playlist](design-system/skins/station/references/mixes-note-after.png) |
| ![Previous Lyrics preferences](design-system/skins/station/references/lyrics-note-before.png) | ![Notes below the relevant settings](design-system/skins/station/references/lyrics-note-after.png) |

### Table selection

- Click empty space or press Escape to clear the current selection in library tables, playlists and the playing queue. Escape closes an open menu first. [#56](https://github.com/sgabenov/ds-audio/issues/56)

| Before | After |
| --- | --- |
| ![Tracks stay selected after clicking blank space](design-system/skins/station/references/clear-selection-before.png) | ![Selection clears after clicking blank space](design-system/skins/station/references/clear-selection-after.png) |

### Favorites

- Play All and Shuffle work in Tracks, Albums, Artists, Composers and Genres when music is available. Both buttons stay visible and disabled in Playlists, Radio stations and Podcasts. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Favorite tracks before](design-system/skins/station/references/favorites-playback-tracks-before.png) | ![Favorite tracks after](design-system/skins/station/references/favorites-playback-tracks-after.png) |
| ![Favorite stations before](design-system/skins/station/references/favorites-playback-radio-before.png) | ![Favorite stations after](design-system/skins/station/references/favorites-playback-radio-after.png) |

### Server sign-in and macOS installer

- Enter a NAS address or QuickConnect ID in one field. Choose the connection type for short names. Remember password and HTTPS appear on separate lines above Advanced. Clear Remember password to keep the password out of the system keyring. DSM prompts for a verification code only when needed. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Follow the new dashed arrow from DS Audio to Applications on the original Mac installer background. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Add server before](design-system/skins/station/references/server-signin-before.png) | ![Server sign-in](design-system/skins/station/references/server-signin-after.png) |
| ![Installer arrow before](design-system/skins/station/references/dmg-arrow-before.png) | ![Installer arrow after](design-system/skins/station/references/dmg-arrow-after.png) |

| Advanced settings | Two-step verification |
| --- | --- |
| ![Advanced settings](design-system/skins/station/references/server-signin-advanced.png) | ![DSM verification](design-system/skins/station/references/server-signin-otp.png) |

### Preferences

- Preferences now groups sections by task and uses switches for on/off settings. Playback has compact Sound and Track display tabs. Move between them without losing edits and save both together. The [Preferences design standard](design-system/skins/station/components.md#preferences) covers layout, switch states and saving. [#71](https://github.com/sgabenov/ds-audio/issues/71) [#70](https://github.com/sgabenov/ds-audio/issues/70)

| Before | After |
| --- | --- |
| ![General before](design-system/skins/station/references/prefs-general-before.png) | ![General with grouped navigation](design-system/skins/station/references/prefs-general-after.png) |
| ![Interface before](design-system/skins/station/references/prefs-interface-before.png) | ![Interface with switches](design-system/skins/station/references/prefs-interface-after.png) |
| ![Playback before](design-system/skins/station/references/prefs-playback-before.png) | ![Sound](design-system/skins/station/references/prefs-playback-after.png) ![Track display](design-system/skins/station/references/prefs-track-after.png) |

- Save edits from the top of each Preferences tab with Save or ⌘S / Ctrl+S. Leaving a section or closing Preferences with unsaved edits offers Save, Discard changes and Cancel. Playback devices can be previewed before saving. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![General settings before](design-system/skins/station/references/settings-save-before.png) | ![General settings after](design-system/skins/station/references/settings-save-after.png) |

![Unsaved changes dialog](design-system/skins/station/references/settings-discard.png)

### Library and queue

- In Listening stats, summary labels and values, play counts and the active column heading now match the sidebar text. In light mode they share the bars’ anthracite color. In dark mode, bars match the sidebar icons and values use the main text color. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Listening stats in light mode before](design-system/skins/station/references/listening-light-before.png) | ![Listening stats in light mode after](design-system/skins/station/references/listening-light-after.png) |
| ![Listening stats in dark mode before](design-system/skins/station/references/listening-dark-before.png) | ![Listening stats in dark mode after](design-system/skins/station/references/listening-dark-after.png) |

- History opens on Recently played. Switch to Queue history to restore or remove a saved queue. Clear history still asks for confirmation and clears both tabs. [#70](https://github.com/sgabenov/ds-audio/issues/70)

| Previous History | Recently played | Queue history |
| --- | --- | --- |
| ![Combined history](design-system/skins/station/references/history-before.png) | ![Recent tracks](design-system/skins/station/references/history-after.png) | ![Saved queues](design-system/skins/station/references/history-queues.png) |

- Empty pages now follow Shared songs, with a gray section icon, a dark heading in light mode and a consistent position near the top. Downloads explains how to save tracks for offline playback. [#71](https://github.com/sgabenov/ds-audio/issues/71)

<details>
<summary>Empty pages before and after</summary>

| Before | After |
| --- | --- |
| ![Empty Downloads before](design-system/skins/station/references/empty-downloads-before.png) | ![Empty Downloads after](design-system/skins/station/references/empty-downloads-after.png) |
| ![Empty Favorites before](design-system/skins/station/references/empty-favorites-before.png) | ![Empty Favorites after](design-system/skins/station/references/empty-favorites-after.png) |
| ![Empty Playlists before](design-system/skins/station/references/empty-playlists-before.png) | ![Empty Playlists after](design-system/skins/station/references/empty-playlists-after.png) |
| ![Empty Playing Queue before](design-system/skins/station/references/empty-playing-queue-before.png) | ![Empty Playing Queue after](design-system/skins/station/references/empty-playing-queue-after.png) |
| ![Empty History before](design-system/skins/station/references/empty-history-before.png) | ![Empty History after](design-system/skins/station/references/empty-history-after.png) |
| ![Empty Listening stats before](design-system/skins/station/references/empty-statistics-before.png) | ![Empty Listening stats after](design-system/skins/station/references/empty-statistics-after.png) |
| ![Empty Search results before](design-system/skins/station/references/empty-search-before.png) | ![Empty Search results after](design-system/skins/station/references/empty-search-after.png) |
| ![Empty Folders before](design-system/skins/station/references/empty-folders-before.png) | ![Empty Folders after](design-system/skins/station/references/empty-folders-after.png) |
| ![Empty Server library before](design-system/skins/station/references/empty-server-before.png) | ![Empty Server library after](design-system/skins/station/references/empty-server-after.png) |
| ![Empty Favorite stations before](design-system/skins/station/references/empty-favorite-radio-before.png) | ![Empty Favorite stations after](design-system/skins/station/references/empty-favorite-radio-after.png) |
| ![Empty My podcasts before](design-system/skins/station/references/empty-mine-before.png) | ![Empty My podcasts after](design-system/skins/station/references/empty-mine-after.png) |
| ![Empty Add via RSS before](design-system/skins/station/references/empty-rss-before.png) | ![Empty Add via RSS after](design-system/skins/station/references/empty-rss-after.png) |

</details>

- My Favorite Radio hides hearts in both List and Icons. Use the station menu to remove a favorite. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Stations and Podcasts keep their tabs in place while results load. Switching sections in Preferences, artist discography and the Home editor keeps button labels at a consistent weight. [#70](https://github.com/sgabenov/ds-audio/issues/70)
- Smart mixes uses the same gray icons as the sidebar in both Icons and List views, with neutral tile backgrounds. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Removed the Smart playlist label above Recently Added. The track list now starts directly below the toolbar in Audio Station. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Hovering the playback button fills its entire table cell, covering the current row marker at both corners. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Action keeps the commands for each section visible and dims those that are unavailable. Keyboard shortcuts appear on the right for Select All, Clear Selection, Find in queue and Undo. [#56](https://github.com/sgabenov/ds-audio/issues/56)
- Home hides Action when nothing is selected. **Customize Home** opens the layout editor directly. Add modules, undo changes or restore defaults there. Only **Save** applies the new layout. [#56](https://github.com/sgabenov/ds-audio/issues/56)
- Playing Queue keeps the position and total inside the queue, freeing sidebar space for the full title. Select a row for track commands. [#53](https://github.com/sgabenov/ds-audio/issues/53)
- Action now follows the active section and selection. Playlists, Podcasts and Stations no longer show commands for an unrelated song. [#56](https://github.com/sgabenov/ds-audio/issues/56)
- Edit the current track’s lyrics with the pencil beside Info in the Lyrics panel. The pencil is also available when lyrics are missing. Removed Edit Lyrics from Action and track menus. [#56](https://github.com/sgabenov/ds-audio/issues/56)
- The view switcher now calls the grid “Icons” in tooltips and screen reader labels. Saved views stay unchanged. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- The track number column now shows “№” and defaults to 44 px, saving 34 px for other fields. The tooltip and screen reader label retain the full name. Custom widths and the separate row index are preserved. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![My Favorite Radio in List before](design-system/skins/station/references/radio-heart-list-before.png) | ![My Favorite Radio in List after](design-system/skins/station/references/radio-heart-list-after.png) |
| ![My Favorite Radio in Icons before](design-system/skins/station/references/radio-heart-artwork-before.png) | ![My Favorite Radio in Icons after](design-system/skins/station/references/radio-heart-artwork-after.png) |
| ![Stations tabs before](design-system/skins/station/references/tabs-radio-before.png) | ![Stations tabs after](design-system/skins/station/references/tabs-radio-after.png) |
| ![Artist discography tabs before](design-system/skins/station/references/tabs-discography-before.png) | ![Artist discography tabs after](design-system/skins/station/references/tabs-discography-after.png) |
| ![Interface tabs before](design-system/skins/station/references/tabs-interface-before.png) | ![Interface tabs after](design-system/skins/station/references/tabs-interface-after.png) |
| ![Online services tabs before](design-system/skins/station/references/tabs-online-before.png) | ![Online services tabs after](design-system/skins/station/references/tabs-online-after.png) |
| ![Track display preview tabs before](design-system/skins/station/references/tabs-preview-before.png) | ![Track display preview tabs after](design-system/skins/station/references/tabs-preview-after.png) |
| ![Edit layout tabs before](design-system/skins/station/references/tabs-editor-before.png) | ![Edit layout tabs after](design-system/skins/station/references/tabs-editor-after.png) |
| ![Smart mixes icons before](design-system/skins/station/references/mixes-icons-light-before.png) | ![Smart mixes icons after](design-system/skins/station/references/mixes-icons-light-after.png) |
| ![Smart mixes list before](design-system/skins/station/references/mixes-list-light-before.png) | ![Smart mixes list after](design-system/skins/station/references/mixes-list-light-after.png) |
| ![Recently Added before](design-system/skins/station/references/recently-added-before.png) | ![Recently Added after](design-system/skins/station/references/recently-added-after.png) |
| ![Playback before](design-system/skins/station/references/playback-hover-before.png) | ![Playback after](design-system/skins/station/references/playback-hover-after.png) |
| ![All Music before](design-system/skins/station/references/number-songs-before.png) | ![All Music after](design-system/skins/station/references/number-songs-after.png) |
| ![Playing Queue before](design-system/skins/station/references/number-playing-queue-before.png) | ![Playing Queue after](design-system/skins/station/references/number-playing-queue-after.png) |
| ![Lyrics before](design-system/skins/station/references/lyrics-panel-before.png) | ![Lyrics after](design-system/skins/station/references/lyrics-panel-after.png) |
| ![Action menu before](design-system/skins/station/references/lyrics-action-before.png) | ![Action menu after](design-system/skins/station/references/lyrics-action-after.png) |
| ![Home actions before](design-system/skins/station/references/home-actions-before.png) | ![Home actions after](design-system/skins/station/references/home-actions-after.png) |
| ![Downloads before](design-system/skins/station/references/downloads-menu-before.png) | ![Downloads after](design-system/skins/station/references/downloads-menu-after.png) |
| ![Customize Home before](design-system/skins/station/references/home-customize-before.png) | ![Customize Home after](design-system/skins/station/references/home-customize-after.png) |
| ![Queue in the sidebar before](design-system/skins/station/references/sidebar-queue-before.png) | ![Queue in the sidebar after](design-system/skins/station/references/sidebar-queue-after.png) |
| ![Queue actions before](design-system/skins/station/references/menu-playing-queue-before.png) | ![Queue actions after](design-system/skins/station/references/menu-playing-queue-after.png) |
| ![Playlists before](design-system/skins/station/references/menu-playlists-before.png) | ![Playlists after](design-system/skins/station/references/menu-playlists-after.png) |
| ![Podcasts before](design-system/skins/station/references/menu-podcasts-before.png) | ![Podcasts after](design-system/skins/station/references/menu-podcasts-after.png) |
| ![Stations before](design-system/skins/station/references/menu-radio-before.png) | ![Stations after](design-system/skins/station/references/menu-radio-after.png) |
| ![Folders before](design-system/skins/station/references/menu-folders-before.png) | ![Folders after](design-system/skins/station/references/menu-folders-after.png) |
| ![All Music actions before](design-system/skins/station/references/all-music-actions-before.png) | ![All Music actions after](design-system/skins/station/references/all-music-actions-after.png) |

## 0.3.10

### Favorites

- All eight Favorites tabs share the same Play, Action and List/Artwork controls. Switching tabs keeps the current view and the tabs stay in place. The source filter remains on Tracks. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Favorites opens without a slide or fade. The tab strip stays visible while artwork and empty states load. The comparison below shows the first frame after switching to Artists at 60 Hz. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- All eight Favorites tabs now use the Tracks artwork grid, with equal square covers, 16 px gaps and room for two lines of text. Album years sit next to artist names. Composers and genres show track counts. On podcast covers, the info button opens the description. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Artwork grids in Favorites start 16 px below the tabs. Selected covers use an outline and the title count. Check marks stay in lists, where playback indicators take priority. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- In Preferences → Interface → Behavior, choose whether to show check marks on selected rows and hearts when hovering over list thumbnails and artwork tiles. Both are on by default. The player heart and menu commands remain available. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- In List view, hover over a thumbnail to see the same white heart as in the player. Click to add or remove the album, artist, composer, genre or track shown in that row. The selection and playback stay in place. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Hover over a cover, right-click an item or use Action to save tracks, albums, artists, composers and genres. Selecting several items adds only the missing favorites. If all are already saved, the command removes them. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Favorites now has Composers and Genres tabs. Saving a collection leaves its tracks out of the Favorites smart playlist unless you favorite those tracks individually or as a selection. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Outside Favorites, a saved item shows a solid white heart on a translucent background over the artwork. In Favorites, use the item menu to remove a favorite or unsubscribe from a show. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Play starts the selection or the visible music or saved episodes. For playlists, select a playlist first. Radio plays just the selected station or the first station in the list. Empty tabs center the icon and message below the tabs. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Favorites albums grid before](design-system/skins/station/references/favorites-artwork-albums-before.png) | ![Favorites albums grid after](design-system/skins/station/references/favorites-artwork-albums-after.png) |
| ![Favorites artists grid before](design-system/skins/station/references/favorites-artwork-artists-before.png) | ![Favorites artists grid after](design-system/skins/station/references/favorites-artwork-artists-after.png) |
| ![Favorites composers grid before](design-system/skins/station/references/favorites-artwork-composers-before.png) | ![Favorites composers grid after](design-system/skins/station/references/favorites-artwork-composers-after.png) |
| ![Favorites genres grid before](design-system/skins/station/references/favorites-artwork-genres-before.png) | ![Favorites genres grid after](design-system/skins/station/references/favorites-artwork-genres-after.png) |
| ![Favorites playlists grid before](design-system/skins/station/references/favorites-artwork-playlists-before.png) | ![Favorites playlists grid after](design-system/skins/station/references/favorites-artwork-playlists-after.png) |
| ![Favorites podcasts grid before](design-system/skins/station/references/favorites-artwork-podcasts-before.png) | ![Favorites podcasts grid after](design-system/skins/station/references/favorites-artwork-podcasts-after.png) |
| ![Interface preferences before](design-system/skins/station/references/interface-behavior-before.png) | ![Interface preferences after](design-system/skins/station/references/interface-behavior-after.png) |
| ![By Album list before](design-system/skins/station/references/favorite-list-albums-before.png) | ![By Album list after](design-system/skins/station/references/favorite-list-albums.png) |
| ![By Artist list before](design-system/skins/station/references/favorite-list-artists-before.png) | ![By Artist list after](design-system/skins/station/references/favorite-list-artists.png) |
| ![All Music list before](design-system/skins/station/references/favorite-list-songs-before.png) | ![All Music list after](design-system/skins/station/references/favorite-list-songs.png) |
| ![By Composer list before](design-system/skins/station/references/favorite-list-composers-before.png) | ![By Composer list after](design-system/skins/station/references/favorite-list-composers.png) |
| ![By Genre list before](design-system/skins/station/references/favorite-list-genres-before.png) | ![By Genre list after](design-system/skins/station/references/favorite-list-genres.png) |
| ![Playing Queue list before](design-system/skins/station/references/favorite-list-playing-queue-before.png) | ![Playing Queue list after](design-system/skins/station/references/favorite-list-playing-queue.png) |
| ![Artist artwork before](design-system/skins/station/references/favorite-library-artists-before.png) | ![Artist artwork after](design-system/skins/station/references/favorite-library-artists.png) |
| ![Composer artwork before](design-system/skins/station/references/favorite-library-composers-before.png) | ![Composer artwork after](design-system/skins/station/references/favorite-library-composers.png) |
| ![Genre artwork before](design-system/skins/station/references/favorite-library-genres-before.png) | ![Genre artwork after](design-system/skins/station/references/favorite-library-genres.png) |
| ![Artist context menu before](design-system/skins/station/references/favorite-library-action-before.png) | ![Artist context menu after](design-system/skins/station/references/favorite-library-action.png) |
| ![Favorites tabs before](design-system/skins/station/references/favorite-library-tabs-before.png) | ![Favorites tabs after](design-system/skins/station/references/favorite-library-tabs.png) |
| ![Artists transition before](design-system/skins/station/references/favorites-transition-before.png) | ![Artists transition after](design-system/skins/station/references/favorites-transition-after.png) |
| ![Selected tracks in Favorites before](design-system/skins/station/references/favorites-grid-before.png) | ![Selected tracks in Favorites after](design-system/skins/station/references/favorites-grid.png) |
| ![Album actions in Favorites before](design-system/skins/station/references/favorites-album-actions-before.png) | ![Album actions in Favorites after](design-system/skins/station/references/favorites-album-actions.png) |
| ![Saved track in All Music before](design-system/skins/station/references/library-cover-heart-before.png) | ![Saved track in All Music after](design-system/skins/station/references/library-cover-heart.png) |
| ![Favorites toolbar before](design-system/skins/station/references/favorites-tracks-before.png) | ![Favorites toolbar after](design-system/skins/station/references/favorites-tracks.png) |
| ![Favorite radio stations before](design-system/skins/station/references/favorites-radio-before.png) | ![Favorite radio stations after](design-system/skins/station/references/favorites-radio.png) |
| ![Empty favorite albums before](design-system/skins/station/references/favorites-empty-before.png) | ![Empty favorite albums after](design-system/skins/station/references/favorites-empty.png) |

## 0.3.9

### Library selection

- In the Audio Station skin, multi-select lists and artwork grids now show the number of selected items beside the page title. Selected rows show a check in the playback column. The current track keeps its playing or paused indicator in both list and artwork views. Hover over the check to reveal the playback button. Clearing the selection hides the counter and divider. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- **Select All** and **Clear Selection** are available in **Action**. In Local Music, the row below the title keeps Import on the left and Sort by on the right. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Local Music toolbar before](design-system/skins/station/references/local-list-after.png) | ![Local Music without a selection](design-system/skins/station/references/local-music-toolbar.png) |
| ![Local Music Action menu before](design-system/skins/station/references/local-action-before.png) | ![Selection commands in Action](design-system/skins/station/references/local-action.png) |
| ![Selected covers before](design-system/skins/station/references/selection-grid-before.png) | ![Checked covers and selection count](design-system/skins/station/references/selection-grid.png) |
| ![Album rows before](design-system/skins/station/references/selection-albums-before.png) | ![Album count and checks](design-system/skins/station/references/selection-albums.png) |
| ![Folder rows before](design-system/skins/station/references/selection-folders-before.png) | ![Folder count and checks](design-system/skins/station/references/selection-folders.png) |
| ![Current track before](design-system/skins/station/references/selection-current-before.png) | ![Playback indicator on a selected track](design-system/skins/station/references/selection-current.png) |
| ![Current cover before](design-system/skins/station/references/selection-current-grid-before.png) | ![Playback indicator on a selected cover](design-system/skins/station/references/selection-current-grid.png) |

## 0.3.8

### Library toolbar

- **Select All**, the selection count and **Clear Selection** now sit beside **Action** in the top toolbar. Narrow windows use icons with tooltips to keep the controls in view. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- **Local Music** keeps **Import** on the left and **Sort by** on the right in both list and artwork views. The [Audio Station design system](design-system/skins/station/components.md#sorting-in-artwork-view) now shows this layout. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Local Music list before](design-system/skins/station/references/local-list-before.png) | ![Local Music list after](design-system/skins/station/references/local-list-after.png) |
| ![Local Music artwork before](design-system/skins/station/references/local-grid-before.png) | ![Local Music artwork after](design-system/skins/station/references/local-grid-after.png) |
| ![All Music artwork before](design-system/skins/station/references/songs.png) | ![All Music artwork after](design-system/skins/station/references/songs-toolbar.png) |

## 0.3.7

### Audio Station headings, sorting and Random 100

- **Random 100** now has a space in the English sidebar and page title. Older queues still open the same mix. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Page and dialog titles now use neutral semibold text. Compact Home headings keep their smaller size. In dark mode headings follow the active text palette. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- In artwork view, **Sort by** sits at the right edge of the grid. The field and direction button share a single control group with new ascending and descending icons. The [focus ring](design-system/skins/station/components.md#field-focus) follows the edge of each control without a gap. [#71](https://github.com/sgabenov/ds-audio/issues/71)
- Organized [design references](design-system/README.md), theme values and layout styles by skin. [#71](https://github.com/sgabenov/ds-audio/issues/71)

| Before | After |
| --- | --- |
| ![Previous mix label](design-system/skins/station/references/random-before.png) ![Previous title](design-system/skins/station/references/random-title-before.png) | ![Random 100 in the sidebar](design-system/skins/station/references/random.png) ![Random 100 title](design-system/skins/station/references/random-title.png) |
| ![All Music sorting before](design-system/skins/station/references/songs-before.png) | ![All Music sorting after](design-system/skins/station/references/songs.png) |
| ![Offset sort focus ring](design-system/skins/station/references/sort-focus-before.png) | ![Sort focus ring on the field edge](design-system/skins/station/references/sort-focus.png) |
| ![Settings title before](design-system/skins/station/references/settings-before.png) | ![Settings title after](design-system/skins/station/references/settings.png) |
| ![Home headings before](design-system/skins/station/references/home-before.png) | ![Home headings after](design-system/skins/station/references/home.png) |
| ![Audio settings title before](design-system/skins/station/references/dialog-before.png) | ![Audio settings title after](design-system/skins/station/references/dialog.png) |

## 0.3.6

### Find and follow podcasts

- **Explore** opens with the Apple Podcasts top 50 for the selected country and category. Shows without a public RSS feed are skipped, keeping the original chart positions. [#62](https://github.com/sgabenov/ds-audio/issues/62)
- Search by show or author within a category, or choose **Add via RSS** to preview a feed directly. The initial country follows the interface language.
- Browse podcasts in rows with larger covers, author, category and a short description. In artwork view, click the information button for the full description. Close it with Escape, the close button or an outside click. Missing summaries are requested from public RSS feeds as shows come into view.
- Choose **Load more** below the episodes to follow a feed’s next page or older archive. For [Radio-T](https://radio-t.com/feeds/), the first click reads the separate archive. DS Audio skips repeats and shows up to 50 more episodes at a time without losing your place. [#62](https://github.com/sgabenov/ds-audio/issues/62)
- Open a show to see its cover, author, category, language and expandable description above **Episodes**. Browse in feed order or sort by title, publication date or duration. Back restores the previous tab, filters and results.
- Use the heart or **Subscribe** to follow a show. **My podcasts** and **Favorites → Podcasts** share one list, combining previous favorites and subscriptions. Liked episodes appear separately and stay available after unsubscribing. [#60](https://github.com/sgabenov/ds-audio/issues/60)

| Before | After |
| --- | --- |
| ![Previous subscriptions](docs/screenshots/0.3.6/podcast-subscriptions-before.png) | ![My podcasts with subscription controls](docs/screenshots/0.3.6/podcast-subscriptions.png) |
| ![Previous empty Podcasts view](docs/screenshots/0.3.6/podcasts-before.png) [Explore before summaries](docs/screenshots/0.3.6/podcast-explore-before.png) | ![Explore with short descriptions](docs/screenshots/0.3.6/podcasts.png) |
| ![Search by title and author](docs/screenshots/0.3.6/podcast-results-before.png) | ![Search results with descriptions](docs/screenshots/0.3.6/podcast-results.png) |
| ![Previous episode list](docs/screenshots/0.3.6/podcast-episodes-before.png) [Episode list before the overview](docs/screenshots/0.3.6/podcast-overview-before.png) | ![Show overview and liked episode](docs/screenshots/0.3.6/podcast-episodes.png) |
| ![Episodes without a continuation](docs/screenshots/0.3.6/podcast-episodes.png) | ![Load more episodes from the archive](docs/screenshots/0.3.6/podcast-archive.png) |
| ![Previous podcast favorites](docs/screenshots/0.3.6/favorites-podcasts-before.png) | ![Followed shows and liked episodes](docs/screenshots/0.3.6/favorites-podcasts.png) |

| Category chart | Description preview | Add via RSS |
| --- | --- | --- |
| ![Chart with large covers and summaries](docs/screenshots/0.3.6/podcast-chart.png) | ![Podcast information opened from a tile](docs/screenshots/0.3.6/podcast-description.png) | ![RSS feed preview form](docs/screenshots/0.3.6/podcast-rss.png) |

### Subsection buttons

- Favorites and Podcasts use the same compact buttons as Settings → Interface. On narrow screens, buttons wrap with their icons and counts so the selected section stays visible. The source menu and Add via RSS remain separate. [#70](https://github.com/sgabenov/ds-audio/issues/70)

| Before | After |
| --- | --- |
| ![Underlined Favorites tabs](docs/screenshots/0.3.6/favorites-tabs-before.png) | ![Compact Favorites buttons](docs/screenshots/0.3.6/favorites-tabs-after.png) |
| ![Underlined Podcasts tabs](docs/screenshots/0.3.6/podcasts-tabs-before.png) | ![Compact Podcasts buttons](docs/screenshots/0.3.6/podcasts-tabs-after.png) |

### Playlist controls

- Playlist controls now have matching 9 px insets and gaps. Use the close button on the right to return to Playlists without changing the queue. For empty playlists, the button appears in the header. [#56](https://github.com/sgabenov/ds-audio/issues/56)

| Before | After |
| --- | --- |
| ![Playlist controls against the top and left edges](docs/screenshots/0.3.6/playlist-spacing-before.png) | ![Even spacing around playlist controls](docs/screenshots/0.3.6/playlist-spacing-after.png) |
| ![Empty playlist](docs/screenshots/0.3.6/playlist-empty-before.png) | ![Return to Playlists from the empty view](docs/screenshots/0.3.6/playlist-empty-after.png) |

### Desktop design inventory

- Documented the [current Audio Station interface](https://github.com/sgabenov/ds-audio/tree/0.3.6/design-system) with side-by-side examples of navigation, typography and dialog controls. [#71](https://github.com/sgabenov/ds-audio/issues/71)

## 0.3.5

### Creating and editing playlists

- The Playlists toolbar now shows **Play**, **Create** and **Edit**. Select a playlist to enable Edit, or double-click it to open the editor. Play becomes available when the selected playlist has tracks.
- Right-click a playlist or use its menu to play it, open its track list or edit it. Empty views now offer a centered prompt to get started.
- Give a playlist a cover and search your library by title, artist or album. Add tracks, change their order and remove them before saving.
- Smart playlists keep their rule editor and can have covers too. Editing a server playlist creates a local copy and leaves the original on the NAS unchanged.

[Playlist editor and controls · #61](https://github.com/sgabenov/ds-audio/issues/61)

| In 0.3.4 | In 0.3.5 |
| --- | --- |
| ![Playlist list](docs/screenshots/0.3.5/lists-before.png) | ![Play, Create and Edit with the playlist menu open](docs/screenshots/0.3.5/lists.png) |
| ![Create playlist dialog](docs/screenshots/0.3.5/editor-before.png) | ![Playlist editor with cover, library search and selected tracks](docs/screenshots/0.3.5/editor.png) |
| ![Playlist artwork view](docs/screenshots/0.3.5/cards-before.png) | ![Playlist grid with a custom cover](docs/screenshots/0.3.5/cards.png) |
| ![Smart playlist rules](docs/screenshots/0.3.5/smart-before.png) | ![Cover and rules for a smart playlist](docs/screenshots/0.3.5/smart.png) |
| ![Playlist tracks](docs/screenshots/0.3.5/detail-before.png) | ![Playlist track list and updated controls](docs/screenshots/0.3.5/detail.png) |
| ![Empty playlist library](docs/screenshots/0.3.5/empty-before.png) | ![Centered prompt to create a playlist](docs/screenshots/0.3.5/empty.png) |
| ![Playlist without tracks](docs/screenshots/0.3.5/empty-detail-before.png) | ![Centered prompt for an empty playlist](docs/screenshots/0.3.5/empty-detail.png) |

## 0.3.4

### Six ways to browse Favorites

- Switch between **Tracks**, **Albums**, **Artists**, **Playlists**, **Radio stations** and **Podcasts**. Each tab shows its own count. The source filter applies only to Tracks. [#60](https://github.com/sgabenov/ds-audio/issues/60)
- Browse previously saved albums on their own tab. Use the heart beside an artist’s name to save the artist. Removing an album or artist keeps individual track favorites.
- Save local, smart and server playlists from their header or the Playlists list. A local playlist and a server playlist with the same name keep separate hearts. Server playlists follow the connected library.
- Save podcast shows independently of subscriptions. The Podcasts tab also includes individually saved episodes. Playing favorite music skips both episodes and live streams.

| Favorites in 0.3.3 | Tracks in 0.3.4 |
| --- | --- |
| ![Albums and episodes alongside favorite tracks](docs/screenshots/0.3.4/favorites-before.png) | ![Six tabs with the music source filter on Tracks](docs/screenshots/0.3.4/favorites.png) |

| Albums | Artists |
| --- | --- |
| ![Favorite album covers](docs/screenshots/0.3.4/albums.png) | ![Favorite artists in list view](docs/screenshots/0.3.4/artists.png) |

| Playlists | Podcasts |
| --- | --- |
| ![Saved playlists](docs/screenshots/0.3.4/playlists.png) | ![Favorite shows and episodes](docs/screenshots/0.3.4/podcasts.png) |

### A smart mix for favorite tracks

- Open **Smart mixes → Favorites** to play the music tracks you marked with a heart across all sources. Saving an album, artist or playlist leaves the mix unchanged. The built-in shortcut has moved out of Playlists. Your own playlists keep their names and contents.

| Smart mixes in 0.3.3 | Smart mixes in 0.3.4 |
| --- | --- |
| ![Previous Smart mixes](docs/screenshots/0.3.4/mixes-before.png) | ![Favorites at the top of Smart mixes](docs/screenshots/0.3.4/mixes.png) |

### Saving artists, playlists and shows

| In 0.3.3 | In 0.3.4 |
| --- | --- |
| ![Previous artist header](docs/screenshots/0.3.4/artist-before.png) | ![Artist header with a heart](docs/screenshots/0.3.4/artist.png) |
| ![Previous playlist browser](docs/screenshots/0.3.4/playlist-list-before.png) | ![Separate hearts for local and server playlists](docs/screenshots/0.3.4/playlist-list.png) |
| ![Previous playlist header](docs/screenshots/0.3.4/playlist-detail-before.png) | ![Heart next to the playlist name](docs/screenshots/0.3.4/playlist-detail.png) |
| ![Previous podcast browser](docs/screenshots/0.3.4/show-before.png) | ![A separate heart next to the subscription control](docs/screenshots/0.3.4/show.png) |

## 0.3.3

### Favorites

- Switch between **Tracks** and **Radio stations** to see each collection and its count. **Play All**, **Shuffle** and the Favorites block on Home now queue music only. [#57](https://github.com/sgabenov/ds-audio/issues/57)
- Use **All sources** on Tracks to filter by a Synology library or Local Music. Your choice stays in place when you switch tabs.
- Start a live stream from Radio stations. Sort stations by name, country, genre, codec or bitrate and use the heart to remove a station from Favorites.

| Favorites in 0.3.2 | Tracks in 0.3.3 |
| --- | --- |
| ![Tracks and radio streams in one list](docs/screenshots/0.3.3/favorites-before.png) | ![Tracks with a separate Radio stations tab](docs/screenshots/0.3.3/favorites.png) |

| Music sources | Radio stations |
| --- | --- |
| ![Choosing a source for favorite tracks](docs/screenshots/0.3.3/sources.png) | ![Favorite radio stations with stream details](docs/screenshots/0.3.3/stations.png) |

### Random100 and Show current track

- Return to **Random100** without losing the list. Choose **Regenerate** for a new selection. The current playback queue stays intact. The toolbar drops Shuffle and the rating filter, and the track list starts directly below it. [#58](https://github.com/sgabenov/ds-audio/issues/58)
- **Show current track** opens the original list and scrolls to the playing track. If the list is unavailable, DS Audio tries the album and All Music before falling back to Now Playing.

| Random100 in 0.3.2 | Random100 in 0.3.3 |
| --- | --- |
| ![Previous Random100 toolbar and selection row](docs/screenshots/0.3.3/random100-before.png) | ![Random100 with Regenerate next to the playback controls](docs/screenshots/0.3.3/random100.png) |

### Project maintenance

- Run desktop checks on pushes to main, update GitHub Pages actions and review npm install scripts. [#13](https://github.com/sgabenov/ds-audio/issues/13)
- Require a GitHub issue and changelog entry for every change reaching main, including maintenance and release commits. [#59](https://github.com/sgabenov/ds-audio/issues/59)

## 0.3.2

### A new starting layout for Home

- New profiles put Continue listening, Favorite stations and Listening stats across the top. A single row of album covers sits beside the six most recent tracks. Genres, playlists and recently added music follow below.
- Updating keeps your current Home, even if you have never edited it. To try the new layout, choose **Customize Home → Restore defaults**. You can still add My Pins and Favorites from **Customize Home**.

| Home in 0.3.1 | Home in 0.3.2 |
| --- | --- |
| ![Previous Home with pins above the genre carousel](docs/screenshots/0.3.2/home-before.png) | ![New Home with album artwork beside listening history](docs/screenshots/0.3.2/home.png) |

### Software updates

- See the installed and available versions together and follow the download progress. Open **Changelog** to browse release notes by version.

| Software updates in 0.3.1 | Software updates in 0.3.2 |
| --- | --- |
| ![Previous download status](docs/screenshots/0.3.2/update-details-before.png) | ![Version comparison, progress bar and changelog](docs/screenshots/0.3.2/update-details.png) |

### Desktop controls

- Library pages, menus, tabs and dialogs now share the spacing, typography and controls used on Home. Dialogs group actions in the footer and keep the close button in the header.
- Apply a rating to one track or a selection immediately, without a confirmation dialog.

| Add pin in 0.3.1 | Add pin in 0.3.2 |
| --- | --- |
| ![Previous pin picker](docs/screenshots/0.3.2/add-pin-before.png) | ![Compact pin picker with the shared header and footer](docs/screenshots/0.3.2/add-pin.png) |

## 0.3.1

### Audio settings

- Open **Audio settings** from the player's output menu. The compact ten-band equalizer now shows a curve as you adjust each band. ReplayGain, preamp, balance, playback speed, pitch, clipping protection and the visualizer sit beside it.
- Preview changes while listening. **Save** keeps the window open. Closing it or pressing **Esc** discards unsaved changes. **Reset audio** restores the processing defaults and keeps your selected output.

| Audio settings in 0.3.0 | Audio settings in 0.3.1 |
| --- | --- |
| ![Previous equalizer and playback controls](docs/screenshots/0.3.1/audio-settings-before.jpg) | ![Compact equalizer with an output picker and playback controls on the right](docs/screenshots/0.3.1/audio-settings.jpg) |

### Output devices and channels

- Follow the system default or choose a local device in **Audio settings** or **Preferences → Playback**. On multichannel devices, select a stereo pair when the driver reports additional outputs. DS Audio remembers the choice on this computer.
- Use Core Audio on macOS, PipeWire or ALSA on Linux, or an installed ASIO driver on Windows alongside the standard Windows output option. ASIO still needs verification on physical hardware ([#52](https://github.com/sgabenov/ds-audio/issues/52)).
- If an output is busy or unavailable, retry it or switch back to the system default.

### Website

- The updated landing page includes a feature carousel, an expandable screenshot viewer and more detail about Home customization, NAS connections, casting and online services.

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
