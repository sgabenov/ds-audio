package app

import (
	"errors"
	"net/url"
	"strings"
	"time"
)

func (s *Service) RadioStream(id string) (string, error) {
	started := time.Now()
	s.mu.Lock()
	if s.offlineLocked() {
		s.mu.Unlock()
		return "", errors.New("offline mode")
	}
	song, ok := s.songs[id]
	s.mu.Unlock()
	if !ok || song.ProfileID != "radio" || !radioURL(song.Path) {
		return "", errors.New("Invalid radio station")
	}

	u, _ := url.Parse(song.Path)
	addresses := []string{song.Path}
	pathName := strings.ToLower(u.Path)
	if strings.HasSuffix(pathName, ".pls") || strings.HasSuffix(pathName, ".m3u") {
		entries, err := fetchStationList(song.Path)
		if err != nil {
			return "", err
		}
		addresses = nil
		for _, entry := range entries {
			addresses = append(addresses, entry.Path)
		}
	}
	return s.radio.Start(addresses, started, newID())
}

// A late release from the previous track must not interrupt a new stream.
func (s *Service) ReleaseRadio(address string) {
	if address != "" {
		s.radio.Stop(address)
	}
}

func (s *Service) RadioMetadata(address string) map[string]string {
	return s.radio.Metadata(address)
}
