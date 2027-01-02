package storage

import (
	"context"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/library"
)

func (s *Store) ReadLibrary(id string, since int64) ([]library.Song, error) {
	return querySongs(s.db, `SELECT d.* FROM library_tracks l JOIN sources s ON s.profile_id=l.owner
 JOIN searchable_songs d ON d.revision_id=l.track WHERE l.owner=? AND s.refreshed_at>=? ORDER BY l.pos`, id, since)
}

func (s *Store) CacheLibrary(ctx context.Context, id string, songs []library.Song) error {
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

func (s *Store) LibrarySong(id string) (library.Song, error) {
	return scanSong(s.db.QueryRow("SELECT d.* FROM searchable_songs d JOIN library_tracks l ON d.revision_id=l.track WHERE d.track_id=? LIMIT 1", id))
}
