package app

import (
	"context"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestIndexRecovery(t *testing.T) {
	s := testProfile(t, t.TempDir())
	id := "demo"
	s.state.Profiles = []Profile{{ID: id, Name: "test"}}
	s.state.Imports = []Song{{ID: "local:a", ProfileID: "local", Title: "Original"}}
	s.state.Favorites = []string{"local:a"}
	if err := s.saveLocked(); err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	if err := s.store.CacheLibrary(ctx, id, []Song{{ID: "demo:one", ProfileID: id, Title: "Old"}}); err != nil {
		t.Fatal(err)
	}
	_, local, err := s.store.ReplaceIndex(ctx, id, []Song{{ID: "demo:one", ProfileID: id, Title: "New"}}, []Song{}, false)
	if err != nil {
		t.Fatal(err)
	}
	s.state.Imports = local
	if err = s.store.CacheLibrary(ctx, id, []Song{}); err != nil {
		t.Fatal(err)
	}
	info, err := s.LibraryStorage(id)
	if err != nil || info.Saved == 0 || info.Tracks != 2 {
		t.Fatal(info, err)
	}
	s.state.Imports = append(s.state.Imports, Song{ID: "local:b", ProfileID: "local", Title: "Later", AddedAt: info.Saved + 1})
	if err = s.saveLocked(); err != nil {
		t.Fatal(err)
	}
	if _, err = s.RecoverLibrary("other", true); err == nil {
		t.Fatal("cross-profile restore")
	}
	s.state.Settings["libraryOffline"] = "true"
	if _, err = s.RefreshLibrary(id, false); err == nil {
		t.Fatal("offline sync")
	}
	result, err := s.RecoverLibrary(id, true)
	if err != nil || len(result.Server) != 1 || result.Server[0].Title != "Old" || len(result.Imports) != 2 || len(s.state.Favorites) != 1 {
		t.Fatal(err)
	}
	if _, err = s.RecoverLibrary(id, true); err == nil {
		t.Fatal("restored twice")
	}
}

func TestRebuildLocalAndCacheScope(t *testing.T) {
	s := testProfile(t, t.TempDir())
	folder := t.TempDir()
	write := func(path string) {
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte("test"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write(filepath.Join(folder, "song.mp3"))
	s.localIndex.Folders = []MusicFolder{{Path: folder}}
	if result, err := s.RecoverLibrary("local", false); err != nil || len(result.Imports) != 1 {
		t.Fatal(err)
	}
	s.localIndex.Folders[0].Path = filepath.Join(folder, "missing")
	if _, err := s.RecoverLibrary("local", false); err == nil || len(s.state.Imports) != 1 {
		t.Fatal("partial scan committed")
	}
	hash := strings.Repeat("a", 64)
	art := filepath.Join(s.dir, "Artwork", hash, hash+".img")
	words := filepath.Join(s.dir, "Lyrics", hash+".lrc")
	original := filepath.Join(s.dir, "Lyrics", "song.lrc")
	for _, file := range []string{art, words, original} {
		write(file)
	}
	if err := s.ClearLibraryCache("lyrics"); err != nil {
		t.Fatal(err)
	}
	usage, err := s.LibraryStorage("local")
	if err != nil || usage.Artwork != 4 || usage.Lyrics != 0 {
		t.Fatal(usage, err)
	}
	if err := s.ClearLibraryCache("artwork"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(art); !os.IsNotExist(err) {
		t.Fatal("artwork not cleared")
	}
	if _, err := os.Stat(original); err != nil {
		t.Fatal(err)
	}
	if s.ClearLibraryCache("Downloads") == nil {
		t.Fatal("unknown cache accepted")
	}
}

func TestOfflineDownloadSelection(t *testing.T) {
	s := testProfile(t, t.TempDir())
	s.state.Settings["libraryOffline"] = "true"
	songs := []Song{{ID: "first", ProfileID: "demo", Path: "first.mp3"}, {ID: "second", ProfileID: "demo", Path: "second.mp3"}}
	for _, song := range songs {
		s.songs[song.ID] = song
		path := s.downloadPath(song)
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte("file"), 0600); err != nil {
			t.Fatal(err)
		}
		if err := s.rememberDownload(song); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.RemoveDownloads([]string{"second"}); err != nil {
		t.Fatal(err)
	}
	usage, err := s.LibraryStorage("demo")
	if err != nil || len(usage.Downloads) != 1 || usage.Downloads["first"] != 4 {
		t.Fatal(usage, err)
	}
	for id, status := range map[string]int{"first": 200, "second": 404} {
		w := httptest.NewRecorder()
		s.serveMedia(w, httptest.NewRequest("GET", "/stream/"+id, nil))
		if w.Code != status {
			t.Fatal(id, w.Code)
		}
	}
}
