package app

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/providers/metadata"
)

func TestOnlineReviewOnlyAppliesSelectedCacheEntries(t *testing.T) {
	s, err := openProfile(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer s.closeStore()
	s.accounts.ready = true
	q := metadata.Lookup{Kind: "artist", Artist: "Demo"}
	song := Song{ID: "test", Artist: q.Artist, ProfileID: "local", Path: filepath.Join(s.dir, "song.mp3")}
	if err = os.WriteFile(song.Path, []byte("original"), 0600); err != nil {
		t.Fatal(err)
	}
	s.state.Imports = []Song{song, song}
	plan := s.onlinePlan()
	if err = s.catalog.StoreLookup(q, "MusicBrainz", []byte("cached")); err != nil {
		t.Fatal(err)
	}
	if err = s.StartOnlineScan("local", "missing", []string{"artist"}); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 100 && s.OnlineProgress().Running; i++ {
		time.Sleep(5 * time.Millisecond)
	}
	if r := s.OnlineProgress(); r.Running || r.Checked != 1 || len(r.Found) != 0 {
		t.Fatal(r)
	}
	path := filepath.Join(s.scan.dir, "item")
	if err = os.WriteFile(path, []byte("new"), 0600); err != nil {
		t.Fatal(err)
	}
	s.scan.items = []stagedItem{{query: q, provider: "MusicBrainz", file: path}, {query: metadata.Lookup{Kind: "lyrics"}, file: path, lyricFile: s.lyricCachePath(song)}}
	if count, err := s.ApplyOnlineScan([]string{"artist"}, nil); err != nil || count != 1 {
		t.Fatal(count, err)
	}
	if string(s.catalog.Existing(q, plan, false)) != "new" {
		t.Fatal("cache not updated")
	}
	if _, err = os.Stat(s.lyricCachePath(song)); !os.IsNotExist(err) {
		t.Fatal("unselected entry written")
	}
	if b, _ := os.ReadFile(song.Path); string(b) != "original" {
		t.Fatal("source modified")
	}
}
