package app

import (
	"os"

	"github.com/egoist/mygo"

	"github.com/synoapps/ds-audio/desktop/internal/plugins"
)

func (s *Service) OpenPluginFolder() error {
	if err := os.MkdirAll(s.plugins.Folder(), 0700); err != nil {
		return err
	}
	return mygo.Shell.OpenPath(s.plugins.Folder())
}

// PluginsDisabled lets a single launch ignore extensions without deleting grants.
func (s *Service) PluginsDisabled() bool                         { return s.plugins.PluginsDisabled() }
func (s *Service) ListPlugins() ([]plugins.PluginPackage, error) { return s.plugins.ListPlugins() }
func (s *Service) InspectPlugin(encoded string) (plugins.PluginPackage, error) {
	return s.plugins.InspectPlugin(encoded)
}

func (s *Service) InstallPlugin(encoded, previousDigest string) error {
	return s.plugins.InstallPlugin(encoded, previousDigest)
}

func (s *Service) RemovePlugin(id, digest string) error { return s.plugins.RemovePlugin(id, digest) }
