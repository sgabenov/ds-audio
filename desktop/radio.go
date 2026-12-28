package main

import (
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// WebKit probes custom schemes as seekable files, which fails for live
// streams without a length. Give the media element an ordinary HTTP URL.
// Each address is private to this process and maps to just one station.
type radioRelay struct {
	server  *http.Server
	url     string
	started time.Time
}

func (s *Service) RadioStream(id string) (string, error) {
	started := time.Now()
	s.mu.Lock()
	song, ok := s.songs[id]
	s.mu.Unlock()
	if !ok || song.ProfileID != "radio" || !radioURL(song.Path) {
		return "", errors.New("Invalid radio station")
	}

	u, _ := url.Parse(song.Path)
	addresses := []string{song.Path}
	pathName := strings.ToLower(u.Path)
	if strings.HasSuffix(pathName, ".pls") || strings.HasSuffix(pathName, ".m3u") {
		entries, err := fetchStationList(song.Path)
		if err != nil {
			return "", err
		}
		addresses = nil
		for _, entry := range entries {
			addresses = append(addresses, entry.Path)
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.radio != nil && s.radio.started.After(started) {
		return "", errors.New("Station changed")
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return "", err
	}
	host, path := listener.Addr().String(), "/"+newID()
	server := &http.Server{ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 15 * time.Second}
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
			if r.Context().Err() != nil || streamRadio(w, r, address) {
				return
			}
		}
		http.Error(w, "radio unavailable", http.StatusBadGateway)
	})
	if s.radio != nil {
		s.radio.server.Close()
	}
	s.radio = &radioRelay{server, "http://" + host + path, started}
	go server.Serve(listener)
	return s.radio.url, nil
}

// A late release from the previous track must not interrupt a new stream.
func (s *Service) ReleaseRadio(address string) {
	if address != "" {
		s.stopRadio(address)
	}
}

func (s *Service) stopRadio(address string) {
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

func streamRadio(w http.ResponseWriter, r *http.Request, address string) bool {
	// Never forward the player's byte-range probes, cookies or credentials.
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, address, nil)
	if err != nil {
		return false
	}
	req.Header.Set("User-Agent", "DSAudio (Desktop)")
	client := &http.Client{Transport: radioTransport}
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
	_, _ = io.Copy(w, resp.Body)
	return true
}
