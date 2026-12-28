package main

import (
	"testing"

	"github.com/egoist/mygo"
)

func TestWindowsTitleBar(t *testing.T) {
	var options mygo.WindowOptions
	configureTitleBar(&options)
	if options.TitleBarStyle != mygo.TitleBarHidden || options.HideWindowButtons || options.Frameless {
		t.Fatal("the integrated bar requires MyGo's caption controls and resize borders")
	}
	if !options.AutoHideMenuBar || options.TitleBarHeight != 38 {
		t.Fatal("the menu must start hidden and the buttons must align with the 38 DIP title bar")
	}
}
