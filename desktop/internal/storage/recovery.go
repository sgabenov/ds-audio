package storage

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

// One restore point per server, including Local Music as it appeared in the
// combined library. Share immutable revisions with the active index.
const recoverySchema = `
CREATE TABLE IF NOT EXISTS index_backup (
 owner TEXT PRIMARY KEY, saved INTEGER NOT NULL, refreshed INTEGER NOT NULL, total INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS backup_tracks (
 owner TEXT REFERENCES index_backup ON DELETE CASCADE, local INTEGER NOT NULL,
 pos INTEGER NOT NULL, track INTEGER NOT NULL REFERENCES tracks ON DELETE CASCADE,
 PRIMARY KEY(owner,local,pos)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS backup_revision ON backup_tracks(track);`

func (s *Store) IndexStatus(id string) (last, saved int64, count int, err error) {
	err = s.db.QueryRow(`SELECT
 coalesce((SELECT refreshed_at FROM sources WHERE profile_id=?),0),
 coalesce(b.saved,0),coalesce(b.total,0)
 FROM (SELECT 1) LEFT JOIN index_backup b ON b.owner=? AND b.total>0
 AND b.total=(SELECT count(*) FROM backup_tracks WHERE owner=b.owner)`, id, id).Scan(&last, &saved, &count)
	return
}

func snapshotIndex(tx *sql.Tx, id string, now int64) error {
	if _, err := tx.Exec(`INSERT OR REPLACE INTO index_backup
 SELECT ?,?,coalesce((SELECT refreshed_at FROM sources WHERE profile_id=?),0),
 (SELECT count(*) FROM library_tracks WHERE owner=?)+(SELECT count(*) FROM user_tracks WHERE owner='imports')`, id, now, id, id); err != nil {
		return err
	}
	_, err := tx.Exec(`INSERT INTO backup_tracks
 SELECT ?,0,pos,track FROM library_tracks WHERE owner=?
 UNION ALL SELECT ?,1,pos,track FROM user_tracks WHERE owner='imports'`, id, id, id)
	return err
}

// Publish both lists together. Only the import section of the profile changes.
// The caller serializes this with profile writes and validates the source.
func (s *Store) ReplaceIndex(ctx context.Context, id string, remote, local []library.Song, restore bool) ([]library.Song, []library.Song, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, nil, err
	}
	defer tx.Rollback()
	now := time.Now().UnixMilli()
	refreshed := now
	if restore {
		var saved int64
		if err = tx.QueryRow(`SELECT refreshed,saved FROM index_backup WHERE owner=? AND total>0
   AND total=(SELECT count(*) FROM backup_tracks WHERE owner=?)`, id, id).Scan(&refreshed, &saved); err != nil {
			return nil, nil, errors.New("no previous index")
		}
		// Keep files added after the rebuild, including standalone imports
		// outside watched folders. They cannot be rediscovered by the next scan.
		previous, readErr := querySongs(tx, `SELECT d.* FROM searchable_songs d JOIN backup_tracks b ON d.revision_id=b.track
   WHERE b.owner=? AND b.local=1 ORDER BY b.pos`, id)
		if readErr != nil {
			return nil, nil, readErr
		}
		known := make(map[string]bool, len(previous))
		for _, song := range previous {
			known[song.ID] = true
		}
		for _, song := range s.committed.Imports {
			if song.AddedAt > saved && !known[song.ID] {
				previous = append(previous, song)
			}
		}
		local = previous
		library.SortSongs(local)
		for _, q := range []string{
			"DELETE FROM library_tracks WHERE owner=?",
			"INSERT INTO library_tracks SELECT owner,pos,track FROM backup_tracks WHERE owner=? AND local=0",
			"DELETE FROM index_backup WHERE owner=?",
		} {
			if _, err = tx.Exec(q, id); err != nil {
				return nil, nil, err
			}
		}
		if remote, err = readSongs(tx, "library_tracks", id); err != nil {
			return nil, nil, err
		}
	} else {
		if err = snapshotIndex(tx, id, now); err != nil {
			return nil, nil, err
		}
	}
	if err = putSongs(tx, "user_tracks", "imports", local); err != nil {
		return nil, nil, err
	}
	if id != "local" {
		if _, err = tx.Exec("INSERT INTO sources VALUES(?,?) ON CONFLICT(profile_id) DO UPDATE SET refreshed_at=excluded.refreshed_at", id, refreshed); err != nil {
			return nil, nil, err
		}
		if !restore {
			if err = putSongs(tx, "library_tracks", id, remote); err != nil {
				return nil, nil, err
			}
		}
	}
	var copy []library.Song
	if err = cloneState(&copy, local); err != nil {
		return nil, nil, err
	}
	if err = pruneTracks(tx); err != nil {
		return nil, nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, nil, err
	}
	s.committed.Imports = copy
	return remote, local, nil
}
