package app

import (
	"encoding/xml"
	"errors"
	"io"
	"math"
	"net/http"
	"net/mail"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/library"
)

func validPodcastURL(address string) bool {
	u, err := url.Parse(address)
	return err == nil && u.Hostname() != "" && u.User == nil && (u.Scheme == "https" || u.Scheme == "http")
}

// Directory results and pasted RSS links use the same feed reader. Previewing
// a feed does not subscribe to it or register any tracks for playback.
func readPodcast(show Podcast) (PodcastPage, error) {
	if !validPodcastURL(show.FeedURL) {
		return PodcastPage{}, errors.New("Enter an HTTP or HTTPS RSS feed URL.")
	}
	client := http.Client{Timeout: 25 * time.Second, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) >= 10 || !validPodcastURL(req.URL.String()) {
			return errors.New("invalid feed redirect")
		}
		return nil
	}}
	resp, err := client.Get(show.FeedURL)
	if err != nil {
		return PodcastPage{}, errors.New("Could not load this podcast. Check the feed URL and your connection.")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return PodcastPage{}, errors.New("Could not load this podcast. Check the feed URL and your connection.")
	}
	return parsePodcast(show, resp.Request.URL, io.LimitReader(resp.Body, 24<<20))
}

func parsePodcast(show Podcast, base *url.URL, body io.Reader) (PodcastPage, error) {
	var feed struct {
		Channel struct {
			Links []struct {
				Rel  string `xml:"rel,attr"`
				Href string `xml:"href,attr"`
			} `xml:"link"`
			Language   string `xml:"language"`
			Categories []struct {
				Text string `xml:"text,attr"`
				Name string `xml:",chardata"`
			} `xml:"category"`
			Description string `xml:"description"`
			Summary     string `xml:"summary"`
			Title       string `xml:"title"`
			Author      string `xml:"author"`
			Editor      string `xml:"managingEditor"`
			Images      []struct {
				Href string `xml:"href,attr"`
				URL  string `xml:"url"`
			} `xml:"image"`
			Items []struct {
				Title     string `xml:"title"`
				Duration  string `xml:"duration"`
				Published string `xml:"pubDate"`
				Files     []struct {
					URL  string `xml:"url,attr"`
					Type string `xml:"type,attr"`
				} `xml:"enclosure"`
			} `xml:"item"`
		} `xml:"channel"`
	}
	if err := xml.NewDecoder(body).Decode(&feed); err != nil || strings.TrimSpace(feed.Channel.Title) == "" && show.Title == "" {
		return PodcastPage{}, errors.New("This is not a podcast RSS feed.")
	}
	resolve := func(raw string) string {
		raw = strings.TrimSpace(raw)
		if raw == "" {
			return ""
		}
		u, err := base.Parse(raw)
		if err != nil || !validPodcastURL(u.String()) {
			return ""
		}
		return u.String()
	}
	ch := feed.Channel
	show.Language = strings.TrimSpace(ch.Language)
	for _, category := range ch.Categories {
		show.Category = strings.TrimSpace(category.Text)
		if show.Category == "" {
			show.Category = strings.TrimSpace(category.Name)
		}
		if show.Category != "" {
			break
		}
	}
	for _, raw := range []string{ch.Description, ch.Summary} {
		if text := podcastText(raw); text != "" {
			show.Description = text
			break
		}
	}
	if show.ID == "" {
		show.ID = library.FileID("rss", show.FeedURL)
	}
	if show.Title == "" {
		show.Title = strings.TrimSpace(ch.Title)
	}
	if show.Author == "" {
		show.Author = strings.TrimSpace(ch.Author)
	}
	if show.Author == "" {
		show.Author = strings.TrimSpace(ch.Editor)
	}
	for _, img := range ch.Images {
		if show.ArtworkURL != "" {
			break
		}
		show.ArtworkURL = resolve(img.Href)
		if show.ArtworkURL == "" {
			show.ArtworkURL = resolve(img.URL)
		}
	}
	songs := []Song{}
	seen := make(map[string]bool)
	for _, item := range ch.Items {
		for _, file := range item.Files {
			kind := strings.ToLower(strings.TrimSpace(file.Type))
			if kind != "" && !strings.HasPrefix(kind, "audio/") && kind != "application/octet-stream" && kind != "application/ogg" {
				continue
			}
			address := resolve(file.URL)
			if address == "" || seen[address] {
				continue
			}
			seen[address] = true
			title := strings.TrimSpace(item.Title)
			if title == "" {
				title = show.Title
			}
			song := Song{
				ID: library.FileID("podcast", address), ProfileID: "podcast", Title: title,
				Artist: show.Author, Album: show.Title, Path: address,
				Artwork: show.ArtworkURL, Duration: podcastDuration(item.Duration),
			}
			if date, err := mail.ParseDate(item.Published); err == nil {
				song.PublishedAt = date.UnixMilli()
			}
			songs = append(songs, song)
			break
		}
	}
	if len(songs) == 0 {
		return PodcastPage{}, errors.New("No audio episodes in this feed.")
	}
	page := PodcastPage{Show: show, Episodes: songs}
	// Follow an explicit continuation in the same feed, never a guessed page number.
	for _, link := range ch.Links {
		if link.Rel != "next" && link.Rel != "prev-archive" {
			continue
		}
		next, err := base.Parse(strings.TrimSpace(link.Href))
		if err != nil || next.User != nil || next.Scheme != base.Scheme || !strings.EqualFold(next.Host, base.Host) {
			continue
		}
		next.Fragment = ""
		if next.String() != base.String() {
			page.Next = next.String()
			break
		}
	}
	// Radio-T publishes its complete history separately (https://radio-t.com/feeds/).
	// The Apple directory uses FeedBurner for the same 20-item feed.
	if page.Next == "" && (base.Host == "radio-t.com" && base.Path == "/podcast.rss" ||
		base.Host == "feeds.feedburner.com" && base.Path == "/Radio-t") {
		page.Next = "https://radio-t.com/podcast-archives.rss"
	}
	return page, nil
}

func podcastDuration(value string) float64 {
	var duration float64
	for _, part := range strings.Split(strings.TrimSpace(value), ":") {
		n, err := strconv.ParseFloat(part, 64)
		if err != nil || n < 0 {
			return 0
		}
		duration = duration*60 + n
	}
	if math.IsNaN(duration) || math.IsInf(duration, 0) {
		return 0
	}
	return duration
}
