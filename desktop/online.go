package main

import (
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/egoist/mygo"
)

// Podcast 保存公开 RSS 节目的订阅信息。
type Podcast struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Author     string `json:"author"`
	FeedURL    string `json:"feedURL"`
	ArtworkURL string `json:"artworkURL"`
}

// publicJSON 拉取无凭证的公开 API，使用超时及响应大小限制。
func publicJSON(address string, target any) error {
	return fetchJSON(address, target, 20*time.Second)
}

func fetchJSON(address string, target any, timeout time.Duration) error {
	client := &http.Client{Timeout: timeout}
	req, err := http.NewRequest("GET", address, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "DSAudio/"+appVersion+" (Desktop)")
	resp, err := client.Do(req)
	if err != nil {
		return errors.New("online service unavailable")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("online service returned HTTP %d", resp.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 16<<20)).Decode(target)
}

// SearchPodcasts 通过 Apple Podcasts 公共接口搜索节目。
func (s *Service) SearchPodcasts(keyword string, country string) ([]Podcast, error) {
	if country == "" {
		country = "US"
	}
	var result struct {
		Results []struct {
			ID      int    `json:"collectionId"`
			Title   string `json:"collectionName"`
			Author  string `json:"artistName"`
			Feed    string `json:"feedUrl"`
			Artwork string `json:"artworkUrl600"`
		} `json:"results"`
	}
	address := "https://itunes.apple.com/search?" + url.Values{"term": {keyword}, "media": {"podcast"}, "entity": {"podcast"}, "country": {country}, "limit": {"40"}}.Encode()
	if err := publicJSON(address, &result); err != nil {
		return nil, err
	}
	shows := []Podcast{}
	for _, r := range result.Results {
		if r.Feed != "" {
			shows = append(shows, Podcast{ID: fmt.Sprint(r.ID), Title: r.Title, Author: r.Author, FeedURL: r.Feed, ArtworkURL: r.Artwork})
		}
	}
	return shows, nil
}

// PodcastEpisodes 解析公开 RSS 音频附件，不抓取节目授权范围以外的内容。
func (s *Service) PodcastEpisodes(show Podcast) ([]Song, error) {
	u, err := url.Parse(show.FeedURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return nil, errors.New("invalid podcast feed")
	}
	client := &http.Client{Timeout: 25 * time.Second}
	resp, err := client.Get(u.String())
	if err != nil {
		return nil, errors.New("podcast feed unavailable")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("podcast HTTP %d", resp.StatusCode)
	}
	var feed struct {
		Channel struct {
			Items []struct {
				Title     string `xml:"title"`
				GUID      string `xml:"guid"`
				Duration  string `xml:"duration"`
				Enclosure struct {
					URL string `xml:"url,attr"`
				} `xml:"enclosure"`
			} `xml:"item"`
		} `xml:"channel"`
	}
	if err = xml.NewDecoder(io.LimitReader(resp.Body, 24<<20)).Decode(&feed); err != nil {
		return nil, err
	}
	songs := []Song{}
	for _, item := range feed.Channel.Items {
		if item.Enclosure.URL == "" {
			continue
		}
		audioURL, err := url.Parse(item.Enclosure.URL)
		if err != nil || (audioURL.Scheme != "https" && audioURL.Scheme != "http") {
			continue
		}
		duration := 0.0
		for _, component := range strings.Split(strings.TrimSpace(item.Duration), ":") {
			seconds, _ := strconv.ParseFloat(component, 64)
			duration = duration*60 + seconds
		}
		songs = append(songs, Song{ID: fileID("podcast", audioURL.String()), ProfileID: "podcast", Title: item.Title, Artist: show.Author, Album: show.Title, Path: audioURL.String(), Artwork: show.ArtworkURL, Duration: duration})
	}
	s.mu.Lock()
	for _, song := range songs {
		s.songs[song.ID] = song
	}
	s.mu.Unlock()
	return songs, nil
}

// Subscribe 保存或移除播客订阅。
func (s *Service) Subscribe(show Podcast, enabled bool) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	result := []Podcast{}
	for _, p := range s.state.Podcasts {
		if p.ID != show.ID {
			result = append(result, p)
		}
	}
	if enabled {
		result = append(result, show)
	}
	s.state.Podcasts = result
	return s.saveLocked()
}

// OpenLink 仅允许打开公开网页和音乐搜索地址。
func (s *Service) OpenLink(address string) error {
	u, err := url.Parse(address)
	if err != nil || u.Hostname() == "" || (u.Scheme != "https" && u.Scheme != "http") {
		return errors.New("invalid website address")
	}
	return mygo.Shell.OpenExternal(u.String())
}

// SaveRadioStation registers a public stream without contacting it until Play.
func (s *Service) SaveRadioStation(name, address, replaceID string) (Song, error) {
	return s.SaveRadioEntry(name, address, replaceID, "", false)
}

// SaveRadioEntry keeps favorite-only streams independent from the manual list.
func (s *Service) SaveRadioEntry(name, address, replaceID, description string, favorite bool) (Song, error) {
	name = strings.TrimSpace(name)
	address = strings.TrimSpace(address)
	u, err := url.Parse(address)
	if name == "" || err != nil || u.Hostname() == "" || u.User != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return Song{}, errors.New("Enter a name and a valid HTTP or HTTPS stream URL")
	}
	song := Song{ID: fileID("radio", address), ProfileID: "radio", Title: name, Path: address, Album: "Radio", Artist: strings.TrimSpace(description)}
	s.mu.Lock()
	defer s.mu.Unlock()
	if favorite {
		for _, id := range s.state.Favorites {
			if id == song.ID {
				return Song{}, errors.New("Station already exists")
			}
		}
		if existing, ok := s.songs[song.ID]; ok {
			song = existing
		}
		ids, snapshots := s.state.Favorites, s.state.FavoriteSongs
		s.state.Favorites = append(ids, song.ID)
		s.state.FavoriteSongs = append(snapshots, song)
		if err := s.saveLocked(); err != nil {
			s.state.Favorites, s.state.FavoriteSongs = ids, snapshots
			return Song{}, err
		}
		s.songs[song.ID] = song
		return song, nil
	}
	previous := s.state.RadioStations
	next := append([]Song(nil), previous...)
	index := -1
	for i, existing := range previous {
		if existing.ID == replaceID {
			index = i
		} else if existing.ID == song.ID {
			return Song{}, errors.New("Station already exists")
		}
	}
	if replaceID == "" {
		next = append(next, song)
	} else if index >= 0 {
		next[index] = song
	} else {
		return Song{}, errors.New("Station not found")
	}
	s.state.RadioStations = next
	if err := s.saveLocked(); err != nil {
		s.state.RadioStations = previous
		return Song{}, err
	}
	s.songs[song.ID] = song
	return song, nil
}

// Removing a shortcut leaves existing playlists and playback alone.
func (s *Service) RemoveRadioStation(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	previous := s.state.RadioStations
	for i, song := range previous {
		if song.ID != id {
			continue
		}
		s.state.RadioStations = append(previous[:i:i], previous[i+1:]...)
		if err := s.saveLocked(); err != nil {
			s.state.RadioStations = previous
			return err
		}
		return nil
	}
	return errors.New("Station not found")
}
