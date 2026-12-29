//go:build !darwin

package app

import "errors"

func openSoundSettings() error { return errors.New("system sound settings unavailable") }
