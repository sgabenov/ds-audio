package metadata

import (
	"encoding/json"
	"errors"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

type CatalogArtist struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Detail string `json:"detail"`
}
type CatalogRelease struct {
	Title string `json:"title"`
	Year  int    `json:"year"`
	Kind  string `json:"kind"`
	Art   string `json:"art"`
	Link  string `json:"link"`
}
type artistProfile struct{ name, description, annotation string }

type Discography struct {
	profile    artistProfile
	UpdatedAt  int64            `json:"updatedAt,omitempty"`
	ArtistID   string           `json:"artistId"`
	Source     string           `json:"source"`
	Candidates []CatalogArtist  `json:"candidates"`
	Releases   []CatalogRelease `json:"releases"`
}

var catalogUnavailable = errors.New("Discography unavailable")
var noReleases = errors.New("no releases")
var mbID = regexp.MustCompile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
var coverID = regexp.MustCompile("^[0-9a-f]{32}$")
var mbPunctuation = regexp.MustCompile(`[+&|!(){}\[\]^"~*?:/\\-]`)
var mbRequests struct {
	sync.Mutex
	next time.Time
}

func musicBrainz(path string, params url.Values, target any) error {
	mbRequests.Lock()
	time.Sleep(time.Until(mbRequests.next))
	mbRequests.next = time.Now().Add(1100 * time.Millisecond)
	mbRequests.Unlock()
	params.Set("fmt", "json")
	return FetchJSON("https://musicbrainz.org/ws/2/"+path+"?"+params.Encode(), target, 6*time.Second)
}

func releaseYear(date string) int {
	if len(date) < 4 {
		return 0
	}
	y, _ := strconv.Atoi(date[:4])
	return y
}

var liveName = regexp.MustCompile(`(?i)(^|[ (\[–:-])live (at|in|from|on|[12]\d{3})\b|live @ |[([]live[)\]]|(^|[–—:-]\s*)live$|\b(unplugged|in concert|live album|live recordings?)\b`)
var bestOf = regexp.MustCompile(`(?i)\b(best of|greatest hits|anthology|singles collection|(the )?complete (studio )?albums|the complete .+ collection)\b`)
var remixName = regexp.MustCompile(`(?i)\bremixes\b|[([][^)\]]*\bremix[)\]]`)

func releaseKind(primary string, secondary []string, title string) string {
	for _, kind := range []string{"Live", "Remix", "Compilation"} {
		for _, s := range secondary {
			if strings.EqualFold(s, kind) {
				return strings.ToLower(kind)
			}
		}
	}
	switch strings.ToLower(primary) {
	case "single", "ep", "compilation", "live", "remix":
		return strings.ToLower(primary)
	case "album":
		for _, tag := range secondary {
			if strings.EqualFold(tag, "Demo") || strings.EqualFold(tag, "Interview") || strings.EqualFold(tag, "Spokenword") {
				return "archive"
			}
		}
		// Deezer often reports these as ordinary albums.
		switch {
		case liveName.MatchString(title):
			return "live"
		case bestOf.MatchString(title):
			return "compilation"
		case remixName.MatchString(title):
			return "remix"
		}
		return "album"
	}
	return ""
}

func (d *Discography) resolve(name, id string) string {
	if id != "" {
		return id
	}
	var exact []CatalogArtist
	for _, a := range d.Candidates {
		if strings.EqualFold(strings.TrimSpace(a.Name), name) {
			exact = append(exact, a)
		}
	}
	if len(exact) == 1 {
		return exact[0].ID
	}
	if len(exact) > 1 {
		d.Candidates = exact
	}
	return ""
}

type brainzArtist struct {
	ID, Name, Country, Disambiguation, Type, Annotation string
	Life                                                struct{ Begin, End string } `json:"life-span"`
	Area                                                struct{ Name string }       `json:"begin-area"`
}

func (a brainzArtist) profile() artistProfile {
	parts := []string{}
	for _, v := range []string{a.Type, a.Area.Name, a.Country, strings.Trim(a.Life.Begin+"–"+a.Life.End, "–"), a.Disambiguation} {
		if v != "" {
			parts = append(parts, v)
		}
	}
	// Keep provider notes distinct from factual location and lifespan fields.
	notes := []rune(strings.TrimSpace(a.Annotation))
	return artistProfile{a.Name, strings.Join(parts, " · "), string(notes[:min(len(notes), 2048)])}
}

func (d *Discography) brainz(name, id string) error {
	d.Source = "MusicBrainz"
	if id == "" {
		var result struct {
			Artists []brainzArtist
		}
		query := "artist:\"" + mbPunctuation.ReplaceAllString(name, `\$0`) + "\""
		if err := musicBrainz("artist/", url.Values{"query": {query}, "limit": {"12"}}, &result); err != nil {
			return err
		}
		for _, a := range result.Artists {
			if mbID.MatchString(a.ID) {
				d.Candidates = append(d.Candidates, CatalogArtist{a.ID, a.Name, strings.Trim(a.Country+" · "+a.Disambiguation, " ·")})
			}
		}
		id = d.resolve(name, id)
		if id == "" {
			return nil
		}
		for _, a := range result.Artists {
			if a.ID == id {
				d.profile = a.profile()
				break
			}
		}
	} else if mbID.MatchString(id) {
		// A manual selection skips the search response.
		var a brainzArtist
		if musicBrainz("artist/"+id, url.Values{"inc": {"annotation"}}, &a) == nil && a.ID == id {
			d.profile = a.profile()
		}
	}
	if !mbID.MatchString(id) {
		return catalogUnavailable
	}
	for offset := 0; offset < 10000; {
		var page struct {
			Count  int `json:"release-group-count"`
			Groups []struct {
				ID, Title string
				First     string   `json:"first-release-date"`
				Primary   string   `json:"primary-type"`
				Secondary []string `json:"secondary-types"`
			} `json:"release-groups"`
		}
		if err := musicBrainz("release-group", url.Values{"artist": {id}, "release-group-status": {"website-default"}, "limit": {"100"}, "offset": {strconv.Itoa(offset)}}, &page); err != nil {
			return err
		}
		for _, g := range page.Groups {
			kind := releaseKind(g.Primary, g.Secondary, g.Title)
			if kind == "" || g.Title == "" || !mbID.MatchString(g.ID) {
				continue
			}
			d.Releases = append(d.Releases, CatalogRelease{g.Title, releaseYear(g.First), kind, "music://localhost/catalog/" + g.ID, "https://musicbrainz.org/release-group/" + g.ID})
		}
		offset += len(page.Groups)
		if offset >= page.Count || len(page.Groups) == 0 {
			break
		}
	}
	d.ArtistID = id
	d.Candidates = nil
	return nil
}

type deezerArtist struct {
	ID      int64
	Name    string
	Albums  int    `json:"nb_album"`
	Picture string `json:"picture_medium"`
}

var deezerRequests struct {
	sync.Mutex
	next time.Time
}

// Album lookup and portrait lookup can start at the same time.
func (s *Catalog) deezerArtists(name string) ([]deezerArtist, error) {
	return cachedJSON(s, "deezer:"+strings.ToLower(name), func() ([]deezerArtist, error) {
		deezerRequests.Lock()
		time.Sleep(time.Until(deezerRequests.next))
		deezerRequests.next = time.Now().Add(350 * time.Millisecond)
		deezerRequests.Unlock()
		var result struct {
			Data  []deezerArtist
			Error any
		}
		if err := FetchJSON("https://api.deezer.com/search/artist?q="+url.QueryEscape(name)+"&limit=12", &result, 10*time.Second); err != nil || result.Error != nil {
			return nil, catalogUnavailable
		}
		if len(result.Data) == 0 {
			return nil, noReleases
		}
		return result.Data, nil
	})
}

func (d *Discography) deezer(s *Catalog, name, id string) error {
	d.Source = "Deezer"
	if id == "" {
		artists, err := s.deezerArtists(name)
		if err != nil {
			return err
		}
		for _, a := range artists {
			d.Candidates = append(d.Candidates, CatalogArtist{strconv.FormatInt(a.ID, 10), a.Name, "♫ " + strconv.Itoa(a.Albums) + " · #" + strconv.FormatInt(a.ID, 10)})
		}
		id = d.resolve(name, id)
		if id == "" {
			return nil
		}
	}
	n, err := strconv.ParseUint(id, 10, 64)
	if err != nil || n == 0 {
		return catalogUnavailable
	}
	for offset := 0; offset < 10000; {
		var page struct {
			Data []struct {
				ID    int64
				Title string
				Image string `json:"md5_image"`
				Type  string `json:"record_type"`
				Date  string `json:"release_date"`
			}
			Total int
			Error any
		}
		if err := FetchJSON("https://api.deezer.com/artist/"+id+"/albums?limit=100&index="+strconv.Itoa(offset), &page, 10*time.Second); err != nil || page.Error != nil {
			return catalogUnavailable
		}
		for _, g := range page.Data {
			kind := releaseKind(g.Type, nil, g.Title)
			if kind == "" || g.Title == "" || g.ID <= 0 {
				continue
			}
			art := ""
			if coverID.MatchString(g.Image) {
				art = "music://localhost/catalog/" + g.Image
			}
			d.Releases = append(d.Releases, CatalogRelease{g.Title, releaseYear(g.Date), kind, art, "https://www.deezer.com/album/" + strconv.FormatInt(g.ID, 10)})
		}
		offset += len(page.Data)
		if offset >= page.Total || len(page.Data) == 0 {
			break
		}
	}
	d.ArtistID = id
	d.Candidates = nil
	return nil
}

// ArtistDiscography sends only the artist name or chosen public artist ID.
func (s *Catalog) ArtistDiscography(name, provider, id string) (Discography, error) {
	name = strings.TrimSpace(name)
	if name == "" || len(name) > 512 || len(id) > 64 || len(provider) > 16 {
		return Discography{}, catalogUnavailable
	}
	key, _ := json.Marshal([]string{"releases-v1", strings.ToLower(name), provider, id})
	// Don't persist an empty search: Retry should reach the provider.
	d, err := cachedJSON(s, string(key), func() (Discography, error) {
		result, err := s.lookupDiscography(name, provider, id)
		result.UpdatedAt = time.Now().UnixMilli()
		if err == nil && len(result.Releases) == 0 && len(result.Candidates) == 0 {
			return result, noReleases
		}
		if err == nil {
			err = s.indexDiscography(name, result)
		}
		return result, err
	})
	if errors.Is(err, noReleases) {
		if provider == "auto" {
			provider = "Deezer"
		}
		return Discography{Source: provider, UpdatedAt: time.Now().UnixMilli()}, nil
	}
	return d, err
}

func (s *Catalog) lookupDiscography(name, provider, id string) (Discography, error) {
	var d Discography
	if provider == "MusicBrainz" {
		err := d.brainz(name, id)
		return d, err
	}
	if provider == "Deezer" {
		err := d.deezer(s, name, id)
		return d, err
	}
	if provider != "auto" || id != "" {
		return d, catalogUnavailable
	}
	err := d.brainz(name, "")
	if err == nil && (len(d.Releases) > 0 || len(d.Candidates) > 0) {
		return d, nil
	}
	var fallback Discography
	other := fallback.deezer(s, name, "")
	return fallback, other
}
