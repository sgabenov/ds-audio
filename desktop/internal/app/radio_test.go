package app

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/synoapps/ds-audio/desktop/internal/providers"
)

func TestRadioDirectory(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if r.URL.Path != "/webapi/AudioStation/radio.cgi" || q.Get("version") != "2" || q.Get("api") != "SYNO.AudioStation.Radio" {
			t.Error("wrong Audio Station endpoint")
		}
		switch {
		case q.Get("method") == "list" && q.Get("container") == "SHOUTcast":
			fmt.Fprint(w, `{"success":true,"data":{"total":1,"radios":[{"id":"SHOUTcast_genre_Metal","type":"container","title":"Metal"}]}}`)
		case q.Get("method") == "search" && q.Get("keyword") == "metal":
			fmt.Fprint(w, `{"success":true,"data":{"total":2,"radios":[{"type":"station","title":"Heavy","url":"https://radio.example/live"}]}}`)
		default:
			t.Error("wrong radio query")
		}
	}))
	defer server.Close()
	c := providers.NewClient(Profile{Provider: "synologyAudioStation"}, server.URL, server.Client())
	s := &Service{clients: map[string]*providers.Client{"nas": c}, songs: map[string]Song{}}
	genres, err := s.BrowseRadio("nas", "SHOUTcast", "", 0)
	if err != nil || len(genres.Categories) != 1 || genres.Categories[0].Name != "Metal" {
		t.Fatal("missing genre", err)
	}
	page, err := s.BrowseRadio("nas", "", "metal", 0)
	if err != nil || page.Next != 1 || len(page.Stations) != 1 || s.songs[page.Stations[0].ID].ProfileID != "radio" {
		t.Fatal("station not registered", err)
	}
}

func TestRadioRefreshAndStream(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/radio.pls":
			fmt.Fprint(w, "[playlist]\nTitle1=Live\nFile1=/stream\n")
		case "/stream":
			if r.Header.Get("Range") != "" || r.Header.Get("Cookie") != "" {
				t.Error("forwarded media probe or credentials")
			}
			w.Header().Set("Content-Type", "audio/mpeg")
			fmt.Fprint(w, "sound")
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()
	s := testProfile(t, t.TempDir())
	defer s.radio.Stop("")
	feed, err := s.SaveRadioFeed("Test", "playlist", server.URL+"/radio.pls")
	if err != nil || len(feed.Stations) != 1 || feed.Stations[0].Title != "Live" {
		t.Fatal("playlist", err)
	}
	address, err := s.RadioStream(feed.Stations[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	req, _ := http.NewRequest("GET", address, nil)
	req.Header.Set("Range", "bytes=0-1")
	req.Header.Set("Cookie", "test=1")
	req.Header.Set("Origin", "mygo://localhost")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal("stream request failed")
	}
	data, _ := io.ReadAll(res.Body)
	res.Body.Close()
	if string(data) != "sound" || res.Header.Get("Access-Control-Allow-Origin") != "mygo://localhost" {
		t.Fatal("stream or origin")
	}
	server.Close()
	if _, err = s.SaveRadioFeed(feed.Name, feed.Kind, feed.Value); err == nil || len(s.state.RadioFeeds) != 1 || s.state.RadioFeeds[0].Updated != feed.Updated {
		t.Fatal("failed refresh must preserve saved list")
	}
	list, err := readStationList(strings.NewReader("#EXTM3U\n#EXTINF:-1,Station\nhttps://radio.example/live\nhttps://radio.example/live\nfile:///local"), nil)
	if err != nil || len(list) != 1 || list[0].Title != "Station" {
		t.Fatal("M3U", err)
	}
}
