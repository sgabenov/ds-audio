package playback

import (
	"os/exec"

	"golang.org/x/sys/windows"
)

func systemPower(action string) error {
	if action == "shutdown" {
		return exec.Command("shutdown.exe", "/s", "/t", "0").Run()
	}
	result, _, err := windows.NewLazySystemDLL("powrprof.dll").NewProc("SetSuspendState").Call(0, 0, 0)
	if result == 0 {
		return err
	}
	return nil
}
