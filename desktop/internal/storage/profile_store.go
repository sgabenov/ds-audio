package storage

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"maps"
	"reflect"

	"github.com/synoapps/ds-audio/desktop/internal/library"
)

// The bridge needs isolated copies of nested slices and optional fields.
// Serialization here stays in memory and never defines the database schema.
func cloneState[T any](dst *T, src T) error {
	data, err := json.Marshal(src)
	if err != nil {
		return err
	}
	var copy T
	if err = json.Unmarshal(data, &copy); err != nil {
		return err
	}
	*dst = copy
	return nil
}

func EachRow(db songReader, query string, scan func(*sql.Rows) error, args ...any) error {
	rows, err := db.Query(query, args...)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		if err = scan(rows); err != nil {
			return err
		}
	}
	return rows.Err()
}

func Open(dir string) (*Store, library.State, error) {
	db, err := openDatabase(dir)
	if err != nil {
		return nil, library.State{}, err
	}
	if _, err = db.Exec(recoverySchema); err != nil {
		db.Close()
		return nil, library.State{}, err
	}
	store := &Store{db: db}
	var state library.State
	if err = readProfile(db, &state); err != nil {
		db.Close()
		return nil, library.State{}, err
	}
	if state.Settings == nil {
		state.Settings = map[string]string{}
	}
	if state.Stats == nil {
		state.Stats = map[string]library.SongStats{}
	}
	if state.QueueHistory == nil {
		state.QueueHistory = []library.QueueSnapshot{}
	}
	if state.Lyrics == nil {
		state.Lyrics = map[string]string{}
	}
	if state.Cached == nil {
		state.Cached = []library.Song{}
	}
	if state.Imports == nil {
		state.Imports = []library.Song{}
	}
	if state.History == nil {
		state.History = []library.Song{}
	}
	if state.Profiles == nil {
		state.Profiles = []library.Profile{}
	}
	if state.Playlists == nil {
		state.Playlists = []library.Playlist{}
	}
	if state.Favorites == nil {
		state.Favorites = []string{}
	}
	if state.Podcasts == nil {
		state.Podcasts = []library.Podcast{}
	}

	if err = cloneState(&store.committed, state); err != nil {
		db.Close()
		return nil, library.State{}, err
	}
	return store, state, nil
}

func readProfile(db *sql.DB, st *library.State) (err error) {
	if err = db.QueryRow("SELECT updated_at FROM metadata WHERE id=1").Scan(&st.UpdatedAt); err != nil {
		return err
	}
	st.Settings = map[string]string{}
	st.Stats = map[string]library.SongStats{}
	st.Lyrics = map[string]string{}
	for query, values := range map[string]map[string]string{"SELECT key,value FROM settings": st.Settings, "SELECT track_id,text FROM lyrics": st.Lyrics} {
		if err = EachRow(db, query, func(r *sql.Rows) error {
			var key, value string
			if err := r.Scan(&key, &value); err != nil {
				return err
			}
			values[key] = value
			return nil
		}); err != nil {
			return err
		}
	}
	if err = EachRow(db, "SELECT track_id,rating,rating_origin,play_count,last_played FROM stats", func(r *sql.Rows) error {
		var id string
		var v library.SongStats
		if err := r.Scan(&id, &v.Rating, &v.RatingOrigin, &v.PlayCount, &v.LastPlayed); err != nil {
			return err
		}
		st.Stats[id] = v
		return nil
	}); err != nil {
		return err
	}
	if err = EachRow(db, `SELECT id,provider,name,scheme,host,port,username,library_id,quick_connect_id,quick_connect,ignore_invalid_certificate,folder,base_path FROM profiles ORDER BY pos`, func(r *sql.Rows) error {
		var p library.Profile
		if err := r.Scan(&p.ID, &p.Provider, &p.Name, &p.Scheme, &p.Host, &p.Port, &p.Username, &p.LibraryID, &p.QuickConnectID, &p.IsQuickConnect, &p.IgnoreInvalidCertificate, &p.Folder, &p.BasePath); err != nil {
			return err
		}
		st.Profiles = append(st.Profiles, p)
		return nil
	}); err != nil {
		return err
	}
	for query, ids := range map[string]*[]string{"SELECT profile_id FROM signed_out ORDER BY pos": &st.SignedOut, "SELECT track_id FROM favorites ORDER BY pos": &st.Favorites} {
		if err = EachRow(db, query, func(r *sql.Rows) error {
			var id string
			if err := r.Scan(&id); err != nil {
				return err
			}
			*ids = append(*ids, id)
			return nil
		}); err != nil {
			return err
		}
	}
	if err = EachRow(db, "SELECT id,title,author,feed_url,artwork_url FROM podcasts ORDER BY pos", func(r *sql.Rows) error {
		var p library.Podcast
		if err := r.Scan(&p.ID, &p.Title, &p.Author, &p.FeedURL, &p.ArtworkURL); err != nil {
			return err
		}
		st.Podcasts = append(st.Podcasts, p)
		return nil
	}); err != nil {
		return err
	}
	if err = EachRow(db, "SELECT id,name,kind,value,updated FROM radio_feeds ORDER BY pos", func(r *sql.Rows) error {
		var f library.RadioFeed
		if err := r.Scan(&f.ID, &f.Name, &f.Kind, &f.Value, &f.Updated); err != nil {
			return err
		}
		st.RadioFeeds = append(st.RadioFeeds, f)
		return nil
	}); err != nil {
		return err
	}
	for i := range st.RadioFeeds {
		f := &st.RadioFeeds[i]
		if f.Stations, err = readSongs(db, "feed_stations", f.ID); err != nil {
			return err
		}
	}
	for kind, field := range userTracks(st) {
		if *field, err = readSongs(db, "user_tracks", kind); err != nil {
			return err
		}
	}
	if err = loadPlaylists(db, st); err != nil {
		return err
	}
	return EachRow(db, "SELECT "+queueColumns+" FROM queues WHERE slot>=0 ORDER BY slot", func(r *sql.Rows) error {
		q, err := scanQueue(r)
		if err != nil {
			return err
		}
		st.QueueHistory = append(st.QueueHistory, q)
		return nil
	})
}

func userTracks(st *library.State) map[string]*[]library.Song {
	return map[string]*[]library.Song{"stations": &st.RadioStations, "downloads": &st.Cached, "history": &st.History, "imports": &st.Imports, "favorites": &st.FavoriteSongs}
}

// Unchanged state shares immutable committed slices. Detach only the sections
// that changed. Publish the new snapshot after the transaction succeeds.
func syncSection[T any](next *[]T, live []T, write func() error) error {
	if reflect.DeepEqual(*next, live) {
		return nil
	}
	if err := write(); err != nil {
		return err
	}
	return cloneState(next, live)
}

func syncValues[T comparable](tx *sql.Tx, next *map[string]T, live map[string]T, remove, upsert string, args func(string, T) []any) error {
	prev := *next
	if maps.Equal(prev, live) {
		return nil
	}
	for k := range prev {
		if _, ok := live[k]; !ok {
			if _, err := tx.Exec(remove, k); err != nil {
				return err
			}
		}
	}
	for k, v := range live {
		if old, ok := prev[k]; ok && old == v {
			continue
		}
		if _, err := tx.Exec(upsert, args(k, v)...); err != nil {
			return err
		}
	}
	*next = maps.Clone(live)
	return nil
}

func writeProfile(tx *sql.Tx, next, live *library.State) error {
	next.UpdatedAt = live.UpdatedAt
	if _, err := tx.Exec("UPDATE metadata SET updated_at=? WHERE id=1", next.UpdatedAt); err != nil {
		return err
	}
	pair := func(k, v string) []any { return []any{k, v} }
	if err := syncValues(tx, &next.Settings, live.Settings, "DELETE FROM settings WHERE key=?", "INSERT OR REPLACE INTO settings VALUES(?,?)", pair); err != nil {
		return err
	}
	if err := syncValues(tx, &next.Lyrics, live.Lyrics, "DELETE FROM lyrics WHERE track_id=?", "INSERT OR REPLACE INTO lyrics VALUES(?,?)", pair); err != nil {
		return err
	}
	if err := syncValues(tx, &next.Stats, live.Stats, "DELETE FROM stats WHERE track_id=?", "INSERT OR REPLACE INTO stats VALUES(?,?,?,?,?)", func(id string, v library.SongStats) []any {
		return []any{id, v.Rating, v.RatingOrigin, v.PlayCount, v.LastPlayed}
	}); err != nil {
		return err
	}
	if err := syncSection(&next.Profiles, live.Profiles, func() error {
		if _, err := tx.Exec("DELETE FROM profiles"); err != nil {
			return err
		}
		for i, p := range live.Profiles {
			if _, err := tx.Exec("INSERT INTO profiles VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)", p.ID, i, p.Provider, p.Name, p.Scheme, p.Host, p.Port, p.Username, p.LibraryID, p.QuickConnectID, p.IsQuickConnect, p.IgnoreInvalidCertificate, p.Folder, p.BasePath); err != nil {
				return err
			}
		}
		if _, err := tx.Exec("DELETE FROM index_backup WHERE owner != 'local' AND owner NOT IN (SELECT id FROM profiles)"); err != nil {
			return err
		}
		// Drop only the detached server's library, never its playlist snapshots.
		if _, err := tx.Exec("DELETE FROM sources WHERE profile_id NOT IN (SELECT id FROM profiles)"); err != nil {
			return err
		}
		return pruneTracks(tx)
	}); err != nil {
		return err
	}
	for _, list := range []struct {
		table string
		prev  *[]string
		ids   []string
	}{{"signed_out", &next.SignedOut, live.SignedOut}, {"favorites", &next.Favorites, live.Favorites}} {
		if err := syncSection(list.prev, list.ids, func() error {
			if _, err := tx.Exec("DELETE FROM " + list.table); err != nil {
				return err
			}
			for i, id := range list.ids {
				if _, err := tx.Exec("INSERT INTO "+list.table+" VALUES(?,?)", i, id); err != nil {
					return err
				}
			}
			return nil
		}); err != nil {
			return err
		}
	}
	if err := syncSection(&next.Podcasts, live.Podcasts, func() error {
		if _, err := tx.Exec("DELETE FROM podcasts"); err != nil {
			return err
		}
		for i, p := range live.Podcasts {
			if _, err := tx.Exec("INSERT INTO podcasts VALUES(?,?,?,?,?,?)", p.ID, i, p.Title, p.Author, p.FeedURL, p.ArtworkURL); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		return err
	}
	if err := syncSection(&next.RadioFeeds, live.RadioFeeds, func() error {
		if _, err := tx.Exec("DELETE FROM radio_feeds"); err != nil {
			return err
		}
		for i, f := range live.RadioFeeds {
			if _, err := tx.Exec("INSERT INTO radio_feeds VALUES(?,?,?,?,?,?)", f.ID, i, f.Name, f.Kind, f.Value, f.Updated); err != nil {
				return err
			}
			if err := putSongs(tx, "feed_stations", f.ID, f.Stations); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		return err
	}
	old := userTracks(next)
	for kind, field := range userTracks(live) {
		if err := syncSection(old[kind], *field, func() error { return putSongs(tx, "user_tracks", kind, *field) }); err != nil {
			return err
		}
	}
	return syncSection(&next.Playlists, live.Playlists, func() error { return writePlaylists(tx, next.Playlists, live.Playlists) })
}

// Save rolls the live state back if any part of the transaction fails.
func (s *Store) Save(state *library.State, archived []library.Song) (err error) {
	defer func() {
		if err != nil {
			_ = cloneState(state, s.committed)
		}
	}()
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	next := s.committed
	if err = writeProfile(tx, &next, state); err != nil {
		return fmt.Errorf("save profile: %w", err)
	}
	if err = syncSection(&next.QueueHistory, state.QueueHistory, func() error { return writeArchive(tx, next.QueueHistory, state.QueueHistory, archived) }); err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	s.committed = next
	return nil
}
