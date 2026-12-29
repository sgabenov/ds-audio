<div align="center">
  <img src="site/assets/icon.png" width="84" alt="">
  <h1>DS Audio</h1>
  <p><strong>A desktop client for Synology Audio Station</strong></p>
  <p>macOS &nbsp; · &nbsp; Windows &nbsp; · &nbsp; Linux</p>
  <p>
    <a href="https://sgabenov.github.io/ds-audio/">Website</a> &nbsp; · &nbsp;
    <a href="#inside-the-player">Features</a> &nbsp; · &nbsp;
    <a href="#screenshots">Screenshots</a> &nbsp; · &nbsp;
    <a href="#download">Download</a> &nbsp; · &nbsp;
    <a href="https://github.com/sgabenov/ds-audio/wiki">Wiki</a> &nbsp; · &nbsp;
    <a href="https://github.com/sgabenov/ds-audio/issues">Issues</a> &nbsp; · &nbsp;
    <a href="https://github.com/sgabenov/ds-audio/discussions">Discussions</a>
  </p>
</div>

[![DS Audio album library with records by Arctic Monkeys, Muse, Daft Punk and Pink Floyd](site/assets/library.png)](site/assets/library.png)

<p align="center"><sub>DS Audio is an unofficial client developed independently of Synology Inc.</sub></p>

## Main Goal

Build a cross-platform desktop client that connects directly to Synology Audio Station and closely follows its visual design and interaction patterns. New features should feel like a natural part of Audio Station, preserving its layout, typography, icons, and controls.

## Inside the player

Start with the [DS Audio Wiki](https://github.com/sgabenov/ds-audio/wiki) for [installation](https://github.com/sgabenov/ds-audio/wiki/Installation), [server connections](https://github.com/sgabenov/ds-audio/wiki/Server-connections) and [playback](https://github.com/sgabenov/ds-audio/wiki/Playing-Queue). Explore [plugins and skins](https://github.com/sgabenov/ds-audio/wiki/Plugins-and-skins) or [control the player from your phone](https://github.com/sgabenov/ds-audio/wiki/Remote-control).

For offline help, [download the interactive guide](https://raw.githubusercontent.com/sgabenov/ds-audio/main/docs/user-guide.html) and open it in a browser. Search by task, try the queue controls and switch between Mac and Windows/Linux shortcuts.

### The familiar Audio Station experience

- Browse your Synology library by album, artist, composer, genre or folder. Open a genre to see all its albums or narrow the list to one artist.
- Pin albums, artists and folders in **My Pins**. Changes sync both ways between the desktop app and Audio Station.
- Rate songs from the track list and sync your ratings with the NAS. Choose which columns to show and drag them into order.
- Open a folder’s context menu to play it, play it next or add it to the queue.

### Desktop features and improvements

- **Local music.** Switch between Synology Audio Station and folders on your computer.
- **Online discographies.** An artist’s page opens with your own albums. Turn on online discography to compare them with MusicBrainz or Deezer. Choose which release types to show, including live albums, compilations, EPs, singles and remixes.
- **Persistent queue.** Drag tracks into order, check the total playing time and jump to the current song. Restarting restores the full queue, current track and playback position, even for All Music.
- **Internet radio.** Browse SHOUTcast by genre or search Radio Browser by name, tag, codec and minimum bitrate. Save favorite stations or import M3U, M3U8 and PLS playlists.
- **Mini player.** Keep playback controls in a compact window while you work.
- **Sound and lyrics.** Adjust the equalizer, set a crossfade between songs and follow synchronized lyrics when available.
- **Sleep timer.** Stop after a set number of minutes or tracks, or at the end of the queue. Optionally put the computer to sleep or shut it down.

## Screenshots

| Home | All Music |
| --- | --- |
| [![Pinned artists and recent tracks](site/assets/home.png)](site/assets/home.png) | [![Track list with customizable columns](site/assets/songs.png)](site/assets/songs.png) |
| **Albums** | **Artists** |
| [![Albums by cover and year](site/assets/library.png)](site/assets/library.png) | [![Pink Floyd album collection](site/assets/artist.png)](site/assets/artist.png) |
| **Playlists** | **Playing Queue** |
| [![On the road playlist](site/assets/playlists.png)](site/assets/playlists.png) | [![One More Time by Daft Punk in the queue](site/assets/queue.png)](site/assets/queue.png) |

## Download

[Get the latest release](https://github.com/sgabenov/ds-audio/releases/latest) and choose the package for your computer.

| Platform | Architecture | Package |
| --- | --- | --- |
| macOS | Apple silicon and Intel | Universal DMG |
| Windows | x64 and ARM64 | EXE |
| Linux | x64 and ARM64 | Debian package |

Verify the download against `SHA256SUMS` on the release page. The macOS app is ad hoc signed and has no Apple notarization. Windows installers are unsigned.

## Development

The [desktop app](desktop/) uses Go, MyGo and TypeScript. Start with Go 1.27.3 or later and Node.js 24.

```sh
npm --prefix desktop ci
npm --prefix desktop run check
npm --prefix desktop run dev:web
```

Open the [demo library](http://127.0.0.1:5173/?demo&skin=station) to explore the interface without a NAS.

[Development guide](https://github.com/sgabenov/ds-audio/wiki/Development) · [Plugin API](https://github.com/sgabenov/ds-audio/wiki/Plugin-API) · [CLI and HTTP API](https://github.com/sgabenov/ds-audio/wiki/Playback-API) · [Release workflow](https://github.com/sgabenov/ds-audio/wiki/Releases) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Community

- **Issues** — [report a bug](https://github.com/sgabenov/ds-audio/issues/new?template=bug.yml), [request a new feature](https://github.com/sgabenov/ds-audio/issues/new?template=feature.yml) or [suggest an improvement](https://github.com/sgabenov/ds-audio/issues/new?template=improvement.yml).
- **Discussions** — [ask a question](https://github.com/sgabenov/ds-audio/discussions/categories/q-a), [discuss an idea](https://github.com/sgabenov/ds-audio/discussions/categories/ideas) or [share your setup](https://github.com/sgabenov/ds-audio/discussions/categories/show-and-tell).

Please remove server addresses, usernames and private file paths from screenshots and logs.

---

Based on [SynoMusic](https://github.com/ZanwingMak/SynoMusic).

DS Audio is distributed under [GPL-3.0-only](LICENSE). Album artwork belongs to its respective rights holders.
