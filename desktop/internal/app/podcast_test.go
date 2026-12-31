package app

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestPodcastRSSSubscription(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/episode.mp3" {
			w.Header().Set("Content-Type", "audio/mpeg")
			fmt.Fprint(w, "test-stream")
			return
		}
		if r.URL.Path != "/feed" {
			http.NotFound(w, r)
			return
		}
		fmt.Fprint(w, `<rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
  <title>Sound &amp; Light</title><itunes:author>Studio</itunes:author>
  <itunes:image href="/art.jpg"/><item><title>Episode</title><pubDate>Sat, 01 Jan 2022 00:00:00 GMT</pubDate><itunes:duration>1:03:15</itunes:duration>
  <enclosure type="image/png" url="/thumb.png"/><enclosure type="audio/mpeg" url="/episode.mp3"/></item>
  <item><enclosure url="file:///invalid"/></item></channel></rss>`)
	}))
	defer server.Close()
	dir := t.TempDir()
	s, err := openProfile(dir)
	if err != nil {
		t.Fatal(err)
	}
	shows, err := s.SearchPodcasts(server.URL+"/feed", "US", "")
	if err != nil || len(shows) != 1 {
		t.Fatalf("RSS preview: %v %v", shows, err)
	}
	show := shows[0]
	if show.Title != "Sound & Light" || show.Author != "Studio" || show.ArtworkURL != server.URL+"/art.jpg" || len(s.state.Podcasts) != 0 {
		t.Fatal(show)
	}
	episodes, err := s.PodcastEpisodes(show)
	if err != nil || len(episodes) != 1 || episodes[0].Path != server.URL+"/episode.mp3" || episodes[0].Duration != 3795 || episodes[0].PublishedAt != 1640995200000 || episodes[0].ProfileID != "podcast" {
		t.Fatalf("episodes: %v %v", episodes, err)
	}
	recorder := httptest.NewRecorder()
	s.serveMedia(recorder, httptest.NewRequest("GET", "/stream/"+episodes[0].ID, nil))
	if recorder.Code != http.StatusOK || recorder.Body.String() != "test-stream" {
		t.Fatal("episode not available to player", recorder.Code)
	}
	if err = s.Subscribe(show, true); err != nil {
		t.Fatal(err)
	}
	fromDirectory := show
	fromDirectory.ID = "1234"
	if err = s.Subscribe(fromDirectory, true); err != nil {
		t.Fatal(err)
	}
	s.closeStore()
	reopened := testProfile(t, dir)
	if len(reopened.state.Podcasts) != 1 || reopened.state.Podcasts[0].FeedURL != show.FeedURL {
		t.Fatal(reopened.state.Podcasts)
	}
	if err = reopened.Subscribe(show, false); err != nil || len(reopened.state.Podcasts) != 0 {
		t.Fatal("failed to unsubscribe", err)
	}
}

func TestPodcastDirectoryOrder(t *testing.T) {
	results := []directoryShow{
		{ID: 3, Title: "Third", Feed: "https://example.org/three", Genres: []string{"26", "1533"}},
		{ID: 1, Title: "First", Feed: "https://example.org/one"},
		{ID: 2, Title: "Unavailable"},
		{ID: 4, Title: "Duplicate", Feed: "https://example.org/three"},
	}
	chart := directoryResults(results, []string{"1", "2", "3", "4"}, "")
	if len(chart) != 2 || chart[0].ID != "1" || chart[0].Rank != 1 || chart[1].ID != "3" || chart[1].Rank != 3 {
		t.Fatalf("chart: %+v", chart)
	}
	search := directoryResults(results, nil, "1533")
	if len(search) != 1 || search[0].ID != "3" || search[0].Rank != 0 {
		t.Fatalf("search: %+v", search)
	}
}
