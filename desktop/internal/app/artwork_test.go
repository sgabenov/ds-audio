package app

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/providers"
)

// Simulate a full DSM sync, a restart with no session, and a second sync.
func TestArtworkSync(t *testing.T) {
	var requests atomic.Int32
	var pictures [2][]byte
	for i := range pictures {
		im := image.NewRGBA(image.Rect(0, 0, 1, 1))
		im.Set(0, 0, color.RGBA{R: uint8(i), A: 255})
		var b bytes.Buffer
		if err := png.Encode(&b, im); err != nil {
			t.Fatal(err)
		}
		pictures[i] = b.Bytes()
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/webapi/AudioStation/cover.cgi" {
			t.Error("expected cover only")
			http.NotFound(w, r)
			return
		}
		requests.Add(1)
		if r.Header.Get("If-None-Match") == `"v1"` {
			w.WriteHeader(http.StatusNotModified)
			return
		}
		w.Header().Set("ETag", `"v1"`)
		i := 0
		if r.URL.Query().Get("id") == "c" {
			i = 1
		}
		w.Write(pictures[i])
	}))
	defer server.Close()
	p := Profile{ID: "test", Provider: "synologyAudioStation", Host: "test"}
	c := providers.NewClient(p, server.URL, server.Client())
	dir := t.TempDir()
	songs := []Song{}
	for _, id := range []string{"a", "b", "c"} {
		songs = append(songs, Song{ProfileID: p.ID, ID: id, Path: id, Album: "one"})
	}
	makeService := func() *Service {
		s := testProfile(t, dir)
		s.state.Profiles = []Profile{p}
		s.state.SignedOut = []string{p.ID}
		for _, song := range songs {
			s.songs[song.ID] = song
		}
		return s
	}
	s := makeService()
	<-s.syncCoversLocked(c, songs)
	if requests.Load() != 3 {
		t.Fatal("missing initial artwork")
	}
	a := s.songCovers(p.ID)
	blobs, _ := filepath.Glob(filepath.Join(a.dir, "*.img"))
	if len(blobs) != 2 {
		t.Fatal("expected only two distinct cover files")
	}
	s.stopCovers()
	s = makeService()
	defer s.stopCovers()
	for i, song := range songs {
		out := httptest.NewRecorder()
		s.serveMedia(out, httptest.NewRequest("GET", "/artwork/"+song.ID, nil))
		if out.Code != 200 || !bytes.Equal(out.Body.Bytes(), pictures[i/2]) {
			t.Fatal("offline image", song.ID, out.Code)
		}
	}
	<-s.syncCoversLocked(c, songs)
	if requests.Load() != 3 {
		t.Fatal("fresh cover downloaded twice")
	}
	a = s.songCovers(p.ID)
	key := coverKey(songs[2])
	rec := a.records[key]
	rec.Checked = time.Now().Add(-31 * 24 * time.Hour).Unix()
	a.records[key] = rec
	<-s.syncCoversLocked(c, songs)
	if requests.Load() != 4 || a.records[key].Checked == rec.Checked {
		t.Fatal("missing conditional revalidation")
	}
	if err := os.Remove(a.blobPath(rec.Blob)); err != nil {
		t.Fatal(err)
	}
	<-s.syncCoversLocked(c, songs)
	if requests.Load() != 5 {
		t.Fatal("missing file was not fetched")
	}
}
