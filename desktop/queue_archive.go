package main

import (
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
)

func queueOrder(songs []Song) string {
	hash := sha256.New()
	encoder := json.NewEncoder(hash)
	for i := range songs {
		_ = encoder.Encode(songs[i].ID)
	}
	return hex.EncodeToString(hash.Sum(nil))
}

func writeArchive(tx *sql.Tx, old, live []QueueSnapshot, songs []Song) error {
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

func (s *Service) LoadArchivedQueue(id string) (QueueSnapshot, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, q := range s.state.QueueHistory {
		if q.ID != id {
			continue
		}
		songs, err := readSongs(s.db, "queue_tracks", "archive:"+id)
		if err != nil {
			return QueueSnapshot{}, err
		}
		if len(songs) != q.TrackCount || q.Current < 0 || q.Current >= len(songs) || queueOrder(songs) != q.Order {
			return QueueSnapshot{}, errors.New("invalid queue archive")
		}
		q.Songs = songs
		return q, nil
	}
	return QueueSnapshot{}, errors.New("queue not found")
}
