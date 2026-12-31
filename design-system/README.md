# DS Audio design system

Start with the skin used by the screen. Each skin keeps its own typography, palette, control examples and screenshots under `skins/<key>/`. Use the same key for its built-in implementation under `desktop/src/skins/<key>/`.

| Skin | Design references | Implementation |
| --- | --- | --- |
| Audio Station (default) | [Overview](skins/station/README.md) · [Foundations](skins/station/foundations.md) · [Components](skins/station/components.md) | [Theme](../desktop/src/skins/station/theme.ts) · [Styles](../desktop/src/skins/station/styles.ts) |

## Adding a skin

1. Give it a distinct key. Keep its visual rules, screenshots and assets in its own directories. Link its overview here and record which layout it uses.
2. Register a built-in theme in [skins.ts](../desktop/src/skins.ts). A skin key identifies the design. Its layout ID selects the existing station or classic renderer. Using a new layout requires wiring its renderer and stylesheet lifecycle as well.
3. Share the [theme resolver](../desktop/src/skins.ts), semantic color names, accessibility behavior and playback logic. Set skin-specific values in the theme. A missing heading color falls back to the palette's text color. Load layout CSS only while that layout is active.
4. Check light and dark appearances, a narrow window and a switch back to Audio Station. Capture changed panels with demo data in the skin's `references/` directory.

These directories organize source and design references. External skins still use the [plugin package format](../desktop/src/plugins/package.ts). The [desktop UI guide](../docs/ui-standards.md) describes Audio Station.
