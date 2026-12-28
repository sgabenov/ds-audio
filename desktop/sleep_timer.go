package main

import (
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/egoist/mygo"
)

// The system never has a pending shutdown job. A live player must acknowledge
// the warning after the grace period, and quitting or cancelling disarms it.
type sleepTimer struct {
	sync.Mutex
	alarm  *time.Timer
	action string
	due    time.Time
}

var sleepAlarm = mygo.NewEvent[int]("sleepAlarm")

// SetSleepAlarm also wakes the player when WebView timers are throttled in the tray.
func (s *Service) SetSleepAlarm(id, minutes int) error {
	if minutes < 0 || minutes > 1440 {
		return errors.New("invalid timer duration")
	}
	t := &s.sleep
	t.Lock()
	defer t.Unlock()
	if t.alarm != nil {
		t.alarm.Stop()
		t.alarm = nil
	}
	t.action = ""
	if minutes > 0 {
		t.alarm = time.AfterFunc(time.Duration(minutes)*time.Minute, func() { sleepAlarm.Broadcast(id) })
	}
	return nil
}

func (s *Service) BeginPowerWarning(action string) error {
	if action != "sleep" && action != "shutdown" {
		return errors.New("unknown power action")
	}
	if mainWindow == nil || mainWindow.IsDestroyed() {
		return errors.New("window unavailable")
	}
	mainWindow.Show()
	if mainWindow.IsMinimized() {
		mainWindow.Restore()
	}
	mainWindow.Focus()
	t := &s.sleep
	t.Lock()
	defer t.Unlock()
	t.action = action
	t.due = time.Now().Add(30 * time.Second)
	return nil
}

func (s *Service) FinishPowerWarning() error {
	t := &s.sleep
	t.Lock()
	action, late := t.action, time.Since(t.due)
	t.action = ""
	t.Unlock()
	if action == "" || late < 0 || late > 10*time.Second {
		return errors.New("power action cancelled or expired")
	}
	if err := systemPower(action); err != nil {
		return fmt.Errorf("system power request failed: %w", err)
	}
	return nil
}
