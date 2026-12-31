# DS Audio design system · Current desktop UI

This inventory describes the Audio Station skin in 0.3.6. It records what users see today, including differences between screens. No replacement typeface, title color or navigation pattern has been approved.

- [Foundations](foundations.md) maps colors, typography, spacing, icon sources and motion to the code that supplies them.
- [Components and screen patterns](components.md) covers controls, lists, menus, dialogs, empty states, Home and playback.
- [Desktop UI guide](../docs/ui-standards.md) contains the existing implementation guidance. The comparisons below explain where the running app differs from that guidance.
- [Design review #71](https://github.com/sgabenov/ds-audio/issues/71) tracks decisions and future alignment. [#70](https://github.com/sgabenov/ds-audio/issues/70) covers subsection navigation. [#56](https://github.com/sgabenov/ds-audio/issues/56) covers the earlier UI audit.

## Same role, different appearance

These are pairs of **current** controls. The historical subsection example is marked separately. Dimensions are in CSS pixels.

### Page titles

**All Music** uses a 16 px title at weight 620. Light mode fixes the color at `#007e76`. The right side groups playback, filtering, actions and the view picker.

<img src="references/songs.png" width="1040" alt="All Music toolbar with a teal title, Play All and a blue list selector">

**Settings → Interface** uses a 16 px title at weight 650 in the scheme accent. A parent label precedes it. The toolbar ends with a close button.

<img src="references/settings.png" width="1040" alt="Settings path with Interface highlighted and a close button">

The colors look almost identical in Turquoise light. Only the Settings title follows the accent when the light scheme changes. In Turquoise dark both titles measured `#5ee1ce`. See [station.css](../desktop/src/station.css) and [skins.css](../desktop/src/skins.css).

### Current sidebar destination

| Library | Settings |
| --- | --- |
| <img src="references/library-item.png" width="219" alt="Selected All Music entry with a note icon and track count"> | <img src="references/settings-item.png" width="219" alt="Selected Interface entry with an outline icon"> |
| 30 px row, Verdana 13/400, 17 px icon, subdued text on a tinted row | 32 px minimum, Verdana 13/600, 16 px icon, accent text on `--soft` |

Both identify the current page. The different selection treatment comes from `nav .nav-item[aria-current=page]` and `#app .settings-navigation .nav-item[aria-current]`.

### Subsections

| Screen | Current control | Button |
| --- | --- | --- |
| Podcasts | <img src="references/podcasts.png" width="190" alt="Explore selected next to My podcasts"> | 25 px, system 12/650 selected |
| Settings → Interface | <img src="references/interface.png" width="182" alt="Sidebar selected on a raised segment next to Home"> | 25 px, system 12/650 selected |
| Stations | <img src="references/stations.png" width="464" alt="Radio Browser and three other station sources in a segmented strip"> | 25 px, system 12/650 selected |

All three use `.section-tabs`. The group wraps and highlights a raised segment. [Favorites](../docs/screenshots/0.3.6/favorites-tabs-after.png) also keeps each icon, title and count on one button. The blue List/Artwork selector in All Music changes presentation within a section.

**Earlier appearance.** Before 0.3.6, [Podcasts](../docs/screenshots/0.3.6/podcasts-tabs-before.png) and [Favorites](../docs/screenshots/0.3.6/favorites-tabs-before.png) used underlined 43 px buttons and horizontal scrolling.

### Dialog actions

**Audio settings** has a divider, Reset audio and Save. The secondary button measures 31 px high.

<img src="references/audio.png" width="582" alt="Audio settings footer with a top divider and Reset audio before Save">

**Create playlist** has Cancel and Save without a top divider. The secondary button measures 28 px high.

<img src="references/playlist.png" width="682" alt="Playlist editor footer with Cancel before Save">

The secondary actions have different meanings. Whether their spacing, height and dividers should also differ remains open. Both headings measured 16/600 with a 21 px line height.

## Evidence and scope

The nine images are element captures from a fresh demo library in Chromium on macOS, 1280 × 830 at 2×, English, Turquoise light. The title colors were also checked in Turquoise dark. Sizes and weights are computed CSS values. Font rendering depends on the platform. The native title bar, other operating systems, plugin skins and the public website were outside this comparison.

To reproduce, run `npm --prefix desktop run dev:web` from the repository root and open the [light demo](http://127.0.0.1:5173/?demo&lang=en&appearance=light) or [dark demo](http://127.0.0.1:5173/?demo&lang=en&appearance=dark) in a fresh browser profile. Compare equivalent states at the same scale. The linked release screenshots in the component catalog provide historical context and may show older layouts.
