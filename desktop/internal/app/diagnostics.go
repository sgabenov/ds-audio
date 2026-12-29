package app

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/egoist/mygo"
	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

type SourceFormat struct {
	Channels   int `json:"channels"`
	BitDepth   int `json:"bitDepth"`
	SampleRate int `json:"sampleRate"`
	Bitrate    int `json:"bitrate"`
}

// Only inspect an imported file or a completed local download, never a path from the UI.
func (s *Service) SourceAudioFormat(id string) SourceFormat {
	s.mu.Lock()
	song, ok := s.songs[id]
	if !ok || song.ProfileID == "local" {
		ok = false
		for _, item := range s.state.Imports {
			if item.ID == id {
				song = item
				ok = true
				break
			}
		}
	}
	s.mu.Unlock()
	if !ok {
		return SourceFormat{}
	}
	path := song.Path
	if song.ProfileID != "local" {
		path = s.downloadPath(song)
	}
	file, err := os.Open(path)
	if err != nil {
		return SourceFormat{}
	}
	defer file.Close()
	var metadata Song
	channels, bits := library.ReadLocalAudioInfo(file, &metadata)
	if channels == 0 && (strings.EqualFold(song.Codec, "mp3") || strings.EqualFold(filepath.Ext(path), ".mp3")) {
		channels = library.MP3Format(file, &metadata)
	}
	return SourceFormat{channels, bits, metadata.SampleRate, metadata.Bitrate}
}

// DownloadCacheBytes measures completed files only, on explicit preview.
func (s *Service) DownloadCacheBytes() (int64, error) {
	entries, err := os.ReadDir(filepath.Join(s.dir, "Downloads"))
	if os.IsNotExist(err) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	var size int64
	for _, entry := range entries {
		if info, err := entry.Info(); err == nil && info.Mode().IsRegular() && len(entry.Name()) >= 64 {
			size += info.Size()
		}
	}
	return size, nil
}

func (s *Service) Architecture() string { return runtime.GOARCH }

// ExportDiagnostics writes the same JSON the user has just reviewed.
func (s *Service) ExportDiagnostics(report string) (bool, error) {
	if len(report) > 16384 || !json.Valid([]byte(report)) {
		return false, errors.New("invalid report")
	}
	s.mu.Lock()
	language := s.state.Settings["language"]
	s.mu.Unlock()
	path, err := mygo.Dialog.Save(mygo.SaveDialogOptions{Title: nativeLanguage(language).text("Export report"), DefaultPath: "DSAudio-Diagnostics.json", Filters: []mygo.FileFilter{{Name: "JSON", Extensions: []string{"json"}}}})
	if err != nil || path == "" {
		return false, err
	}
	return true, os.WriteFile(path, []byte(report), 0600)
}

// OpenSoundSettings lets the user choose a system device when WebKit hides outputs.
func (s *Service) OpenSoundSettings() error { return openSoundSettings() }
