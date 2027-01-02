package storage

import (
	"database/sql"
	"reflect"
	"strings"

	"github.com/synoapps/ds-audio/desktop/internal/library"
)

func loadPlaylists(db *sql.DB, st *library.State) error {
	err := EachRow(db, "SELECT id,name,coalesce(artwork,'') FROM playlists LEFT JOIN playlist_artwork USING(id) ORDER BY pos", func(r *sql.Rows) error {
		var p library.Playlist
		if err := r.Scan(&p.ID, &p.Name, &p.Artwork); err != nil {
			return err
		}
		st.Playlists = append(st.Playlists, p)
		return nil
	})
	if err != nil {
		return err
	}
	for i := range st.Playlists {
		p := &st.Playlists[i]
		if p.Songs, err = readSongs(db, "playlist_tracks", p.ID); err != nil {
			return err
		}
		smart := &library.SmartPlaylist{Rules: []library.PlaylistRule{}}
		err = db.QueryRow("SELECT source_id,match_mode,sort_by,descending,max_tracks FROM smart_playlists WHERE id=?", p.ID).Scan(&smart.SourceID, &smart.Match, &smart.Sort, &smart.Descending, &smart.Limit)
		if err == sql.ErrNoRows {
			continue
		}
		if err != nil {
			return err
		}
		p.Smart = smart
		err = EachRow(db, "SELECT field,operator,value FROM playlist_rules WHERE playlist_id=? ORDER BY pos", func(r *sql.Rows) error {
			var rule library.PlaylistRule
			if err := r.Scan(&rule.Field, &rule.Operator, &rule.Value); err != nil {
				return err
			}
			if rule.Operator == "between" {
				rule.Value, rule.Upper, _ = strings.Cut(rule.Value, ":")
			}
			smart.Rules = append(smart.Rules, rule)
			return nil
		}, p.ID)
		if err != nil {
			return err
		}
	}
	return nil
}

func writePlaylists(tx *sql.Tx, old, live []library.Playlist) error {
	previous := make(map[string]library.Playlist, len(old))
	for _, p := range old {
		previous[p.ID] = p
	}
	// Free the position constraint before a reorder. Keep all existing members.
	if _, err := tx.Exec("UPDATE playlists SET pos=NULL"); err != nil {
		return err
	}
	for i, p := range live {
		prior := previous[p.ID]
		if _, err := tx.Exec(`INSERT INTO playlists(id,pos,name) VALUES(?,?,?)
 ON CONFLICT(id) DO UPDATE SET pos=excluded.pos,name=excluded.name`, p.ID, i, p.Name); err != nil {
			return err
		}
		if prior.Artwork != p.Artwork {
			if p.Artwork == "" {
				if _, err := tx.Exec("DELETE FROM playlist_artwork WHERE id=?", p.ID); err != nil {
					return err
				}
			} else if _, err := tx.Exec("INSERT OR REPLACE INTO playlist_artwork(id,artwork) VALUES(?,?)", p.ID, p.Artwork); err != nil {
				return err
			}
		}
		if !reflect.DeepEqual(prior.Songs, p.Songs) {
			if err := putSongs(tx, "playlist_tracks", p.ID, p.Songs); err != nil {
				return err
			}
		}
		if reflect.DeepEqual(prior.Smart, p.Smart) {
			continue
		}
		if _, err := tx.Exec("DELETE FROM smart_playlists WHERE id=?", p.ID); err != nil {
			return err
		}
		if v := p.Smart; v != nil {
			if _, err := tx.Exec("INSERT INTO smart_playlists VALUES(?,?,?,?,?,?)", p.ID, v.SourceID, v.Match, v.Sort, v.Descending, v.Limit); err != nil {
				return err
			}
			for pos, r := range v.Rules {
				// Both endpoints are numeric. Keep existing single-value rows unchanged.
				value := r.Value
				if r.Operator == "between" {
					value += ":" + r.Upper
				}
				if _, err := tx.Exec("INSERT INTO playlist_rules VALUES(?,?,?,?,?)", p.ID, pos, r.Field, r.Operator, value); err != nil {
					return err
				}
			}
		}
	}
	_, err := tx.Exec("DELETE FROM playlists WHERE pos IS NULL")
	return err
}
