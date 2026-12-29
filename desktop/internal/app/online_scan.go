package app

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/dhowden/tag"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/metadata"
	"github.com/sgabenov/ds-audio/desktop/internal/storage"
)

type OnlineMatch struct {
	Artist     string                   `json:"artist"`
	Provider   string                   `json:"provider"`
	Candidates []metadata.CatalogArtist `json:"candidates"`
}
type OnlineReview struct {
	Running bool           `json:"running"`
	Total   int            `json:"total"`
	Checked int            `json:"checked"`
	Failed  int            `json:"failed"`
	Found   map[string]int `json:"found"`
	Choices []OnlineMatch  `json:"choices"`
}
type stagedItem struct {
	query                     metadata.Lookup
	provider, file, lyricFile string
}
type onlineScan struct {
	mu     sync.Mutex
	cancel context.CancelFunc
	dir    string
	status OnlineReview
	items  []stagedItem
}

func (s *Service) OnlineProgress() OnlineReview {
	j := &s.scan
	j.mu.Lock()
	defer j.mu.Unlock()
	r := j.status
	r.Found = map[string]int{}
	for _, v := range j.items {
		r.Found[v.query.Kind]++
	}
	if r.Running {
		r.Choices = nil
	} else {
		r.Choices = slices.Clone(r.Choices)
	}
	return r
}
func (j *onlineScan) clear() {
	if j.cancel != nil {
		j.cancel()
	}
	if j.dir != "" {
		_ = os.RemoveAll(j.dir)
	}
	j.cancel = nil
	j.dir = ""
	j.status = OnlineReview{}
	j.items = nil
}
func (s *Service) CancelOnlineScan() {
	j := &s.scan
	j.mu.Lock()
	defer j.mu.Unlock()
	j.clear()
}

type scanTask struct {
	q    metadata.Lookup
	song Song
}

func (s *Service) StartOnlineScan(scope, mode string, kinds []string) error {
	if s.isOffline() || !slices.Contains([]string{"missing", "stale", "all"}, mode) {
		return errConnect
	}
	s.accounts.edit.Lock()
	defer s.accounts.edit.Unlock()
	p := s.onlinePlan()
	j := &s.scan
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.dir != "" {
		return errors.New("Review pending")
	}
	dir, err := os.MkdirTemp(s.dir, ".review-*")
	if err != nil {
		return err
	}
	ctx, cancel := context.WithCancel(context.Background())
	j.dir = dir
	j.cancel = cancel
	j.status = OnlineReview{Running: true}
	s.mu.Lock()
	var library []Song
	if scope == "all" || scope == "local" {
		library = append(library, s.state.Imports...)
	}
	profiles := slices.Clone(s.state.Profiles)
	s.mu.Unlock()
	go func() {
		for _, profile := range profiles {
			if ctx.Err() != nil {
				return
			}
			if scope != "all" && profile.ID != scope {
				continue
			}
			tracks, err := s.store.ReadLibrary(profile.ID, 0)
			if err != nil {
				j.mu.Lock()
				if ctx.Err() == nil {
					j.status.Failed++
				}
				j.mu.Unlock()
				continue
			}
			library = append(library, tracks...)
		}
		var tasks []scanTask
		seen := map[string]bool{}
		for _, kind := range []string{"artist", "releases", "photos", "covers", "lyrics"} {
			if !slices.Contains(kinds, kind) || len(p.Order(kind)) == 0 {
				continue
			}
			for _, song := range library {
				if song.ProfileID == "radio" || song.ProfileID == "podcast" {
					continue
				}
				q := metadata.Lookup{Kind: kind, Artist: strings.TrimSpace(song.Artist)}
				if kind == "covers" {
					q = metadata.AlbumLookup(song)
					if q.Album == "" {
						continue
					}
				}
				if q.Artist == "" {
					continue
				}
				key := q.Key("")
				if kind == "lyrics" {
					key = s.lyricCachePath(song)
				}
				if !seen[key] {
					seen[key] = true
					tasks = append(tasks, scanTask{q, song})
				}
			}
		}
		j.mu.Lock()
		if ctx.Err() != nil {
			j.mu.Unlock()
			return
		}
		j.status.Total = len(tasks)
		j.mu.Unlock()
		for _, task := range tasks {
			if ctx.Err() != nil {
				return
			}
			// Stop using a source as soon as it is disabled, even if Settings
			// changed after the user put this scan in the background.
			s.mu.Lock()
			current := metadata.Plan{Settings: s.state.Settings, Last: p.Last, Fan: p.Fan}
			stop := s.offlineLocked() || !slices.Equal(current.Order(task.q.Kind), p.Order(task.q.Kind))
			s.mu.Unlock()
			if stop {
				break
			}
			item, data, choices, e := s.scanItem(task, p, mode)
			j.mu.Lock()
			if ctx.Err() != nil {
				j.mu.Unlock()
				return
			}
			j.status.Checked++
			if len(choices) > 0 {
				j.status.Choices = append(j.status.Choices, OnlineMatch{task.q.Artist, item.provider, choices})
			} else if len(data) > 0 && e == nil {
				item.file = filepath.Join(dir, strconv.Itoa(len(j.items)))
				if e = os.WriteFile(item.file, data, 0600); e == nil {
					j.items = append(j.items, item)
				}
			}
			if e != nil && !metadata.IsMissing(e) {
				j.status.Failed++
			}
			j.mu.Unlock()
			if task.q.Kind == "lyrics" && item.lyricFile != "" {
				select {
				case <-ctx.Done():
					return
				case <-time.After(time.Second):
				}
			}
		}
		j.mu.Lock()
		if ctx.Err() == nil {
			j.status.Running = false
			if j.status.Total == 0 && j.status.Failed == 0 {
				j.clear()
			}
		}
		j.mu.Unlock()
	}()
	return nil
}

func (s *Service) scanItem(task scanTask, p metadata.Plan, mode string) (stagedItem, []byte, []metadata.CatalogArtist, error) {
	q, song := task.q, task.song
	item := stagedItem{query: q}
	if q.Kind == "lyrics" {
		s.mu.Lock()
		_, custom := s.state.Lyrics[song.ID]
		s.mu.Unlock()
		path := s.lyricCachePath(song)
		if custom {
			return item, nil, nil, nil
		}
		if info, err := os.Stat(path); err == nil && (mode == "missing" || mode == "stale" && time.Since(info.ModTime()) < 30*24*time.Hour) {
			return item, nil, nil, nil
		}
		original, err := s.sourceLyrics(song)
		if err != nil || original.Text != "" {
			return item, nil, nil, err
		}
		item.lyricFile = path
		r, err := s.findLyrics(song, true, false)
		return item, []byte(r.Text), nil, err
	}
	if mode != "all" && len(s.catalog.Existing(q, p, mode == "stale")) > 0 {
		return item, nil, nil, nil
	}
	if q.Kind == "photos" && metadata.HasPortrait(song, q.Artist) {
		return item, nil, nil, nil
	}
	if q.Kind == "covers" && s.hasOriginalCover(song) {
		return item, nil, nil, nil
	}
	data, provider, err := s.catalog.LookupOnline(q, p, true)
	item.provider = provider
	if q.Kind == "releases" && len(data) > 0 {
		var d metadata.Discography
		if err = json.Unmarshal(data, &d); err == nil && len(d.Candidates) > 0 {
			return item, nil, d.Candidates, nil
		}
	}
	return item, data, nil, err
}
func (s *Service) hasOriginalCover(song Song) bool {
	if song.ProfileID == "local" {
		f, err := os.Open(song.Path)
		if err != nil {
			return false
		}
		defer f.Close()
		m, e := tag.ReadFrom(f)
		return e == nil && m.Picture() != nil
	}
	if _, e := os.Stat(s.downloadPath(song) + ".cover"); e == nil {
		return true
	}
	if a := s.songCovers(song.ProfileID); a != nil {
		a.mu.Lock()
		defer a.mu.Unlock()
		return a.records[coverKey(song)].Blob != ""
	}
	return false
}

// Apply only the reviewed cache entries. No audio, source tags or server records are modified.
func (s *Service) ApplyOnlineScan(kinds []string, choices map[string]string) (int, error) {
	p := s.onlinePlan()
	j := &s.scan
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.dir == "" || j.status.Running {
		return 0, errConnect
	}
	count := 0
	if slices.Contains(kinds, "releases") {
		for _, m := range j.status.Choices {
			id := choices[m.Artist]
			if id != "" && s.isOffline() {
				return count, errConnect
			}
			if id == "" || !slices.ContainsFunc(m.Candidates, func(a metadata.CatalogArtist) bool { return a.ID == id }) {
				continue
			}
			q := metadata.Lookup{Kind: "releases", Artist: m.Artist, SelectedID: id, SelectedProvider: m.Provider}
			// Network requests can take seconds. Allow shutdown and cancellation
			// while resolving a namesake and ignore results for a discarded job.
			dir := j.dir
			j.mu.Unlock()
			data, _, err := s.catalog.LookupOnline(q, p, true)
			j.mu.Lock()
			if err != nil || j.dir != dir {
				return count, errConnect
			}
			q.SelectedID = ""
			if err = s.catalog.StoreLookup(q, m.Provider, data); err != nil {
				return count, err
			}
			count++
		}
	}
	for _, item := range j.items {
		if !slices.Contains(kinds, item.query.Kind) {
			continue
		}
		data, err := os.ReadFile(item.file)
		if err != nil {
			return count, err
		}
		if item.lyricFile != "" {
			err = storage.WriteAtomicFile(item.lyricFile, data)
		} else {
			err = s.catalog.StoreLookup(item.query, item.provider, data)
		}
		if err != nil {
			return count, err
		}
		count++
	}
	j.clear()
	return count, nil
}
