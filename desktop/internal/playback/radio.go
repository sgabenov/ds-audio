package playback

import (
	"errors"
	"io"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// WebKit probes custom schemes as seekable files, which fails for live
// streams without a length. Give the media element an ordinary HTTP URL.
// Each address is private to this process and maps to just one station.
type radioRelay struct {
	server   *http.Server
	url      string
	started  time.Time
	metadata map[string]string
}

type Radio struct {
	mu    sync.Mutex
	radio *radioRelay
}

func (s *Radio) Start(addresses []string, started time.Time, id string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.radio != nil && s.radio.started.After(started) {
		return "", errors.New("Station changed")
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return "", err
	}
	host, path := listener.Addr().String(), "/"+id
	server := &http.Server{ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 15 * time.Second}
	relay := &radioRelay{server: server, url: "http://" + host + path, started: started}
	publish := func(info map[string]string) {
		s.mu.Lock()
		relay.metadata = info
		s.mu.Unlock()
	}
	server.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host || r.Method != http.MethodGet || r.URL.Path != path {
			http.NotFound(w, r)
			return
		}
		switch origin := r.Header.Get("Origin"); origin {
		case "mygo://localhost", "http://mygo.localhost", "http://localhost:5173", "http://127.0.0.1:5173":
			w.Header().Set("Access-Control-Allow-Origin", origin)
		case "":
		default:
			http.Error(w, "origin not allowed", http.StatusForbidden)
			return
		}
		for _, address := range addresses {
			if r.Context().Err() != nil || streamRadio(w, r, address, publish) {
				return
			}
		}
		http.Error(w, "radio unavailable", http.StatusBadGateway)
	})
	if s.radio != nil {
		s.radio.server.Close()
	}
	s.radio = relay
	go server.Serve(listener)
	return s.radio.url, nil
}

func (s *Radio) Stop(address string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.radio != nil && (address == "" || s.radio.url == address) {
		s.radio.server.Close()
		s.radio = nil
	}
}

var radioTransport = func() *http.Transport {
	t := http.DefaultTransport.(*http.Transport).Clone()
	t.ResponseHeaderTimeout = 12 * time.Second
	return t
}()

// Metadata snapshots belong to a single relay, including when stations change quickly.
func (s *Radio) Metadata(address string) map[string]string {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.radio != nil && s.radio.url == address && s.radio.metadata != nil {
		return s.radio.metadata
	}
	return map[string]string{}
}

func streamRadio(w http.ResponseWriter, r *http.Request, address string, publish func(map[string]string)) bool {
	// Never forward the player's byte-range probes, cookies or credentials.
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, address, nil)
	if err != nil {
		return false
	}
	req.Header.Set("User-Agent", "DSAudio (Desktop)")
	req.Header.Set("Icy-MetaData", "1")
	client := RadioClient(0)
	resp, err := client.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK || strings.HasPrefix(resp.Header.Get("Content-Type"), "text/html") {
		return false
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
	codec := map[string]string{"audio/mpeg": "MP3", "audio/aac": "AAC", "audio/aacp": "AAC+", "audio/ogg": "Ogg", "audio/flac": "FLAC"}[strings.ToLower(strings.Split(resp.Header.Get("Content-Type"), ";")[0])]
	update := func(title string) {
		publish(map[string]string{"title": title, "codec": codec, "genre": resp.Header.Get("Icy-Genre"), "bitrate": resp.Header.Get("Icy-Br")})
	}
	update("")
	if interval, err := strconv.ParseInt(resp.Header.Get("Icy-Metaint"), 10, 64); err == nil && interval > 0 {
		copyICY(w, resp.Body, interval, update)
	} else {
		_, _ = io.Copy(w, resp.Body)
	}
	return true
}

// ICY inserts a length byte and up to 255 sixteen-byte blocks between audio chunks.
// Only forward audio to the decoder. A zero length keeps the previous title.
func copyICY(dst io.Writer, src io.Reader, interval int64, update func(string)) {
	var length [1]byte
	var block [255 * 16]byte
	buf := make([]byte, 32*1024)
	for {
		if n, err := io.CopyBuffer(dst, io.LimitReader(src, interval), buf); err != nil || n != interval {
			return
		}
		if _, err := io.ReadFull(src, length[:]); err != nil {
			return
		}
		if length[0] == 0 {
			continue
		}
		data := block[:int(length[0])*16]
		if _, err := io.ReadFull(src, data); err != nil {
			return
		}
		if _, rest, ok := strings.Cut(string(data), "StreamTitle='"); ok {
			if title, _, ok := strings.Cut(rest, "';"); ok {
				update(strings.TrimSpace(strings.ToValidUTF8(title, "�")))
			}
		}
	}
}

func RadioClient(timeout time.Duration) *http.Client {
	return &http.Client{Timeout: timeout, Transport: radioTransport}
}
