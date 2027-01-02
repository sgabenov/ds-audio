package app

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

type LibraryUsage struct {
	LastSync  int64            `json:"lastSync"`
	Saved     int64            `json:"saved"`
	Tracks    int              `json:"tracks"`
	Downloads map[string]int64 `json:"downloads"`
	Artwork   int64            `json:"artwork"`
	Lyrics    int64            `json:"lyrics"`
}

func (s *Service) LibraryStorage(id string) (LibraryUsage, error) {
	var usage LibraryUsage
	var err error
	usage.LastSync, usage.Saved, usage.Tracks, err = s.store.IndexStatus(id)
	if err != nil {
		return usage, err
	}
	if id == "local" {
		s.mu.Lock()
		usage.LastSync = s.localIndex.LastSync
		s.mu.Unlock()
	}
	if usage.Artwork, err = s.cacheFiles("artwork", false); err != nil {
		return usage, err
	}
	if usage.Lyrics, err = s.cacheFiles("lyrics", false); err != nil {
		return usage, err
	}
	_, usage.Downloads = s.downloadInventory()
	return usage, nil
}

func (s *Service) ClearLibraryCache(kind string) error {
	if kind == "artwork" {
		s.mu.Lock()
		defer s.mu.Unlock()
		for id := range s.covers {
			s.stopCoversLocked(id)
		}
		if _, err := s.store.DB().Exec("DELETE FROM cover_index; DELETE FROM catalog_cache WHERE image_hash IS NOT NULL"); err != nil {
			return err
		}
	}
	_, err := s.cacheFiles(kind, true)
	return err
}

// Only files produced by the cover and lyrics writers qualify. Do not follow
// links, accept paths from the UI or touch downloads and user-edited lyrics.
func (s *Service) cacheFiles(kind string, remove bool) (int64, error) {
	var dir, ext string
	switch kind {
	case "artwork":
		dir, ext = "Artwork", ".img"
	case "lyrics":
		dir, ext = "Lyrics", ".lrc"
	default:
		return 0, errors.New("invalid cache type")
	}
	root, err := os.OpenRoot(s.dir)
	if err != nil {
		return 0, err
	}
	defer root.Close()
	var size int64
	if entry, e := root.Lstat(dir); errors.Is(e, fs.ErrNotExist) || e == nil && !entry.IsDir() {
		return 0, nil
	} else if e != nil {
		return 0, e
	}
	err = fs.WalkDir(root.FS(), dir, func(path string, d fs.DirEntry, err error) error {
		if errors.Is(err, fs.ErrNotExist) {
			return nil
		}
		if err != nil {
			return err
		}
		if path == dir {
			return nil
		}
		depth := strings.Count(path, "/")
		if d.IsDir() {
			if kind != "artwork" || depth != 1 || !(d.Name() == "Artists" || d.Name() == "Albums" || storage.ValidBlob(d.Name())) {
				return fs.SkipDir
			}
			return nil
		}
		hash, ok := strings.CutSuffix(d.Name(), ext)
		if !ok || !storage.ValidBlob(hash) || !d.Type().IsRegular() || kind == "artwork" && depth != 2 {
			return nil
		}
		info, err := d.Info()
		if errors.Is(err, fs.ErrNotExist) {
			return nil
		}
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() {
			return nil
		}
		size += info.Size()
		if remove {
			if err = root.Remove(filepath.FromSlash(path)); !errors.Is(err, fs.ErrNotExist) {
				return err
			}
		}
		return nil
	})
	return size, err
}
