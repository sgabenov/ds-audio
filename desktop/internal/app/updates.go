package app

import (
	"github.com/egoist/mygo"

	"github.com/sgabenov/ds-audio/desktop/internal/updates"
)

var updateProgress = mygo.NewEvent[int]("updateProgress")

func (s *Service) CheckForUpdates() (updates.UpdateInfo, error) {
	return s.updates.CheckForUpdates(updateKey)
}

func (s *Service) InstallUpdate(version string) error {
	return s.updates.InstallUpdate(version, func(percent int) { updateProgress.Broadcast(percent) })
}

func (s *Service) RestartAfterUpdate() error { return s.updates.RestartAfterUpdate() }

// ReleaseNotes is independent of the signed update check and runs only on request.
func (s *Service) ReleaseNotes() ([]updates.ReleaseNote, error) {
	return updates.ReleaseNotes()
}
