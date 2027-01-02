# Audio Station · Desktop UI

[All skins](../../README.md)

The default skin uses neutral headings. The examples below cover the approved heading and sorting styles alongside other differences still under review.

- [Foundations](foundations.md) maps colors, typography, spacing, icon sources and motion to the code that supplies them.
- [Components and screen patterns](components.md) covers controls, lists, menus, dialogs, empty states, Home and playback.
- [Compact sidebar](components.md#compact-sidebar) shows the approved dividers, hover overlay and visibility rules for the library and Settings.
- [Preferences](components.md#preferences) defines grouped navigation, form rows, switches and the shared Save action for Sound and Track display.
- [Desktop UI guide](../../../docs/ui-standards.md) contains the existing implementation guidance. The comparisons below explain where the running app differs from that guidance.
- [Design review #71](https://github.com/synoapps/ds-audio/issues/71) tracks decisions and future alignment. [#70](https://github.com/synoapps/ds-audio/issues/70) covers subsection navigation. [#56](https://github.com/synoapps/ds-audio/issues/56) covers the earlier UI audit.

## Same role, different appearance

### Page titles

All Music, Settings and dialogs share the same 16 px semibold title. In light mode the title is anthracite across all three schemes. Dark mode uses the active palette’s light text. Home keeps short module labels at 12 px to preserve the compact rows.

The [multiple selection pattern](components.md#multiple-selection) places a muted count beside the title only while items are selected.

<img src="references/selection-artwork.png" width="1040" alt="All Music with a selection count after the title and artwork sorting on the right">

<img src="references/settings.png" width="1040" alt="Muted Settings path followed by the Interface title">

<img src="references/home.png" width="1040" alt="Compact Home labels and a full-size statistics heading with accent links">

<img src="references/dialog.png" width="618" alt="Audio settings dialog heading">

### Current sidebar destination

| Library | Settings |
| --- | --- |
| <img src="references/library-item.png" width="219" alt="Selected All Music entry with a note icon and track count"> | <img src="references/settings-item.png" width="219" alt="Selected Interface entry with an outline icon"> |
| 30 px row, Verdana 13/400, 17 px icon, subdued text on a tinted row | 32 px minimum, Verdana 13/600, 16 px icon, accent text on `--soft` |

Both identify the current page. The different selection treatment comes from `nav .nav-item[aria-current=page]` and `#app .settings-navigation .nav-item[aria-current]`.

### Subsections

| Screen | Current control | Button |
| --- | --- | --- |
| Podcasts | <img src="references/podcasts.png" width="190" alt="Explore selected next to My podcasts"> | 25 px, system 12/600 |
| Settings → Interface | <img src="references/tabs-interface-after.png" width="293" alt="Sidebar selected next to Home and Behavior"> | 25 px, system 12/600 |
| Stations | <img src="references/tabs-radio-after.png" width="475" alt="Radio Browser and three other station sources in a segmented strip"> | 25 px, system 12/600 |

These screens share [stable section tabs](components.md#stable-section-tabs) with Favorites, artist discography, Playback and Online services. The active segment stays raised without resizing its neighbors. [Favorites](../../../docs/screenshots/0.3.6/favorites-tabs-after.png) also keeps each icon, title and count on one button. The blue List/Artwork selector in All Music changes presentation within a section.

**Earlier appearance.** Before 0.3.6, [Podcasts](../../../docs/screenshots/0.3.6/podcasts-tabs-before.png) and [Favorites](../../../docs/screenshots/0.3.6/favorites-tabs-before.png) used underlined 43 px buttons and horizontal scrolling.

### Dialog actions

**Audio settings** has a divider, Reset audio and Save. The secondary button measures 31 px high.

<img src="references/audio.png" width="582" alt="Audio settings footer with a top divider and Reset audio before Save">

**Create playlist** has Cancel and Save without a top divider. The secondary button measures 28 px high.

<img src="references/playlist.png" width="682" alt="Playlist editor footer with Cancel before Save">

The secondary actions have different meanings. Whether their spacing, height and dividers should also differ remains open. Both headings measured 16/600 with a 21 px line height.

## Evidence and scope

The images are panel captures from a fresh demo library in Chromium on macOS, 1280 × 830 at 2×, English, Turquoise light. The title colors and sort alignment were also checked in Turquoise dark at 900 × 650 with Russian labels. Sizes and weights are computed CSS values. Font rendering depends on the platform. The native title bar, other operating systems, plugin skins and the public website were outside this comparison.

To reproduce, run `npm --prefix desktop run dev:web` from the repository root and open the [light demo](http://127.0.0.1:5173/?demo&lang=en&appearance=light) or [dark demo](http://127.0.0.1:5173/?demo&lang=en&appearance=dark) in a fresh browser profile. Compare equivalent states at the same scale. The linked release screenshots in the component catalog provide historical context and may show older layouts.
