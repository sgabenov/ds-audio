package app

import (
	"errors"
	"strings"
	"time"
)

// validateSmartPlaylist 拒绝无效规则，旧版普通歌单保持兼容。
func validateSmartPlaylist(smart *SmartPlaylist) error {
	if smart == nil {
		return nil
	}
	if smart.SourceID == "" || (smart.Match != "all" && smart.Match != "any") || len(smart.Rules) > 20 || smart.Limit < 0 || smart.Limit > 10000 {
		return errors.New("invalid smart playlist")
	}
	fields := map[string]bool{
		"any": true, "albumArtist": true, "composer": true, "trackNumber": true, "discNumber": true, "comment": true, "bpm": true,
		"title": true, "artist": true, "album": true, "genre": true, "year": true, "duration": true, "rating": true, "playCount": true, "lastPlayed": true, "favorite": true, "downloaded": true, "codec": true}
	operators := map[string]bool{
		"between": true, "atLeast": true, "atMost": true, "startsWith": true, "endsWith": true,
		"contains": true, "notContains": true, "equals": true, "notEquals": true, "greater": true, "less": true, "withinDays": true, "olderDays": true}
	for _, rule := range smart.Rules {
		if !fields[rule.Field] || !operators[rule.Operator] || len(rule.Value) > 500 || len(rule.Upper) > 500 {
			return errors.New("invalid smart playlist rule")
		}
	}
	return nil
}

// SaveSmartPlaylist 在一次本机保存中创建或更新规则，避免产生空白中间歌单。
func (s *Service) SaveSmartPlaylist(playlist Playlist) (Playlist, error) {
	if err := validatePlaylistArtwork(playlist.Artwork); err != nil {
		return Playlist{}, err
	}
	if err := validateSmartPlaylist(playlist.Smart); err != nil {
		return Playlist{}, err
	}
	playlist.Name = strings.TrimSpace(playlist.Name)
	if playlist.Name == "" || playlist.Smart == nil {
		return Playlist{}, errors.New("name and rules are required")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	// "all-music" evaluates against the current desktop library, including local imports.
	validSource := playlist.Smart.SourceID == "local" || playlist.Smart.SourceID == "all-music"
	for _, profile := range s.state.Profiles {
		validSource = validSource || profile.ID == playlist.Smart.SourceID
	}
	if !validSource {
		return Playlist{}, errors.New("music source not found")
	}
	playlist.Songs = []Song{}
	if playlist.ID == "" {
		playlist.ID = newID()
		s.state.Playlists = append(s.state.Playlists, playlist)
	} else {
		found := false
		for index, existing := range s.state.Playlists {
			if existing.ID == playlist.ID {
				s.state.Playlists[index] = playlist
				found = true
				break
			}
		}
		if !found {
			return Playlist{}, errors.New("playlist not found")
		}
	}
	return playlist, s.saveLocked()
}

// RateSong 保存零到五星评分，零表示取消评分。
func (s *Service) RateSong(id string, rating int) (SongStats, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.rateSongsLocked([]string{id}, rating, "local"); err != nil {
		return SongStats{}, err
	}
	return s.state.Stats[id], nil
}

// RateSongs updates the selection in one write, preserving play counts and history.
func (s *Service) RateSongs(ids []string, rating int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.rateSongsLocked(ids, rating, "local")
}

func (s *Service) rateSongsLocked(ids []string, rating int, origin string) error {
	if rating < 0 || rating > 5 || len(ids) == 0 {
		return errors.New("select songs and a rating between zero and five")
	}
	previous, updated := s.state.Stats, s.state.UpdatedAt
	stats := make(map[string]SongStats, len(previous))
	for id, entry := range previous {
		stats[id] = entry
	}
	for _, id := range ids {
		if id == "" {
			return errors.New("missing song ID")
		}
		entry := stats[id]
		entry.Rating = rating
		entry.RatingOrigin = origin
		stats[id] = entry
	}
	s.state.Stats = stats
	if err := s.saveLocked(); err != nil {
		s.state.Stats, s.state.UpdatedAt = previous, updated
		return err
	}
	return nil
}

// RecordCompletedPlay 仅由达到有效聆听时长的播放器调用，不把拖动进度计为播放。
func (s *Service) RecordCompletedPlay(id string) (SongStats, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.songs[id]; !ok {
		return SongStats{}, errors.New("song not found")
	}
	if s.state.Stats == nil {
		s.state.Stats = map[string]SongStats{}
	}
	stats := s.state.Stats[id]
	stats.PlayCount++
	stats.LastPlayed = time.Now().UnixMilli()
	s.state.Stats[id] = stats
	return stats, s.saveLocked()
}

// ClearListeningHistory 清理本机最近播放列表，保留评分、次数与原始音频。
func (s *Service) ClearListeningHistory() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.state.History = []Song{}
	s.state.QueueHistory = []QueueSnapshot{}
	return s.saveLocked()
}
