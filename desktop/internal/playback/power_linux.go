package playback

import "os/exec"

func systemPower(action string) error {
	verb := "suspend"
	if action == "shutdown" {
		verb = "poweroff"
	}
	return exec.Command("systemctl", verb).Run()
}
