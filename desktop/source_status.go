package main

import (
	"context"
	"encoding/json"
	"io"
	"net/url"
	"strings"
	"time"
)

// SourceAvailable checks the existing session without logging in, renewing
// credentials or scanning the whole remote library in the background.
func (s *Service) SourceAvailable(id string) bool {
	s.mu.Lock()
	c := s.clients[id]
	s.mu.Unlock()
	if c == nil || s.NeedsOTP(id) {
		return false
	}
	ctx, cancel := context.WithTimeout(context.Background(), 7*time.Second)
	defer cancel()
	var path string
	method := "GET"
	switch c.profile.Provider {
	case "synologyAudioStation":
		q := url.Values{"api": {"SYNO.AudioStation.Song"}, "method": {"list"}, "version": {"3"}, "library": {"shared"}, "limit": {"1"}, "offset": {"0"}, "_sid": {c.sessionToken()}}
		path = "/webapi/AudioStation/song.cgi?" + q.Encode()
	case "jellyfin", "emby":
		path = "/Users/" + url.PathEscape(c.userID) + "/Items?Limit=1"
	case "plex":
		path = "/library/sections"
	case "webDAV":
		method = "PROPFIND"
		path = "/"
	default:
		return false
	}
	req, err := c.request(method, c.base+path, nil)
	if err != nil {
		return false
	}
	if method == "PROPFIND" {
		req.Header.Set("Depth", "0")
	}
	resp, err := c.http.Do(req.WithContext(ctx))
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	if method == "PROPFIND" {
		return resp.StatusCode == 207
	}
	if resp.StatusCode != 200 || strings.Contains(resp.Header.Get("Content-Type"), "text/html") {
		return false
	}
	var result map[string]any
	if json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&result) != nil {
		return false
	}
	switch c.profile.Provider {
	case "synologyAudioStation":
		return boolean(result["success"])
	case "plex":
		return result["MediaContainer"] != nil
	default:
		return result["Items"] != nil
	}
}
