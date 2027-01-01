package app

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"testing"

	"github.com/sgabenov/ds-audio/desktop/internal/storage"
)

func testProfile(t *testing.T, dir string) *Service {
	t.Helper()
	s, err := openProfile(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.closeStore)
	return s
}

func TestSingleStoreRollback(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "dsaudio.sqlite")
	s, err := openProfile(dir)
	if err != nil {
		t.Fatal(err)
	}
	s.songs["x"] = Song{ID: "x"}
	if _, err = s.store.DB().Exec(`CREATE TRIGGER reject_favs BEFORE INSERT ON favorites BEGIN SELECT RAISE(ABORT,'full'); END;
 CREATE TRIGGER reject_lyrics BEFORE INSERT ON lyrics BEGIN SELECT RAISE(ABORT,'full'); END;`); err != nil {
		t.Fatal(err)
	}
	if _, err = s.ToggleFavorite("x"); err == nil {
		t.Fatal("write should fail")
	}
	if err = s.SaveLyrics("x", "draft"); err == nil {
		t.Fatal("write should fail")
	}
	if _, err = s.store.DB().Exec("DROP TRIGGER reject_favs; DROP TRIGGER reject_lyrics"); err != nil {
		t.Fatal(err)
	}
	if err = s.RecordPlay(Song{ID: "y"}); err != nil {
		t.Fatal(err)
	}
	if err = s.SaveSettings(map[string]string{"volume": "0.4"}); err != nil {
		t.Fatal(err)
	}
	s.closeStore()
	if _, err := os.Stat(path); err != nil {
		t.Fatal(err)
	}
	files, _ := os.ReadDir(dir)
	if len(files) != 1 {
		t.Fatal("unexpected file(s)", files)
	}
	recovered := testProfile(t, dir)
	if len(recovered.state.Favorites) != 0 || len(recovered.state.Lyrics) != 0 || len(recovered.state.History) != 1 {
		t.Fatal("failed transaction persisted")
	}
	var mode string
	if err = recovered.store.DB().QueryRow("PRAGMA journal_mode").Scan(&mode); err != nil || mode != "wal" {
		t.Fatal(mode, err)
	}
	if _, err = recovered.store.DB().Exec("PRAGMA user_version=123"); err != nil {
		t.Fatal(err)
	}
	recovered.closeStore()
	if _, err = openProfile(dir); !errors.Is(err, storage.ErrNewProfile) {
		t.Fatal("newer format was overwritten")
	}
}

func TestFreshStoreAndRestoreDuplicates(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "library.json")
	songs := []Song{{ID: "a", Duration: 10}, {ID: "b", Duration: 20}, {ID: "a", Duration: 10}}
	legacy := State{Settings: map[string]string{}, QueueHistory: []QueueSnapshot{{ID: "old", Songs: songs, Current: 2, Position: 7}}}
	data, _ := json.Marshal(legacy)
	if err := os.WriteFile(path, data, 0600); err != nil {
		t.Fatal(err)
	}
	s := testProfile(t, dir)
	if len(s.state.QueueHistory) != 0 {
		t.Fatal("unexpected legacy import")
	}
	if _, err := s.ArchiveQueue(legacy.QueueHistory[0]); err != nil {
		t.Fatal(err)
	}
	state, err := s.Snapshot()
	if err != nil {
		t.Fatal(err)
	}
	q := state.QueueHistory[0]
	if len(q.Songs) != 0 || q.TrackCount != 3 || q.Duration != 40 {
		t.Fatal("bad summary")
	}
	full, err := s.LoadArchivedQueue(q.ID)
	if err != nil || len(full.Songs) != 3 || full.Songs[2].ID != "a" || full.Current != 2 || full.Position != 7 {
		t.Fatal("invalid restored queue", err)
	}
	items, err := s.ArchiveQueue(full)
	if err != nil || len(items) != 1 {
		t.Fatal("deduplication failed", err)
	}
	var count int
	if err = s.store.DB().QueryRow("SELECT count(*) FROM queues WHERE slot>=0").Scan(&count); err != nil || count != 1 {
		t.Fatal("archive retention", count, err)
	}
	if err = s.RemoveQueueSnapshot(items[0].ID); err != nil {
		t.Fatal(err)
	}
	if err = s.store.DB().QueryRow("SELECT count(*) FROM queues WHERE slot>=0").Scan(&count); err != nil || count != 0 {
		t.Fatal("orphaned queue", count, err)
	}
	if original, err := os.ReadFile(path); err != nil || string(original) != string(data) {
		t.Fatal("legacy file modified")
	}
}

func TestRelationalLibrary(t *testing.T) {
	dir := t.TempDir()
	s := testProfile(t, dir)
	rating := 4
	gain := 1.5
	track := Song{ID: "test:1", ProfileID: "test", Title: "Original", Artist: "Artist", AlbumArtist: "Group", Album: "Demo", Year: 2026, Track: 1, StationRating: &rating, TrackGain: &gain, Genre: "Rock", Composer: "Composer", BPM: 120, Comment: "Studio"}
	s.state.Profiles = []Profile{{ID: "test", Name: "Demo", Provider: "synologyAudioStation", IsQuickConnect: true}}
	s.state.Imports = []Song{track}
	s.state.Playlists = []Playlist{{ID: "ordered", Name: "List", Artwork: "data:image/jpeg;base64,dGVzdA==", Songs: []Song{track, track}}, {ID: "rules", Smart: &SmartPlaylist{SourceID: "test", Match: "all", Sort: "year", Descending: true, Rules: []PlaylistRule{{Field: "title", Operator: "contains", Value: "Demo"}, {Field: "year", Operator: "between", Value: "2000", Upper: "2026"}}}}}
	s.state.Stats[track.ID] = SongStats{Rating: 5, PlayCount: 9}
	if err := s.saveLocked(); err != nil {
		t.Fatal(err)
	}
	if err := s.store.CacheLibrary(t.Context(), "test", []Song{track}); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := s.store.DB().QueryRow("SELECT count(*) FROM tracks").Scan(&count); err != nil || count != 1 {
		t.Fatal("duplicated revision", count, err)
	}
	track.Title = "Updated"
	if err := s.store.CacheLibrary(t.Context(), "test", []Song{track}); err != nil {
		t.Fatal(err)
	}
	s.closeStore()
	s = testProfile(t, dir)
	if len(s.state.Playlists) != 2 || s.state.Playlists[0].Artwork != "data:image/jpeg;base64,dGVzdA==" || len(s.state.Playlists[0].Songs) != 2 || s.state.Playlists[0].Songs[1].Title != "Original" || s.state.Playlists[1].Smart.Rules[0].Value != "Demo" || s.state.Stats[track.ID].PlayCount != 9 {
		t.Fatal("lost persistent data")
	}
	smart := s.state.Playlists[1].Smart
	if smart.Sort != "year" || !smart.Descending || len(smart.Rules) != 2 || smart.Rules[1].Upper != "2026" || smart.Rules[1].Value != "2000" {
		t.Fatal("lost search range or sort order")
	}
	list, ok := s.recentLibrary("test")
	if !ok || len(list) != 1 || list[0].BPM != 120 || list[0].Comment != "Studio" || list[0].Title != "Updated" || list[0].AlbumArtist != "Group" || *list[0].StationRating != rating || *list[0].TrackGain != gain {
		t.Fatal("bad source snapshot")
	}
	if err := s.store.DB().QueryRow("SELECT count(*) FROM pragma_foreign_key_check").Scan(&count); err != nil || count != 0 {
		t.Fatal(count, err)
	}
}

func TestFavoriteSelection(t *testing.T) {
	dir := t.TempDir()
	s := testProfile(t, dir)
	for _, id := range []string{"a", "b", "c"} {
		s.songs[id] = Song{ID: id, Title: id}
	}
	if _, err := s.ToggleFavorite("a"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ToggleFavorites([]string{"b", "missing"}); err == nil || !slices.Equal(s.state.Favorites, []string{"a"}) {
		t.Fatalf("Invalid selection changed favorites: %v, %v", s.state.Favorites, err)
	}
	if added, err := s.ToggleFavorites([]string{"a", "b", "b", "c"}); err != nil || !added {
		t.Fatalf("Mixed selection: %v, %v", added, err)
	}
	s.closeStore()
	s = testProfile(t, dir)
	if !slices.Equal(s.state.Favorites, []string{"a", "b", "c"}) || len(s.state.FavoriteSongs) != 3 {
		t.Fatalf("Restored favorites: %v", s.state.Favorites)
	}
	if added, err := s.ToggleFavorites([]string{"a", "c"}); err != nil || added || !slices.Equal(s.state.Favorites, []string{"b"}) {
		t.Fatalf("Remove selection: %v, %v", s.state.Favorites, err)
	}
}
