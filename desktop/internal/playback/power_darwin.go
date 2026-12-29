package playback

import (
	"fmt"
	"os/exec"
)

func systemPower(action string) error {
	cmd := exec.Command("/usr/bin/pmset", "sleepnow")
	if action == "shutdown" {
		cmd = exec.Command("/usr/bin/osascript", "-e", `tell application "System Events" to shut down`)
	}
	if output, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("%w: %s", err, output)
	}
	return nil
}
