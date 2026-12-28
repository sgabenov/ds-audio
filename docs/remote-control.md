# Remote control, CLI and playback API v1

DS Audio can accept commands from a phone, a local terminal or an automation client. Playback stays on the computer. These controls expose current track details and transport actions only. They do not expose audio files, the library, plugins or server credentials.

## Use a phone

1. Connect the phone and computer to the same trusted private network. Keep DS Audio running.
2. In **Settings → Remote control**, select the **Local network** address of the computer on that network and click **Start remote control**. Choose the Wi-Fi or Ethernet address that the phone can reach.
3. Open the exact HTTPS URL shown by DS Audio in the phone browser. DS Audio generates a self-signed certificate for this session. Compare its SHA-256 fingerprint with the one in Settings before entering the code. If the fingerprints differ or the browser cannot verify or display the certificate, stop and use local control instead.
4. Enter the eight-digit code and tap **Connect**. The code works once, expires after five minutes and locks after five failed attempts. The paired browser tab keeps its token in session storage across reloads.
5. Click **Stop remote control** to revoke access. Restart remote control for a different phone, a lost tab, a new certificate or an expired code. Quitting the desktop app also ends the session. Closing the window may keep the app running in the tray.

Remote control starts off. Network mode binds to the selected private IPv4 address on a system-assigned port and also enables local control. The address and port may change between sessions. Avoid public networks and port forwarding. If the page does not load, check the selected interface, host firewall and Wi-Fi client isolation. The browser needs TLS 1.3 and JavaScript.

## Use the terminal

Choose **This computer only** and click **Start remote control** to use the local API without a network listener. The CLI is part of the desktop executable. Run it as the same user as the player. On macOS, point the variable at the running build.

```sh
player="/Applications/DS Audio.app/Contents/MacOS/DS Audio"
"$player" remote --help
"$player" remote status
"$player" remote pause
"$player" remote next
"$player" remote play
```

Status prints JSON. A successful command exits silently. A nonzero exit indicates an invalid command or a connection error. The CLI does not start the player. If you use `DSAUDIO_DATA_DIR`, set it to the same directory for both processes.

Local clients use HTTP over the user profile's Unix socket at `runtime/control.sock`. Access follows filesystem permissions. No pairing code is needed for processes with access to that socket. A typical macOS installation supports the following query.

```sh
socket="$HOME/Library/Application Support/DSAudio/runtime/control.sock"
curl --unix-socket "$socket" http://localhost/api/v1/status
```

## HTTP API

Use paths relative to the displayed HTTPS URL or the local socket. A network client must verify the session certificate against the desktop fingerprint before sending credentials. Keep tokens out of URLs, shell history and logs.

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /api/v1/pair` | Network only. Send the eight digits as a plain text body with no trailing newline. Preserve leading zeros. | `200` with a JSON object containing `token` |
| `GET /api/v1/status` | No body | `200` with current playback state |
| `POST /api/v1/commands/{name}` | No body | `202` when dispatched to the desktop player |

Network requests after pairing require the header `Authorization: Bearer <token>`. The built-in web remote runs on the same origin. No cross-origin browser access is enabled. A rejected token returns `401`, a rejected pairing, host or origin returns `403`, and an unknown authenticated route or command returns `404`.

Example status with position and duration in seconds

```json
{"title":"First Light","artist":"DS Audio Studio","album":"Quiet Architecture","playing":true,"position":10.2,"duration":180}
```

The CLI and HTTP API accept the same command names.

| Commands | Action |
| --- | --- |
| `play`, `pause`, `toggle`, `stop` | Control playback |
| `previous`, `next` | Navigate the queue |
| `seek-backward`, `seek-forward` | Move ten seconds on seekable tracks |
| `mute`, `volume-down`, `volume-up` | Toggle mute or adjust volume in five percentage point steps |

A command can be accepted even when it has no effect, for example seeking in a live stream. Poll status to observe the result. See [Plugins and skins](plugins.md) for extensions that run inside DS Audio.
