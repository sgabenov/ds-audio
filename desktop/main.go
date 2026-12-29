package main

import (
	"embed"

	"github.com/sgabenov/ds-audio/desktop/internal/app"
)

//go:embed package.json update.pub locales/*.json resources/tray.png resources/remote.html src/station-genres.json
var assets embed.FS

func main() {
	app.Run(assets)
}
