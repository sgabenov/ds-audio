package main

import (
	_ "embed"
	"encoding/json"
)

//go:embed package.json
var packageJSON []byte

var appVersion = func() string {
	var pkg struct{ Version string }
	if err := json.Unmarshal(packageJSON, &pkg); err != nil || pkg.Version == "" {
		panic("missing application version in package.json")
	}
	return pkg.Version
}()
