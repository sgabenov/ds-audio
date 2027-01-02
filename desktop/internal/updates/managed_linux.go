package updates

import "os"

func packageManager() string {
	if _, err := os.Stat("/.flatpak-info"); err == nil {
		return "Flatpak"
	}
	// MyGo installs the Debian package here. A downloaded DEB without our
	// repository configured still needs the regular standalone update path.
	if exe, err := os.Executable(); err == nil && exe == "/opt/dsaudio/dsaudio" {
		if _, err := os.Stat("/etc/apt/sources.list.d/synoapps-dsaudio.sources"); err == nil {
			return "APT"
		}
	}
	return ""
}
