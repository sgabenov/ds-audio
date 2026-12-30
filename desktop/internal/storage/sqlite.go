package storage

import (
	"database/sql"
	_ "embed"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	_ "modernc.org/sqlite"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

//go:embed schema.sql
var schema string

const schemaVersion = 1

var ErrNewProfile = errors.New("profile requires a newer DS Audio version")

func openDatabase(dir string) (*sql.DB, error) {
	path, err := filepath.Abs(filepath.Join(dir, "dsaudio.sqlite"))
	if err != nil {
		return nil, err
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		return nil, err
	}
	if err = f.Close(); err != nil {
		return nil, err
	}
	uri := url.URL{Scheme: "file", Path: "/" + strings.TrimPrefix(filepath.ToSlash(path), "/")}
	// Apply connection-local options to every pooled connection. Acquire the
	// write lock before reading any state in a read-modify-write transaction.
	db, err := sql.Open("sqlite", uri.String()+"?_pragma=busy_timeout(5000)&_pragma=foreign_keys(1)&_txlock=immediate")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(4)
	if err = initDatabase(db); err == nil {
		// Optional tags extend old profiles without changing the v1 song_details
		// column order expected by previous clients.
		_, err = db.Exec(`CREATE TABLE IF NOT EXISTS track_search_tags (
   track INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
   bpm INTEGER NOT NULL, comment TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS playlist_artwork (
   id TEXT PRIMARY KEY REFERENCES playlists(id) ON DELETE CASCADE, artwork TEXT NOT NULL);
   CREATE VIEW IF NOT EXISTS searchable_songs AS
   SELECT d.*,coalesce(x.bpm,0) AS bpm,coalesce(x.comment,'') AS comment
   FROM song_details d LEFT JOIN track_search_tags x ON x.track=d.revision_id;`)
	}
	if err != nil {
		db.Close()
		return nil, fmt.Errorf("open DS Audio database: %w", err)
	}
	return db, nil
}

func initDatabase(db *sql.DB) error {
	var version int
	if err := db.QueryRow("PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	if version > schemaVersion {
		return ErrNewProfile
	}
	var mode string
	if err := db.QueryRow("PRAGMA journal_mode=WAL").Scan(&mode); err != nil {
		return err
	}
	if mode != "wal" {
		return errors.New("SQLite WAL mode unavailable")
	}
	if version == 0 {
		tx, err := db.Begin()
		if err != nil {
			return err
		}
		defer tx.Rollback()
		if _, err = tx.Exec(schema); err != nil {
			return err
		}
		if _, err = tx.Exec(fmt.Sprintf("PRAGMA user_version=%d", schemaVersion)); err != nil {
			return err
		}
		return tx.Commit()
	}
	var result string
	if err := db.QueryRow("PRAGMA quick_check(1)").Scan(&result); err != nil {
		return err
	}
	if result != "ok" {
		return errors.New("SQLite integrity check failed")
	}
	return nil
}

// Store owns the connection pool and the last committed profile.
// The app serializes profile changes and may read caches concurrently.
type Store struct {
	db        *sql.DB
	committed library.State
}

func (s *Store) DB() *sql.DB { return s.db }

func (s *Store) Close() error { return s.db.Close() }
