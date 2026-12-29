package app

import "github.com/egoist/mygo"

func openSoundSettings() error {
	return mygo.Shell.OpenExternal("x-apple.systempreferences:com.apple.Sound-Settings.extension")
}
