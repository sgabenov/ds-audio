package metadata

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

func TestCatalogAcrossRedraws(t *testing.T) {
	dir := t.TempDir()
	s := testCatalog(t, dir)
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
	s = testCatalog(t, dir)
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
			return nil, ErrNoCover
		})
		if err != nil || string(data) != "art" {
			t.Fatal("lost cached artwork after failed refresh")
		}
	}
	if calls.Load() != 2 {
		t.Fatal("repeated failed refresh")
	}
}

func TestCatalogIndex(t *testing.T) {
	dir := t.TempDir()
	s := testCatalog(t, dir)
	d := Discography{Source: "MusicBrainz", ArtistID: "demo", UpdatedAt: 123, profile: artistProfile{name: "Example", description: "Group", annotation: "Demo notes"}, Releases: []CatalogRelease{{"Album", 2024, "studio", "music://localhost/catalog/demo-art", "https://example.invalid/release/demo-id"}}}
	if err := s.indexDiscography("Example", d); err != nil {
		t.Fatal(err)
	}
	d.ArtistID = "different"
	if err := s.indexDiscography("Example", d); err != nil {
		t.Fatal(err)
	}
	s.db.Close()
	s = testCatalog(t, dir)
	var count int
	if err := s.db.QueryRow("SELECT count(*) FROM online_albums JOIN online_artists USING(provider,artist_id) WHERE name='Example' AND artwork_key='art:demo-art' AND annotation='Demo notes'").Scan(&count); err != nil || count != 2 {
		t.Fatal(count, err)
	}
}

func testCatalog(t *testing.T, dir string) *Catalog {
	t.Helper()
	store, _, err := storage.Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { store.Close() })
	return New(dir, store.DB())
}

func TestPortraitCacheModes(t *testing.T) {
	s := testCatalog(t, t.TempDir())
	song := library.Song{ProfileID: "nas", Artist: "Guest", AlbumArtist: "Demo"}
	if _, err := s.cachedCatalog("portrait:demo", artworkTTL, func() ([]byte, error) { return []byte("cached"), nil }); err != nil {
		t.Fatal(err)
	}
	if data := s.ArtistPortrait(song, true, "cached", Plan{}); string(data) != "cached" {
		t.Fatal("remote path used as a local file")
	}
	if data := s.ArtistPortrait(song, true, "local", Plan{}); len(data) != 0 {
		t.Fatal("local-only mode served a network portrait")
	}
}
