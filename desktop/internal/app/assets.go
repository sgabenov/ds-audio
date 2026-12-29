package app

import (
	"embed"

	"github.com/sgabenov/ds-audio/desktop/internal/buildinfo"
)

var (
	nativeLanguages      map[string]translations
	stationImages        map[string]stationImage
	trayIcon, remotePage []byte
	updateKey            string
)

// Initialize platform resources before starting the bridge or any workers.
func loadAssets(assets embed.FS) {
	read := func(name string) []byte {
		data, err := assets.ReadFile(name)
		if err != nil {
			panic(err)
		}
		return data
	}
	buildinfo.Load(read("package.json"))
	updateKey = string(read("update.pub"))
	trayIcon = read("resources/tray.png")
	remotePage = read("resources/remote.html")
	stationImages = loadStationImages(read("src/station-genres.json"))
	nativeLanguages = loadLanguages(assets)
}
