package app

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"slices"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
	"github.com/sgabenov/ds-audio/desktop/internal/providers"
)

type LibraryIndex struct {
	Server  []Song `json:"server"`
	Imports []Song `json:"imports"`
}

// Read all roots before publishing any changes. A disconnected drive or a
// failed server scan must leave both the live index and restore point intact.
func (s *Service) RecoverLibrary(id string, restore bool) (LibraryIndex, error) {
	s.mu.Lock()
	idx := &s.localIndex
	if idx.closed || idx.Running || idx.unreadable || !restore && s.offlineLocked() {
		s.mu.Unlock()
		return LibraryIndex{}, errors.New("library unavailable or indexing in progress")
	}
	idx.stop()
	ctx, cancel := s.refresh.Start()
	idx.Running = true
	idx.cancel = cancel
	cfg := idx.folderConfig
	cfg.Folders = slices.Clone(cfg.Folders)
	original := slices.Clone(s.state.Imports)
	imports := slices.Clone(original)
	s.mu.Unlock()
	defer func() {
		cancel()
		s.mu.Lock()
		idx.Running = false
		s.scheduleScanLocked(false)
		s.mu.Unlock()
	}()

	var client *providers.Client
	var server []Song
	var err error
	if !restore {
		if id != "local" {
			client, err = s.client(id)
			if err != nil {
				return LibraryIndex{}, err
			}
			server, err = client.LoadSongsOrdered(ctx, false)
			if err != nil {
				return LibraryIndex{}, err
			}
		}
		if imports, err = rescanImports(ctx, &cfg, imports); err != nil {
			return LibraryIndex{}, err
		}
	} else {
		// Restored metadata is older than the file stamp cache.
		cfg.Stamps = nil
	}
	unlock := s.lockLogin(id)
	defer unlock()
	s.mu.Lock()
	defer s.mu.Unlock()
	if idx.closed || ctx.Err() != nil || client != nil && (s.clients[id] != client || s.offlineLocked()) {
		return LibraryIndex{}, errors.New("library changed during scan")
	}
	if restore && id != "local" && !slices.ContainsFunc(s.state.Profiles, func(p Profile) bool { return p.ID == id }) {
		return LibraryIndex{}, errors.New("unknown profile")
	}
	if !slices.EqualFunc(original, s.state.Imports, func(a, b Song) bool { return a.ID == b.ID && a.Path == b.Path }) {
		return LibraryIndex{}, errors.New("imports changed during scan")
	}
	server, imports, err = s.store.ReplaceIndex(ctx, id, server, imports, restore)
	if err != nil {
		return LibraryIndex{}, err
	}
	s.state.Imports = imports
	for _, list := range [][]Song{imports, server} {
		for _, song := range list {
			s.songs[song.ID] = song
		}
	}
	if client != nil {
		s.syncCoversLocked(client, server)
	}
	if err = s.saveFoldersLocked(cfg); err != nil {
		idx.Failed = true
		idx.Stamps = nil
	}
	idx.Running = true // released together with the scan timer in the deferred cleanup
	if server == nil {
		server = []Song{}
	}
	return LibraryIndex{Server: server, Imports: slices.Clone(imports)}, nil
}

func rescanImports(ctx context.Context, cfg *folderConfig, imports []Song) ([]Song, error) {
	old := cfg.Stamps
	cfg.Stamps = nil
	updates := scanFolders(ctx, cfg)
	for _, f := range cfg.Folders {
		if f.Status != "ok" {
			return nil, errors.New("cannot scan all music folders")
		}
	}
	kept := imports[:0]
	for _, song := range imports {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if _, ok := cfg.Stamps[song.ID]; !ok {
			if _, tracked := old[song.ID]; tracked && len(cfg.Folders) > 0 && insideFolder(song.Path, cfg) {
				continue
			}
			// Standalone imports may live on a disconnected disk. Keep their entry.
			if info, err := os.Stat(song.Path); err == nil && info.Mode().IsRegular() {
				if fresh, err := library.LocalSong(song.Path); err == nil {
					fresh.FileSize = info.Size()
					updates = append(updates, fresh)
				}
			}
		}
		kept = append(kept, song)
	}
	result, _ := mergeImports(kept, updates)
	return result, nil
}

func insideFolder(path string, cfg *folderConfig) bool {
	for _, f := range cfg.Folders {
		if rel, err := filepath.Rel(f.Path, path); err == nil && filepath.IsLocal(rel) && (cfg.Recursive || filepath.Dir(rel) == ".") {
			return true
		}
	}
	return false
}
