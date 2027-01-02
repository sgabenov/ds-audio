package app

import (
	"context"
	"crypto/rand"
	"errors"
	"net"
	"net/http"
	"net/url"
	"path"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/grandcat/zeroconf"
	"github.com/synoapps/ds-audio/desktop/internal/cast"
)

type CastDevice struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}
type receiverAddress struct {
	ip   net.IP
	port int
}
type castOutput struct {
	sync.Mutex
	devices  map[string]receiverAddress
	receiver *cast.Receiver
	server   *http.Server
	selected string
}

func (s *Service) CastDevices() ([]CastDevice, error) {
	resolver, err := zeroconf.NewResolver(zeroconf.SelectIPTraffic(zeroconf.IPv4))
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2500*time.Millisecond)
	defer cancel()
	entries := make(chan *zeroconf.ServiceEntry, 16)
	if err = resolver.Browse(ctx, "_googlecast._tcp", "local.", entries); err != nil {
		return nil, err
	}
	devices := map[string]receiverAddress{}
	result := []CastDevice{}
	for entry := range entries {
		if len(entry.AddrIPv4) == 0 || !entry.AddrIPv4[0].IsPrivate() || entry.Port < 1024 || entry.Port > 65535 {
			continue
		}
		name, id := entry.Instance, ""
		for _, field := range entry.Text {
			key, value, _ := strings.Cut(field, "=")
			if key == "fn" && value != "" {
				name = value
			}
			if key == "id" {
				id = value
			}
		}
		if _, ok := devices[id]; ok || id == "" {
			continue
		}
		devices[id] = receiverAddress{entry.AddrIPv4[0], entry.Port}
		result = append(result, CastDevice{id, name})
	}
	sort.Slice(result, func(i, j int) bool { return result[i].Name < result[j].Name })
	s.cast.Lock()
	s.cast.devices = devices
	s.cast.Unlock()
	return result, nil
}

func castMime(song Song) string {
	for _, name := range []string{song.Codec, path.Ext(song.LibraryPath), path.Ext(song.Path)} {
		switch strings.TrimPrefix(strings.ToLower(name), ".") {
		case "mp3", "mpeg":
			return "audio/mpeg"
		case "flac":
			return "audio/flac"
		case "m4a", "mp4", "alac":
			return "audio/mp4"
		case "aac":
			return "audio/aac"
		case "ogg", "opus", "vorbis":
			return "audio/ogg"
		case "wav", "wave":
			return "audio/wav"
		case "webm":
			return "audio/webm"
		}
	}
	return "audio/mpeg"
}

// Give only the selected receiver the current track and its cover. Do not forward its path,
// query, cookies or authorization to the music provider.
func (s *Service) castHandler(peer net.IP, route string, song Song) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host, _, err := net.SplitHostPort(r.RemoteAddr)
		artwork := r.URL.Path == route+"/cover"
		if err != nil || !peer.Equal(net.ParseIP(host)) || (!artwork && r.URL.Path != route) {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Range, Content-Type")
		w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
		w.Header().Set("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges")
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		kind := "stream"
		if artwork {
			kind = "artwork"
		} else {
			w.Header().Set("Content-Type", castMime(song))
		}
		req, _ := http.NewRequestWithContext(r.Context(), r.Method, "music://localhost/"+kind+"/"+url.PathEscape(url.PathEscape(song.ID)), nil)
		if value := r.Header.Get("Range"); value != "" {
			req.Header.Set("Range", value)
		}
		s.serveMedia(w, req)
	})
}

func (c *castOutput) close() {
	if c.receiver != nil {
		c.receiver.Stop()
		c.receiver = nil
	}
	if c.server != nil {
		c.server.Close()
		c.server = nil
	}
	c.selected = ""
}

func (s *Service) CastTrack(deviceID, songID string, position float64) (cast.Status, error) {
	s.mu.Lock()
	song, ok := s.songs[songID]
	s.mu.Unlock()
	c := &s.cast
	c.Lock()
	defer c.Unlock()
	if !ok {
		return cast.Status{}, errors.New("unknown track")
	}
	if c.selected != deviceID || c.receiver == nil {
		address, found := c.devices[deviceID]
		if !found {
			return cast.Status{}, errors.New("Cast device not found")
		}
		c.close()
		receiver, err := cast.Dial(address.ip, address.port)
		if err != nil {
			return cast.Status{}, errors.New("Cast connection failed")
		}
		c.receiver = receiver
		c.selected = deviceID
	}
	local := c.receiver.LocalAddr().(*net.TCPAddr).IP
	peer := c.receiver.RemoteAddr().(*net.TCPAddr).IP
	listener, err := net.ListenTCP("tcp4", &net.TCPAddr{IP: local})
	if err != nil {
		c.close()
		return cast.Status{}, errors.New("Cast stream unavailable")
	}
	if c.server != nil {
		c.server.Close()
	}
	route := "/" + rand.Text()
	c.server = &http.Server{Handler: s.castHandler(peer, route, song), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second}
	go c.server.Serve(listener)
	streamURL := "http://" + listener.Addr().String() + route
	coverURL := streamURL + "/cover"
	if (song.ProfileID == "radio" || song.ProfileID == "podcast") && song.Artwork == "" {
		coverURL = ""
	}
	status, err := c.receiver.Load(streamURL, castMime(song), coverURL, song, position)
	if err != nil {
		c.close()
	}
	return status, err
}

func (s *Service) CastControl(command string, value float64) (cast.Status, error) {
	c := &s.cast
	c.Lock()
	defer c.Unlock()
	if c.receiver == nil {
		return cast.Status{}, errors.New("Cast disconnected")
	}
	status, err := c.receiver.Control(command, value)
	if err != nil || status.State == "FINISHED" {
		c.close()
	}
	return status, err
}

func (s *Service) StopCast() {
	s.cast.Lock()
	defer s.cast.Unlock()
	s.cast.close()
}
