package app

import (
	"errors"

	"github.com/egoist/mygo"
)

var sleepAlarm = mygo.NewEvent[int]("sleepAlarm")

// SetSleepAlarm also wakes the player when WebView timers are throttled in the tray.
func (s *Service) SetSleepAlarm(id, minutes int) error {
	return s.sleep.SetSleepAlarm(minutes, func() { sleepAlarm.Broadcast(id) })
}

func (s *Service) BeginPowerWarning(action string) error {
	return s.sleep.BeginPowerWarning(action, revealPlayer)
}

func revealPlayer() error {
	if mainWindow == nil || mainWindow.IsDestroyed() {
		return errors.New("window unavailable")
	}
	mainWindow.Show()
	if mainWindow.IsMinimized() {
		mainWindow.Restore()
	}
	mainWindow.Focus()
	return nil
}

func (s *Service) FinishPowerWarning() error { return s.sleep.FinishPowerWarning() }
