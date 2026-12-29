package storage

import (
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

// The list tables store ordered references. Each physical track revision
// can be shared by multiple sources, playlists and queue positions.
type albumKey struct {
	name   string
	artist int64
	year   int
}

type trackWriter struct {
	tx           *sql.Tx
	names        map[[2]string]int64
	albums       map[albumKey]int64
	find, insert *sql.Stmt
}

func (w *trackWriter) nameID(table, name string) (int64, error) {
	key := [2]string{table, name}
	if id, ok := w.names[key]; ok {
		return id, nil
	}
	if _, err := w.tx.Exec("INSERT INTO "+table+"(name) VALUES(?) ON CONFLICT DO NOTHING", name); err != nil {
		return 0, err
	}
	var id int64
	if err := w.tx.QueryRow("SELECT id FROM "+table+" WHERE name=?", name).Scan(&id); err != nil {
		return 0, err
	}
	w.names[key] = id
	return id, nil
}

func (w *trackWriter) albumID(key albumKey) (int64, error) {
	if id, ok := w.albums[key]; ok {
		return id, nil
	}
	if _, err := w.tx.Exec("INSERT INTO albums(name,artist_id,year) VALUES(?,?,?) ON CONFLICT DO NOTHING", key.name, key.artist, key.year); err != nil {
		return 0, err
	}
	var id int64
	if err := w.tx.QueryRow("SELECT id FROM albums WHERE name=? AND artist_id=? AND year=?", key.name, key.artist, key.year).Scan(&id); err != nil {
		return 0, err
	}
	w.albums[key] = id
	return id, nil
}

func (w *trackWriter) trackID(t *library.Song) (int64, error) {
	// JSON is used only for a deterministic in-memory fingerprint. All tags
	// and audio properties are stored in typed columns.
	data, err := json.Marshal(t)
	if err != nil {
		return 0, err
	}
	digest := sha256.Sum256(data)
	var id int64
	err = w.find.QueryRow(digest[:]).Scan(&id)
	if !errors.Is(err, sql.ErrNoRows) {
		return id, err
	}
	artist, err := w.nameID("artists", t.Artist)
	if err != nil {
		return 0, err
	}
	credit := artist
	if t.AlbumArtist != "" {
		credit, err = w.nameID("artists", t.AlbumArtist)
		if err != nil {
			return 0, err
		}
	}
	album, err := w.albumID(albumKey{t.Album, credit, t.Year})
	if err != nil {
		return 0, err
	}
	genre, err := w.nameID("genres", t.Genre)
	if err != nil {
		return 0, err
	}
	composer, err := w.nameID("composers", t.Composer)
	if err != nil {
		return 0, err
	}
	result, err := w.insert.Exec(digest[:], t.ID, t.ProfileID, t.Title, artist, album, t.AlbumArtist != "", genre, composer, t.StationRating, t.LibraryPath, t.FileSize, t.Duration, t.Track, t.Codec, t.Artwork, t.Path, t.Disc, t.Bitrate, t.SampleRate, t.TrackGain, t.AlbumGain, t.TrackPeak, t.AlbumPeak, t.AddedAt)
	if err != nil {
		return 0, err
	}
	id, err = result.LastInsertId()
	if err == nil && (t.BPM != 0 || t.Comment != "") {
		_, err = w.tx.Exec("INSERT INTO track_search_tags(track,bpm,comment) VALUES(?,?,?)", id, t.BPM, t.Comment)
	}
	return id, err
}

// table is always a constant from the schema. Owners are bound parameters.
func putSongs(tx *sql.Tx, table, owner string, songs []library.Song) error {
	if _, err := tx.Exec("DELETE FROM "+table+" WHERE owner=?", owner); err != nil {
		return err
	}
	if len(songs) == 0 {
		return nil
	}
	w := trackWriter{tx: tx, names: make(map[[2]string]int64), albums: make(map[albumKey]int64)}
	var err error
	w.find, err = tx.Prepare("SELECT id FROM tracks WHERE revision=?")
	if err != nil {
		return err
	}
	defer w.find.Close()
	w.insert, err = tx.Prepare(`INSERT INTO tracks(revision,track_id,profile_id,title,artist_id,album_id,
 has_album_artist,genre_id,composer_id,station_rating,library_path,file_size,duration,track_no,codec,artwork,path,
 disc,bitrate,sample_rate,track_gain,album_gain,track_peak,album_peak,added_at)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
	if err != nil {
		return err
	}
	defer w.insert.Close()
	link, err := tx.Prepare("INSERT INTO " + table + "(owner,pos,track) VALUES(?,?,?)")
	if err != nil {
		return err
	}
	defer link.Close()
	for i := range songs {
		id, err := w.trackID(&songs[i])
		if err != nil {
			return err
		}
		if _, err = link.Exec(owner, i, id); err != nil {
			return err
		}
	}
	return nil
}

type songReader interface {
	Query(string, ...any) (*sql.Rows, error)
}
type scanner interface{ Scan(...any) error }

func scanSong(row scanner) (library.Song, error) {
	var s library.Song
	var id int64
	err := row.Scan(&id, &s.ID, &s.ProfileID, &s.Title, &s.Artist, &s.Album, &s.Genre, &s.Composer, &s.StationRating,
		&s.LibraryPath, &s.FileSize, &s.Duration, &s.Track, &s.Codec, &s.Artwork, &s.Path, &s.AlbumArtist, &s.Year, &s.Disc,
		&s.Bitrate, &s.SampleRate, &s.TrackGain, &s.AlbumGain, &s.TrackPeak, &s.AlbumPeak, &s.AddedAt, &s.BPM, &s.Comment)
	return s, err
}

func readSongs(db songReader, table, owner string) ([]library.Song, error) {
	return querySongs(db, "SELECT d.* FROM "+table+" l JOIN searchable_songs d ON d.revision_id=l.track WHERE l.owner=? ORDER BY l.pos", owner)
}

func querySongs(db songReader, query string, args ...any) ([]library.Song, error) {
	rows, err := db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	songs := []library.Song{}
	for rows.Next() {
		song, err := scanSong(rows)
		if err != nil {
			return nil, err
		}
		songs = append(songs, song)
	}
	return songs, rows.Err()
}

// Drop obsolete revisions after bulk replacements, never tracks referenced
// by an offline playlist, a download or a historical queue.
func pruneTracks(tx *sql.Tx) error {
	_, err := tx.Exec(`DELETE FROM tracks WHERE
 NOT EXISTS (SELECT 1 FROM backup_tracks WHERE track=tracks.id) AND
 NOT EXISTS (SELECT 1 FROM library_tracks WHERE track=tracks.id) AND
 NOT EXISTS (SELECT 1 FROM user_tracks WHERE track=tracks.id) AND
 NOT EXISTS (SELECT 1 FROM queue_tracks WHERE track=tracks.id) AND
 NOT EXISTS (SELECT 1 FROM playlist_tracks WHERE track=tracks.id) AND
 NOT EXISTS (SELECT 1 FROM feed_stations WHERE track=tracks.id);
 DELETE FROM albums WHERE id NOT IN (SELECT album_id FROM tracks);
 DELETE FROM genres WHERE id NOT IN (SELECT genre_id FROM tracks);
 DELETE FROM composers WHERE id NOT IN (SELECT composer_id FROM tracks);
 DELETE FROM artists WHERE id NOT IN (SELECT artist_id FROM tracks UNION SELECT artist_id FROM albums);`)
	return err
}
