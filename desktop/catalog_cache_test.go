package main

import (
	"bytes"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestCatalogAcrossRedraws(t *testing.T) {
	dir := t.TempDir()
	s := testProfile(t, dir)
	var calls atomic.Int32
	fetch := func() ([]byte, error) {
		calls.Add(1)
		return []byte("art"), nil
	}
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			data, err := s.cachedCatalog("test", artworkTTL, fetch)
			if err != nil || string(data) != "art" {
				t.Errorf("load: %v", err)
			}
		})
	}
	wg.Wait()
	s = testProfile(t, dir)
	if _, err := s.cachedCatalog("test", artworkTTL, fetch); err != nil || calls.Load() != 1 {
		t.Fatalf("expected one download, got %d", calls.Load())
	}
	then := time.Now().Add(-artworkTTL - time.Hour)
	if _, err := s.db.Exec("UPDATE catalog_cache SET fetched_at=? WHERE cache_key=?", then.UnixMilli(), "test"); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		data, err := s.cachedCatalog("test", artworkTTL, func() ([]byte, error) {
			calls.Add(1)
			return nil, errNoCover
		})
		if err != nil || string(data) != "art" {
			t.Fatal("lost cached artwork after failed refresh")
		}
	}
	if calls.Load() != 2 {
		t.Fatal("repeated failed refresh")
	}
}

func TestArtistPortraitRoute(t *testing.T) {
	dir := t.TempDir()
	song := Song{ProfileID: "local", Artist: "Guest", AlbumArtist: "Demo", Path: filepath.Join(dir, "Demo", "Album", "CD1", "track.flac")}
	if err := os.MkdirAll(filepath.Dir(song.Path), 0700); err != nil {
		t.Fatal(err)
	}
	s := testProfile(t, dir)
	s.songs["track"] = song
	photo := []byte("\xff\xd8\xfflocal")
	if err := os.WriteFile(filepath.Join(dir, "Demo", "artist.jpg"), photo, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.cachedCatalog("portrait:demo", artworkTTL, func() ([]byte, error) { return []byte("cached"), nil }); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	s.serveMedia(w, httptest.NewRequest("GET", "music://localhost/artist/track?mode=online&album=1", nil))
	if w.Code != 200 || !bytes.Equal(w.Body.Bytes(), photo) {
		t.Fatal("local portrait should win")
	}
	song.ProfileID = "nas"
	if data := s.artistPortrait(song, true, "cached"); string(data) != "cached" {
		t.Fatal("remote path used as a local file")
	}
	if data := s.artistPortrait(song, true, "local"); len(data) != 0 {
		t.Fatal("local-only mode served a network portrait")
	}
}

func TestCatalogIndex(t *testing.T) {
	dir := t.TempDir()
	s := testProfile(t, dir)
	d := Discography{Source: "MusicBrainz", ArtistID: "demo", UpdatedAt: 123, profile: artistProfile{name: "Example", description: "Group", annotation: "Demo notes"}, Releases: []CatalogRelease{{"Album", 2024, "studio", "music://localhost/catalog/demo-art", "https://example.invalid/release/demo-id"}}}
	if err := s.indexDiscography("Example", d); err != nil {
		t.Fatal(err)
	}
	d.ArtistID = "different"
	if err := s.indexDiscography("Example", d); err != nil {
		t.Fatal(err)
	}
	s.closeStore()
	s = testProfile(t, dir)
	var count int
	if err := s.db.QueryRow("SELECT count(*) FROM online_albums JOIN online_artists USING(provider,artist_id) WHERE name='Example' AND artwork_key='art:demo-art' AND annotation='Demo notes'").Scan(&count); err != nil || count != 2 {
		t.Fatal(count, err)
	}
}
