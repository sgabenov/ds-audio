# DS Audio desktop UI

Use this guide for screens, prototypes and screenshots. Start in the default Audio Station skin with the Turquoise scheme. Open the closest existing screen at the target window size before drawing anything. Compare the result with that screen at normal scale.

See the [current desktop design inventory](../design-system/skins/station/README.md) for measured examples and exceptions, including the subsection buttons in Favorites and Podcasts. The [design review](https://github.com/synoapps/ds-audio/issues/71) tracks unresolved differences.

## Source of truth

| Surface | Reference | Reuse |
| --- | --- | --- |
| Page, list and menu | Home, All Music and the sidebar | [station-view.ts](../desktop/src/station-view.ts), [station.css](../desktop/src/skins/station/station.css), [browser.css](../desktop/src/skins/station/browser.css) |
| Form and information dialog | Audio settings, Add pin and Song information | [dialogs.ts](../desktop/src/dialogs.ts), [features.css](../desktop/src/features.css), [dialogs.css](../desktop/src/dialogs.css) |
| Peer sections | Settings → Interface | [interface-preferences.ts](../desktop/src/interface-preferences.ts), `.section-tabs` in [style.css](../desktop/src/style.css) |
| Icons | Main menu and playback controls | [station-icons.ts](../desktop/src/station-icons.ts) |
| Color and appearance | Turquoise in light and dark modes | [skins.ts](../desktop/src/skins.ts), [skins.css](../desktop/src/skins.css) |

## Typography and layout

- Inherit the system stack from `style.css` (`-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif`). Use `font: var(--station-font)` for the sidebar and action menus (13 px Verdana, Arial, sans-serif). Keep system text in forms and headings. Use monospace for diagnostic data.
- Show the page title once in the toolbar. Give it heading semantics. Align sections with the list's 24 px inset. Keep actions beside the relevant heading. Use a thin `--line` divider between sections. Follow the compact Home layout with flat adjoining blocks.
- Follow [Shared songs](../design-system/skins/station/components.md#empty-pages) for empty pages and searches without results. Use `emptyPanel` and `.library-empty`. Center a 44 px gray sidebar icon, a 16 px semibold `--heading-color` title and optional muted guidance horizontally. Start 44 px below the content inset or the last navigation or filter row. Keep this top spacing as the window grows.
- Use `--heading-font` (system semibold, 16 px, 21 px line height), `--heading-tracking` (−0.3 px) and `--heading-color` for page, section and dialog headings. Audio Station uses anthracite `#2d343b` in light mode and the palette text in dark mode. Compact Home labels keep a 12 px size. Use 13 px for regular text and fields, 12 px for secondary text. Keep keyboard focus visible. Hover must preserve the dimensions of buttons and artwork.
- Use [the secondary accent](../design-system/skins/station/foundations.md#color-roles) (`--station-secondary`) for neutral indicators. In Listening stats, pair sidebar anthracite (`#505a64`) bars with black labels and values. In dark mode use the sidebar icon color for bars and `--text` for labels and values.
- Use `--surface`, `--text`, `--muted`, `--line`, `--accent` and `--on-accent`. For menus use `--station-ink`, `--station-control`, `--station-border` and `--station-hover`. The standard corner radius is 4 px. Read the active theme variables so alternate schemes and dark mode still work.
- Use 28 px rows, 12 px horizontal padding and a 9 px icon gap for ordinary menu commands. Keep menus inside the viewport. Give multi-line device descriptions room to wrap.
- Use `.section-tabs` with buttons and `aria-pressed` for equivalent navigation. The selected segment has a raised surface and accent text. Use 25 px buttons, 3 px group padding and a 2 px gap. Keep [section tabs](../design-system/skins/station/components.md#stable-section-tabs) stationary at weight 600 through selection and loading. Avoid scaling, moving or fading the strip or its ancestors. Keep unrelated actions outside the group. Preserve the existing View and playback controls.
- For [multiple selection](../design-system/skins/station/components.md#multiple-selection), show a muted count after the page title and a check in each selected row's playback cell. On the current item, the playing or paused indicator takes priority over the check in lists and artwork grids. Hide both count and divider with an empty selection. Put Select All and Clear Selection in Action.
- Align [artwork sorting](../design-system/skins/station/components.md#sorting-in-artwork-view) to the right edge of the cover grid. Keep the field and direction controls together.
- For fields and split controls, follow the [Audio Station focus examples](../design-system/skins/station/components.md#field-focus). Keep the 2 px accent ring flush inside the focused segment with a −2 px outline offset.

## Icon decisions

1. Look for the same action in the sidebar and `stationGlyph(name)`. Reuse the drawing. Keep the disc for the empty music library. The existing sidebar and transport sets are fixed.
2. If missing, propose a purpose-drawn SVG first. Match the main menu silhouette, visual weight, negative space and optical center. Prefer a 24 × 24 viewBox, `currentColor`, simple paths and solid shapes where the corresponding menu uses them. Keep new drawings in the shared icon set.
3. Lucide SVGs are allowed when they match those references. Check the rendered glyph beside its neighbors. Avoid mixing a tiny thin outline with heavier filled icons. Never build an icon from a text character, emoji, a Unicode symbol or an icon font. A normal text label is fine.
4. Aim for 17–20 px visible SVG boxes in controls, 20–24 px in selectors and 44 px for empty pages. Use at least a 28 × 28 px hit area for a standalone action. Check actual drawn size at 1× and 2×. Do not change the established sizes of fixed controls to meet these guidelines.
5. Give icon-only buttons a localized accessible name and hide decorative SVGs from assistive technology. Keep hover, disabled, selected and pressed states stable in size.

## Dialog template

Use the shared modal host. Small forms are about 402 px wide, ordinary dialogs 440 px and detailed forms up to 550 px. The header is at least 45 px tall with a neutral title and a close control. Use 18 px side insets, 12 px between fields and 29 px inputs. Keep the primary action last on the right, Cancel immediately before it and Restore defaults on the left. Give footer buttons at least 84 × 28 px. Scroll long lists within the dialog.

```ts
modal(`${dialogHeading(t("Rename playlist"))}
 <form id="rename-playlist">
  <label>${t("Name")}<input name="name" required value="${h(playlist.name)}"></label>
  ${submitFooter()}
 </form>`);
```

Bind the form's submit event, validate before saving and keep the footer inside the form. Escape all user-provided values with `h` in HTML. Use `dialogFooter()` for a Close-only footer. Use `confirmChange` for consequential actions. Name the target, explain what is retained and default focus to Cancel. Only an explicit action should proceed. Rating changes apply immediately for one or many tracks and respect the existing NAS sync preference. Leave system file pickers to the OS.

## Review before delivery

- Use a separate demo library. Compare only changed views at the same viewport, language and scale. For the audit, use 1280 × 830 CSS pixels at 2× and check a narrow window such as 900 × 650. Follow the [landing page rules](../AGENTS.md#landing-page-refreshes) for public images.
- Check English and longer translated labels, light and dark colors, empty and populated lists, focus order, Escape, disabled controls and safe cancellation. Keep the original sidebar and bottom player visible when checking page alignment.
- Capture real rendered UI with demo data. Label simulations and mockups. Keep credentials, personal libraries and real server addresses out of captures. For backend-only changes skip screenshots.
