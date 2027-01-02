package app

import (
	"context"
	"errors"
	"net"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/library"
)

func (s *Service) RefreshLibrary(profileID string, reuseRecent bool) ([]Song, error) {
	ctx, cancel := s.refresh.Start()
	defer cancel()
	songs, err := s.syncLibrary(ctx, profileID, reuseRecent)
	// Only a failed network connection can be retried without an existing session.
	// Never repeat rejected credentials or OTP challenges in the background.
	var op *net.OpError
	if errors.As(err, &op) && op.Op == "dial" {
		return nil, errors.New("server unreachable")
	}
	return songs, err
}

func (s *Service) Songs(profileID string) ([]Song, error) {
	ctx, cancel := context.WithTimeout(context.Background(), library.ScanTimeout)
	defer cancel()
	return s.syncLibrary(ctx, profileID, false)
}

func (s *Service) recentLibrary(id string) ([]Song, bool) {
	songs, err := s.store.ReadLibrary(id, time.Now().Add(-library.RecentAge).UnixMilli())
	return songs, err == nil && len(songs) > 0
}

func (s *Service) syncLibrary(ctx context.Context, profileID string, reuseRecent bool) ([]Song, error) {
	if profileID == "local" {
		s.mu.Lock()
		defer s.mu.Unlock()
		return append([]Song{}, s.state.Imports...), nil
	}
	c, err := s.client(profileID)
	if err != nil {
		return nil, err
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	var songs []Song
	cached := false
	if reuseRecent {
		if list, ok := s.recentLibrary(profileID); ok && c.Available(ctx) {
			songs, cached = list, true
		}
	}
	if !cached {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		songs, err = c.LoadSongsOrdered(ctx, false)
		if err != nil {
			return nil, err
		}
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	// A save or removal of this profile must not race the cache commit.
	// Keep unrelated playback and UI commands off the scan's critical path.
	unlock := s.lockLogin(profileID)
	defer unlock()
	if !cached {
		s.mu.Lock()
		same := s.clients[profileID] == c && !s.offlineLocked()
		s.mu.Unlock()
		if !same {
			return nil, errors.New("music source changed during sync")
		}
		// A full cache volume must not prevent playback from a healthy server.
		_ = s.store.CacheLibrary(ctx, profileID, songs)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	if s.clients[profileID] != c || s.offlineLocked() {
		return nil, errors.New("music source changed during sync")
	}
	for _, song := range songs {
		s.songs[song.ID] = song
	}
	s.syncCoversLocked(c, songs)
	return songs, nil
}
