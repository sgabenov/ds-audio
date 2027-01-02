package app

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/egoist/mygo"
	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

var musicFoldersChanged = mygo.NewEvent[bool]("musicFoldersChanged")

type MusicFolder struct {
	Path    string `json:"path"`
	Status  string `json:"status"`
	Tracks  int    `json:"tracks"`
	Checked int64  `json:"checked"`
}

type MusicFolders struct {
	Folders   []MusicFolder `json:"folders"`
	Interval  int           `json:"interval"`
	Recursive bool          `json:"recursive"`
	Running   bool          `json:"running,omitempty"`
	Failed    bool          `json:"failed,omitempty"`
}

type fileStamp struct{ Size, Modified int64 }

type folderConfig struct {
	MusicFolders
	LastSync int64                `json:"lastSync,omitempty"`
	Stamps   map[string]fileStamp `json:"stamps"`
}

type localIndexer struct {
	folderConfig
	timer              *time.Timer
	cancel             context.CancelFunc
	closed, unreadable bool
	notify             func(bool)
}

// Never sync machine-specific permissions, folder names or scan state.
func (s *Service) folderFile() string { return filepath.Join(s.dir, "music-folders.json") }

func (s *Service) loadMusicFolders() {
	idx := &s.localIndex
	idx.Folders = []MusicFolder{}
	idx.Interval = 15
	idx.Recursive = true
	data, err := os.ReadFile(s.folderFile())
	if os.IsNotExist(err) {
		return
	}
	var cfg folderConfig
	if err != nil || json.Unmarshal(data, &cfg) != nil || !validInterval(cfg.Interval) {
		idx.unreadable = true
		return
	}
	idx.folderConfig = cfg
	idx.Running = false
}

func validInterval(minutes int) bool {
	return minutes == 0 || minutes == -1 || minutes == 15 || minutes == 60
}

func (s *Service) saveFoldersLocked(cfg folderConfig) error {
	if s.localIndex.unreadable {
		return errors.New("cannot read music folder settings")
	}
	cfg.Running = false
	cfg.Failed = false
	data, err := json.Marshal(cfg)
	if err != nil {
		return err
	}
	if err = storage.WriteAtomicFile(s.folderFile(), data); err != nil {
		return err
	}
	s.localIndex.folderConfig = cfg
	return nil
}

func (s *Service) MusicFolderSettings() MusicFolders {
	s.mu.Lock()
	defer s.mu.Unlock()
	result := s.localIndex.MusicFolders
	result.Folders = slices.Clone(result.Folders)
	result.Failed = result.Failed || s.localIndex.unreadable
	return result
}

// The native picker is the sole source of new roots, including renewed grants.
func (s *Service) ChooseMusicFolders(index bool) (bool, error) {
	s.mu.Lock()
	language := s.state.Settings["language"]
	s.mu.Unlock()
	title := "Add folder"
	if !index {
		title = "Grant access"
	}
	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{Title: nativeLanguage(language).text(title), Directory: true, Multiple: true})
	if err != nil || len(paths) == 0 {
		return false, err
	}
	if err = rememberLocalAccess(paths); err != nil {
		return false, err
	}
	if !index {
		return true, nil
	}
	return true, s.addMusicFolders(paths)
}

func (s *Service) addMusicFolders(paths []string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	cfg := s.localIndex.folderConfig
	cfg.Folders = slices.Clone(cfg.Folders)
	for _, path := range paths {
		path = filepath.Clean(path)
		if !slices.ContainsFunc(cfg.Folders, func(f MusicFolder) bool { return f.Path == path }) {
			cfg.Folders = append(cfg.Folders, MusicFolder{Path: path})
		}
	}
	return s.configureFoldersLocked(cfg, true)
}

func (s *Service) RemoveMusicFolder(path string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	cfg := s.localIndex.folderConfig
	cfg.Folders = slices.DeleteFunc(slices.Clone(cfg.Folders), func(f MusicFolder) bool { return f.Path == path })
	if len(cfg.Folders) == 0 {
		cfg.Stamps = nil
	}
	return s.configureFoldersLocked(cfg, false)
}

func (s *Service) SetMusicIndexing(minutes int, recursive bool) error {
	if !validInterval(minutes) {
		return errors.New("invalid indexing interval")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	cfg := s.localIndex.folderConfig
	cfg.Interval = minutes
	cfg.Recursive = recursive
	return s.configureFoldersLocked(cfg, recursive != s.localIndex.Recursive || minutes > 0 && minutes != s.localIndex.Interval)
}

func (s *Service) configureFoldersLocked(cfg folderConfig, scan bool) error {
	idx := &s.localIndex
	if idx.closed || idx.Running {
		return errors.New("indexing in progress")
	}
	if err := s.saveFoldersLocked(cfg); err != nil {
		return err
	}
	s.scheduleScanLocked(scan)
	return nil
}

func (idx *localIndexer) stop() {
	if idx.timer != nil {
		idx.timer.Stop()
		idx.timer = nil
	}
	if idx.cancel != nil {
		idx.cancel()
		idx.cancel = nil
	}
}

func (s *Service) StartMusicIndexing() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.localIndex.notify != nil {
		return
	}
	s.localIndex.notify = func(changed bool) { musicFoldersChanged.Broadcast(changed) }
	s.scheduleScanLocked(s.localIndex.Interval != 0)
	// Unchanged files are skipped by the folder scan. Include manual imports too.
	missing := make(map[string]string)
	for _, song := range s.state.Imports {
		if song.ProfileID == "local" && song.Duration <= 0 && strings.EqualFold(filepath.Ext(song.Path), ".mp3") {
			missing[song.ID] = song.Path
		}
	}
	if len(missing) > 0 {
		go s.fillMP3Durations(missing, s.localIndex.notify)
	}
}

// Read files without holding the service lock. A concurrent scan, removal or
// playback may have changed the library by the time the results are applied.
func (s *Service) fillMP3Durations(paths map[string]string, notify func(bool)) {
	durations := make(map[string]float64)
	for id, path := range paths {
		s.mu.Lock()
		closed := s.localIndex.closed
		s.mu.Unlock()
		if closed {
			return
		}
		file, err := os.Open(path)
		if err != nil {
			continue
		}
		seconds := library.MP3Duration(file)
		file.Close()
		if seconds > 0 {
			durations[id] = seconds
		}
	}
	s.mu.Lock()
	if s.localIndex.closed {
		s.mu.Unlock()
		return
	}
	changed := false
	for i := range s.state.Imports {
		song := &s.state.Imports[i]
		if seconds := durations[song.ID]; seconds > 0 && song.Duration <= 0 && song.Path == paths[song.ID] {
			song.Duration = seconds
			s.songs[song.ID] = *song
			changed = true
		}
	}
	if changed && s.saveLocked() != nil {
		s.localIndex.Failed = true
	}
	s.mu.Unlock()
	if changed && notify != nil {
		notify(true)
	}
}

func (s *Service) ScanMusicFolders() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.scheduleScanLocked(true)
}

func (s *Service) StopMusicScan() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.localIndex.Running {
		s.localIndex.stop()
	}
}

// 0 = manual, -1 = on launch, positive intervals repeat after completion.
func (s *Service) scheduleScanLocked(now bool) {
	idx := &s.localIndex
	if idx.closed || idx.Running {
		return
	}
	idx.stop()
	if len(idx.Folders) == 0 || idx.unreadable {
		return
	}
	if !now {
		if idx.Interval > 0 {
			var timer *time.Timer
			timer = time.AfterFunc(time.Duration(idx.Interval)*time.Minute, func() {
				s.mu.Lock()
				defer s.mu.Unlock()
				if idx.timer == timer {
					s.scheduleScanLocked(true)
				}
			})
			idx.timer = timer
		}
		return
	}
	ctx, cancel := context.WithCancel(context.Background())
	idx.cancel = cancel
	idx.Running = true
	cfg := idx.folderConfig
	cfg.Folders = slices.Clone(cfg.Folders)
	go s.scanMusicFolders(ctx, cfg, idx.notify)
}

func (s *Service) scanMusicFolders(ctx context.Context, cfg folderConfig, notify func(bool)) {
	if notify != nil {
		notify(false)
	}
	updates := scanFolders(ctx, &cfg)
	// Merge only after a completed scan. Offline drives must never erase imports.
	s.mu.Lock()
	idx := &s.localIndex
	if idx.closed {
		s.mu.Unlock()
		return
	}
	changed := false
	if ctx.Err() == nil {
		_, err := s.mergeLocalLocked(updates)
		if err == nil {
			changed = len(updates) > 0
			err = s.saveFoldersLocked(cfg)
		}
		idx.Failed = err != nil
	}
	idx.Running = false
	s.scheduleScanLocked(false)
	s.mu.Unlock()
	if notify != nil {
		notify(changed)
	}
}

func scanFolders(ctx context.Context, cfg *folderConfig) []Song {
	previous := cfg.Stamps
	cfg.Stamps = make(map[string]fileStamp)
	var updates []Song
	for i := range cfg.Folders {
		folder := &cfg.Folders[i]
		folder.Status = "ok"
		folder.Tracks = 0
		err := filepath.WalkDir(folder.Path, func(path string, d fs.DirEntry, walkErr error) error {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			if walkErr != nil {
				if path == folder.Path {
					return walkErr
				}
				folder.Status = "partial"
				return nil
			}
			if path == folder.Path {
				if !d.IsDir() {
					return errors.New("not a folder")
				}
				return nil
			}
			hidden := strings.HasPrefix(d.Name(), ".") || d.Name() == "@eaDir"
			if d.IsDir() {
				if !cfg.Recursive || hidden {
					return filepath.SkipDir
				}
				return nil
			}
			if hidden || !d.Type().IsRegular() || !library.AudioFile(path) {
				return nil
			}
			info, err := d.Info()
			if err != nil {
				folder.Status = "partial"
				return nil
			}
			id := library.FileID("local", path)
			stamp := fileStamp{info.Size(), info.ModTime().UnixNano()}
			if _, seen := cfg.Stamps[id]; !seen && previous[id] != stamp {
				song, err := library.LocalSong(path)
				if err != nil {
					folder.Status = "partial"
					return nil
				}
				song.FileSize = info.Size()
				updates = append(updates, song)
			}
			cfg.Stamps[id] = stamp
			folder.Tracks++
			return nil
		})
		if ctx.Err() != nil {
			break
		}
		if err != nil {
			folder.Status = "unavailable"
			if errors.Is(err, fs.ErrPermission) {
				folder.Status = "denied"
			}
		}
		folder.Checked = time.Now().UnixMilli()
	}
	if ctx.Err() == nil && !slices.ContainsFunc(cfg.Folders, func(f MusicFolder) bool { return f.Status != "ok" }) {
		cfg.LastSync = time.Now().UnixMilli()
	}
	return updates
}
