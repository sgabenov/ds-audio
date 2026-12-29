package metadata

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/buildinfo"
	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

func readPicture(r io.Reader) ([]byte, error) {
	const limit = 5 << 20
	data, err := io.ReadAll(io.LimitReader(r, limit+1))
	if err == nil && len(data) <= limit {
		switch http.DetectContentType(data) {
		case "image/jpeg", "image/png", "image/webp":
			return data, nil
		}
	}
	return nil, ErrNoCover
}

var pictureClient = &http.Client{
	Timeout: 12 * time.Second,
	CheckRedirect: func(req *http.Request, via []*http.Request) error {
		host := req.URL.Hostname()
		if len(via) > 5 || req.URL.Scheme != "https" || !(host == "archive.org" || strings.HasSuffix(host, ".archive.org") || host == "coverartarchive.org" || strings.HasSuffix(host, ".dzcdn.net")) {
			return ErrNoCover
		}
		return nil
	},
}

func downloadPicture(address string) ([]byte, error) {
	req, err := http.NewRequest("GET", address, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "DSAudio/"+buildinfo.Version()+" (Desktop)")
	resp, err := pictureClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, ErrNoCover
	}
	return readPicture(resp.Body)
}

func (s *Catalog) ReleaseCover(id string) ([]byte, error) {
	var address string
	switch {
	case mbID.MatchString(id):
		address = "https://coverartarchive.org/release-group/" + id + "/front-250"
	case coverID.MatchString(id):
		address = "https://cdn-images.dzcdn.net/images/cover/" + id + "/250x250-000000-80-0-0.jpg"
	default:
		return nil, ErrNoCover
	}
	return s.cachedCatalog("art:"+id, artworkTTL, func() ([]byte, error) { return downloadPicture(address) })
}

// Derive folders only from registered local tracks, never from a remote
// library path or an artist tag. Allow Artist/Album/Disc/track.
func localPortrait(song library.Song, name string) []byte {
	if song.ProfileID != "local" || !filepath.IsAbs(song.Path) {
		return nil
	}
	dir := filepath.Dir(song.Path)
	for range 3 {
		if strings.EqualFold(filepath.Base(dir), name) {
			root, err := os.OpenRoot(dir)
			if err != nil {
				return nil
			}
			defer root.Close()
			for _, base := range []string{"artist", "band", "folder"} {
				for _, ext := range []string{".jpg", ".jpeg", ".png", ".webp"} {
					file := base + ext
					if info, err := root.Lstat(file); err != nil || !info.Mode().IsRegular() {
						continue
					}
					f, err := root.Open(file)
					if err != nil {
						continue
					}
					data, err := readPicture(f)
					f.Close()
					if err == nil {
						return data
					}
				}
			}
			break
		}
		dir = filepath.Dir(dir)
	}
	return nil
}

var portraitURL = regexp.MustCompile(`^https://cdn-images\.dzcdn\.net/images/artist/[0-9a-f]{32}/250x250-000000-80-0-0\.jpg$`)

func (s *Catalog) fetchPortrait(name string) ([]byte, error) {
	artists, err := s.deezerArtists(name)
	if err != nil {
		return nil, err
	}
	var artist deezerArtist
	matched := false
	for _, a := range artists {
		if strings.EqualFold(strings.TrimSpace(a.Name), name) {
			if matched {
				return nil, ErrNoCover
			}
			matched = true
			artist = a
		}
	}
	if !portraitURL.MatchString(artist.Picture) {
		return nil, ErrNoCover
	}
	data, err := downloadPicture(artist.Picture)
	if err == nil && artist.ID > 0 {
		_, _ = s.db.Exec(`INSERT INTO online_artists(provider,artist_id,name,portrait_key,updated_at) VALUES('Deezer',?,?,?,?)
 ON CONFLICT(provider,artist_id) DO UPDATE SET portrait_key=excluded.portrait_key`, artist.ID, artist.Name, "portrait:"+strings.ToLower(name), time.Now().UnixMilli())
	}
	return data, err
}

func (s *Catalog) ArtistPortrait(song library.Song, albumArtist bool, mode string) []byte {
	name := strings.TrimSpace(song.Artist)
	if albumArtist {
		name = strings.TrimSpace(song.AlbumArtist)
	}
	if name == "" || len(name) > 512 {
		return nil
	}
	if data := localPortrait(song, name); data != nil {
		return data
	}
	if mode == "local" {
		return nil
	}
	var fetch func() ([]byte, error)
	if mode == "online" {
		fetch = func() ([]byte, error) { return s.fetchPortrait(name) }
	}
	data, _ := s.cachedCatalog("portrait:"+strings.ToLower(name), artworkTTL, fetch)
	return data
}
