package app

import (
	"errors"
	"net/url"
	"strconv"
	"strings"

	"github.com/synoapps/ds-audio/desktop/internal/providers/jsonvalue"
)

// RemotePlaylist 表示音乐服务器上的只读歌单，不修改用户的远端收藏。
type RemotePlaylist struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Count int    `json:"count"`
}

// ServerPlaylists 分页读取 Audio Station、Plex、Jellyfin 与 Emby 的音频歌单。
func (s *Service) ServerPlaylists(profileID string) ([]RemotePlaylist, error) {
	return s.listPlaylists(profileID, "all")
}

func (s *Service) StationPlaylistTargets(profileID, library string) ([]RemotePlaylist, error) {
	if library != "personal" && library != "shared" {
		return nil, errors.New("invalid playlist library")
	}
	if _, err := s.stationClient(profileID); err != nil {
		return nil, err
	}
	return s.listPlaylists(profileID, library)
}

func (s *Service) listPlaylists(profileID, library string) ([]RemotePlaylist, error) {
	result := []RemotePlaylist{}
	if profileID == "local" {
		return result, nil
	}
	c, err := s.client(profileID)
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	for offset := 0; ; offset += 200 {
		var data map[string]any
		var items []any
		switch c.Profile().Provider {
		case "synologyAudioStation":
			data, err = c.JSONRequest("GET", "/webapi/AudioStation/playlist.cgi", url.Values{"api": {"SYNO.AudioStation.Playlist"}, "version": {"3"}, "method": {"list"}, "library": {library}, "limit": {"200"}, "offset": {strconv.Itoa(offset)}, "additional": {"songs_total"}, "_sid": {c.SessionToken()}}, nil)
			if err == nil && !jsonvalue.Bool(data["success"]) {
				err = errors.New("server playlist request failed")
			}
			items = jsonvalue.Array(jsonvalue.Object(data["data"])["playlists"])
		case "plex":
			data, err = c.JSONRequest("GET", "/playlists", url.Values{"playlistType": {"audio"}, "X-Plex-Container-Start": {strconv.Itoa(offset)}, "X-Plex-Container-Size": {"200"}}, nil)
			items = jsonvalue.Array(jsonvalue.Object(data["MediaContainer"])["Metadata"])
		case "jellyfin", "emby":
			data, err = c.JSONRequest("GET", "/Users/"+url.PathEscape(c.UserID())+"/Items", url.Values{"IncludeItemTypes": {"Playlist"}, "MediaTypes": {"Audio"}, "Recursive": {"true"}, "UserId": {c.UserID()}, "Limit": {"200"}, "StartIndex": {strconv.Itoa(offset)}}, nil)
			items = jsonvalue.Array(data["Items"])
		default:
			return result, nil
		}
		if err != nil {
			return nil, err
		}
		added := 0
		for _, raw := range items {
			item := jsonvalue.Object(raw)
			entry := RemotePlaylist{}
			switch c.Profile().Provider {
			case "synologyAudioStation":
				entry = RemotePlaylist{jsonvalue.String(item["id"]), jsonvalue.String(item["name"]), int(jsonvalue.Number(jsonvalue.Object(item["additional"])["songs_total"]))}
			case "plex":
				entry = RemotePlaylist{jsonvalue.String(item["ratingKey"]), jsonvalue.String(item["title"]), int(jsonvalue.Number(item["leafCount"]))}
			default:
				entry = RemotePlaylist{jsonvalue.String(item["Id"]), jsonvalue.String(item["Name"]), int(jsonvalue.Number(item["ChildCount"]))}
			}
			if entry.ID != "" && !seen[entry.ID] {
				result = append(result, entry)
				seen[entry.ID] = true
				added++
			}
		}
		if len(items) < 200 || added == 0 {
			return result, nil
		}
	}
}

// ServerPlaylistSongs 读取全部歌单分页，并登记供原生媒体代理播放的歌曲快照。
func (s *Service) ServerPlaylistSongs(profileID, playlistID string) ([]Song, error) {
	c, err := s.client(profileID)
	if err != nil {
		return nil, err
	}
	songs := []Song{}
	seen := map[string]bool{}
	for offset := 0; ; offset += 200 {
		var data map[string]any
		var items []any
		switch c.Profile().Provider {
		case "synologyAudioStation":
			data, err = c.JSONRequest("GET", "/webapi/AudioStation/playlist.cgi", url.Values{"api": {"SYNO.AudioStation.Playlist"}, "version": {"3"}, "method": {"getinfo"}, "id": {playlistID}, "library": {"all"}, "songs_offset": {strconv.Itoa(offset)}, "songs_limit": {"200"}, "additional": {"songs,songs_song_tag,songs_song_audio,songs_song_rating"}, "_sid": {c.SessionToken()}}, nil)
			if err == nil && !jsonvalue.Bool(data["success"]) {
				err = errors.New("server playlist request failed")
			}
			lists := jsonvalue.Array(jsonvalue.Object(data["data"])["playlists"])
			if len(lists) > 0 {
				items = jsonvalue.Array(jsonvalue.Object(jsonvalue.Object(lists[0])["additional"])["songs"])
			}
		case "plex":
			data, err = c.JSONRequest("GET", "/playlists/"+url.PathEscape(playlistID)+"/items", url.Values{"X-Plex-Container-Start": {strconv.Itoa(offset)}, "X-Plex-Container-Size": {"200"}}, nil)
			items = jsonvalue.Array(jsonvalue.Object(data["MediaContainer"])["Metadata"])
		case "jellyfin", "emby":
			data, err = c.JSONRequest("GET", "/Users/"+url.PathEscape(c.UserID())+"/Items", url.Values{"ParentId": {playlistID}, "IncludeItemTypes": {"Audio"}, "Recursive": {"true"}, "Fields": {"MediaSources,Genres,Path"}, "Limit": {"200"}, "StartIndex": {strconv.Itoa(offset)}}, nil)
			items = jsonvalue.Array(data["Items"])
		default:
			return nil, errors.New("this source does not provide server playlists")
		}
		if err != nil {
			return nil, err
		}
		added := 0
		for _, raw := range items {
			song := c.MapSong(jsonvalue.Object(raw))
			if song.ID != "" && !seen[song.ID] {
				songs = append(songs, song)
				seen[song.ID] = true
				added++
			}
		}
		if len(items) < 200 || added == 0 {
			break
		}
	}
	s.mu.Lock()
	for _, song := range songs {
		s.songs[song.ID] = song
	}
	s.mu.Unlock()
	return songs, nil
}

// Add to an existing writable list, or create one. Never replace its contents.
func (s *Service) SaveStationPlaylist(profileID, library, id, name string, ids []string) error {
	if (library != "shared" && library != "personal") || len(ids) == 0 {
		return errors.New("invalid playlist selection")
	}
	c, err := s.stationClient(profileID)
	if err != nil {
		return err
	}
	tracks := make([]string, 0, len(ids))
	for _, key := range ids {
		song, ok := strings.CutPrefix(key, profileID+":")
		if !ok || song == "" {
			return errors.New("playlist tracks must be from the same Audio Station library")
		}
		tracks = append(tracks, strings.ReplaceAll(song, ",", `\,`))
	}
	form := url.Values{"songs": {strings.Join(tracks, ",")}}
	if id == "" {
		if strings.TrimSpace(name) == "" {
			return errors.New("Name is required")
		}
		form.Set("method", "create")
		form.Set("library", library)
		form.Set("name", name)
	} else {
		lists, err := s.StationPlaylistTargets(profileID, library)
		if err != nil {
			return err
		}
		valid := false
		for _, p := range lists {
			if p.ID == id {
				valid = true
				break
			}
		}
		if !valid {
			return errors.New("playlist no longer available")
		}
		form.Set("method", "updatesongs")
		form.Set("offset", "-1")
		form.Set("limit", "0")
		form.Set("id", id)
	}
	r, err := c.JSONRequest("POST", "/webapi/AudioStation/playlist.cgi", url.Values{"api": {"SYNO.AudioStation.Playlist"}, "version": {"3"}, "_sid": {c.SessionToken()}}, form)
	if err != nil {
		return err
	}
	if !jsonvalue.Bool(r["success"]) {
		return errors.New("Audio Station could not save the playlist")
	}
	return nil
}
