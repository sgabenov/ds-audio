package app

import (
	"errors"
	"net/url"
	"slices"
	"strconv"
	"strings"
)

type directoryShow struct {
	ID       int64    `json:"collectionId"`
	Title    string   `json:"collectionName"`
	Author   string   `json:"artistName"`
	Feed     string   `json:"feedUrl"`
	Artwork  string   `json:"artworkUrl600"`
	Category string   `json:"primaryGenreName"`
	Genres   []string `json:"genreIds"`
}

// SearchPodcasts returns chart order for an empty query and relevance order for text.
func (s *Service) SearchPodcasts(keyword, country, category string) ([]Podcast, error) {
	keyword = strings.TrimSpace(keyword)
	// A pasted feed URL may contain a token. Never send it to the directory.
	if strings.Contains(keyword, "://") {
		page, err := readPodcast(Podcast{FeedURL: keyword})
		if err != nil {
			return nil, err
		}
		return []Podcast{page.Show}, nil
	}
	country = strings.ToUpper(country)
	if country == "" {
		country = "US"
	}
	if len(country) != 2 || strings.Trim(country, "ABCDEFGHIJKLMNOPQRSTUVWXYZ") != "" || strings.Trim(category, "0123456789") != "" {
		return nil, errors.New("invalid podcast filters")
	}
	var chart []string
	var summaries map[string]string
	var address string
	if keyword == "" {
		ids, descriptions, err := podcastChart(country, category)
		if err != nil {
			return nil, err
		}
		chart, summaries = ids, descriptions
		// The chart lacks RSS addresses. Resolve all shows in one lookup.
		address = "https://itunes.apple.com/lookup?country=" + country + "&id=" + strings.Join(ids, ",")
	} else {
		params := url.Values{"term": {keyword}, "media": {"podcast"}, "entity": {"podcast"}, "country": {country}, "limit": {"100"}}
		if category != "" {
			params.Set("genreId", category)
		}
		address = "https://itunes.apple.com/search?" + params.Encode()
	}
	var result struct {
		Results []directoryShow `json:"results"`
	}
	if err := publicJSON(address, &result); err != nil {
		return nil, err
	}
	shows := directoryResults(result.Results, chart, category)
	if keyword == "" && len(shows) == 0 {
		return nil, errors.New("no playable podcasts in chart")
	}
	for i := range shows {
		shows[i].Description = summaries[shows[i].ID]
	}
	return shows, nil
}

func podcastChart(country, category string) ([]string, map[string]string, error) {
	address := "https://itunes.apple.com/" + strings.ToLower(country) + "/rss/toppodcasts/limit=50/"
	if category != "" {
		address += "genre=" + category + "/"
	}
	var chart struct {
		Feed struct {
			Entry []struct {
				Summary struct {
					Label string `json:"label"`
				} `json:"summary"`
				ID struct {
					Attributes struct {
						ID string `json:"im:id"`
					} `json:"attributes"`
				} `json:"id"`
			} `json:"entry"`
		} `json:"feed"`
	}
	if err := publicJSON(address+"json", &chart); err != nil {
		return nil, nil, err
	}
	var ids []string
	descriptions := make(map[string]string)
	for _, entry := range chart.Feed.Entry {
		id := entry.ID.Attributes.ID
		if n, err := strconv.ParseUint(id, 10, 64); err == nil && n > 0 {
			ids = append(ids, id)
			descriptions[id] = podcastText(entry.Summary.Label)
		}
	}
	if len(ids) == 0 {
		return nil, nil, errors.New("empty podcast chart")
	}
	return ids, descriptions, nil
}

func directoryResults(results []directoryShow, chart []string, category string) []Podcast {
	byID := make(map[string]Podcast)
	order := chart
	for _, r := range results {
		if r.ID <= 0 || r.Title == "" || !validPodcastURL(r.Feed) {
			continue
		}
		id := strconv.FormatInt(r.ID, 10)
		if chart == nil {
			// Apple search can also return matches outside the requested genre.
			if category != "" && !slices.Contains(r.Genres, category) {
				continue
			}
			order = append(order, id)
		}
		if !validPodcastURL(r.Artwork) {
			r.Artwork = ""
		}
		byID[id] = Podcast{ID: id, Title: r.Title, Author: r.Author, Category: r.Category, FeedURL: r.Feed, ArtworkURL: r.Artwork}
	}
	shows := []Podcast{}
	seen := make(map[string]bool)
	// Lookup order is arbitrary. Preserve gaps for shows without public feeds.
	for i, id := range order {
		show, ok := byID[id]
		if !ok || seen[show.FeedURL] {
			continue
		}
		seen[show.FeedURL] = true
		if chart != nil {
			show.Rank = i + 1
		}
		shows = append(shows, show)
	}
	return shows
}
