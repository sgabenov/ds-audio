package main

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/egoist/mygo"
)

type RadioFeed struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Kind     string `json:"kind"`
	Value    string `json:"value"`
	Updated  int64  `json:"updated"`
	Stations []Song `json:"stations"`
}

const playlistLimit = 8 << 20

func readStationList(r io.Reader, base *url.URL) ([]Song, error) {
	data, err := io.ReadAll(io.LimitReader(r, playlistLimit+1))
	if err != nil || len(data) > playlistLimit {
		return nil, errors.New("Cannot read playlist (maximum 8 MB)")
	}
	text := strings.TrimSpace(strings.TrimPrefix(string(data), "\uFEFF"))
	if strings.Contains(text, "#EXT-X-") {
		return nil, errors.New("HLS segments are not a station list")
	}
	var songs []Song
	seen := map[string]bool{}
	add := func(raw, title string) {
		address := strings.TrimSpace(raw)
		if base != nil && !radioURL(address) && !strings.HasPrefix(address, "<") {
			if ref, e := base.Parse(address); e == nil {
				address = ref.String()
			}
		}
		if !radioURL(address) || seen[address] {
			return
		}
		seen[address] = true
		u, _ := url.Parse(address)
		if title = strings.TrimSpace(title); title == "" {
			title = u.Hostname()
		}
		songs = append(songs, Song{ID: fileID("radio", address), ProfileID: "radio", Title: title, Album: "Radio", Path: address})
	}
	lines := strings.Split(text, "\n")
	if strings.HasPrefix(strings.ToLower(text), "[playlist]") {
		fields := map[string]string{}
		var order []string
		for _, line := range lines {
			k, v, ok := strings.Cut(strings.TrimSpace(line), "=")
			if !ok {
				continue
			}
			k = strings.ToLower(strings.TrimSpace(k))
			fields[k] = v
			if i, err := strconv.Atoi(strings.TrimPrefix(k, "file")); strings.HasPrefix(k, "file") && err == nil && i > 0 {
				order = append(order, strconv.Itoa(i))
			}
		}
		for _, n := range order {
			add(fields["file"+n], fields["title"+n])
		}
	} else {
		title := ""
		for _, line := range lines {
			line = strings.TrimSpace(line)
			if strings.HasPrefix(line, "#EXTINF:") {
				_, title, _ = strings.Cut(line, ",")
				continue
			}
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			if radioURL(line) || strings.HasPrefix(text, "#EXTM3U") && title != "" {
				add(line, title)
			}
			title = ""
		}
	}
	if len(songs) == 0 {
		return nil, errors.New("No playable HTTP streams in this playlist")
	}
	return songs, nil
}

func fetchStationList(address string) ([]Song, error) {
	if !radioURL(address) {
		return nil, errors.New("Invalid playlist URL")
	}
	u, _ := url.Parse(address)
	if u.Host == "yp.shoutcast.com" {
		u.Scheme = "https"
	}
	client := &http.Client{Timeout: 12 * time.Second, Transport: radioTransport}
	resp, err := client.Get(u.String())
	if err != nil {
		return nil, errors.New("Playlist unavailable")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, errors.New("Playlist unavailable")
	}
	return readStationList(resp.Body, resp.Request.URL)
}

func (s *Service) ImportRadioList() (RadioFeed, error) {
	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{Title: "Import radio stations", Filters: []mygo.FileFilter{{Name: "Radio playlists", Extensions: []string{"m3u", "m3u8", "pls"}}}})
	if err != nil || len(paths) == 0 {
		return RadioFeed{}, err
	}
	return s.saveRadioFeed(filepath.Base(paths[0]), "file", paths[0])
}

func loadRadioFeed(kind, value string) ([]Song, error) {
	switch kind {
	case "file":
		f, err := os.Open(value)
		if err != nil {
			return nil, errors.New("Cannot open radio playlist")
		}
		defer f.Close()
		return readStationList(f, nil)
	case "playlist":
		return fetchStationList(value)
	case "tag", "name", "browser":
		var filter RadioFilter
		switch kind {
		case "tag":
			filter.Tag, filter.Exact = value, true
		case "name":
			filter.Name = value
		case "browser":
			if err := json.Unmarshal([]byte(value), &filter); err != nil || (filter.Name == "" && filter.Tag == "" && filter.BitrateMin == 0 && filter.Codec == "") {
				return nil, errors.New("Invalid radio filter")
			}
		}
		var songs []Song
		seen := map[string]bool{}
		for offset := 0; ; {
			page := RadioPage{}
			if err := page.searchStations(filter, offset); err != nil {
				return nil, err
			}
			before := len(songs)
			for _, song := range page.Stations {
				if !seen[song.ID] {
					songs = append(songs, song)
					seen[song.ID] = true
				}
			}
			if page.Next <= offset || len(songs) == before {
				break
			}
			offset = page.Next
		}
		if len(songs) == 0 {
			return nil, errors.New("No stations found")
		}
		return songs, nil
	}
	return nil, errors.New("Unknown radio source")
}

// Replace a saved list only after the entire refresh succeeds.
func (s *Service) SaveRadioFeed(name, kind, value string) (RadioFeed, error) {
	if kind == "file" {
		s.mu.Lock()
		allowed := false
		for _, f := range s.state.RadioFeeds {
			if f.Kind == "file" && f.Value == value {
				allowed = true
				break
			}
		}
		s.mu.Unlock()
		if !allowed {
			return RadioFeed{}, errors.New("Choose a playlist file first")
		}
	}
	return s.saveRadioFeed(name, kind, value)
}
func (s *Service) saveRadioFeed(name, kind, value string) (RadioFeed, error) {
	name, value = strings.TrimSpace(name), strings.TrimSpace(value)
	if name == "" || value == "" {
		return RadioFeed{}, errors.New("Enter a name and a radio source")
	}
	id := fileID("feed", kind+":"+value)
	stations, err := loadRadioFeed(kind, value)
	if err != nil {
		return RadioFeed{}, err
	}
	feed := RadioFeed{ID: id, Name: name, Value: value, Kind: kind, Updated: time.Now().UnixMilli(), Stations: stations}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err = s.replaceRadioFeed(id, &feed); err != nil {
		return RadioFeed{}, err
	}
	for _, song := range stations {
		s.songs[song.ID] = song
	}
	return feed, nil
}

func (s *Service) RemoveRadioFeed(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.replaceRadioFeed(id, nil)
}

func (s *Service) replaceRadioFeed(id string, feed *RadioFeed) error {
	before := s.state.RadioFeeds
	var updated []RadioFeed
	for _, item := range before {
		if item.ID != id {
			updated = append(updated, item)
		}
	}
	if feed != nil {
		updated = append(updated, *feed)
	}
	s.state.RadioFeeds = updated
	if err := s.saveLocked(); err != nil {
		s.state.RadioFeeds = before
		return err
	}
	return nil
}
