package app

import (
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/providers"
)

// SyncCloud 将 Mac 配置同步到用户私有 iCloud 数据库，保留本机文件路径与缓存。
func (s *Service) SyncCloud() (bool, error) {
	s.mu.Lock()
	if s.state.Settings["icloud"] != "true" {
		s.mu.Unlock()
		return false, errors.New("enable iCloud sync first")
	}
	snapshot := s.state
	snapshot.SignedOut = nil
	snapshot.RadioStations = nil
	snapshot.RadioFeeds = nil
	snapshot.Imports = nil
	snapshot.Cached = nil
	snapshot.QueueHistory = nil
	snapshot.Settings = map[string]string{}
	for key, value := range s.state.Settings {
		if !strings.HasPrefix(key, sessionLogin) && key != "stationRatings" && key != "libraryOffline" && key != "scrobble" && key != "lastNow" {
			snapshot.Settings[key] = value
		}
	}
	data, err := json.Marshal(snapshot)
	updatedAt := s.state.UpdatedAt
	s.mu.Unlock()
	if err != nil {
		return false, err
	}
	if updatedAt == 0 {
		updatedAt = time.Now().UnixMilli()
	}
	remote, remoteDate, err := syncNativeCloud(data, updatedAt)
	if err != nil {
		return false, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(remote) > 0 && remoteDate > s.state.UpdatedAt && s.state.UpdatedAt == updatedAt {
		var incoming State
		if err = json.Unmarshal(remote, &incoming); err != nil {
			return false, err
		}
		incoming.SignedOut = s.state.SignedOut
		incoming.RadioStations = s.state.RadioStations
		incoming.RadioFeeds = s.state.RadioFeeds
		incoming.Imports = s.state.Imports
		incoming.Cached = s.state.Cached
		incoming.QueueHistory = s.state.QueueHistory
		incoming.UpdatedAt = remoteDate
		if incoming.Settings == nil {
			incoming.Settings = map[string]string{}
		}
		preserveLoginSettings(incoming.Settings, s.state.Settings)
		incoming.Settings["libraryOffline"] = s.state.Settings["libraryOffline"]
		incoming.Settings["scrobble"] = s.state.Settings["scrobble"]
		incoming.Settings["lastNow"] = s.state.Settings["lastNow"]
		incoming.Settings["icloud"] = "true"
		incoming.Settings["stationRatings"] = s.state.Settings["stationRatings"]
		if incoming.Lyrics == nil {
			incoming.Lyrics = map[string]string{}
		}
		if incoming.Stats == nil {
			incoming.Stats = map[string]SongStats{}
		}
		for id := range s.covers {
			s.stopCoversLocked(id)
		}
		s.state = incoming
		s.clients = map[string]*providers.Client{}
		s.endTemporaryLoginsLocked()
		for _, list := range s.state.Playlists {
			for _, song := range list.Songs {
				s.songs[song.ID] = song
			}
		}
		for _, song := range s.state.History {
			s.songs[song.ID] = song
		}
	}
	s.state.Settings["lastCloudSync"] = time.Now().Format(time.RFC3339)
	return true, s.persistLocked()
}
