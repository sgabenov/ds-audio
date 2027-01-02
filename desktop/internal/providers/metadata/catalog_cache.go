package metadata

import (
	"database/sql"
	"encoding/json"
	"errors"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

const (
	catalogTTL = 24 * time.Hour
	artworkTTL = 30 * catalogTTL
)

var ErrNoCover = errors.New("no artwork")

func New(dir string, db *sql.DB) *Catalog { return &Catalog{dir: dir, db: db} }

type Catalog struct {
	dir     string
	db      *sql.DB
	pending sync.Map
	prune   sync.Once
}
type catalogRequest struct {
	done chan struct{}
	data []byte
	err  error
}

func (s *Catalog) catalogFile(key, hash string) string {
	group := "Albums"
	if strings.HasPrefix(key, "portrait:") {
		group = "Artists"
	}
	return filepath.Join(s.dir, "Artwork", group, hash+".img")
}

func (s *Catalog) readCatalogEntry(key string) ([]byte, int64, int64) {
	var response []byte
	var hash string
	var fetched, retry int64
	if err := s.db.QueryRow("SELECT response,coalesce(image_hash,''),fetched_at,retry_after FROM catalog_cache WHERE cache_key=?", key).Scan(&response, &hash, &fetched, &retry); err != nil {
		return nil, 0, 0
	}
	if storage.ValidBlob(hash) {
		data, err := os.ReadFile(s.catalogFile(key, hash))
		if err != nil || storage.CoverHash(data) != hash {
			return nil, 0, 0
		}
		response = data
	} else if strings.HasPrefix(key, "artist:") && len(response) > 0 {
		var details string
		if json.Unmarshal(response, &details) != nil {
			return nil, 0, 0
		}
		response = []byte(details)
	}
	return response, fetched, retry
}

func (s *Catalog) storeCatalog(key string, data []byte, image bool) error {
	var text, hash any
	if image {
		digest := storage.CoverHash(data)
		if err := storage.WriteAtomicFile(s.catalogFile(key, digest), data); err != nil {
			return err
		}
		hash = digest
	} else if strings.HasPrefix(key, "artist:") {
		raw, _ := json.Marshal(string(data))
		text = string(raw)
	} else {
		text = string(data)
	}
	_, err := s.db.Exec("INSERT OR REPLACE INTO catalog_cache(cache_key,response,image_hash,fetched_at) VALUES(?,?,?,?)", key, text, hash, time.Now().UnixMilli())
	return err
}

func (s *Catalog) pruneCatalog() {
	_, err := s.db.Exec("DELETE FROM catalog_cache WHERE fetched_at<? AND retry_after<?", time.Now().Add(-2*artworkTTL).UnixMilli(), time.Now().UnixMilli())
	if err != nil {
		return
	}
	live := map[string]bool{}
	err = storage.EachRow(s.db, "SELECT cache_key,image_hash FROM catalog_cache WHERE image_hash IS NOT NULL", func(r *sql.Rows) error {
		var key, hash string
		if err := r.Scan(&key, &hash); err != nil {
			return err
		}
		live[s.catalogFile(key, hash)] = true
		return nil
	})
	if err != nil {
		return
	}
	for _, group := range []string{"Albums", "Artists"} {
		dir := filepath.Join(s.dir, "Artwork", group)
		files, _ := os.ReadDir(dir)
		for _, file := range files {
			name := filepath.Join(dir, file.Name())
			if live[name] || !strings.HasSuffix(name, ".img") || !storage.ValidBlob(strings.TrimSuffix(file.Name(), ".img")) {
				continue
			}
			if info, err := file.Info(); err == nil && time.Since(info.ModTime()) > artworkTTL {
				_ = os.Remove(name)
			}
		}
	}
}

// No database lock is held while a provider responds. A redraw joins an
// outstanding request, while cached-only mode never waits for the network.
func (s *Catalog) cachedCatalog(key string, ttl time.Duration, fetch func() ([]byte, error)) ([]byte, error) {
	if fetch == nil {
		data, _, _ := s.readCatalogEntry(key)
		if len(data) == 0 {
			return nil, ErrNoCover
		}
		return data, nil
	}
	flight := &catalogRequest{done: make(chan struct{})}
	if existing, loaded := s.pending.LoadOrStore(key, flight); loaded {
		other := existing.(*catalogRequest)
		<-other.done
		return other.data, other.err
	}
	defer s.pending.Delete(key)
	defer close(flight.done)
	s.prune.Do(s.pruneCatalog)
	flight.data, flight.err = s.readCatalog(key, ttl, fetch)
	return flight.data, flight.err
}

func (s *Catalog) readCatalog(key string, ttl time.Duration, fetch func() ([]byte, error)) ([]byte, error) {
	stale, fetched, retry := s.readCatalogEntry(key)
	if len(stale) > 0 && (time.Since(time.UnixMilli(fetched)) < ttl || retry > time.Now().UnixMilli()) {
		return stale, nil
	}
	if retry > time.Now().UnixMilli() {
		return nil, ErrNoCover
	}
	data, err := fetch()
	if err != nil {
		if ttl == artworkTTL {
			_, _ = s.db.Exec(`INSERT INTO catalog_cache(cache_key,fetched_at,retry_after) VALUES(?,0,?)
   ON CONFLICT(cache_key) DO UPDATE SET retry_after=excluded.retry_after`, key, time.Now().Add(time.Hour).UnixMilli())
		}
		if len(stale) > 0 {
			return stale, nil
		}
		return nil, err
	}
	if len(data) > 0 {
		s.storeCatalog(key, data, ttl == artworkTTL)
	}
	return data, nil
}

func cachedJSON[T any](s *Catalog, key string, fetch func() (T, error)) (T, error) {
	var result T
	data, err := s.cachedCatalog(key, catalogTTL, func() ([]byte, error) {
		value, err := fetch()
		if err != nil {
			return nil, err
		}
		return json.Marshal(value)
	})
	if err != nil {
		return result, err
	}
	if err = json.Unmarshal(data, &result); err != nil {
		_, _ = s.db.Exec("DELETE FROM catalog_cache WHERE cache_key=?", key)
		return result, catalogUnavailable
	}
	return result, nil
}

// Provider IDs distinguish namesakes. The query cache can contain unresolved
// candidates, but only a resolved artist can replace the release index.
func (s *Catalog) indexDiscography(name string, d Discography) error {
	if d.ArtistID == "" || len(d.Releases) == 0 {
		return nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if d.profile.name != "" {
		name = d.profile.name
	}
	_, err = tx.Exec(`INSERT INTO online_artists(provider,artist_id,name,description,annotation,updated_at)
 VALUES(?,?,?,NULLIF(?,''),NULLIF(?,''),?)
 ON CONFLICT(provider,artist_id) DO UPDATE SET name=excluded.name,
 description=COALESCE(excluded.description,online_artists.description),
 annotation=COALESCE(excluded.annotation,online_artists.annotation),updated_at=excluded.updated_at`,
		d.Source, d.ArtistID, name, d.profile.description, d.profile.annotation, d.UpdatedAt)
	if err != nil {
		return err
	}
	if _, err = tx.Exec("DELETE FROM online_albums WHERE provider=? AND artist_id=?", d.Source, d.ArtistID); err != nil {
		return err
	}
	stmt, err := tx.Prepare(`INSERT OR REPLACE INTO online_albums(provider,artist_id,release_id,title,year,kind,artwork_key,link,updated_at)
 VALUES(?,?,?,?,?,?,NULLIF(?,''),?,?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, r := range d.Releases {
		key := ""
		if id, ok := strings.CutPrefix(r.Art, "music://localhost/catalog/"); ok && id != "" {
			key = "art:" + id
		}
		if _, err = stmt.Exec(d.Source, d.ArtistID, path.Base(r.Link), r.Title, r.Year, r.Kind, key, r.Link, d.UpdatedAt); err != nil {
			return err
		}
	}
	return tx.Commit()
}
