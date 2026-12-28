package main

import (
	"fmt"
	"testing"
)

func TestFullLibraryPlayback(t *testing.T) {
	dir := t.TempDir()
	s := testProfile(t, dir)
	queue := make([]Song, 23219)
	for i := range queue {
		queue[i] = Song{ID: fmt.Sprint(i), ProfileID: "music", Title: "Track"}
	}
	queue[len(queue)-1] = queue[0]
	want := QueueSnapshot{ID: "all", Title: "All Music", Songs: queue, Current: len(queue) - 1, Position: 47.25}
	if err := s.SavePlaybackQueue(want); err != nil {
		t.Fatal(err)
	}
	reopened := testProfile(t, dir)
	got, err := reopened.LoadPlaybackQueue()
	if err != nil || len(got.Songs) != len(queue) || got.Current != want.Current || got.Position != want.Position {
		t.Fatalf("restore: %v, count %d, index %d, position %f", err, len(got.Songs), got.Current, got.Position)
	}
	for i, song := range queue {
		if got.Songs[i].ID != song.ID {
			t.Fatalf("queue changed at index %d", i)
		}
	}
	if _, err := reopened.ArchiveQueue(got); err != nil {
		t.Fatal(err)
	}
	if err := reopened.SavePlaybackQueue(QueueSnapshot{ID: "cleared", Songs: []Song{}, Current: -1}); err != nil {
		t.Fatal(err)
	}
	if empty, err := s.LoadPlaybackQueue(); err != nil || empty.Current != -1 || len(empty.Songs) != 0 {
		t.Fatal("cleared queue reappeared", err)
	}
}
