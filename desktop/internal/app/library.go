package app

import (
	"context"
	"errors"
	"net/url"
	"sort"
	"strconv"

	"github.com/synoapps/ds-audio/desktop/internal/providers/jsonvalue"
)

// RecentSongs 使用服务端添加顺序，本地只使用真实导入时间，不推测旧条目的日期。
func (s *Service) RecentSongs(profileID string) ([]Song, error) {
	if profileID == "local" {
		s.mu.Lock()
		defer s.mu.Unlock()
		result := []Song{}
		for _, song := range s.state.Imports {
			if song.AddedAt > 0 {
				result = append(result, song)
			}
		}
		sort.SliceStable(result, func(i, j int) bool { return result[i].AddedAt > result[j].AddedAt })
		return result, nil
	}
	c, err := s.client(profileID)
	if err != nil {
		return nil, err
	}
	songs, err := c.LoadSongsOrdered(context.Background(), true)
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, song := range songs {
		s.songs[song.ID] = song
	}
	return songs, nil
}

// Audio Station accepts one song per request. Stop on failure and report
// the acknowledged prefix so a partial edit is never shown as a full success.
func (s *Service) SetStationRatings(ids []string, rating int) (int, error) {
	if len(ids) == 0 || rating < 0 || rating > 5 {
		return 0, errors.New("invalid selection or rating")
	}
	completed := 0
	for _, id := range ids {
		if err := s.setStationRating(id, rating); err != nil {
			if completed == 0 {
				return 0, err
			}
			break
		}
		completed++
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return completed, s.rateSongsLocked(ids[:completed], rating, "station")
}

// Use the registered track so the web view cannot supply an arbitrary NAS path.
func (s *Service) setStationRating(id string, rating int) error {
	s.mu.Lock()
	song, ok := s.songs[id]
	enabled := s.state.Settings["stationRatings"] != "false"
	s.mu.Unlock()
	if !enabled || !ok || rating < 0 || rating > 5 || song.Path == "" || id != song.ProfileID+":"+song.Path {
		return errors.New("Audio Station rating unavailable")
	}
	c, err := s.client(song.ProfileID)
	if err != nil {
		return err
	}
	if c.Profile().Provider != "synologyAudioStation" {
		return errors.New("unsupported rating source")
	}
	q := url.Values{"api": {"SYNO.AudioStation.Song"}, "version": {"3"}, "method": {"setrating"}, "id": {song.Path}, "rating": {strconv.Itoa(rating)}, "_sid": {c.SessionToken()}}
	result, err := c.JSONRequest("GET", "/webapi/AudioStation/song.cgi", q, nil)
	if err != nil {
		return err
	}
	if !jsonvalue.Bool(result["success"]) {
		return errors.New("Audio Station could not save the rating")
	}
	return nil
}
