package app

import (
	"errors"
	"net/url"
	"strings"
	"time"

	"github.com/egoist/mygo"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/metadata"
)

// publicJSON 拉取无凭证的公开 API，使用超时及响应大小限制。
func publicJSON(address string, target any) error {
	return metadata.FetchJSON(address, target, 20*time.Second)
}

type PodcastPage struct {
	Show     Podcast `json:"show"`
	Episodes []Song  `json:"episodes"`
	Next     string  `json:"next,omitempty"`
}

// PodcastEpisodes uses the same RSS response for the overview and episode list.
func (s *Service) PodcastEpisodes(show Podcast) (PodcastPage, error) {
	page, err := readPodcast(show)
	if err != nil {
		return PodcastPage{}, err
	}
	s.mu.Lock()
	for _, song := range page.Episodes {
		s.songs[song.ID] = song
	}
	s.mu.Unlock()
	return page, nil
}

// Subscribe 保存或移除播客订阅。
func (s *Service) Subscribe(show Podcast, enabled bool) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	result := []Podcast{}
	for _, p := range s.state.Podcasts {
		if p.ID != show.ID && p.FeedURL != show.FeedURL {
			result = append(result, p)
		}
	}
	if enabled {
		result = append(result, show)
	}
	previous := s.state.Podcasts
	s.state.Podcasts = result
	if err := s.saveLocked(); err != nil {
		s.state.Podcasts = previous
		return err
	}
	return nil
}

// OpenLink 仅允许打开公开网页和音乐搜索地址。
func (s *Service) OpenLink(address string) error {
	u, err := url.Parse(address)
	if err != nil || u.Hostname() == "" || (u.Scheme != "https" && u.Scheme != "http") {
		return errors.New("invalid website address")
	}
	return mygo.Shell.OpenExternal(u.String())
}

// SaveRadioStation registers a public stream without contacting it until Play.
func (s *Service) SaveRadioStation(name, address, replaceID string) (Song, error) {
	return s.SaveRadioEntry(name, address, replaceID, "", false)
}

// SaveRadioEntry keeps favorite-only streams independent from the manual list.
func (s *Service) SaveRadioEntry(name, address, replaceID, description string, favorite bool) (Song, error) {
	name = strings.TrimSpace(name)
	address = strings.TrimSpace(address)
	u, err := url.Parse(address)
	if name == "" || err != nil || u.Hostname() == "" || u.User != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return Song{}, errors.New("Enter a name and a valid HTTP or HTTPS stream URL")
	}
	song := Song{ID: library.FileID("radio", address), ProfileID: "radio", Title: name, Path: address, Album: "Radio", Artist: strings.TrimSpace(description)}
	s.mu.Lock()
	defer s.mu.Unlock()
	if favorite {
		for _, id := range s.state.Favorites {
			if id == song.ID {
				return Song{}, errors.New("Station already exists")
			}
		}
		if existing, ok := s.songs[song.ID]; ok {
			song = existing
		}
		ids, snapshots := s.state.Favorites, s.state.FavoriteSongs
		s.state.Favorites = append(ids, song.ID)
		s.state.FavoriteSongs = append(snapshots, song)
		if err := s.saveLocked(); err != nil {
			s.state.Favorites, s.state.FavoriteSongs = ids, snapshots
			return Song{}, err
		}
		s.songs[song.ID] = song
		return song, nil
	}
	previous := s.state.RadioStations
	next := append([]Song(nil), previous...)
	index := -1
	for i, existing := range previous {
		if existing.ID == replaceID {
			index = i
		} else if existing.ID == song.ID {
			return Song{}, errors.New("Station already exists")
		}
	}
	if replaceID == "" {
		next = append(next, song)
	} else if index >= 0 {
		next[index] = song
	} else {
		return Song{}, errors.New("Station not found")
	}
	s.state.RadioStations = next
	if err := s.saveLocked(); err != nil {
		s.state.RadioStations = previous
		return Song{}, err
	}
	s.songs[song.ID] = song
	return song, nil
}

// Removing a shortcut leaves existing playlists and playback alone.
func (s *Service) RemoveRadioStation(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	previous := s.state.RadioStations
	for i, song := range previous {
		if song.ID != id {
			continue
		}
		s.state.RadioStations = append(previous[:i:i], previous[i+1:]...)
		if err := s.saveLocked(); err != nil {
			s.state.RadioStations = previous
			return err
		}
		return nil
	}
	return errors.New("Station not found")
}
