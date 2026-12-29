package providers

import (
	"context"
	"errors"
	"net/url"
	"strconv"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/jsonvalue"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/synology"
)

const pageSize = 500

// LoadSongsOrdered 统一正常曲库与最近添加查询，精选保留服务器返回顺序并限制一页。
func (c *Client) LoadSongsOrdered(ctx context.Context, recent bool) ([]library.Song, error) {
	if recent && (c.profile.Provider == "smb" || c.profile.Provider == "webDAV") {
		return nil, errors.New("this music source does not provide added dates")
	}
	var page func(context.Context, int, bool) ([]any, error)
	switch c.profile.Provider {
	case "webDAV":
		return c.scanWebDAV(ctx)
	case "smb":
		return c.scanSMB(ctx)
	case "synologyAudioStation":
		page = c.stationPage
	case "plex":
		page = c.plexPage
	case "jellyfin", "emby":
		page = c.embyPage
	default:
		return nil, errors.New("unsupported music provider")
	}
	songs := []library.Song{}
	seen := map[string]bool{}
	for offset := 0; ; offset += pageSize {
		items, err := page(ctx, offset, recent)
		if err != nil {
			return nil, err
		}
		if items == nil {
			return nil, errors.New("invalid music library response")
		}
		added := 0
		for _, raw := range items {
			song := c.MapSong(jsonvalue.Object(raw))
			if song.ID != "" && !seen[song.ID] {
				seen[song.ID] = true
				songs = append(songs, song)
				added++
			}
		}
		if recent || len(items) < pageSize || added == 0 {
			break
		}
	}
	if !recent {
		library.SortSongs(songs)
	}
	return songs, nil
}

// MapSong 将不同服务器的原始对象转换为同一歌曲模型。
func (c *Client) MapSong(v map[string]any) library.Song {
	song := library.Song{ProfileID: c.profile.ID}
	switch c.profile.Provider {
	case "synologyAudioStation":
		song = synology.Song(c.profile.ID, v)
	case "jellyfin", "emby":
		song.Path = jsonvalue.String(v["Id"])
		song.LibraryPath = jsonvalue.String(v["Path"])
		song.ID = c.profile.ID + ":" + song.Path
		song.Title = jsonvalue.String(v["Name"])
		artists := jsonvalue.Array(v["Artists"])
		if len(artists) > 0 {
			song.Artist = jsonvalue.String(artists[0])
		}
		song.Album = jsonvalue.String(v["Album"])
		song.AlbumArtist = jsonvalue.String(v["AlbumArtist"])
		song.Year = int(jsonvalue.Number(v["ProductionYear"]))
		song.Disc = int(jsonvalue.Number(v["ParentIndexNumber"]))
		song.Duration = jsonvalue.Number(v["RunTimeTicks"]) / 1e7
		song.Track = int(jsonvalue.Number(v["IndexNumber"]))
		genres := jsonvalue.Array(v["Genres"])
		if len(genres) > 0 {
			song.Genre = jsonvalue.String(genres[0])
		}
		sources := jsonvalue.Array(v["MediaSources"])
		if len(sources) > 0 {
			song.Codec = jsonvalue.String(jsonvalue.Object(sources[0])["Container"])
		}
	case "plex":
		song.Path = jsonvalue.String(v["ratingKey"])
		song.ID = c.profile.ID + ":" + song.Path
		song.Title = jsonvalue.String(v["title"])
		song.Artist = jsonvalue.String(v["grandparentTitle"])
		song.AlbumArtist = song.Artist
		song.Year = int(jsonvalue.Number(v["year"]))
		song.Disc = int(jsonvalue.Number(v["parentIndex"]))
		song.Album = jsonvalue.String(v["parentTitle"])
		song.Duration = jsonvalue.Number(v["duration"]) / 1000
		song.Track = int(jsonvalue.Number(v["index"]))
		song.Artwork = jsonvalue.String(v["parentThumb"])
		media := jsonvalue.Array(v["Media"])
		if len(media) > 0 {
			m := jsonvalue.Object(media[0])
			song.Codec = jsonvalue.String(m["container"])
			parts := jsonvalue.Array(m["Part"])
			if len(parts) > 0 {
				song.Path = jsonvalue.String(jsonvalue.Object(parts[0])["key"])
				song.LibraryPath = jsonvalue.String(jsonvalue.Object(parts[0])["file"])
			}
		}
	}
	song.Artwork = "music://localhost/artwork/" + url.PathEscape(song.ID)
	return song
}

func (c *Client) stationPage(ctx context.Context, offset int, recent bool) ([]any, error) {
	q := synology.SongPage(c.SessionToken(), offset, pageSize, recent)
	data, err := c.jsonRequestContext(ctx, "GET", "/webapi/AudioStation/song.cgi", q, nil)
	if err != nil {
		return nil, err
	}
	if !jsonvalue.Bool(data["success"]) {
		return nil, errors.New("Audio Station library request failed")
	}
	return jsonvalue.Array(jsonvalue.Object(data["data"])["songs"]), nil
}

func (c *Client) embyPage(ctx context.Context, offset int, recent bool) ([]any, error) {
	q := url.Values{"IncludeItemTypes": {"Audio"}, "Recursive": {"true"}, "Fields": {"MediaSources,Genres,Path"}, "Limit": {strconv.Itoa(pageSize)}, "StartIndex": {strconv.Itoa(offset)}, "SortBy": {"SortName"}, "UserId": {c.userID}}
	if recent {
		q.Set("SortBy", "DateCreated")
		q.Set("SortOrder", "Descending")
		q.Set("Limit", "120")
	}
	if c.profile.LibraryID != "" {
		q.Set("ParentId", c.profile.LibraryID)
	}
	data, err := c.jsonRequestContext(ctx, "GET", "/Users/"+url.PathEscape(c.userID)+"/Items", q, nil)
	if err != nil {
		return nil, err
	}
	return jsonvalue.Array(data["Items"]), nil
}

func (c *Client) plexPage(ctx context.Context, offset int, recent bool) ([]any, error) {
	library := c.profile.LibraryID
	if library == "" {
		data, err := c.jsonRequestContext(ctx, "GET", "/library/sections", nil, nil)
		if err != nil {
			return nil, err
		}
		for _, item := range jsonvalue.Array(jsonvalue.Object(data["MediaContainer"])["Directory"]) {
			v := jsonvalue.Object(item)
			if jsonvalue.String(v["type"]) == "artist" {
				library = jsonvalue.String(v["key"])
				break
			}
		}
		if library == "" {
			return nil, errors.New("no Plex music library found")
		}
	}
	q := url.Values{"type": {"10"}, "X-Plex-Container-Start": {strconv.Itoa(offset)}, "X-Plex-Container-Size": {strconv.Itoa(pageSize)}}
	if recent {
		q.Set("sort", "addedAt:desc")
		q.Set("X-Plex-Container-Size", "120")
	}
	data, err := c.jsonRequestContext(ctx, "GET", "/library/sections/"+url.PathEscape(library)+"/all", q, nil)
	if err != nil {
		return nil, err
	}
	container := jsonvalue.Object(data["MediaContainer"])
	items := jsonvalue.Array(container["Metadata"])
	if items == nil && container["size"] != nil && jsonvalue.Number(container["size"]) == 0 {
		items = []any{}
	}
	return items, nil
}
