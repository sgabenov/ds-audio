package main

import (
	"github.com/ebitengine/purego"
	"github.com/egoist/mygo"
)

// MyGo exposes its GtkWindow, but only accepts a decoration style at creation.
// Toggle GTK decorations in place so the same WebKit view keeps playing.
func setStationMiniFrame(win *mygo.Window, mini bool) error {
	gtk, err := purego.Dlopen("libgtk-3.so.0", purego.RTLD_NOW|purego.RTLD_LOCAL)
	if err != nil {
		return err
	}
	defer purego.Dlclose(gtk)
	symbol, err := purego.Dlsym(gtk, "gtk_window_set_decorated")
	if err != nil {
		return err
	}
	var setDecorated func(uintptr, bool)
	purego.RegisterFunc(&setDecorated, symbol)
	setDecorated(win.NativeHandle(), !mini)
	win.SetAutoHideMenuBar(mini)
	return nil
}
