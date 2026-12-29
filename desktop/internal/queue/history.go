package queue

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

func Order(songs []library.Song) string {
	hash := sha256.New()
	encoder := json.NewEncoder(hash)
	for i := range songs {
		_ = encoder.Encode(songs[i].ID)
	}
	return hex.EncodeToString(hash.Sum(nil))
}

func Valid(snapshot library.QueueSnapshot) bool {
	if snapshot.ID == "" {
		return false
	}
	if len(snapshot.Songs) == 0 {
		return snapshot.Current == -1
	}
	return snapshot.Current >= 0 && snapshot.Current < len(snapshot.Songs)
}

// Summary keeps the song list out of the profile. Compute it before locking application state.
func Summary(snapshot library.QueueSnapshot) library.QueueSnapshot {
	songs := snapshot.Songs
	snapshot.Duration = 0
	for _, song := range songs {
		snapshot.Duration += song.Duration
	}
	snapshot.TrackCount = len(songs)
	snapshot.Order = Order(songs)
	snapshot.Songs = []library.Song{}
	return snapshot
}

// Remember retains up to ten distinct track orders.
func Remember(history []library.QueueSnapshot, snapshot library.QueueSnapshot) []library.QueueSnapshot {
	result := []library.QueueSnapshot{snapshot}
	for _, old := range history {
		if old.Order != snapshot.Order && len(result) < 10 {
			result = append(result, old)
		}
	}
	return result
}
