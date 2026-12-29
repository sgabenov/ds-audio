package playback

import (
	"errors"
	"fmt"
	"sync"
	"time"
)

// The system never has a pending shutdown job. A live player must acknowledge
// the warning after the grace period, and quitting or cancelling disarms it.
type SleepTimer struct {
	sync.Mutex
	alarm  *time.Timer
	action string
	due    time.Time
}

// SetSleepAlarm also wakes the player when WebView timers are throttled in the tray.
func (t *SleepTimer) SetSleepAlarm(minutes int, notify func()) error {
	if minutes < 0 || minutes > 1440 {
		return errors.New("invalid timer duration")
	}
	t.Lock()
	defer t.Unlock()
	if t.alarm != nil {
		t.alarm.Stop()
		t.alarm = nil
	}
	t.action = ""
	if minutes > 0 {
		t.alarm = time.AfterFunc(time.Duration(minutes)*time.Minute, notify)
	}
	return nil
}

func (t *SleepTimer) BeginPowerWarning(action string, reveal func() error) error {
	if action != "sleep" && action != "shutdown" {
		return errors.New("unknown power action")
	}
	if err := reveal(); err != nil {
		return err
	}
	t.Lock()
	defer t.Unlock()
	t.action = action
	t.due = time.Now().Add(30 * time.Second)
	return nil
}

func (t *SleepTimer) FinishPowerWarning() error {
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
