package app

import (
	"embed"
	"fmt"
	"log"
	"net/http"
	"os"
	"runtime"
	"strings"
	"time"

	"github.com/egoist/mygo"
)

var mainWindow *mygo.Window
var quitting bool
var navigationCommand = mygo.NewEvent[string]("navigationCommand")

var playbackCommand = mygo.NewEvent[string]("playbackCommand")

// Run 装配桌面服务、原生菜单、系统媒体键与 跨平台主窗口。
func Run(assets embed.FS) {
	loadAssets(assets)
	if len(os.Args) > 1 && os.Args[1] == "remote" {
		if err := remoteCLI(os.Args[2:]); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	mygo.App.SetName("DS Audio")
	mygo.App.OnBeforeQuit(func(*mygo.QuitEvent) { quitting = true })
	mygo.App.OnOpenURL(func(address string) {
		if mainWindow != nil {
			mainWindow.Show()
			mainWindow.Focus()
		}
		if strings.Contains(address, "smart-mixes") {
			navigationCommand.Broadcast("mixes")
		} else if strings.Contains(address, "downloads") {
			navigationCommand.Broadcast("downloads")
		} else if strings.Contains(address, "history") {
			navigationCommand.Broadcast("history")
		}
	})
	service, err := newService()
	if err != nil {
		log.Fatal(err)
	}
	mygo.App.OnWillQuit(func(*mygo.QuitEvent) {
		service.CloseAudioOutput("")
		service.StopCast()
		service.StopRemote()
		service.CancelOnlineScan()
		service.radio.Stop("")
		service.stopCovers()
		service.closeStore()
	})
	mygo.Bind(service)
	mygo.Protocol.Handle("music", http.HandlerFunc(service.serveMedia))
	mygo.App.WhenReady(func() {
		setupTray(service)
		service.mu.Lock()
		language, appearance := service.state.Settings["language"], service.state.Settings["appearance"]
		service.mu.Unlock()
		setPlayerMenu(language)
		openWindow()
		applyWindowAppearance(appearance)
	})
	mygo.NowPlaying.OnCommand(func(command mygo.MediaCommand, position time.Duration) {
		commands := map[mygo.MediaCommand]string{mygo.MediaPlay: "play", mygo.MediaPause: "pause", mygo.MediaNext: "next", mygo.MediaPrevious: "previous"}
		if command == mygo.MediaSeek {
			service.seekEvent(position.Seconds())
			return
		}
		if name, ok := commands[command]; ok {
			playbackCommand.Broadcast(name)
		}
	})
	mygo.App.OnWindowAllClosed(func() {
		if runtime.GOOS != "darwin" {
			mygo.App.Quit()
		}
	})
	mygo.App.OnActivate(func(visible bool) {
		if !visible {
			openWindow()
		}
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}

// openWindow reuses the player and leaves its title bar to the platform.
func openWindow() {
	if mainWindow != nil && !mainWindow.IsDestroyed() {
		mainWindow.Show()
		mainWindow.Focus()
		return
	}
	options := mygo.WindowOptions{Title: "DS Audio", Width: 1420, Height: 920, MinWidth: fullPlayerMinWidth, MinHeight: fullPlayerMinHeight,
		BackgroundColor: "light-dark(#f7f6f3, #1a1c1b)", URL: "/"}
	configureTitleBar(&options)
	mainWindow = mygo.NewWindow(options)
	if runtime.GOOS == "darwin" || desktopTray != nil {
		mainWindow.OnClose(func(event *mygo.CloseEvent) {
			if !quitting && (desktopTray != nil && desktopTray.closeToTray || desktopTray == nil && runtime.GOOS == "darwin") {
				event.PreventDefault()
				mainWindow.Hide()
			}
		})
	}
}

func setPlayerMenu(language string) {
	messages := nativeLanguage(language)
	text := messages.text
	// Playback shortcuts belong to the web view so text fields, dialogs and
	// custom bindings take precedence over player commands.
	playbackItems := []*mygo.MenuItem{
		{Label: text("Play / pause"), Click: func(*mygo.MenuItem, *mygo.Window) { playbackCommand.Broadcast("toggle") }},
		{Label: text("Next track"), Click: func(*mygo.MenuItem, *mygo.Window) { playbackCommand.Broadcast("next") }},
		{Label: text("Previous track"), Click: func(*mygo.MenuItem, *mygo.Window) { playbackCommand.Broadcast("previous") }},
	}
	if desktopTray != nil {
		playbackItems = append(playbackItems, mygo.Separator(), desktopTray.controls)
	}
	menu := mygo.NewMenu([]*mygo.MenuItem{
		{Role: mygo.RoleAppMenu, Submenu: []*mygo.MenuItem{
			{Label: text("About DS Audio"), Click: func(*mygo.MenuItem, *mygo.Window) { openWindow(); playbackCommand.Broadcast("about") }},
			mygo.Separator(),
			{Label: text("Settings") + "…", Accelerator: "CmdOrCtrl+,", Click: func(*mygo.MenuItem, *mygo.Window) { openWindow(); playbackCommand.Broadcast("show-settings") }},
			{Label: text("Keyboard shortcuts") + "…", Click: func(*mygo.MenuItem, *mygo.Window) { openWindow(); playbackCommand.Broadcast("shortcuts") }},
			mygo.Separator(), {Role: mygo.RoleServices}, mygo.Separator(),
			{Role: mygo.RoleHide}, {Role: mygo.RoleHideOthers}, {Role: mygo.RoleUnhide},
			mygo.Separator(), {Role: mygo.RoleQuit},
		}},
		{Label: text("File"), Submenu: []*mygo.MenuItem{
			{Label: text("Import music") + "…", Accelerator: "CmdOrCtrl+O", Click: func(*mygo.MenuItem, *mygo.Window) { playbackCommand.Broadcast("import") }},
			{Label: text("Import audio files") + "…", Accelerator: "CmdOrCtrl+Shift+O", Click: func(*mygo.MenuItem, *mygo.Window) { playbackCommand.Broadcast("import-files") }},
			{Label: text("Add server") + "…", Accelerator: "CmdOrCtrl+N", Click: func(*mygo.MenuItem, *mygo.Window) { playbackCommand.Broadcast("server") }},
			mygo.Separator(),
			{Label: text("Search"), Accelerator: "CmdOrCtrl+F", Click: func(*mygo.MenuItem, *mygo.Window) { openWindow(); playbackCommand.Broadcast("focus-search") }},
			mygo.Separator(), {Role: mygo.RoleClose},
		}},
		{Role: mygo.RoleEditMenu},
		{Label: text("Playback"), Submenu: playbackItems},
		{Role: mygo.RoleViewMenu}, {Role: mygo.RoleWindowMenu},
	})
	// MyGo supplies default submenus and their system shortcuts. Translate only
	// the labels, keeping the platform-specific roles and actions intact.
	translateMenu(menu.Items(), messages)
	mygo.App.SetMenu(menu)
}

func translateMenu(items []*mygo.MenuItem, messages translations) {
	for _, item := range items {
		key := item.Label
		if item.Role == mygo.RoleEditMenu {
			key = "Edit menu"
		}
		if label := messages[key]; label != "" && label != item.Label {
			item.SetLabel(label)
		}
		translateMenu(item.Submenu, messages)
	}
}
