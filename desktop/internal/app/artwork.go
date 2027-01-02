package app

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/providers"
	"github.com/synoapps/ds-audio/desktop/internal/providers/metadata"
	"github.com/synoapps/ds-audio/desktop/internal/providers/synology"
	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

type coverCache struct {
	dir     string
	mu      sync.Mutex
	records map[string]storage.CoverRecord
	loading map[string]chan struct{}
	cancel  context.CancelFunc
	timer   *time.Timer
	dirty   map[string]bool
	store   *storage.Store
	scope   string
	closed  bool
}

func coverKey(song Song) string {
	// The API has no artwork revision. Invalidate replaced tracks immediately.
	return storage.CoverHash([]byte(strings.Join([]string{song.ID, song.LibraryPath, song.Album, song.AlbumArtist, song.Title, fmt.Sprint(song.FileSize)}, "\x00")))
}

func (s *Service) coversLocked(p Profile) *coverCache {
	if p.Provider != "synologyAudioStation" {
		return nil
	}
	if s.covers == nil {
		s.covers = make(map[string]*coverCache)
	}
	if a := s.covers[p.ID]; a != nil {
		return a
	}
	scope := strings.Join([]string{p.ID, p.Scheme, p.Host, fmt.Sprint(p.Port), p.BasePath, p.Username, p.QuickConnectID}, "\x00")
	scope = storage.CoverHash([]byte(scope))
	a := &coverCache{dir: filepath.Join(s.dir, "Artwork", scope), scope: scope, store: s.store,
		loading: make(map[string]chan struct{}), records: s.store.CoverIndex(scope), dirty: make(map[string]bool)}
	s.covers[p.ID] = a
	return a
}

func (s *Service) songCovers(id string) *coverCache {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.covers[id] != nil {
		return s.covers[id]
	}
	for _, p := range s.state.Profiles {
		if p.ID == id {
			return s.coversLocked(p)
		}
	}
	return nil
}

// Batch index writes while syncing large libraries. The image files themselves
// are committed atomically before a record becomes visible.
func (a *coverCache) updateLocked(key string, record storage.CoverRecord) {
	if a.closed {
		return
	}
	a.records[key] = record
	a.dirty[key] = true
	if a.timer == nil {
		a.timer = time.AfterFunc(30*time.Second, a.flush)
	}
}

func (a *coverCache) flush() {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.timer != nil {
		a.timer.Stop()
		a.timer = nil
	}
	if len(a.dirty) == 0 {
		return
	}
	if a.store.SaveCovers(a.scope, a.records, a.dirty) == nil {
		clear(a.dirty)
	}
}

func (s *Service) stopCoversLocked(id string) {
	if a := s.covers[id]; a != nil {
		if a.cancel != nil {
			a.cancel()
		}
		a.mu.Lock()
		a.closed = true
		a.mu.Unlock()
		a.flush()
		delete(s.covers, id)
	}
}

func (s *Service) stopCovers() {
	s.mu.Lock()
	defer s.mu.Unlock()
	for id := range s.covers {
		s.stopCoversLocked(id)
	}
}

func (a *coverCache) blobPath(hash string) string {
	return filepath.Join(a.dir, hash+".img")
}

// Serve stale images immediately. Only the background sync revalidates them.
// A foreground request never starts a second fetch for a busy track.
func (a *coverCache) get(ctx context.Context, s *Service, song Song, background *providers.Client) ([]byte, error) {
	key := coverKey(song)
	for {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		a.mu.Lock()
		if a.closed {
			a.mu.Unlock()
			return nil, context.Canceled
		}
		rec, ok := a.records[key]
		wait := a.loading[key]
		a.mu.Unlock()
		age := time.Since(time.Unix(rec.Checked, 0))
		if ok && rec.Blob == "" && age < 24*time.Hour {
			return nil, metadata.ErrNoCover
		}
		if storage.ValidBlob(rec.Blob) {
			path := a.blobPath(rec.Blob)
			if background == nil {
				if data, err := os.ReadFile(path); err == nil && storage.CoverHash(data) == rec.Blob {
					return data, nil
				}
				rec.ETag = ""
			} else if info, err := os.Stat(path); err != nil || info.Size() == 0 {
				rec.ETag = ""
			} else if age < 30*24*time.Hour {
				return nil, nil
			}
		}
		if wait != nil {
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-wait:
				continue
			}
		}
		a.mu.Lock()
		if a.closed || a.loading[key] != nil || a.records[key].Checked != rec.Checked {
			a.mu.Unlock()
			continue
		}
		done := make(chan struct{})
		a.loading[key] = done
		a.mu.Unlock()
		defer func() { a.mu.Lock(); delete(a.loading, key); close(done); a.mu.Unlock() }()
		client := background
		if client == nil {
			var err error
			client, err = s.client(song.ProfileID)
			if err != nil {
				return nil, err
			}
		}
		return a.fetch(ctx, client, song, key, rec)
	}
}

func (a *coverCache) fetch(ctx context.Context, client *providers.Client, song Song, key string, rec storage.CoverRecord) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	resp, err := client.OpenMediaConditional(ctx, song, true, "", rec.ETag)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	now := time.Now().Unix()
	switch resp.StatusCode {
	case http.StatusNotModified:
		if rec.ETag == "" {
			return nil, metadata.ErrNoCover
		}
		rec.Checked = now
		a.mu.Lock()
		a.updateLocked(key, rec)
		a.mu.Unlock()
		return nil, nil
	case http.StatusNotFound, http.StatusNoContent:
		if rec.Blob == "" {
			a.mu.Lock()
			a.updateLocked(key, storage.CoverRecord{Checked: now})
			a.mu.Unlock()
		}
		return nil, metadata.ErrNoCover
	case http.StatusOK:
	default:
		return nil, errors.New("cover request failed")
	}
	const limit = 8 << 20
	data, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil || len(data) > limit || !strings.HasPrefix(http.DetectContentType(data), "image/") {
		return nil, errors.New("invalid cover")
	}
	hash := storage.CoverHash(data)
	dest := a.blobPath(hash)
	a.mu.Lock()
	defer a.mu.Unlock()
	if ctx.Err() != nil || a.closed {
		return nil, context.Canceled
	}
	if info, err := os.Stat(dest); err != nil || info.Size() != int64(len(data)) || rec.Blob == hash && rec.ETag == "" {
		if err := storage.WriteAtomicFile(dest, data); err != nil {
			return data, err
		}
	}
	a.updateLocked(key, storage.CoverRecord{Blob: hash, ETag: resp.Header.Get("ETag"), Checked: now})
	return data, nil
}

// Prioritize one track per album, then fill in the remaining song covers.
// Browsing, streaming, and manual downloads do not wait for this job.
func (s *Service) syncCoversLocked(c *providers.Client, songs []Song) <-chan struct{} {
	a := s.coversLocked(c.Profile())
	done := make(chan struct{})
	if a == nil {
		close(done)
		return done
	}
	if a.cancel != nil {
		a.cancel()
	}
	ctx, cancel := context.WithCancel(context.Background())
	a.cancel = cancel
	go func() {
		defer close(done)
		defer cancel()
		defer a.flush()
		seen := make(map[[2]string]bool)
		order := make([]int, 0, len(songs))
		var rest []int
		for i, song := range songs {
			album := [2]string{song.Album, song.AlbumArtist}
			if seen[album] {
				rest = append(rest, i)
			} else {
				order = append(order, i)
				seen[album] = true
			}
		}
		jobs := make(chan int)
		var workers sync.WaitGroup
		for range 3 {
			workers.Go(func() {
				failures := 0
				for i := range jobs {
					_, err := a.get(ctx, s, songs[i], c)
					if err == nil || errors.Is(err, metadata.ErrNoCover) {
						failures = 0
						continue
					}
					failures++
					if failures >= 5 || errors.Is(err, synology.ErrOTP) {
						cancel()
						return
					}
					select {
					case <-ctx.Done():
						return
					case <-time.After(time.Second):
					}
				}
			})
		}
	send:
		for _, i := range append(order, rest...) {
			select {
			case <-ctx.Done():
				break send
			case jobs <- i:
			}
		}
		close(jobs)
		workers.Wait()
		if ctx.Err() == nil {
			a.prune(ctx, songs)
		}
	}()
	return done
}

func (a *coverCache) prune(ctx context.Context, songs []Song) {
	current := make(map[string]bool, len(songs))
	for _, song := range songs {
		current[coverKey(song)] = true
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if ctx.Err() != nil {
		return
	}
	keep := make(map[string]bool)
	for key, r := range a.records {
		if !current[key] && time.Since(time.Unix(r.Checked, 0)) > 30*24*time.Hour {
			delete(a.records, key)
			a.dirty[key] = true
		} else {
			keep[r.Blob] = true
		}
	}
	files, _ := os.ReadDir(a.dir)
	for _, file := range files {
		hash, ok := strings.CutSuffix(file.Name(), ".img")
		if ok && storage.ValidBlob(hash) && !keep[hash] {
			_ = os.Remove(a.blobPath(hash))
		}
	}
}

func serveCover(w http.ResponseWriter, r *http.Request, data []byte) {
	w.Header().Set("Content-Type", http.DetectContentType(data))
	w.Header().Set("Cache-Control", "private, max-age=3600")
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(data))
}
