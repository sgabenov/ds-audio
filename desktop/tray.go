package main

import (
	_ "embed"
	"log"
	"runtime"
	"strings"

	"github.com/egoist/mygo"
)

var desktopTray *playerTray

type playerTray struct {
	icon                                  *mygo.Tray
	menu                                  *mygo.Menu
	track, toggle, previous, next, show   *mygo.MenuItem
	mini, queue, settings, quit, controls *mygo.MenuItem
	song                                  Song
	playing, closeToTray                  bool
	language                              string
}

//go:embed resources/tray.png
var trayIcon []byte

// setupTray 在应用就绪后建立原生入口，创建失败时保留正常的窗口关闭行为。
func setupTray(service *Service) {
	p := &playerTray{closeToTray: true}
	// command 把操作交给现有播放器，隐藏窗口时也只使用同一份音频与队列。
	command := func(name string, reveal bool) func(*mygo.MenuItem, *mygo.Window) {
		return func(*mygo.MenuItem, *mygo.Window) {
			if reveal {
				openWindow()
			}
			playbackCommand.Broadcast(name)
		}
	}
	p.track = &mygo.MenuItem{Disabled: true}
	p.toggle = &mygo.MenuItem{Click: command("toggle", false)}
	p.previous = &mygo.MenuItem{Click: command("previous", false)}
	p.next = &mygo.MenuItem{Click: command("next", false)}
	p.show = &mygo.MenuItem{Click: command("show-main", true)}
	p.mini = &mygo.MenuItem{Click: command("mini-player", true)}
	p.queue = &mygo.MenuItem{Click: command("show-queue", true)}
	p.settings = &mygo.MenuItem{Click: command("show-settings", true)}
	p.controls = &mygo.MenuItem{Accelerator: "CmdOrCtrl+Shift+T", Click: func(*mygo.MenuItem, *mygo.Window) {
		if mainWindow != nil && !mainWindow.IsDestroyed() {
			p.menu.PopupAt(mainWindow, mainWindow.Bounds().Width-24, 54)
		}
	}}
	p.quit = &mygo.MenuItem{Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }}
	p.menu = mygo.NewMenu([]*mygo.MenuItem{p.track, mygo.Separator(), p.toggle, p.previous, p.next,
		mygo.Separator(), p.show, p.mini, p.queue, p.settings, mygo.Separator(), p.quit})
	var err error
	p.icon, err = mygo.NewTray(mygo.TrayOptions{ID: "dsaudio-player", Icon: trayIcon, IconIsTemplate: true, ToolTip: "DS Audio", Menu: p.menu})
	if err != nil {
		log.Printf("create system tray: %v", err)
		return
	}
	desktopTray = p
	if runtime.GOOS == "windows" {
		p.icon.OnClick(func() { openWindow(); playbackCommand.Broadcast("show-main") })
	}
	service.mu.Lock()
	language, closeToTray := service.state.Settings["language"], service.state.Settings["closeToTray"] != "false"
	service.mu.Unlock()
	p.language, p.closeToTray = language, closeToTray
	p.refresh()
	mygo.App.OnWillQuit(func(*mygo.QuitEvent) { p.icon.Destroy() })
}

// updateTrayPreferences 在持久化成功后同步托盘语言和关闭偏好，所有原生状态都在主线程更新。
func updateTrayPreferences(language string, closeToTray bool) {
	if !mygo.App.IsReady() {
		return
	}
	mygo.RunOnMain(func() {
		if desktopTray != nil {
			if desktopTray.language == language && desktopTray.closeToTray == closeToTray {
				return
			}
			if desktopTray.language != language {
				setPlayerMenu(language)
			}
			desktopTray.language = language
			desktopTray.closeToTray = closeToTray
			desktopTray.refresh()
		} else {
			setPlayerMenu(language)
		}
	})
}

// updateTrayPlayback 仅在曲目信息或播放状态变化时重建菜单，进度更新不会反复刷新托盘。
func updateTrayPlayback(song Song, playing bool) {
	if !mygo.App.IsReady() {
		return
	}
	mygo.RunOnMain(func() {
		p := desktopTray
		if p == nil || (p.song.ID == song.ID && p.song.Title == song.Title && p.song.Artist == song.Artist && p.playing == playing) {
			return
		}
		p.song, p.playing = song, playing
		p.refresh()
	})
}

// refresh 将真实曲目和窗口状态写入原生菜单，不显示虚构的播放信息。
func (p *playerTray) refresh() {
	text := nativeLanguage(p.language).text
	title, artist := "DS Audio", text("No track selected")
	if p.song.ID != "" {
		title = strings.Join(strings.Fields(p.song.Title), " ")
		artist = strings.Join(strings.Fields(p.song.Artist), " ")
	}
	p.track.SetLabel(title)
	p.track.SetSubtitle(artist)
	p.toggle.SetLabel(text("Play"))
	if p.playing {
		p.toggle.SetLabel(text("Pause"))
	}
	for _, item := range []*mygo.MenuItem{p.toggle, p.previous, p.next, p.queue} {
		item.SetEnabled(p.song.ID != "")
	}
	p.previous.SetLabel(text("Previous track"))
	p.next.SetLabel(text("Next track"))
	p.show.SetLabel(text("Show DS Audio"))
	p.mini.SetLabel(text("Mini player"))
	if miniPlayerActive {
		p.mini.SetLabel(text("Open full player"))
	}
	p.queue.SetLabel(text("Play queue"))
	p.settings.SetLabel(text("Settings"))
	p.quit.SetLabel(text("Quit DS Audio"))
	p.controls.SetLabel(text("Tray player…"))
	p.icon.SetToolTip(title + " — " + artist)
	p.icon.SetMenu(p.menu)
}
