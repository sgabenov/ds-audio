package app

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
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
  <title>Sound &amp; Light</title><description><![CDATA[<p>Science &amp; art</p>]]></description><itunes:author>Studio</itunes:author>
  <language>en-us</language><itunes:category text="Science"/><itunes:image href="/art.jpg"/><item><title>Episode</title><pubDate>Sat, 01 Jan 2022 00:00:00 GMT</pubDate><itunes:duration>1:03:15</itunes:duration>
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
	if show.Description != "Science & art" || show.Title != "Sound & Light" || show.Author != "Studio" || show.ArtworkURL != server.URL+"/art.jpg" || len(s.state.Podcasts) != 0 {
		t.Fatal(show)
	}
	page, err := s.PodcastEpisodes(Podcast{ID: show.ID, FeedURL: show.FeedURL})
	if err != nil || page.Show.Description != "Science & art" || page.Show.Category != "Science" || page.Show.Language != "en-us" {
		t.Fatalf("podcast details: %+v %v", page.Show, err)
	}
	episodes := page.Episodes
	if len(episodes) != 1 || episodes[0].Path != server.URL+"/episode.mp3" || episodes[0].Duration != 3795 || episodes[0].PublishedAt != 1640995200000 || episodes[0].ProfileID != "podcast" {
		t.Fatalf("episodes: %v %v", episodes, err)
	}
	if _, err := s.ToggleFavorite(episodes[0].ID); err != nil {
		t.Fatal(err)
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
	if len(reopened.state.Favorites) != 1 || reopened.songs[episodes[0].ID].Path != episodes[0].Path {
		t.Fatal("episode favorite lost after restart or unsubscribe")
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

func TestPodcastDescription(t *testing.T) {
	header := `<rss><channel><image><description>Artwork</description></image>`
	if got := channelDescription(strings.NewReader(header + `<description><![CDATA[<p>One &amp; two.</p><script>ignore()</script>Three<br/>four.]]></description><item>`)); got != "One & two. Three four." {
		t.Fatal(got)
	}
	if got := channelDescription(strings.NewReader(header + `<item><description>Episode</description></item></channel></rss>`)); got != "" {
		t.Fatal(got)
	}
	for _, addr := range []string{"127.0.0.1:443", "[::1]:80", "192.168.1.2:443", "169.254.1.1:80"} {
		if checkDescriptionAddress("tcp", addr, nil) == nil {
			t.Error(addr)
		}
	}
}

func TestMergePodcastHearts(t *testing.T) {
	dir := t.TempDir()
	s, err := openProfile(dir)
	if err != nil {
		t.Fatal(err)
	}
	s.state.Podcasts = []Podcast{{ID: "rss", Title: "First", FeedURL: "https://example.org/1"}}
	s.state.Settings["station.favoritePodcasts"] = `[{"id":"123","feedURL":"https://example.org/1"},{"id":"456","title":"Second","feedURL":"https://example.org/2"}]`
	if err := s.saveLocked(); err != nil {
		t.Fatal(err)
	}
	s.closeStore()
	migrated, err := openProfile(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(migrated.state.Podcasts) != 2 || migrated.state.Podcasts[0].ID != "rss" {
		t.Fatal(migrated.state.Podcasts)
	}
	if err := migrated.Subscribe(migrated.state.Podcasts[1], false); err != nil {
		t.Fatal(err)
	}
	migrated.closeStore()
	restarted := testProfile(t, dir)
	if len(restarted.state.Podcasts) != 1 || restarted.state.Settings["station.favoritePodcasts"] != "" {
		t.Fatal("removed subscription was restored")
	}
}

func TestPodcastContinuation(t *testing.T) {
	for _, tc := range []struct{ feed, rel, href, want string }{
		{"https://example.org/show/rss", "next", "?page=2", "https://example.org/show/rss?page=2"},
		{"https://example.org/show/rss", "prev-archive", "/older", "https://example.org/older"},
		{"https://example.org/show/rss", "next", "//other.org/rss", ""},
		{"https://example.org/show/rss", "next", "#top", ""},
		{"https://example.org/show/rss", "self", "/other", ""},
		{"https://feeds.feedburner.com/Radio-t", "self", "", "https://radio-t.com/podcast-archives.rss"},
		{"https://radio-t.com/podcast.rss", "self", "", "https://radio-t.com/podcast-archives.rss"},
		{"https://radio-t.com/podcast-archives.rss", "self", "", ""},
	} {
		base, _ := url.Parse(tc.feed)
		xml := fmt.Sprintf(`<rss xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Test</title><atom:link rel="%s" href="%s"/><item><enclosure url="/episode.mp3"/></item></channel></rss>`, tc.rel, tc.href)
		page, err := parsePodcast(Podcast{FeedURL: tc.feed}, base, strings.NewReader(xml))
		if err != nil || page.Next != tc.want {
			t.Errorf("%s %s: next %q, want %q, err %v", tc.feed, tc.href, page.Next, tc.want, err)
		}
	}
}
