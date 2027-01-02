package app

import "github.com/egoist/mygo"

var fullPlayerBounds mygo.Rectangle
var miniPlayerActive bool
var fullPlayerFullscreen bool
var fullPlayerMaximized bool

// Keep the full Preferences form visible beside the sidebar, including insets and scrollbar.
const (
	fullPlayerMinWidth  = 1100
	fullPlayerMinHeight = 680
)

// Match .mini-panel in station.css: insets, cover, gap and uncompressed controls.
const stationMiniMinWidth = 2*12 + 108 + 14 + (7*30 + 38 + 7*4)

// Keep these in sync with .mini-panel, .mini-queue-heading and .mini-queue in station.css.
// Zero rows collapses the queue. An empty queue reserves one row for its message.
func stationMiniHeight(queueRows int) int {
	const compact = 30 + 140 // shared title bar and player body, in DIPs
	if queueRows <= 0 {
		return compact
	}
	return compact + 36 + min(queueRows, 6)*44 + 8
}

func resizeStationMini(width, queueRows, expandedHeight int) {
	minimum, height := stationMiniHeight(0), stationMiniHeight(queueRows)
	if queueRows > 0 {
		mainWindow.SetMaximumSize(0, 0)
		minimum = stationMiniHeight(1)
		if expandedHeight >= minimum {
			height = expandedHeight
		}
	}
	mainWindow.SetMinimumSize(stationMiniMinWidth, minimum)
	mainWindow.SetContentSize(max(width, stationMiniMinWidth), height)
	if queueRows <= 0 {
		mainWindow.SetMaximumSize(0, height)
	}
}

// SetMiniPlayer 在同一窗口切换迷你播放器，音频、队列与原窗口位置保持不变。
func (s *Service) SetMiniPlayer(enabled, station bool, queueRows, miniWidth, expandedHeight int) error {
	var err error
	mygo.RunOnMain(func() {
		if mainWindow == nil || mainWindow.IsDestroyed() {
			return
		}
		if miniPlayerActive == enabled {
			if enabled && station {
				width, _ := mainWindow.ContentSize()
				resizeStationMini(width, queueRows, expandedHeight)
			}
			return
		}
		if enabled {
			fullPlayerBounds = mainWindow.Bounds()
			fullPlayerFullscreen = mainWindow.IsFullScreen()
			fullPlayerMaximized = station && mainWindow.IsMaximized() && !fullPlayerFullscreen
		}
		if station {
			if err = setStationMiniFrame(mainWindow, enabled); err != nil {
				return
			}
		}
		miniPlayerActive = enabled
		if desktopTray != nil {
			desktopTray.refresh()
		}
		if enabled {
			mainWindow.SetFullScreen(false)
			if fullPlayerMaximized {
				mainWindow.Unmaximize()
				fullPlayerBounds = mainWindow.Bounds()
			}
			if station {
				resizeStationMini(miniWidth, queueRows, expandedHeight)
			} else {
				mainWindow.SetMinimumSize(380, 210)
				mainWindow.SetContentSize(420, 210)
				mainWindow.SetMaximumSize(0, 210)
				mainWindow.SetAlwaysOnTop(true)
			}
		} else {
			mainWindow.SetAlwaysOnTop(false)
			mainWindow.SetMaximumSize(0, 0)
			mainWindow.SetMinimumSize(fullPlayerMinWidth, fullPlayerMinHeight)
			mainWindow.SetBounds(fullPlayerBounds)
			if fullPlayerFullscreen {
				mainWindow.SetFullScreen(true)
			} else if fullPlayerMaximized {
				mainWindow.Maximize()
			}
		}
	})
	return err
}

// MiniWindowAction uses the same close-to-tray policy as the main window.
func (s *Service) MiniWindowAction(action string) {
	mygo.RunOnMain(func() {
		if !miniPlayerActive || mainWindow == nil || mainWindow.IsDestroyed() {
			return
		}
		switch action {
		case "minimize":
			mainWindow.Minimize()
		case "close":
			mainWindow.Close()
		}
	})
}

// SetPlayerOnTop 仅切换迷你播放器的置顶偏好，不改变系统其他窗口。
func (s *Service) SetPlayerOnTop(enabled bool) {
	mygo.RunOnMain(func() {
		if miniPlayerActive && mainWindow != nil {
			mainWindow.SetAlwaysOnTop(enabled)
		}
	})
}

var stationToolbarCommand = mygo.NewEvent[int]("stationToolbarCommand")
var updateStationToolbar func(uintptr, string) bool

// SetStationToolbar installs the macOS toolbar or restores the original window for an empty state.
func (s *Service) SetStationToolbar(state string) bool {
	if updateStationToolbar == nil {
		return false
	}
	active := false
	mygo.RunOnMain(func() {
		if mainWindow != nil && !mainWindow.IsDestroyed() {
			if handle := mainWindow.NativeHandle(); handle != 0 {
				active = updateStationToolbar(handle, state)
			}
		}
	})
	return active
}
