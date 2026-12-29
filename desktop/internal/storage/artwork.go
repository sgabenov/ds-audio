package storage

// DSM supplies a song-specific cover, even for songs on the same album.
// Keep identity and validators per song, but store equal images only once.
type CoverRecord struct {
	Blob    string `json:"blob,omitempty"`
	ETag    string `json:"etag,omitempty"`
	Checked int64  `json:"checked"`
}

func (s *Store) CoverIndex(scope string) map[string]CoverRecord {
	records := make(map[string]CoverRecord)
	rows, err := s.db.Query("SELECT track_key,blob,etag,checked FROM cover_index WHERE scope=?", scope)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var key string
			var rec CoverRecord
			if rows.Scan(&key, &rec.Blob, &rec.ETag, &rec.Checked) == nil {
				records[key] = rec
			}
		}
	}
	return records
}

func (s *Store) SaveCovers(scope string, records map[string]CoverRecord, dirty map[string]bool) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for key := range dirty {
		if rec, ok := records[key]; ok {
			_, err = tx.Exec("INSERT OR REPLACE INTO cover_index(scope,track_key,blob,etag,checked) VALUES(?,?,?,?,?)", scope, key, rec.Blob, rec.ETag, rec.Checked)
		} else {
			_, err = tx.Exec("DELETE FROM cover_index WHERE scope=? AND track_key=?", scope, key)
		}
		if err != nil {
			return err
		}
	}
	return tx.Commit()
}
