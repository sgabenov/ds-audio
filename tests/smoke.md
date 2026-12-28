# Desktop smoke checks

Use a test profile and sample media. Record the platform, architecture, version and result. Run the sections relevant to the change.

## Desktop

- Open the demo library. Switch between Home, All Music, Albums and Artists. Check that artwork loads and resizing keeps the active row in place.
- In the native app, play a test album and append a second album. Verify the combined duration and track count. Move a track, restart and check the restored queue and playback position.
- With a test NAS account, confirm that the connection status updates and a temporary pin syncs with Audio Station. Remove only the pin created for this test.
- Search Radio Browser for `metal` and `Metal` with identical filters. Apply a minimum bitrate, repeat the search and reset it. Distinguish a service error from an empty result.

## Installers

| Platform | Check | Expected result |
| --- | --- | --- |
| Windows | Start Setup in a clean user profile with no `DSAudio` folder. Accept the default path. | Setup creates the destination and installs DS Audio, its license and the uninstaller. |
| Windows | Try a drive root, then a valid new subfolder. | The root is refused. The new folder is accepted. |
| macOS | Verify the image, open it and inspect the app bundle. | The app and Applications shortcut appear. The app has both CPU architectures and includes `Contents/Resources/LICENSE`. |
| Linux | Inspect each DEB with `dpkg-deb --info` and `dpkg-deb --contents`. | Architecture and version match the filename. The package contains the app and its license. |

For an upgrade test, launch the installed app and verify that the existing profile and queue survive. Use a disposable environment for uninstall tests.
