package metadata

import (
	"encoding/json"
	"errors"
	"net/url"
	"strings"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/library"
)

var Sources = map[string][]string{
	"artist":   {"MusicBrainz", "Last.fm"},
	"releases": {"MusicBrainz", "Deezer"},
	"photos":   {"Deezer", "fanart.tv"},
	"covers":   {"Cover Art Archive", "Deezer", "fanart.tv"},
	"lyrics":   {"LRCLIB"},
}

type Plan struct {
	Settings  map[string]string
	Last, Fan Account
}

func (p Plan) Order(kind string) []string {
	list := Sources[kind]
	if len(list) == 0 {
		return nil
	}
	first, backup := p.Settings["first."+kind], p.Settings["fallback."+kind]
	if first == "" {
		first = list[0]
		if kind == "releases" && p.Settings["discographySource"] == "Deezer" {
			first = "Deezer"
		}
	}
	if first == "off" || kind == "lyrics" && p.Settings["onlineLyrics"] == "false" || kind == "photos" && p.Settings["artistPhotos"] == "local" {
		return nil
	}
	var order []string
	for _, name := range list {
		if name == "Last.fm" && p.Last.Key == "" || name == "fanart.tv" && p.Fan.Key == "" {
			continue
		}
		if name == first {
			order = append([]string{name}, order...)
		} else if backup == "" || backup == "any" || backup == name {
			order = append(order, name)
		}
	}
	return order
}

type Lookup struct{ Kind, Artist, Album, ArtID, SelectedID, SelectedProvider string }

func (q Lookup) Key(provider string) string {
	if q.Kind == "photos" && provider == "Deezer" {
		return "portrait:" + strings.ToLower(q.Artist)
	}
	if q.Kind == "releases" {
		key, _ := json.Marshal([]string{"releases-v1", strings.ToLower(q.Artist), provider, q.SelectedID})
		return string(key)
	}
	key, _ := json.Marshal([]string{strings.ToLower(q.Artist), strings.ToLower(q.Album), provider, q.SelectedID})
	if q.Kind == "photos" {
		return "portrait:" + string(key)
	}
	return q.Kind + ":" + string(key)
}
func (q Lookup) image() bool { return q.Kind == "photos" || q.Kind == "covers" }
func (q Lookup) ttl() time.Duration {
	if q.image() {
		return artworkTTL
	}
	return catalogTTL
}
func (s *Catalog) Existing(q Lookup, p Plan, stale bool) []byte {
	for _, name := range p.Order(q.Kind) {
		data, at, _ := s.readCatalogEntry(q.Key(name))
		if len(data) > 0 && (!stale || time.Since(time.UnixMilli(at)) < q.ttl()) {
			if q.Kind == "releases" {
				var disc Discography
				if json.Unmarshal(data, &disc) != nil || len(disc.Releases) == 0 {
					continue
				}
			}
			return data
		}
	}
	return nil
}

// Retain profile fields for the release index without exposing them on the UI binding.
type cachedReleases struct {
	Discography
	Name, Description, Annotation string
}

func (s *Catalog) indexReleases(artist string, data []byte) error {
	var record cachedReleases
	if json.Unmarshal(data, &record) != nil {
		return catalogUnavailable
	}
	if len(record.Releases) == 0 {
		return nil
	}
	record.profile = artistProfile{record.Name, record.Description, record.Annotation}
	return s.indexDiscography(artist, record.Discography)
}

func (s *Catalog) StoreLookup(q Lookup, name string, data []byte) error {
	if len(data) == 0 {
		return catalogUnavailable
	}
	if q.Kind == "releases" {
		var d Discography
		if json.Unmarshal(data, &d) != nil || len(d.Releases) == 0 {
			return catalogUnavailable
		}
		if err := s.indexReleases(q.Artist, data); err != nil {
			return err
		}
	}
	return s.storeCatalog(q.Key(name), data, q.image())
}

// LookupOnline separates fetch from commit so a library review can discard suggestions.
func (s *Catalog) LookupOnline(q Lookup, p Plan, review bool) ([]byte, string, error) {
	if q.Artist == "" || len(q.Artist) > 512 || len(q.Album) > 1024 || len(q.SelectedID) > 128 {
		return nil, "", noReleases
	}
	if p.Settings["libraryOffline"] == "true" {
		for _, provider := range p.Order(q.Kind) {
			if q.SelectedProvider != "" && q.SelectedProvider != provider {
				continue
			}
			if data, _, _ := s.readCatalogEntry(q.Key(provider)); len(data) > 0 {
				return data, provider, nil
			}
		}
		return nil, "", noReleases
	}
	var failure error
	for _, name := range p.Order(q.Kind) {
		if q.SelectedProvider != "" && q.SelectedProvider != name {
			continue
		}
		fetch := func() ([]byte, error) {
			data, err := s.fetchItem(q, p, name)
			if err == nil && len(data) == 0 {
				return nil, noReleases
			}
			return data, err
		}
		var data []byte
		var err error
		if review {
			data, err = fetch()
		} else {
			data, err = s.cachedCatalog(q.Key(name), q.ttl(), func() ([]byte, error) {
				data, e := fetch()
				if e == nil && q.Kind == "releases" {
					e = s.indexReleases(q.Artist, data)
				}
				return data, e
			})
		}
		if err == nil && len(data) > 0 {
			return data, name, nil
		}
		if err != nil && !errors.Is(err, noReleases) && !errors.Is(err, ErrNoCover) {
			failure = err
		}
	}
	if failure == nil {
		failure = noReleases
	}
	return nil, "", failure
}
func IsMissing(err error) bool { return errors.Is(err, noReleases) || errors.Is(err, ErrNoCover) }
func (s *Catalog) fetchItem(q Lookup, p Plan, name string) ([]byte, error) {
	switch q.Kind {
	case "releases":
		d, err := s.lookupDiscography(q.Artist, name, q.SelectedID)
		if err != nil {
			return nil, err
		}
		if len(d.Releases) == 0 && len(d.Candidates) == 0 {
			return nil, noReleases
		}
		d.UpdatedAt = time.Now().UnixMilli()
		return json.Marshal(cachedReleases{d, d.profile.name, d.profile.description, d.profile.annotation})
	case "artist":
		if name == "Last.fm" {
			text, err := p.Last.lastDetails(q.Artist)
			return []byte(text), err
		}
		a, err := findArtist(q.Artist, q.SelectedID)
		if err != nil {
			return nil, err
		}
		profile := a.profile()
		return []byte(strings.Trim(profile.description+" · "+profile.annotation, " ·")), nil
	case "photos":
		if name == "Deezer" {
			return s.fetchPortrait(q.Artist)
		}
		a, err := findArtist(q.Artist, "")
		if err != nil {
			return nil, err
		}
		return p.Fan.fanImage(a.ID, false)
	case "covers":
		id := q.ArtID
		if name == "Deezer" {
			if !coverID.MatchString(id) {
				var err error
				id, err = findDeezerCover(q)
				if err != nil {
					return nil, err
				}
			}
		} else {
			if !mbID.MatchString(id) {
				var err error
				id, err = findAlbum(q)
				if err != nil {
					return nil, err
				}
			}
			if name == "fanart.tv" {
				return p.Fan.fanImage(id, true)
			}
		}
		return fetchReleaseCover(id)
	}
	return nil, noReleases
}

func findArtist(name, id string) (brainzArtist, error) {
	if mbID.MatchString(id) {
		var a brainzArtist
		if err := musicBrainz("artist/"+id, url.Values{"inc": {"annotation"}}, &a); err != nil {
			return a, err
		}
		return a, nil
	}
	var r struct{ Artists []brainzArtist }
	if err := musicBrainz("artist/", url.Values{"query": {"artist:" + quoted(name)}, "limit": {"12"}}, &r); err != nil {
		return brainzArtist{}, err
	}
	var matches []brainzArtist
	for _, a := range r.Artists {
		if strings.EqualFold(name, a.Name) && mbID.MatchString(a.ID) {
			matches = append(matches, a)
		}
	}
	if len(matches) != 1 {
		return brainzArtist{}, noReleases
	}
	return matches[0], nil
}
func quoted(value string) string { return `"` + mbPunctuation.ReplaceAllString(value, `\$0`) + `"` }
func findAlbum(q Lookup) (string, error) {
	var r struct {
		Groups []struct {
			ID, Title string
			Credit    []struct{ Artist brainzArtist } `json:"artist-credit"`
		} `json:"release-groups"`
	}
	query := "artist:" + quoted(q.Artist) + " AND releasegroup:" + quoted(q.Album)
	if err := musicBrainz("release-group/", url.Values{"query": {query}, "limit": {"12"}}, &r); err != nil {
		return "", err
	}
	id := ""
	for _, a := range r.Groups {
		if strings.EqualFold(q.Album, a.Title) && len(a.Credit) == 1 && strings.EqualFold(a.Credit[0].Artist.Name, q.Artist) && mbID.MatchString(a.ID) {
			if id != "" && id != a.ID {
				return "", noReleases
			}
			id = a.ID
		}
	}
	if id == "" {
		return "", noReleases
	}
	return id, nil
}
func findDeezerCover(q Lookup) (string, error) {
	var r struct {
		Data []struct {
			Title  string
			Artist deezerArtist
			Image  string `json:"md5_image"`
		}
	}
	waitDeezer()
	query := "artist:" + quoted(q.Artist) + " album:" + quoted(q.Album)
	if err := FetchJSON("https://api.deezer.com/search/album?q="+url.QueryEscape(query), &r, 10*time.Second); err != nil {
		return "", err
	}
	id := ""
	for _, a := range r.Data {
		if strings.EqualFold(a.Title, q.Album) && strings.EqualFold(a.Artist.Name, q.Artist) && coverID.MatchString(a.Image) {
			if id != "" && id != a.Image {
				return "", noReleases
			}
			id = a.Image
		}
	}
	if id == "" {
		return "", noReleases
	}
	return id, nil
}
func AlbumLookup(song library.Song) Lookup {
	artist := song.AlbumArtist
	if artist == "" {
		artist = song.Artist
	}
	return Lookup{Kind: "covers", Artist: strings.TrimSpace(artist), Album: strings.TrimSpace(song.Album)}
}
