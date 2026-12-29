package metadata

import (
	"crypto/md5"
	"encoding/hex"
	"encoding/json"
	"errors"
	"html"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/buildinfo"
)

// Credentials stay in the native process. Never return request URLs or response bodies in errors.
type Account struct{ Key, Secret, Session, Username, Client string }

var ErrSession = errors.New("Last.fm session expired")
var onlineHTTP = &http.Client{Timeout: 12 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func requestJSON(req *http.Request, out any) error {
	req.Header.Set("User-Agent", "DSAudio/"+buildinfo.Version()+" (Desktop)")
	resp, err := onlineHTTP.Do(req)
	if err != nil {
		return catalogUnavailable
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 || json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(out) != nil {
		return catalogUnavailable
	}
	return nil
}

func (a Account) signature(p url.Values) string {
	keys := make([]string, 0, len(p))
	for k := range p {
		if k != "format" && k != "api_sig" {
			keys = append(keys, k)
		}
	}
	sort.Strings(keys)
	var text strings.Builder
	for _, k := range keys {
		text.WriteString(k)
		text.WriteString(p.Get(k))
	}
	text.WriteString(a.Secret)
	sum := md5.Sum([]byte(text.String())) // Last.fm's API signature format.
	return hex.EncodeToString(sum[:])
}

type LastResponse struct {
	Token     string
	Session   struct{ Name, Key string }
	Error     int
	Scrobbles struct {
		Attr struct{ Accepted json.Number } `json:"@attr"`
	}
	Artist struct {
		Name string
		Bio  struct{ Summary string }
		Tags struct{ Tag []struct{ Name string } }
	}
}

func (a Account) Last(method string, p url.Values) (LastResponse, error) {
	var result LastResponse
	p.Set("method", method)
	p.Set("api_key", a.Key)
	p.Set("format", "json")
	const endpoint = "https://ws.audioscrobbler.com/2.0/"
	var req *http.Request
	if method == "artist.getInfo" {
		req, _ = http.NewRequest("GET", endpoint+"?"+p.Encode(), nil)
	} else {
		if strings.HasPrefix(method, "track.") {
			if a.Session == "" {
				return result, ErrSession
			}
			p.Set("sk", a.Session)
		}
		p.Set("api_sig", a.signature(p))
		if strings.HasPrefix(method, "auth.") {
			req, _ = http.NewRequest("GET", endpoint+"?"+p.Encode(), nil)
		} else {
			req, _ = http.NewRequest("POST", endpoint, strings.NewReader(p.Encode()))
			req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		}
	}
	err := requestJSON(req, &result)
	if result.Error == 9 {
		return result, ErrSession
	}
	if err != nil || result.Error != 0 || method == "track.scrobble" && result.Scrobbles.Attr.Accepted.String() != "1" {
		return result, catalogUnavailable
	}
	return result, nil
}

var tags = regexp.MustCompile("<[^>]*>")

func (a Account) lastDetails(name string) (string, error) {
	r, err := a.Last("artist.getInfo", url.Values{"artist": {name}})
	if err != nil {
		return "", err
	}
	if !strings.EqualFold(r.Artist.Name, name) {
		return "", noReleases
	}
	var genres []string
	for _, tag := range r.Artist.Tags.Tag {
		genres = append(genres, tag.Name)
	}
	summary, _, _ := strings.Cut(r.Artist.Bio.Summary, "<a href=")
	return strings.Trim(strings.Join(genres, ", ")+" · "+html.UnescapeString(tags.ReplaceAllString(summary, "")), " ·"), nil
}

type fanImage struct{ URL string }
type fanResponse struct {
	ArtistThumb []fanImage
	Albums      map[string]struct{ AlbumCover []fanImage }
}

func (a Account) Fan(id string, album bool) (fanResponse, error) {
	var out fanResponse
	if !mbID.MatchString(id) || a.Key == "" {
		return out, catalogUnavailable
	}
	path := "music/"
	if album {
		path += "albums/"
	}
	req, _ := http.NewRequest("GET", "https://webservice.fanart.tv/v3/"+path+id, nil)
	req.Header.Set("api-key", a.Key)
	if a.Client != "" {
		req.Header.Set("client-key", a.Client)
	}
	err := requestJSON(req, &out)
	return out, err
}
func (a Account) fanImage(id string, album bool) ([]byte, error) {
	data, err := a.Fan(id, album)
	if err != nil {
		return nil, err
	}
	items := data.ArtistThumb
	if album {
		items = data.Albums[id].AlbumCover
	}
	for _, image := range items {
		u, err := url.Parse(image.URL)
		if err == nil && u.Scheme == "https" && u.Host == "assets.fanart.tv" && u.User == nil && strings.HasPrefix(u.Path, "/fanart/music/") {
			return downloadPicture(u.String())
		}
	}
	return nil, ErrNoCover
}
