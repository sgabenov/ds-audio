package app

import (
	"errors"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/providers"
	"github.com/synoapps/ds-audio/desktop/internal/providers/jsonvalue"
	"github.com/synoapps/ds-audio/desktop/internal/providers/metadata"
)

type RadioCategory struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Count int    `json:"count,omitempty"`
}
type RadioPage struct {
	Categories []RadioCategory `json:"categories"`
	Stations   []Song          `json:"stations"`
	Next       int             `json:"next"`
}

const radioBatch = 500

type RadioFilter struct {
	Name       string `json:"name"`
	Country    string `json:"country"`
	Tag        string `json:"tag"`
	Exact      bool   `json:"exact"`
	BitrateMin int    `json:"bitrateMin"`
	Codec      string `json:"codec"`
	Order      string `json:"order"`
}

func (s *Service) SearchRadio(filter RadioFilter, offset int) (RadioPage, error) {
	page := RadioPage{Categories: []RadioCategory{}, Stations: []Song{}}
	if err := page.searchStations(filter, offset); err != nil {
		return RadioPage{}, err
	}
	return s.registerRadioPage(page), nil
}

// An empty profile selects the public directory. Never send NAS credentials
// or a private collection to the public provider.
func (s *Service) BrowseRadio(profileID, container, keyword string, offset int) (RadioPage, error) {
	page := RadioPage{Categories: []RadioCategory{}, Stations: []Song{}}
	if offset < 0 {
		return page, errors.New("Invalid radio offset")
	}
	keyword = strings.TrimSpace(keyword)
	var err error
	if profileID == "" {
		if container != "" || keyword != "" {
			return s.SearchRadio(RadioFilter{Tag: container, Exact: true, Name: keyword}, offset)
		}
		err = page.browserTags()
	} else {
		c, e := s.client(profileID)
		if e != nil {
			return page, e
		}
		if c.Profile().Provider != "synologyAudioStation" {
			return page, errors.New("Audio Station required")
		}
		err = page.synology(c, container, keyword, offset)
	}
	if err != nil {
		return RadioPage{}, err
	}
	return s.registerRadioPage(page), nil
}

func (s *Service) registerRadioPage(page RadioPage) RadioPage {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, song := range page.Stations {
		s.songs[song.ID] = song
	}
	return page
}

func (p *RadioPage) synology(c *providers.Client, container, keyword string, offset int) error {
	q := url.Values{"api": {"SYNO.AudioStation.Radio"}, "version": {"2"}, "library": {"shared"}, "limit": {strconv.Itoa(radioBatch)}, "offset": {strconv.Itoa(offset)}, "_sid": {c.SessionToken()}}
	if keyword != "" {
		if len([]rune(keyword)) < 3 {
			return errors.New("SHOUTcast requires at least 3 characters.")
		}
		q.Set("method", "search")
		q.Set("keyword", keyword)
	} else {
		if container != "SHOUTcast" && container != "Favorite" && container != "UserDefined" && !strings.HasPrefix(container, "SHOUTcast_") {
			return errors.New("Invalid radio category")
		}
		q.Set("method", "list")
		q.Set("container", container)
	}
	r, err := c.JSONRequest("GET", "/webapi/AudioStation/radio.cgi", q, nil)
	if err != nil || !jsonvalue.Bool(r["success"]) {
		return errors.New("Audio Station radio unavailable")
	}
	d := jsonvalue.Object(r["data"])
	rows := jsonvalue.Array(d["radios"])
	for _, raw := range rows {
		item := jsonvalue.Object(raw)
		name, id, address := jsonvalue.String(item["title"]), jsonvalue.String(item["id"]), jsonvalue.String(item["url"])
		if jsonvalue.String(item["type"]) == "container" {
			p.Categories = append(p.Categories, RadioCategory{ID: id, Name: name})
			continue
		}
		if !radioURL(address) {
			continue
		}
		genre := ""
		if strings.HasPrefix(container, "SHOUTcast_genre_") {
			genre = strings.TrimPrefix(container, "SHOUTcast_genre_")
		}
		description, format := jsonvalue.String(item["desc"]), ""
		if strings.Contains(strings.ToLower(description), "kbps") {
			format, description = description, "SHOUTcast"
		}
		p.Stations = append(p.Stations, Song{ID: library.FileID("radio", address), ProfileID: "radio", Title: name, Artist: description, Codec: format, Album: "Radio", Genre: genre, Path: address})
	}
	if len(rows) > 0 && offset+len(rows) < int(jsonvalue.Number(d["total"])) {
		p.Next = offset + len(rows)
	}
	return nil
}

func radioURL(address string) bool {
	u, err := url.Parse(address)
	return err == nil && u.User == nil && u.Hostname() != "" && (u.Scheme == "http" || u.Scheme == "https")
}

func radioJSON(path string, target any) error {
	var err error
	for _, host := range []string{"all", "fi1", "de2"} {
		if err = metadata.FetchJSON("https://"+host+".api.radio-browser.info/json/"+path, target, 8*time.Second); err == nil {
			return nil
		}
	}
	return err
}

func (p *RadioPage) browserTags() error {
	var tags []struct {
		Name         string
		StationCount int
	}
	if err := radioJSON("tags?hidebroken=true&order=stationcount&reverse=true&limit=50000", &tags); err != nil {
		return err
	}
	for _, tag := range tags {
		if tag.Name != "" {
			p.Categories = append(p.Categories, RadioCategory{ID: tag.Name, Name: tag.Name, Count: tag.StationCount})
		}
	}
	return nil
}

func (p *RadioPage) searchStations(filter RadioFilter, offset int) error {
	if offset < 0 || filter.BitrateMin < 0 {
		return errors.New("Invalid radio filter")
	}
	q := url.Values{"hidebroken": {"true"}, "limit": {strconv.Itoa(radioBatch)}, "offset": {strconv.Itoa(offset)}}
	switch filter.Order {
	case "name":
		q.Set("order", "name")
	case "bitrate", "clickcount", "":
		if filter.Order == "" {
			filter.Order = "clickcount"
		}
		q.Set("order", filter.Order)
		q.Set("reverse", "true")
	default:
		return errors.New("Invalid station order")
	}
	if name := strings.ToLower(strings.TrimSpace(filter.Name)); name != "" {
		q.Set("name", name)
	}
	if code := strings.ToUpper(strings.TrimSpace(filter.Country)); code != "" {
		q.Set("countrycode", code)
	}
	// Radio Browser compares tags case-sensitively, even for partial searches.
	// Normalize here so saved feeds and subsequent pages use the same query.
	if tag := strings.ToLower(strings.TrimSpace(filter.Tag)); tag != "" {
		q.Set("tag", tag)
		q.Set("tagExact", strconv.FormatBool(filter.Exact))
	}
	if filter.Codec != "" {
		q.Set("codec", filter.Codec)
	}
	if filter.BitrateMin > 0 {
		q.Set("bitrateMin", strconv.Itoa(filter.BitrateMin))
	}
	var stations []struct {
		StationUUID, Name, URL, Favicon, Country, Tags, Codec string
		Resolved                                              string `json:"url_resolved"`
		Bitrate                                               int
	}
	if err := radioJSON("stations/search?"+q.Encode(), &stations); err != nil {
		return err
	}
	for _, st := range stations {
		address := st.Resolved
		if address == "" {
			address = st.URL
		}
		if !radioURL(address) || st.StationUUID == "" {
			continue
		}
		if st.Codec == "UNKNOWN" {
			st.Codec = ""
		}
		if !radioURL(st.Favicon) {
			st.Favicon = ""
		}
		p.Stations = append(p.Stations, Song{ID: "radio:" + st.StationUUID, ProfileID: "radio", Title: strings.TrimSpace(st.Name), Artist: st.Country, Album: "Radio", Genre: st.Tags, Codec: st.Codec, Bitrate: st.Bitrate, Path: address, Artwork: st.Favicon})
	}
	if len(stations) == radioBatch {
		p.Next = offset + len(stations)
	}
	return nil
}
