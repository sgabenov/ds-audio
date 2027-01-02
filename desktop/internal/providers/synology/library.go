package synology

import (
	"net/url"
	"strconv"

	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/providers/jsonvalue"
)

func SongPage(sid string, offset, limit int, recent bool) url.Values {
	q := url.Values{"api": {"SYNO.AudioStation.Song"}, "version": {"3"}, "method": {"list"}, "library": {"shared"}, "limit": {strconv.Itoa(limit)}, "offset": {strconv.Itoa(offset)}, "sort_by": {"title"}, "sort_direction": {"ASC"}, "additional": {"song_tag,song_audio,song_rating"}, "_sid": {sid}}
	if recent {
		q.Set("sort_by", "recently_added")
		q.Set("sort_direction", "DESC")
		q.Set("limit", "120")
	}
	return q
}

func Song(profileID string, v map[string]any) library.Song {
	song := library.Song{ProfileID: profileID}
	additional := jsonvalue.Object(v["additional"])
	tag := jsonvalue.Object(additional["song_tag"])
	audio := jsonvalue.Object(additional["song_audio"])
	song.ID = profileID + ":" + jsonvalue.String(v["id"])
	song.Path = jsonvalue.String(v["id"])
	song.LibraryPath = jsonvalue.String(v["path"])
	song.FileSize = int64(jsonvalue.Number(audio["filesize"]))
	song.Composer = jsonvalue.String(tag["composer"])
	song.Comment = jsonvalue.String(tag["comment"])
	song.BPM = int(jsonvalue.Number(tag["bpm"]))
	if raw := jsonvalue.Object(additional["song_rating"])["rating"]; raw != nil {
		score := int(jsonvalue.Number(raw))
		if score >= 0 && score <= 5 {
			song.StationRating = &score
		}
	}
	song.Title = jsonvalue.String(v["title"])
	song.Artist = jsonvalue.String(tag["artist"])
	song.AlbumArtist = jsonvalue.String(tag["album_artist"])
	song.Year = int(jsonvalue.Number(tag["year"]))
	song.Disc = int(jsonvalue.Number(tag["disc"]))
	song.Bitrate = int(jsonvalue.Number(audio["bitrate"]))
	song.SampleRate = int(jsonvalue.Number(audio["frequency"]))
	song.Album = jsonvalue.String(tag["album"])
	song.Genre = jsonvalue.String(tag["genre"])
	song.Track = int(jsonvalue.Number(tag["track"]))
	song.Duration = jsonvalue.Number(audio["duration"])
	song.Codec = jsonvalue.String(audio["codec"])
	return song
}
