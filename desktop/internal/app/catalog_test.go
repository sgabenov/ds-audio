package app

import (
	"bytes"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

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
	w := httptest.NewRecorder()
	s.serveMedia(w, httptest.NewRequest("GET", "music://localhost/artist/track?mode=online&album=1", nil))
	if w.Code != 200 || !bytes.Equal(w.Body.Bytes(), photo) {
		t.Fatal("local portrait should win")
	}
}
