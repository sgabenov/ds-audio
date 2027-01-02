package app

import (
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"strings"
	"unicode"

	"github.com/egoist/mygo"
	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

// These paths are local capabilities. Never accept them via SaveSettings or cloud sync.
type downloadConfig struct {
	Folder     string                  `json:"folder,omitempty"`
	Files      map[string]downloadFile `json:"files,omitempty"`
	unreadable bool
}

type downloadFile struct {
	Path     string `json:"path"`
	Size     int64  `json:"size"`
	Modified int64  `json:"modified"`
}

type DownloadFolder struct {
	Path   string `json:"path"`
	Custom bool   `json:"custom"`
}

func (s *Service) downloadConfigFile() string { return filepath.Join(s.dir, "download-folders.json") }

func (s *Service) loadDownloadConfig() {
	data, err := os.ReadFile(s.downloadConfigFile())
	if os.IsNotExist(err) {
		return
	}
	var cfg downloadConfig
	if err != nil || json.Unmarshal(data, &cfg) != nil {
		s.downloads.unreadable = true
		return
	}
	s.downloads = cfg
}

func (s *Service) saveDownloadsLocked(cfg downloadConfig) error {
	if cfg.unreadable {
		return errors.New("cannot read download locations")
	}
	data, err := json.Marshal(cfg)
	if err != nil {
		return err
	}
	if err = storage.WriteAtomicFile(s.downloadConfigFile(), data); err != nil {
		return err
	}
	s.downloads = cfg
	return nil
}

func (s *Service) DownloadFolderSettings() (DownloadFolder, error) {
	s.mu.Lock()
	cfg := s.downloads
	s.mu.Unlock()
	if cfg.unreadable {
		return DownloadFolder{}, errors.New("cannot read download locations")
	}
	return downloadLocation(cfg.Folder)
}

func downloadLocation(folder string) (DownloadFolder, error) {
	if folder != "" {
		return DownloadFolder{Path: folder, Custom: true}, nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return DownloadFolder{}, err
	}
	return DownloadFolder{Path: filepath.Join(home, "Music", "DS Station")}, nil
}

func (s *Service) ChooseDownloadFolder(reset bool) (*DownloadFolder, error) {
	folder := ""
	if !reset {
		current, err := s.DownloadFolderSettings()
		if err != nil {
			return nil, err
		}
		s.mu.Lock()
		language := s.state.Settings["language"]
		s.mu.Unlock()
		paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{Title: nativeLanguage(language).text("Download folder"), Directory: true, DefaultPath: current.Path})
		if err != nil || len(paths) == 0 {
			return nil, err
		}
		folder = filepath.Clean(paths[0])
		if !filepath.IsAbs(folder) {
			return nil, errors.New("invalid download folder")
		}
		if err = rememberLocalAccess(paths); err != nil {
			return nil, err
		}
		probe, err := os.CreateTemp(folder, ".ds-audio-*")
		if err != nil {
			return nil, err
		}
		if err = errors.Join(probe.Close(), os.Remove(probe.Name())); err != nil {
			return nil, err
		}
	}
	choice, err := downloadLocation(folder)
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	s.pendingDir = &choice
	s.mu.Unlock()
	return &choice, nil
}

// Only commit a directory approved by the native picker, never a path from web content.
func (s *Service) SaveDownloadFolder() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	cfg := s.downloads
	if s.pendingDir == nil {
		return errors.New("no download folder selected")
	}
	cfg.Folder = ""
	if s.pendingDir.Custom {
		cfg.Folder = s.pendingDir.Path
	}
	if err := s.saveDownloadsLocked(cfg); err != nil {
		return err
	}
	s.pendingDir = nil
	return nil
}

func (s *Service) prepareDownloadFolder() (string, error) {
	folder, err := s.DownloadFolderSettings()
	if err != nil {
		return "", err
	}
	// A missing custom location may be an unmounted external drive.
	if !folder.Custom {
		err = os.MkdirAll(folder.Path, 0700)
	} else if info, e := os.Stat(folder.Path); e != nil || !info.IsDir() {
		return "", errors.New("download folder unavailable")
	}
	return folder.Path, err
}

func (s *Service) OpenDownloadFolder() error {
	folder, err := s.prepareDownloadFolder()
	if err != nil {
		return err
	}
	return mygo.Shell.OpenPath(folder)
}

func (s *Service) RevealDownload(id string) error {
	s.mu.Lock()
	song, ok := s.songs[id]
	s.mu.Unlock()
	if !ok {
		return errors.New("download not found")
	}
	path := s.downloadPath(song)
	if path == "" {
		return errors.New("download not found")
	}
	if _, err := os.Stat(path); err != nil {
		return err
	}
	mygo.Shell.ShowItemInFolder(path)
	return nil
}

// Old downloads and cover sidecars stay in the private cache. Never infer
// ownership of a file in a user folder from its name alone.
func (s *Service) downloadPath(song Song) string {
	s.mu.Lock()
	file, ok := s.downloads.Files[song.ID]
	s.mu.Unlock()
	if !ok {
		return s.cachePath(song)
	}
	info, err := os.Lstat(file.Path)
	if err != nil || !info.Mode().IsRegular() || info.Size() != file.Size || info.ModTime().UnixNano() != file.Modified {
		return ""
	}
	return file.Path
}

func downloadName(song Song) (string, string) {
	name := strings.TrimSpace(song.Title)
	if artist := strings.TrimSpace(song.Artist); artist != "" && name != "" {
		name = artist + " — " + name
	}
	name = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || strings.ContainsRune(`<>:"/\|?*`, r) {
			return '_'
		}
		return r
	}, name)
	if len(name) > 180 {
		for i := range name {
			if i >= 180 {
				name = name[:i]
				break
			}
		}
	}
	name = strings.Trim(name, " .")
	if name == "" || !filepath.IsLocal(name) {
		name = "Track"
	}
	for _, candidate := range []string{song.Path, song.LibraryPath, "file." + song.Codec} {
		ext := strings.ToLower(filepath.Ext(strings.SplitN(candidate, "?", 2)[0]))
		if library.AudioFile("file" + ext) {
			return name, ext
		}
	}
	return name, ".audio"
}

// Reserve an unused name before publishing the complete file. The temporary
// file lives on the same volume, including when the destination is removable.
func (s *Service) finishDownload(song Song, temp string) error {
	name, ext := downloadName(song)
	for n := 1; ; n++ {
		suffix := ""
		if n > 1 {
			suffix = fmt.Sprintf(" (%d)", n)
		}
		path := filepath.Join(filepath.Dir(temp), name+suffix+ext)
		slot, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if os.IsExist(err) {
			continue
		}
		if err != nil {
			return err
		}
		if err = slot.Close(); err == nil {
			err = os.Rename(temp, path)
		}
		if err != nil {
			os.Remove(path)
			return err
		}
		info, err := os.Stat(path)
		if err != nil {
			return err
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		cfg := s.downloads
		cfg.Files = maps.Clone(cfg.Files)
		if cfg.Files == nil {
			cfg.Files = make(map[string]downloadFile)
		}
		cfg.Files[song.ID] = downloadFile{path, info.Size(), info.ModTime().UnixNano()}
		if err = s.saveDownloadsLocked(cfg); err != nil {
			os.Remove(path)
			return err
		}
		return nil
	}
}
