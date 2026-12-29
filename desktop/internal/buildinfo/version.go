package buildinfo

import "encoding/json"

var version = "dev"

func Load(packageJSON []byte) {
	var pkg struct{ Version string }
	if err := json.Unmarshal(packageJSON, &pkg); err != nil || pkg.Version == "" {
		panic("missing application version in package.json")
	}
	version = pkg.Version
}

func Version() string { return version }
