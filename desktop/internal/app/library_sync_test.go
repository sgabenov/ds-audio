package app

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/providers"
)

func TestSupersededScanKeepsLastGoodCache(t *testing.T) {
	var scans atomic.Int32
	started := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("Limit") != "1" {
			switch scans.Add(1) {
			case 2:
				close(started)
				select {
				case <-r.Context().Done():
				case <-time.After(4 * time.Second):
					t.Error("request not canceled")
				}
				return
			case 3:
				http.Error(w, "offline", http.StatusServiceUnavailable)
				return
			}
		}
		fmt.Fprint(w, `{"Items":[{"Id":"track","Name":"Title"}]}`)
	}))
	defer server.Close()
	s, err := openProfile(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.closeStore)
	s.clients["demo"] = providers.NewClient(Profile{ID: "demo", Provider: "jellyfin"}, server.URL, server.Client())
	for _, reuse := range []bool{false, true} {
		songs, err := s.RefreshLibrary("demo", reuse)
		if err != nil || len(songs) != 1 || scans.Load() != 1 {
			t.Fatal("unexpected full scan", err)
		}
	}
	done := make(chan error, 1)
	go func() { _, err := s.RefreshLibrary("demo", false); done <- err }()
	select {
	case <-started:
	case <-time.After(2 * time.Second):
		t.Fatal("scan did not start")
	}
	if _, err = s.RefreshLibrary("local", false); err != nil {
		t.Fatal(err)
	}
	if err = <-done; err == nil {
		t.Fatal("scan should have been canceled")
	}
	if _, err = s.RefreshLibrary("demo", false); err == nil {
		t.Fatal("failed scan reported success")
	}
	if cached := s.CachedLibrary("demo"); len(cached) != 1 || cached[0].Title != "Title" {
		t.Fatal("cache lost")
	}
}
