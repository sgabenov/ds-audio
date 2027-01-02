# Foundations

[Current desktop UI](README.md) · [Components](components.md)

## Style sources

The desktop has several layers of CSS. [style.css](../../../desktop/src/style.css) sets the system font and base controls. [skins.ts](../../../desktop/src/skins.ts) sets theme variables and the root attributes `data-skin`, `data-scheme`, `data-tone` and `data-appearance`. [skins.css](../../../desktop/src/skins.css) adds cross-skin and Settings rules.

[styles.ts](../../../desktop/src/skins/station/styles.ts) attaches the Audio Station styles for the shell, browser, Now Playing and Home editor. Feature styles such as [podcasts.css](../../../desktop/src/podcasts.css) also affect individual screens. A shared class can therefore render differently in two containers.

## Color roles

The [theme definition](../../../desktop/src/skins/station/theme.ts) supplies the built-in schemes Turquoise, Ocean and Jade. Each supplies a light and dark palette. System appearance resolves to one of these tones. These are the **Turquoise palette values**. A surface can override them.

| Role | CSS variable | Light | Dark |
| --- | --- | --- | --- |
| Window | `--bg` | `#ffffff` | `#152025` |
| Content and dialogs | `--surface` | `#ffffff` | `#1c292f` |
| Sidebar base | `--sidebar` | `#ffffff` | `#18252b` |
| Dividers | `--line` | `#e1e9ef` | `#304149` |
| Heading | `--heading-color` | `#2d343b` | `var(--text)` (resolved to `#edf6f6`) |
| Main text | `--text` | `#384755` | `#edf6f6` |
| Secondary text | `--muted` | `#63727f` | `#a8bcc2` |
| Primary action | `--accent` | `#007f77` | `#5ee1ce` |
| Secondary accent (anthracite) | `--station-secondary` | `#505a64` | `var(--muted)` (`#a8bcc2`) |
| Sidebar icons | `--station-nav-icon` | `#606a74` | `var(--station-secondary)` |
| Listening stats labels and values | `--station-stat-text` | `#000000` | `var(--text)` (`#edf6f6`) |
| Text on primary action | `--on-accent` | `#ffffff` | `#102f2e` |
| Subtle emphasis | `--soft` | `#e8f8f6` | `#233e41` |
| Bottom player | `--station-bar` | `#00c8b6` | `#087c78` |

[station.css](../../../desktop/src/skins/station/station.css) adds `--station-ink`, `--station-control`, `--station-border` and `--station-hover` for dense lists and controls. Rows distinguish `--row-hover` from `--row-selection`. The light sidebar measured `#f7f9fb` despite its white base variable. The selected view uses `#057feb` and the seek position uses `#1986ff`. Changing `--accent` alone leaves these colors in place.

Use the secondary accent for neutral indicators such as meter fills and the underline of the active group in Listening stats. It matches the sidebar labels in [light mode](references/listening-light-after.png) and sidebar icons in [dark mode](references/listening-dark-after.png). Keep primary actions on `--accent`.

## Typography

The base stack is `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif`. The Audio Station stack `--station-font` is `13px Verdana, Arial, sans-serif`. Toolbar commands have their own system stack with Segoe UI as a fallback. The following numbers describe individual roles. The reported CSS weight may resolve to a different available face on another OS.

| Example | Family | Size / weight | Detail |
| --- | --- | --- | --- |
| Page, Settings, dialog and standard section titles | System (SF Pro on macOS) | 16 / 600 | 21 px line height, −0.3 px tracking |
| Continue listening, Favorite stations and Recently played | System | 12 / 600 | 16 px line height, normal tracking |
| Sidebar and track cells | Verdana | 13 / 400 | Settings increases the active weight to 600 |
| Play All and Action | System | 13 / 500 | 28 px control |
| Empty-state explanation | System | 13 / 400 | 19 px line, muted |
| Podcast list title | System | 15 / 600 | 21 px line, ellipsis |

Use `font:var(--heading-font)`, `letter-spacing:var(--heading-tracking)` and `color:var(--heading-color)` for titles. Preserve smaller sizes for dense groups. Keep the parent path muted. Reserve accent color for actions, links, selected controls and playback state. The [station stylesheet](../../../desktop/src/skins/station/station.css) defines typography and [skins.ts](../../../desktop/src/skins.ts) resolves the color for both the active window and the appearance preview.

Home combines compact labels, section titles and larger item names in the same grid. The element name alone does not identify a visual role. See [Home content](../../../desktop/src/home-content.ts) and [browser.css](../../../desktop/src/skins/station/browser.css).

## Geometry and motion

| Area | Current measurements in CSS pixels |
| --- | --- |
| Main window | Minimum 980 × 680. The mini player has independent limits. |
| [Sidebar](components.md#compact-sidebar) | Full width 214, or 240 on macOS and Windows. Compact width 56, including while labels overlay the workspace. Hidden width 0. |
| Compact group divider | Center a 1 px `--line` rule in a 12 px gap. Use a 20 px line among icons and an 8 px inset at each end within the expanded list. |
| Toolbar | 46 high, 16 side insets, 6 between actions |
| Standard content | 24 side insets down to the 980 px window minimum. Below 980 the fallback layout uses 16. Full-width track tables have their own layout. |
| Main player | 74 high including the 4 px seek strip |
| Corners | Station starts at 4. Shared skin rules scale secondary buttons to 2.8 and dialogs to 4.8. Play All measured 5. |

The sidebar grid transition lasts 180 ms when motion is allowed. The player, lyrics and radio meter have separate reduced-motion rules in [player.css](../../../desktop/src/player.css), [lyrics.css](../../../desktop/src/lyrics.css) and [home-radio.css](../../../desktop/src/home-radio.css). The shared keyboard focus style in [skins.css](../../../desktop/src/skins.css) leaves a 3 px gap around standalone actions. Fields and adjoining controls follow the [field focus rule](components.md#field-focus) instead.

## Icon families

[station-icons.ts](../../../desktop/src/station-icons.ts) contains `stationGlyph` for the sidebar and commands, `playerIcon` for transport, and `trackControlIcon` for row controls including loading. Most menu drawings use a 24 × 24 viewBox. Transport drawings use 32 × 32. The box used to render an icon can be smaller than its viewBox.

[station-navigation.ts](../../../desktop/src/station-navigation.ts) resolves existing drawings and falls back to the app icon helper. The built-in artwork includes filled menu symbols and a disc for the library. Settings also uses outline icons. The [icon guidance](../../../docs/ui-standards.md#icon-decisions) describes the current preference for purpose-drawn SVGs and when a matching Lucide SVG is acceptable. Text symbols and icon fonts are excluded from that guidance.
