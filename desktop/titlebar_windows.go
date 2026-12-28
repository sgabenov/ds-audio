package main

import (
	"errors"
	"runtime"
	"unsafe"

	"github.com/egoist/mygo"
	"golang.org/x/sys/windows"
)

var (
	captionUser32       = windows.NewLazySystemDLL("user32.dll")
	captionGDI32        = windows.NewLazySystemDLL("gdi32.dll")
	findCaption         = captionUser32.NewProc("FindWindowExW")
	setCaptionRegion    = captionUser32.NewProc("SetWindowRgn")
	createCaptionRegion = captionGDI32.NewProc("CreateRectRgn")
	deleteCaptionRegion = captionGDI32.NewProc("DeleteObject")
)

// MyGo paints the buttons over the webview and handles native hit testing
// for Snap Layouts. Alt and F10 reveal the menu without losing accelerators.
func configureTitleBar(options *mygo.WindowOptions) {
	options.TitleBarStyle = mygo.TitleBarHidden
	options.TitleBarHeight = 38
	options.AutoHideMenuBar = true
}

// MyGo 0.8.3 lays its caption child over the WebView and shows it again on
// every resize. An empty region excludes both painting and hit testing until
// we restore the full player. Leave the parent frame and resize edges intact.
func setStationMiniFrame(win *mygo.Window, mini bool) error {
	class, _ := windows.UTF16PtrFromString("MyGoCaption")
	caption, _, _ := findCaption.Call(win.NativeHandle(), 0, uintptr(unsafe.Pointer(class)), 0)
	runtime.KeepAlive(class)
	if caption == 0 {
		return errors.New("MyGo caption window not found")
	}
	var region uintptr
	if mini {
		region, _, _ = createCaptionRegion.Call(0, 0, 0, 0)
		if region == 0 {
			return errors.New("could not create mini player caption region")
		}
	}
	// SetWindowRgn takes ownership on success.
	if ok, _, _ := setCaptionRegion.Call(caption, region, 1); ok == 0 {
		if region != 0 {
			deleteCaptionRegion.Call(region)
		}
		return errors.New("could not change mini player caption region")
	}
	return nil
}

func applyWindowAppearance(appearance string) {
	if !mygo.App.IsReady() {
		return
	}
	theme := mygo.ThemeSystem
	switch appearance {
	case "dark":
		theme = mygo.ThemeDark
	case "light":
		theme = mygo.ThemeLight
	}
	mygo.RunOnMain(func() {
		if mainWindow != nil && !mainWindow.IsDestroyed() {
			mainWindow.SetWindowButtonsTheme(theme)
		}
	})
}
