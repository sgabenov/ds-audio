package app

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/dhowden/tag"

	"github.com/synoapps/ds-audio/desktop/internal/buildinfo"
	"github.com/synoapps/ds-audio/desktop/internal/providers/jsonvalue"
	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

type LyricsResult struct {
	Text     string `json:"text"`
	Source   string `json:"source"`
	Cached   bool   `json:"cached"`
	Mismatch bool   `json:"mismatch"`
}

// Only the online fallback needs a match check. Never overwrite local or user-edited lyrics.
func (s *Service) Lyrics(id string, retry bool) (LyricsResult, error) {
	s.mu.Lock()
	custom, hasCustom := s.state.Lyrics[id]
	song, ok := s.songs[id]
	online := s.state.Settings["onlineLyrics"] != "false"
	s.mu.Unlock()
	if hasCustom {
		return LyricsResult{Text: custom, Source: "custom"}, nil
	}
	if !ok {
		return LyricsResult{}, errors.New("song not found")
	}
	if song.ProfileID == "radio" || song.ProfileID == "podcast" {
		return LyricsResult{}, nil
	}
	result, sourceError := s.sourceLyrics(song)
	if strings.TrimSpace(result.Text) != "" {
		return result, nil
	}
	if !online {
		return LyricsResult{}, sourceError
	}
	return s.onlineLyrics(song, retry)
}

// sourceLyrics 读取已授权音频的旁置 LRC、内嵌歌词或音乐服务器时间轴，保留原始文本。
func (s *Service) sourceLyrics(song Song) (LyricsResult, error) {
	if song.ProfileID == "local" {
		path := strings.TrimSuffix(song.Path, filepath.Ext(song.Path)) + ".lrc"
		if data, err := os.ReadFile(path); err == nil && len(data) <= 2<<20 && strings.TrimSpace(string(data)) != "" {
			return LyricsResult{Text: string(data), Source: "lrc"}, nil
		}
		file, err := os.Open(song.Path)
		if err != nil {
			return LyricsResult{}, err
		}
		defer file.Close()
		if metadata, err := tag.ReadFrom(file); err == nil {
			return LyricsResult{Text: metadata.Lyrics(), Source: "embedded"}, nil
		}
		return LyricsResult{}, nil
	}
	c, err := s.client(song.ProfileID)
	if err != nil {
		return LyricsResult{}, err
	}
	if c.Profile().Provider == "synologyAudioStation" {
		data, err := c.JSONRequest("GET", "/webapi/AudioStation/lyrics.cgi", url.Values{"api": {"SYNO.AudioStation.Lyrics"}, "version": {"2"}, "method": {"getlyrics"}, "id": {song.Path}, "_sid": {c.SessionToken()}}, nil)
		if err != nil {
			return LyricsResult{}, err
		}
		return LyricsResult{Text: jsonvalue.String(jsonvalue.Object(data["data"])["lyrics"]), Source: "synologyAudioStation"}, nil
	}
	if c.Profile().Provider == "jellyfin" || c.Profile().Provider == "emby" {
		data, err := c.JSONRequest("GET", "/Audio/"+url.PathEscape(song.Path)+"/Lyrics", nil, nil)
		if err != nil {
			return LyricsResult{}, nil
		}
		lines := []string{}
		for _, raw := range jsonvalue.Array(data["Lyrics"]) {
			line := jsonvalue.Object(raw)
			if _, timed := line["Start"]; !timed {
				lines = append(lines, jsonvalue.String(line["Text"]))
				continue
			}
			position := jsonvalue.Number(line["Start"]) / 1e7
			lines = append(lines, fmt.Sprintf("[%02d:%05.2f]%s", int(position)/60, math.Mod(position, 60), jsonvalue.String(line["Text"])))
		}
		return LyricsResult{Text: strings.Join(lines, "\n"), Source: c.Profile().Provider}, nil
	}
	return LyricsResult{}, nil
}

// lyricsRecord 保留在线服务提供的真实同步时间；纯文本不生成估算时间轴。
type lyricsRecord struct {
	Title        string  `json:"trackName"`
	Artist       string  `json:"artistName"`
	Album        string  `json:"albumName"`
	Duration     float64 `json:"duration"`
	Instrumental bool    `json:"instrumental"`
	Synced       string  `json:"syncedLyrics"`
	Plain        string  `json:"plainLyrics"`
}

// normalizedLyricTag 仅归一化大小写和空白，保留 Live 等版本信息以避免错配。
func normalizedLyricTag(value string) string {
	return strings.ToLower(strings.Join(strings.Fields(value), " "))
}

// lyricsRequest 使用独立无凭证 HTTP 客户端，并遵守歌词服务的请求限制。
func (s *Service) lyricsRequest(path string, query url.Values, result any) (bool, error) {
	s.mu.Lock()
	limited := time.Now().Before(s.lyricsRetryAt)
	s.mu.Unlock()
	if limited {
		return false, errors.New("lyrics service is busy; try again later")
	}
	req, err := http.NewRequest("GET", "https://lrclib.net/api/"+path+"?"+query.Encode(), nil)
	if err != nil {
		return false, err
	}
	req.Header.Set("User-Agent", "DSAudio/"+buildinfo.Version()+" (Desktop)")
	response, err := (&http.Client{Timeout: 10 * time.Second}).Do(req)
	if err != nil {
		return false, errors.New("online lyrics unavailable; check your connection")
	}
	defer response.Body.Close()
	if response.StatusCode == http.StatusNotFound {
		return false, nil
	}
	if response.StatusCode == http.StatusTooManyRequests {
		delay, _ := strconv.Atoi(response.Header.Get("Retry-After"))
		until := time.Now().Add(time.Duration(max(delay, 60)) * time.Second)
		if date, err := http.ParseTime(response.Header.Get("Retry-After")); err == nil && date.After(until) {
			until = date
		}
		s.mu.Lock()
		s.lyricsRetryAt = until
		s.mu.Unlock()
		return false, errors.New("lyrics service is busy; try again later")
	}
	if response.StatusCode != http.StatusOK {
		return false, errors.New("online lyrics unavailable; try again later")
	}
	return true, json.NewDecoder(io.LimitReader(response.Body, 2<<20)).Decode(result)
}

// Keep legacy files usable offline, but validate their contents before display.
func (s *Service) lyricCachePath(song Song) string {
	key := sha256.Sum256([]byte(fmt.Sprintf("%s\x00%s\x00%s\x00%.0f", song.Title, song.Artist, song.Album, song.Duration)))
	return filepath.Join(s.dir, "Lyrics", hex.EncodeToString(key[:])+".lrc")
}

var lyricTitleTag = regexp.MustCompile(`(?im)^\s*\[ti:([^\]]+)\]`)
var lyricTags = regexp.MustCompile(`\[[^\]\r\n]*\]`)
var lyricPunctuation = regexp.MustCompile(`[^\pL\pN]+`)

func lyricWords(s string) string {
	return strings.TrimSpace(lyricPunctuation.ReplaceAllString(strings.ToLower(s), " "))
}

// A provider can label two adjacent album tracks with the same synced text.
// Avoid rejecting a song merely because its own title never appears.
func (s *Service) lyricValidator(song Song) func(string) bool {
	title := lyricWords(song.Title)
	var peers []Song
	if song.Album != "" && song.Artist != "" {
		s.mu.Lock()
		for _, other := range s.songs {
			if other.ID != song.ID && other.ProfileID == song.ProfileID && strings.EqualFold(song.Album, other.Album) && strings.EqualFold(song.Artist, other.Artist) {
				peers = append(peers, other)
			}
		}
		s.mu.Unlock()
	}
	return func(text string) bool {
		if strings.TrimSpace(text) == "" {
			return false
		}
		if tag := lyricTitleTag.FindStringSubmatch(text); tag != nil && lyricWords(tag[1]) != "" && lyricWords(tag[1]) != title {
			return false
		}
		if len(peers) == 0 || title == "" {
			return true
		}
		words := " " + lyricWords(lyricTags.ReplaceAllString(text, " ")) + " "
		if strings.Contains(words, " "+title+" ") {
			return true
		}
		for _, other := range peers {
			name := lyricWords(other.Title)
			if name == "" || name == title {
				continue
			}
			hits := strings.Count(words, " "+name+" ")
			if hits == 0 {
				continue
			}
			// Require similar recording lengths as additional evidence when
			// the other track has no cached text to compare against.
			if hits >= 4 && strings.Contains(name, " ") && song.Duration > 0 && other.Duration > 0 && math.Abs(song.Duration-other.Duration) <= 8 {
				return false
			}
			if data, err := os.ReadFile(s.lyricCachePath(other)); err == nil && string(data) == text {
				return false
			}
		}
		return true
	}
}

func (r lyricsRecord) matches(song Song) bool {
	if normalizedLyricTag(r.Title) != normalizedLyricTag(song.Title) || normalizedLyricTag(r.Artist) != normalizedLyricTag(song.Artist) {
		return false
	}
	return song.Duration <= 0 || r.Duration > 0 && math.Abs(song.Duration-r.Duration) <= 8
}

func (s *Service) onlineLyrics(song Song, retry bool) (LyricsResult, error) {
	return s.findLyrics(song, retry, true)
}
func (s *Service) findLyrics(song Song, retry, commit bool) (LyricsResult, error) {
	if strings.TrimSpace(song.Title) == "" || strings.TrimSpace(song.Artist) == "" {
		return LyricsResult{}, nil
	}
	valid := s.lyricValidator(song)
	path := s.lyricCachePath(song)
	result := LyricsResult{Source: "lrclib"}
	if !retry {
		if data, err := os.ReadFile(path); err == nil && len(data) <= 2<<20 {
			if valid(string(data)) {
				result.Text = string(data)
				result.Cached = true
				return result, nil
			}
			result.Mismatch = true
		}
	}
	s.mu.Lock()
	offline := s.offlineLocked()
	s.mu.Unlock()
	if offline {
		return result, nil
	}
	// Validate both the direct lookup and search results. Some synced versions
	// are misattributed even when the plain text belongs to this recording.
	accept := func(record lyricsRecord) string {
		if !record.matches(song) {
			return ""
		}
		for _, text := range []string{record.Synced, record.Plain} {
			if strings.TrimSpace(text) == "" {
				continue
			}
			if valid(text) {
				return text
			}
			result.Mismatch = true
		}
		return ""
	}
	save := func(text string) LyricsResult {
		if text != "" {
			if commit {
				_ = storage.WriteAtomicFile(path, []byte(text))
			}
			result.Text = text
			result.Mismatch = false
		}
		return result
	}
	query := url.Values{"track_name": {strings.TrimSpace(song.Title)}, "artist_name": {strings.TrimSpace(song.Artist)}}
	params, _ := url.ParseQuery(query.Encode())
	if song.Album != "" {
		params.Set("album_name", song.Album)
	}
	if song.Duration >= 1 && song.Duration <= 3600 {
		params.Set("duration", fmt.Sprintf("%.0f", song.Duration))
	}
	var exact lyricsRecord
	found, err := s.lyricsRequest("get", params, &exact)
	if err != nil {
		return LyricsResult{}, err
	}
	if found {
		if exact.matches(song) {
			if exact.Instrumental {
				return LyricsResult{}, nil
			}
			if text := accept(exact); text != "" {
				return save(text), nil
			}
		} else {
			result.Mismatch = true
		}
	}
	var candidates []lyricsRecord
	if _, err := s.lyricsRequest("search", query, &candidates); err != nil {
		return LyricsResult{}, err
	}
	best, selected := -1, ""
	for _, candidate := range candidates {
		if candidate.Instrumental {
			continue
		}
		text := accept(candidate)
		if text == "" {
			continue
		}
		score := 0
		if normalizedLyricTag(candidate.Album) == normalizedLyricTag(song.Album) {
			score += 4
		}
		if math.Abs(candidate.Duration-song.Duration) <= 2 {
			score += 2
		}
		if text == candidate.Synced {
			score++
		}
		if score > best {
			selected = text
			best = score
		}
	}
	return save(selected), nil
}
