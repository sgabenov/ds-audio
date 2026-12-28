package main

import (
	"context"

	"errors"
	"sync"
	"time"
)

// A foreground source change supersedes the last browser scan. Playback
// lookups have their own lifetime and must not cancel the user's refresh.
type libraryRefresh struct {
	mu     sync.Mutex
	cancel context.CancelFunc
}

const scanTimeout = 10 * time.Minute
const recentLibraryAge = 5 * time.Minute

func (s *Service) RefreshLibrary(profileID string, reuseRecent bool) ([]Song, error) {
	r := &s.refresh
	r.mu.Lock()
	if r.cancel != nil {
		r.cancel()
	}
	ctx, cancel := context.WithTimeout(context.Background(), scanTimeout)
	r.cancel = cancel
	r.mu.Unlock()
	defer cancel()
	return s.syncLibrary(ctx, profileID, reuseRecent)
}

func (s *Service) Songs(profileID string) ([]Song, error) {
	ctx, cancel := context.WithTimeout(context.Background(), scanTimeout)
	defer cancel()
	return s.syncLibrary(ctx, profileID, false)
}

func (s *Service) recentLibrary(id string) ([]Song, bool) {
	songs, err := s.readLibrary(id, time.Now().Add(-recentLibraryAge).UnixMilli())
	return songs, err == nil && len(songs) > 0
}

func (s *Service) readLibrary(id string, since int64) ([]Song, error) {
	return querySongs(s.db, `SELECT d.* FROM library_tracks l JOIN sources s ON s.profile_id=l.owner
 JOIN song_details d ON d.revision_id=l.track WHERE l.owner=? AND s.refreshed_at>=? ORDER BY l.pos`, id, since)
}

func (s *Service) cacheLibrary(ctx context.Context, id string, songs []Song) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, "INSERT INTO sources VALUES(?,?) ON CONFLICT(profile_id) DO UPDATE SET refreshed_at=excluded.refreshed_at", id, time.Now().UnixMilli()); err != nil {
		return err
	}
	if err = putSongs(tx, "library_tracks", id, songs); err != nil {
		return err
	}
	if err = pruneTracks(tx); err != nil {
		return err
	}
	return tx.Commit()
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
		if list, ok := s.recentLibrary(profileID); ok && s.SourceAvailable(profileID) {
			songs, cached = list, true
		}
	}
	if !cached {
		songs, err = c.loadSongsOrdered(ctx, false)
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
		same := s.clients[profileID] == c
		s.mu.Unlock()
		if !same {
			return nil, errors.New("music source changed during sync")
		}
		// A full cache volume must not prevent playback from a healthy server.
		_ = s.cacheLibrary(ctx, profileID, songs)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	if s.clients[profileID] != c {
		return nil, errors.New("music source changed during sync")
	}
	for _, song := range songs {
		s.songs[song.ID] = song
	}
	s.syncCoversLocked(c, songs)
	return songs, nil
}
