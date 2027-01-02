package app

import (
	"encoding/json"
	"errors"
	"math"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/egoist/mygo"
	"github.com/synoapps/ds-audio/desktop/internal/providers/metadata"
	"github.com/zalando/go-keyring"
)

const accountStore = "me.stanito.DSAudio.online"

var errConnect = errors.New("Could not connect to service")

type onlineAccounts struct {
	edit, mu           sync.Mutex
	ready              bool
	last, fan, pending metadata.Account
}
type ServiceAccounts struct {
	Last    string `json:"last"`
	Fan     bool   `json:"fan"`
	Pending bool   `json:"pending"`
}

func (a *onlineAccounts) initLocked() {
	if a.ready {
		return
	}
	for name, dest := range map[string]*metadata.Account{"Last.fm": &a.last, "fanart.tv": &a.fan} {
		if raw, err := keyring.Get(accountStore, name); err == nil {
			_ = json.Unmarshal([]byte(raw), dest)
		}
	}
	a.ready = true
}
func (s *Service) OnlineAccounts() ServiceAccounts {
	a := &s.accounts
	a.mu.Lock()
	defer a.mu.Unlock()
	a.initLocked()
	return ServiceAccounts{a.last.Username, a.fan.Key != "", a.pending.Session != ""}
}
func (s *Service) isOffline() bool { s.mu.Lock(); defer s.mu.Unlock(); return s.offlineLocked() }

// ConnectOnline opens Last.fm consent in the default browser. The second step exchanges the temporary token.
func (s *Service) ConnectOnline(name, key, secret string) error {
	if s.isOffline() {
		return errConnect
	}
	a := &s.accounts
	a.edit.Lock()
	defer a.edit.Unlock()
	a.mu.Lock()
	a.initLocked()
	pending := a.pending
	a.mu.Unlock()
	key = strings.TrimSpace(key)
	secret = strings.TrimSpace(secret)
	if len(key) > 256 || len(secret) > 256 {
		return errConnect
	}
	account := metadata.Account{Key: key}
	var dest *metadata.Account
	switch name {
	case "Last.fm":
		if key != "" && secret != "" {
			account.Secret = secret
			r, err := account.Last("auth.getToken", url.Values{})
			if err != nil || r.Token == "" {
				return errConnect
			}
			link := "https://www.last.fm/api/auth/?" + url.Values{"api_key": {key}, "token": {r.Token}}.Encode()
			if mygo.Shell.OpenExternal(link) != nil {
				return errConnect
			}
			account.Session = r.Token
			a.mu.Lock()
			a.pending = account
			a.mu.Unlock()
			return nil
		}
		if key != "" || secret != "" || pending.Session == "" {
			return errConnect
		}
		account = pending
		r, err := account.Last("auth.getSession", url.Values{"token": {account.Session}})
		if err != nil || r.Session.Key == "" || r.Session.Name == "" {
			return errConnect
		}
		account.Session = r.Session.Key
		account.Username = r.Session.Name
		dest = &a.last
	case "fanart.tv":
		account.Client = secret
		// Check the API key against a public artist, never a library entry.
		if r, err := account.Fan("5b11f4ce-a62d-471e-81fc-a69a8278c7da", false); err != nil || len(r.ArtistThumb) == 0 {
			return errConnect
		}
		dest = &a.fan
	default:
		return errConnect
	}
	data, _ := json.Marshal(account)
	if keyring.Set(accountStore, name, string(data)) != nil {
		return errors.New("System keychain unavailable")
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if name == "Last.fm" {
		a.pending = metadata.Account{}
	}
	*dest = account
	return nil
}
func (s *Service) DisconnectOnline(name string) error {
	a := &s.accounts
	a.edit.Lock()
	defer a.edit.Unlock()
	a.mu.Lock()
	defer a.mu.Unlock()
	if name == "cancel" {
		a.pending = metadata.Account{}
		return nil
	}
	if name != "Last.fm" && name != "fanart.tv" {
		return errConnect
	}
	if err := keyring.Delete(accountStore, name); err != nil && !errors.Is(err, keyring.ErrNotFound) {
		return errors.New("System keychain unavailable")
	}
	// A scan holds a snapshot of the credentials. Stop using it on disconnect.
	s.scan.mu.Lock()
	if s.scan.status.Running {
		s.scan.clear()
	}
	s.scan.mu.Unlock()
	if name == "Last.fm" {
		a.last = metadata.Account{}
		a.pending = metadata.Account{}
	} else {
		a.fan = metadata.Account{}
	}
	return nil
}

func (s *Service) LastPlayback(song Song, started int64, listened float64, now bool) error {
	s.mu.Lock()
	enabled := !s.offlineLocked() && s.state.Settings["scrobble"] == "true" && (!now || s.state.Settings["lastNow"] == "true")
	s.mu.Unlock()
	if !enabled || song.ProfileID == "radio" || song.ProfileID == "podcast" || strings.TrimSpace(song.Artist) == "" || strings.TrimSpace(song.Title) == "" {
		return nil
	}
	a := &s.accounts
	a.mu.Lock()
	a.initLocked()
	account := a.last
	a.mu.Unlock()
	if account.Session == "" {
		return metadata.ErrSession
	}
	p := url.Values{"artist": {song.Artist}, "track": {song.Title}}
	if song.Album != "" {
		p.Set("album", song.Album)
	}
	if song.AlbumArtist != "" {
		p.Set("albumArtist", song.AlbumArtist)
	}
	if song.Duration > 0 {
		p.Set("duration", strconv.Itoa(int(math.Round(song.Duration))))
	}
	method := "track.updateNowPlaying"
	if !now {
		if song.Duration <= 30 || listened < math.Min(240, song.Duration/2) || started <= 0 || started > time.Now().Unix() {
			return nil
		}
		method = "track.scrobble"
		p.Set("timestamp", strconv.FormatInt(started, 10))
	}
	_, err := account.Last(method, p)
	return err
}
