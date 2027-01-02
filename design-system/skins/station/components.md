# Components and screen patterns

[Current desktop UI and comparisons](README.md) · [Foundations](foundations.md)

This catalog describes the default desktop skin. Links to release images show the screen in context at the time of capture. The [comparison images](README.md#same-role-different-appearance) were captured for this inventory.

## Navigation and commands

| Role | Where it appears | How it works today |
| --- | --- | --- |
| Destination | Library and Settings sidebars | `.nav-item` marks the current page with `aria-current`. The Library can display counts. [Navigation](../../../desktop/src/station-navigation.ts) supplies the groups and icons. |
| Peer view | Stations, Podcasts, Favorites, artist discography, Interface, Playback and Online services | `.section-tabs` uses buttons with `aria-pressed`. The active button has a raised surface. Buttons wrap as units when space runs out. |
| Presentation | All Music and other list/artwork screens | `.layout-picker` places two icon buttons together. The active button is blue with a white icon. Changing the view keeps the same collection. |
| Filter | Favorites → Tracks | All sources opens a menu. Radio stations have their own destination within Favorites, separate from the track queue. See [Favorites](../../../docs/screenshots/0.3.4/favorites.png). |
| Command | Library toolbar | `.music-actions` groups primary playback, secondary actions and menus. [music-actions.ts](../../../desktop/src/music-actions.ts) varies the commands by view and selection. Random 100 has Regenerate instead of the usual Shuffle and rating filter. |
| Context menu | Track actions and playlist overflow | `.track-menu` uses a summary and popup. Ordinary menu items have 28 px rows, 12 px side insets and a 9 px icon gap. [playlistMenu](../../../desktop/src/playlist-index.ts) offers Play, Open and Edit for local playlists. |

The [Playlists toolbar](../../../docs/screenshots/0.3.5/lists.png) shows Play, Create and Edit. Availability depends on selection. The [playlist detail view](../../../docs/screenshots/0.3.6/playlist-empty-after.png) has its own return and management actions. Selecting a rating applies it directly, including to a multi-track selection. Removal can require a separate confirmation.

### Compact sidebar

Use the same destinations, order, icons and current-page highlight in the library and Settings. The [standard sidebar](references/sidebar-menu-before.png) shows group titles. In compact mode, **thin dividers replace the group titles** both at rest and while the panel is open.

| Standard | Compact | Pointer over the panel |
| --- | --- | --- |
| ![All Music and the named groups](references/sidebar-menu-before.png) | ![Icon strip with short dividers](references/sidebar-menu-after.png) | ![Labels above the same grid of covers](references/sidebar-hover-after.png) |

- **Automatic** is the default. Show the full sidebar at 1,100 px and above. Below 1,100 px reserve 56 px for the icon strip. Keep search at the top and preserve the vertical position of each icon when labels appear.
- **Always compact** uses the same strip at every width. Set [Interface → Sidebar → Always use compact sidebar](references/sidebar-prefs-after.png) and save. Keep the preference independent of which destinations are enabled.
- **Hidden** takes priority over both modes. Hide Sidebar removes the strip and moves search to the toolbar. Show Sidebar restores the mode for the current width and saved preference. Opening Settings makes its navigation available even if the library sidebar was hidden.

Center a 20 × 1 px line in a 12 px gap between groups. Use `--line` in both themes. When expanded, extend the divider to within 8 px of each end of the list. Keep the add controls on the Playlists and Stations rows.

Hover or keyboard focus reveals labels and counts over the workspace. Keep the panel open while using a menu or searching Settings. On pointer exit, collapse it once keyboard focus and open controls no longer need it. The workspace keeps its 56 px offset throughout.

**Acceptance check.** Resize All Music from 1,100 to 1,099 px and then to 980 px. Hover over an icon and move across its label. The same item must stay under the pointer and the covers must stay in place. Check the add menus, then hide the strip, resize above 1,100 px and show it again with the preference both off and on. At the minimum window width, the [Preferences form](references/prefs-insets-after.png) keeps its 790 px width and 24 px inset.

[Sidebar layout](../../../desktop/src/skins/station/station.css) · [Width selection](../../../desktop/src/main.ts) · [Visibility and search](../../../desktop/src/station-window.ts)

### Stable section tabs

Use 12 px system type at weight 600 for every segment, including the active one. Show selection with the surface, accent text and shadow. Keep the same padding, border width and position on hover, press and selection. Edit Layout and Track display preview follow the same motion rule.

Keep the strip visible while results load. Skip page entrance effects on a container that holds the strip. At a fixed window size, switching tabs must leave each button in place, even when the group wraps.

To check, switch between Radio Browser and SHOUTcast with motion enabled and a delayed response. Compare button positions and dimensions frame by frame through loading and completion. Repeat in a narrow window with longer translated labels. The strip must stay fully opaque throughout.

## Preferences

Use the [General](references/prefs-general-after.png) layout for forms and [Interface](references/prefs-interface-after.png) for dense lists of options. Keep these rules in the [Audio Station stylesheet](../../../desktop/src/skins/station/preferences.css). [Settings](../../../desktop/src/settings.ts) supplies the structure and [search](../../../desktop/src/preferences-search.ts) targets individual controls.

### Layout and controls

- Keep search at the top of the sidebar. Group destinations under Application, Music, Sources & sync and System. Use the library navigation icons and a minimum item height of 30 px. Keep the current section and Save in the toolbar.
- Align the form to the left with the page inset. Limit the content to 790 px. Separate flat groups with 22 px of space. Use neutral 15 px headings at weight 600 with a 20 px line height.
- In a standard row, put the label on the left and align the control to the right. Allow at least 50 px for the row, with 9 px vertical padding and a 14 px gap. Keep short hints below their label in muted 12 px text with a 17 px line height. Use an [inline note](#inline-note) for a rule that applies to multiple settings.
- Standard selectors measure 192 × 29 px. At container widths up to 560 px, reduce row selectors to 165 px and the gap to 7 px. Let rows wrap before translated text collides with a control. Keep the focus outline against the field edge.
- Use a labeled 32 × 19 px switch with a 15 px thumb for a binary setting. Keep native keyboard interaction and expose the switch role. Off places the thumb on the left. On moves it right on an accent background. Dim disabled controls to 45% opacity. Preserve native controls in forced colors.
- For a group with only some children enabled, retain checkbox semantics and show a centered thumb with a dash. Keep the group and its children in sync. Dialogs outside Preferences keep their own controls.

### Playback

Use the same [compact tabs](#stable-section-tabs) as Interface. **Sound** groups output, equalizer, transitions and sleep timer. **Track display** groups presets, line editing and the Mini player / Queue preview. The preview selector changes the example only.

| Sound | Track display |
| --- | --- |
| [![Sound settings](references/prefs-playback-after.png)](references/prefs-playback-after.png) | [![Track information editor and preview](references/prefs-track-after.png)](references/prefs-track-after.png) |

Keep one pending set of edits across both Playback tabs. Search opens the matching tab without clearing edits. Enable Save when changes are pending. Save or ⌘S / Ctrl+S applies both tabs. When leaving Playback with unsaved edits, offer Save, Discard changes and Cancel.

**Check the pattern.** Change the equalizer, find Track display through search, edit a preset and return to Sound. The tabs stay still and the equalizer retains its value. Save once and reopen both tabs. Repeat with a narrow window, long translated labels and a dark appearance. In Interface, turn off one child and check the mixed group indicator.

## Multiple selection

In the Audio Station skin, put the selection count immediately after the page title in the toolbar. Use the system font at 12 px, regular weight, tabular numerals and `--muted`. A 1 × 14 px `--line` divider has 12 px of space on either side. Hide the divider and count together when the selection is empty. Announce changes through the status element. Keep the heading and playback buttons in place.

<img src="references/local-music-toolbar.png" width="1040" alt="Local Music with no selection and no divider">

<img src="references/selection-local.png" width="1040" alt="Local Music with 3 selected next to the title and three checked rows">

- Count the selected rows or tiles across the whole list, including rows outside the viewport. Three albums containing 18 tracks show **3 selected**. In a folder, count each selected folder and each selected file once. The current playback item alone contributes nothing.
- Playback has priority over the check in both layouts. A selected current track keeps the level meter during playback and the speaker icon while paused. Keep its selection tint or outline and include it in the count. When playback moves on, restore the check if the previous item remains selected.
- In lists, keep the row tint and center the 17 px Station check in the playback cell. Hovering that cell or focusing its button with the keyboard reveals the playback control. Loading takes priority. Keep row height and column widths fixed.
- In artwork view, show the same check on a 22 px surface at the lower left of the artwork. Leave the play button and favorite control accessible.
- Put **Select All** and **Clear Selection** first in the [Action menu](references/local-action.png). Disable unavailable commands. Keep the selection count in the title bar only. Cmd+A or Ctrl+A selects the current list. Esc dismisses an open menu first, then clears the selection.
- Preserve selection when switching layouts. The single selection in the playlist index and playing queue has no group counter.

<img src="references/selection-current.png" width="1040" alt="Two selected tracks, with a speaker on the paused track and a check on the other">

<img src="references/selection-albums.png" width="1040" alt="Three selected albums with the playback marker on a different album">

<img src="references/selection-grid.png" width="1040" alt="Selected covers with lower left check marks">

## Sorting in artwork view

In Local Music, the second row has two anchors. Import sits at the left edge and Sort by at the right. Leave the center open. Align the end of the sort group with the last cover. The muted 12 px Sort by label precedes two adjoining 28 px controls with a 1 px gap and rounded outside corners. Keep the native field selector for keyboard navigation. The 34 px direction button uses a centered 19 px custom SVG from [station-icons.ts](../../../desktop/src/station-icons.ts). The arrow and bar lengths indicate order. Reversing order keeps both controls in place. Tables retain their sortable column headers.

<img src="references/sort-descending.png" width="992" alt="Descending order by artist with the direction button on the right">

## Field focus

Draw a continuous 2 px ring in the active scheme’s `--accent` directly inside the field perimeter. Match the field’s corner radius. Keep the text, icon, padding and dimensions in place. Avoid a visible gap or a second outline.

In a split control, highlight only the focused part. Keep the divider clear and the adjoining corners square. Use `:focus` for fields and `:focus-visible` for keyboard focus on the adjacent button. The [Sort by and Advanced Search rules](../../../desktop/src/skins/station/station.css) use the following declarations to override the shared outline offset.

```css
outline: 2px solid var(--accent);
outline-offset: -2px;
```

| Field focused | Direction button focused |
| --- | --- |
| <img src="references/sort-focus.png" width="229" alt="Artist field with the ring on its inside edge"> | <img src="references/sort-direction-focus.png" width="229" alt="Direction button with the ring confined to the right segment"> |

Check with Tab and Shift+Tab in light and dark modes. The ring must remain fully visible beside a neighbor or a scroll boundary. Hover must preserve the keyboard focus indicator.

## Lists, artwork and empty states

- **All Music.** The table header and normal rows measured 29 px. `.track-list` uses Verdana for headers and values. Hover, selection and current playback are separate states. [columns.ts](../../../desktop/src/columns.ts) supplies column controls. [station.css](../../../desktop/src/skins/station/station.css) controls density and state styling.
- **Albums and playlists.** Artwork cards group a cover, title and secondary information. The surrounding view affects typography. A playlist title measured Verdana 13/400 while Home album titles used the system face at 13/600. See [album artwork](../../../docs/screenshots/0.3.4/albums.png) and [playlist cards](../../../docs/screenshots/0.3.5/cards.png).
- **Podcasts.** The [list](../../../docs/screenshots/0.3.6/podcast-results.png) shows a 94 px cover in the regular layout, a title, metadata, a short description and a subscription control. Tiles expose details on demand through the [information popup](../../../docs/screenshots/0.3.6/podcast-description.png). The list already shows the summary. See [podcasts.css](../../../desktop/src/podcasts.css) and [podcast-descriptions.ts](../../../desktop/src/podcast-descriptions.ts).

### Empty pages

[Shared songs](references/empty-shared.png) is the reference for an empty page in the Audio Station skin. Use `emptyPanel` from the view context and the [`.library-empty` styles](../../../desktop/src/skins/station/browser.css). Keep tabs, filters, breadcrumbs and forms available above the message. Compact Home widgets and menu suggestions keep their inline hints.

| Element | Standard |
| --- | --- |
| Position | Center the stack horizontally in the available content width. Use 44 px top padding, 24 px on the sides and bottom. With the regular 16 px content inset the icon begins 60 px below the toolbar. Keep the top offset fixed when the window grows. |
| Icon | Reuse the section’s sidebar SVG from `stationGlyph` in a 44 × 44 px box. Use `--muted` (gray) with 5 px bottom margin. Keep the disc for the empty music library. |
| Heading | Describe what is missing in a short `h2`. Use `--heading-font` (16 px, 600, 21 px line), `--heading-tracking` and `--heading-color` (anthracite #2d343b in light mode). The skin supplies the light heading in dark mode. |
| Help and actions | Use an 8 px gap. Optional guidance uses `--muted` at 13 px with a 19 px line. Center and wrap any actions below the copy, with 9 px extra top margin. Keep recovery actions such as clearing a filter or retrying a request. |

Compare [Downloads](references/empty-downloads-after.png) and [Playlists](references/empty-playlists-after.png) with Shared songs at the same viewport. Check [Favorites](references/empty-favorites-after.png) with wrapped tabs and [My podcasts](references/empty-mine-after.png) in both themes. The icon stays below the controls, even in a short window. Loading or adding items must replace the message with content.

## Explanatory notes

Use one of two patterns, depending on when people need the explanation. Keep field labels, item descriptions, counts, loading states, warnings, errors and [empty pages](#empty-pages) in their own styles.

### Inline note

Use [infoNote](../../../desktop/src/info-note.ts) when the explanation affects how someone reads a result or uses a setting. Place it above the relevant results or directly below the related setting. Use one or two short sentences with the actual rule or consequence. In Possible duplicates, name the matching fields and the two-second tolerance. In Smart mixes, keep New smart playlist outside the note on the right.

- Use a noninteractive paragraph with `role="note"` and a decorative 17 px information glyph in `--station-nav-icon`. Align the icon with the first line and leave 9 px before the text.
- Use regular system text at 12.5 px with 18 px line height and `--station-secondary`. Allow wrapping. Keep the icon at its original size.
- Use a flat background mixing 40% `--line` with 60% `--surface`, a 4 px radius and 9 px vertical by 12 px horizontal padding. A single line is 36 px tall. Omit extra dividers. Follow the surrounding content inset and leave 10 px before a table.
- Check a narrow dark window with longer translations. The text must wrap without hiding actions or changing row height. Conditional notes such as ReplayGain take no space while hidden.

[Possible duplicates](references/duplicates-note-after.png) · [Smart mixes](references/mixes-note-after.png) · [Lyrics preferences](references/lyrics-note-after.png)

### Help popover

For optional background information, place a neutral information button immediately after the section heading. Use a 17 px glyph with a hit target of at least 28 × 28 px. Give it a localized accessible name, a visible focus ring, `aria-expanded` and `aria-controls`. Open on click, Enter or Space. Hover alone leaves it closed.

Anchor the popover below the button without shifting content. Use a surface background, a thin line border, a short semibold heading and concise secondary text. Keep it inside the viewport. Close on a second activation, outside click or Escape. Escape returns focus to the button. Show the explanation in one place only.

## Dialogs and feedback

[dialogs.ts](../../../desktop/src/dialogs.ts) renders a heading with a close button, a footer with Close or Cancel and an optional primary action, and a confirmation dialog. `submitFooter` puts the submit button last. `confirmChange` focuses Cancel and accepts only the explicit action. [features.css](../../../desktop/src/features.css) supplies the heading and footer rules. [dialogs.css](../../../desktop/src/dialogs.css) adds the standard form layout.

| Surface | Current composition |
| --- | --- |
| Standard dialog | Default width 440 px, 18 px side insets, 12 px gaps, 29 px fields and a sticky footer. Width is bounded by the viewport. |
| [Audio settings](../../../docs/screenshots/0.3.1/audio-settings.jpg) | [Custom layout](../../../desktop/src/audio-settings.css) up to 620 px wide. Audio output sits above the equalizer and side controls. Reset audio and Save sit below. |
| [Playlist editor](../../../docs/screenshots/0.3.5/editor.png) | [Standard dialog override](../../../desktop/src/playlist-editor.css) up to 720 px wide. Artwork and name sit above search results and an ordered track list. Both lists scroll independently. |
| [Software updates](../../../docs/screenshots/0.3.2/update-details.png) | [Update state](../../../desktop/src/updates.ts) controls the title-bar indicator, version, status and download progress. The progress element and percentage appear during transfer. |

The [existing UI guide](../../../docs/ui-standards.md#dialog-template) describes typical detailed forms up to 550 px. Audio settings and the playlist editor are wider examples in the current application.

## Home and playback

[Home](../../../docs/screenshots/0.3.2/home.png) combines compact playback summaries with full sections separated by rules. [home-layout.ts](../../../desktop/src/home-layout.ts) defines placement and [home-fit.ts](../../../desktop/src/home-fit.ts) handles available space. [Favorite stations](../../../desktop/src/home-radio.css) uses horizontal scrolling for two rows of icons and vertical scrolling for the text list. Home and [Edit Layout](../../../docs/screenshots/0.3.0/layout-modules.jpg) serve different purposes. The editor includes module settings and a module catalog.

The bottom player groups transport, flexible track information and utility controls. It uses a separate bar color and seek strip. [station-icons.ts](../../../desktop/src/station-icons.ts) supplies the transport drawings. [Now Playing](../../../desktop/src/skins/station/now-playing.css) has its own expanded layout. These playback controls remain distinct from the list toolbar and sidebar navigation.
