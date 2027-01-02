package storage

import (
	"database/sql"
	"errors"

	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/queue"
)

func writeArchive(tx *sql.Tx, old, live []library.QueueSnapshot, songs []library.Song) error {
	existing := make(map[string]bool, len(old))
	for _, q := range old {
		existing[q.ID] = true
	}
	for pos, q := range live {
		key := "archive:" + q.ID
		if existing[q.ID] {
			delete(existing, q.ID)
			if _, err := tx.Exec("UPDATE queues SET slot=? WHERE queue_key=?", pos, key); err != nil {
				return err
			}
		} else {
			if len(songs) != q.TrackCount {
				return errors.New("missing archive entries")
			}
			if err := insertQueue(tx, key, pos, q, songs); err != nil {
				return err
			}
		}
	}
	for id := range existing {
		if _, err := tx.Exec("DELETE FROM queues WHERE queue_key=?", "archive:"+id); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) LoadArchivedQueue(history []library.QueueSnapshot, id string) (library.QueueSnapshot, error) {
	for _, q := range history {
		if q.ID != id {
			continue
		}
		songs, err := readSongs(s.db, "queue_tracks", "archive:"+id)
		if err != nil {
			return library.QueueSnapshot{}, err
		}
		if len(songs) != q.TrackCount || q.Current < 0 || q.Current >= len(songs) || queue.Order(songs) != q.Order {
			return library.QueueSnapshot{}, errors.New("invalid queue archive")
		}
		q.Songs = songs
		return q, nil
	}
	return library.QueueSnapshot{}, errors.New("queue not found")
}
