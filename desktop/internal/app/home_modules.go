package app

import (
	"github.com/egoist/mygo"
	"github.com/sgabenov/ds-audio/desktop/internal/homemodules"
)

func (s *Service) HomeModules() []homemodules.HomeModule { return homemodules.Load(s.dir) }

func (s *Service) OpenHomeModulesFolder() error {
	if err := homemodules.Prepare(s.dir); err != nil {
		return err
	}
	return mygo.Shell.OpenPath(homemodules.Folder(s.dir))
}
