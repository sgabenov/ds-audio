package app

import (
	"errors"
	"net/url"
	"strconv"

	"github.com/synoapps/ds-audio/desktop/internal/providers/jsonvalue"
)

// FolderEntry references an existing library track or a child directory.
type FolderEntry struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	SongID string `json:"songID,omitempty"`
}

// StationFolder reads one level when Song.list omitted paths (also older caches).
func (s *Service) StationFolder(profileID, parent string) ([]FolderEntry, error) {
	c, err := s.client(profileID)
	if err != nil {
		return nil, err
	}
	if c.Profile().Provider != "synologyAudioStation" {
		return nil, errors.New("unsupported folder source")
	}
	const limit = 500
	q := url.Values{"api": {"SYNO.AudioStation.Folder"}, "version": {"3"}, "method": {"list"}, "library": {"shared"}, "limit": {strconv.Itoa(limit)}, "additional": {"song_tag,song_audio,song_rating"}}
	if parent != "" {
		q.Set("id", parent)
	}
	entries := []FolderEntry{}
	seen := map[string]bool{}
	for offset := 0; ; {
		q.Set("_sid", c.SessionToken())
		q.Set("offset", strconv.Itoa(offset))
		response, err := c.JSONRequest("GET", "/webapi/AudioStation/folder.cgi", q, nil)
		if err != nil {
			return nil, err
		}
		if !jsonvalue.Bool(response["success"]) {
			return nil, errors.New("Audio Station folder request failed")
		}
		data := jsonvalue.Object(response["data"])
		items := jsonvalue.Array(data["items"])
		if items == nil {
			items = jsonvalue.Array(data["folders"])
		}
		if items == nil && jsonvalue.Number(data["total"]) > 0 {
			return nil, errors.New("unknown Audio Station folder format")
		}
		previous := len(entries)
		for _, item := range items {
			node := jsonvalue.Object(item)
			id := jsonvalue.String(node["id"])
			if id == "" || seen[id] {
				continue
			}
			seen[id] = true
			entry := FolderEntry{ID: id, Name: jsonvalue.String(node["title"])}
			if jsonvalue.String(node["type"]) != "folder" {
				song := jsonvalue.String(jsonvalue.Object(node["additional"])["song_id"])
				if song == "" {
					song = id
				}
				entry.SongID = profileID + ":" + song
			}
			entries = append(entries, entry)
		}
		offset += len(items)
		total := int(jsonvalue.Number(data["total"]))
		if len(entries) == previous || (total > 0 && offset >= total) || (total == 0 && len(items) < limit) {
			break
		}
	}
	return entries, nil
}
