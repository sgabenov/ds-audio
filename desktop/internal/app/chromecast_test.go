package app

import (
	"net"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestCastStreamScope(t *testing.T) {
	path := filepath.Join(t.TempDir(), "track.mp3")
	if err := os.WriteFile(path, []byte("0123456789"), 0600); err != nil {
		t.Fatal(err)
	}
	song := Song{ID: "local:demo/%20", ProfileID: "local", Path: path}
	s := Service{songs: map[string]Song{song.ID: song}}
	handler := s.castHandler(net.ParseIP("192.0.2.1"), "/temporary", song)
	for _, tc := range []struct {
		addr, path string
		code       int
	}{
		{"192.0.2.1", "/temporary", 206}, {"192.0.2.2", "/temporary", 404}, {"192.0.2.1", "/stream/other", 404},
	} {
		req := httptest.NewRequest("GET", tc.path, nil)
		req.RemoteAddr = tc.addr + ":8000"
		req.Header.Set("Range", "bytes=3-5")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != tc.code || tc.code == 206 && w.Body.String() != "345" {
			t.Errorf("unexpected response: %d %s", w.Code, w.Body)
		}
	}
}
