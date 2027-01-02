package storage

import (
	"context"
	"database/sql"
	"errors"

	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/queue"
)

const queueColumns = "id,title,created_at,current_track,position,track_count,duration,order_hash"

func scanQueue(row scanner) (library.QueueSnapshot, error) {
	q := library.QueueSnapshot{Songs: []library.Song{}}
	err := row.Scan(&q.ID, &q.Title, &q.CreatedAt, &q.Current, &q.Position, &q.TrackCount, &q.Duration, &q.Order)
	return q, err
}

func insertQueue(tx *sql.Tx, key string, slot int, q library.QueueSnapshot, songs []library.Song) error {
	_, err := tx.Exec("INSERT INTO queues(queue_key,slot,"+queueColumns+") VALUES(?,?,?,?,?,?,?,?,?,?)", key, slot, q.ID, q.Title, q.CreatedAt, q.Current, q.Position, q.TrackCount, q.Duration, q.Order)
	if err != nil {
		return err
	}
	return putSongs(tx, "queue_tracks", key, songs)
}

// Keep the active queue local to this device and out of cloud sync. A song
// can occur more than once, so the cursor is an index, not just a song ID.
func (s *Store) SavePlaybackQueue(snapshot library.QueueSnapshot) error {
	if !queue.Valid(snapshot) {
		return errors.New("invalid playback queue")
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.Exec("DELETE FROM queues WHERE queue_key='active'"); err != nil {
		return err
	}
	if err = insertQueue(tx, "active", -1, snapshot, snapshot.Songs); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Store) LoadPlaybackQueue() (library.QueueSnapshot, error) {
	tx, err := s.db.BeginTx(context.Background(), &sql.TxOptions{ReadOnly: true})
	if err != nil {
		return library.QueueSnapshot{}, err
	}
	defer tx.Rollback()
	q, err := scanQueue(tx.QueryRow("SELECT " + queueColumns + " FROM queues WHERE queue_key='active'"))
	if errors.Is(err, sql.ErrNoRows) {
		return library.QueueSnapshot{}, nil
	}
	if err != nil {
		return library.QueueSnapshot{}, err
	}
	q.Songs, err = readSongs(tx, "queue_tracks", "active")
	return q, err
}
