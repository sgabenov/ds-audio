package app

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestDownloadFolderChange(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)
	dir := t.TempDir()
	s := testProfile(t, dir)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write([]byte("test bytes")) }))
	defer server.Close()
	song := Song{ID: "demo", ProfileID: "podcast", Artist: "Artist", Title: "One/Two", Path: server.URL + "/track.mp3?test"}
	s.songs[song.ID] = song
	folder := filepath.Join(home, "Music", "DS Station")
	if err := s.Download(song.ID); err != nil {
		t.Fatal(err)
	}
	original := filepath.Join(folder, "Artist — One_Two.mp3")
	if got := s.downloadPath(song); got != original {
		t.Fatalf("got %q", got)
	}
	next := t.TempDir()
	cfg := s.downloads
	cfg.Folder = next
	if err := s.saveDownloadsLocked(cfg); err != nil {
		t.Fatal(err)
	}
	existing := filepath.Join(next, filepath.Base(original))
	if err := os.WriteFile(existing, []byte("existing"), 0600); err != nil {
		t.Fatal(err)
	}
	other := song
	other.ID = "another"
	s.songs[other.ID] = other
	if err := s.Download(other.ID); err != nil {
		t.Fatal(err)
	}
	reopened := testProfile(t, dir)
	if location, err := reopened.DownloadFolderSettings(); err != nil || location.Path != next || !location.Custom {
		t.Fatal(location, err)
	}
	if len(reopened.Downloads()) != 2 {
		t.Fatal("downloads did not survive restart")
	}
	if _, err := reopened.ChooseDownloadFolder(true); err != nil {
		t.Fatal(err)
	}
	if location, err := reopened.DownloadFolderSettings(); err != nil || location.Path != next {
		t.Fatal("unsaved folder changed", location, err)
	}
	if err := reopened.SaveDownloadFolder(); err != nil {
		t.Fatal(err)
	}
	if location, err := reopened.DownloadFolderSettings(); err != nil || location.Path != folder || location.Custom {
		t.Fatal(location, err)
	}
	if n, err := reopened.DownloadCacheBytes(); err != nil || n != 20 {
		t.Fatal(n, err)
	}
	if err := reopened.RemoveDownload(other.ID); err != nil {
		t.Fatal(err)
	}
	if data, err := os.ReadFile(existing); err != nil || string(data) != "existing" {
		t.Fatal("name collision overwrote an existing file")
	}
	if err := os.WriteFile(original, []byte("replacement"), 0600); err != nil {
		t.Fatal(err)
	}
	if reopened.RemoveDownload(song.ID) == nil {
		t.Fatal("replaced file must be left untouched")
	}
	if _, err := os.Stat(original); err != nil {
		t.Fatal(err)
	}
}
