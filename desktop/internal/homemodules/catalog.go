// Package homemodules loads declarative Home panels. Manifests never contain executable code.
package homemodules

import (
	"bytes"
	"embed"
	"encoding/json"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

//go:embed builtin/*.json example/*.json
var files embed.FS

type Query struct {
	Match      string                 `json:"match"`
	Rules      []library.PlaylistRule `json:"rules"`
	Sort       string                 `json:"sort"`
	Descending bool                   `json:"descending"`
}

type HomeModule struct {
	Version      int      `json:"version"`
	ID           string   `json:"id"`
	Label        string   `json:"label"`
	Glyph        string   `json:"glyph"`
	Enabled      bool     `json:"enabled"`
	Optional     bool     `json:"optional,omitempty"`
	MinWidth     int      `json:"minWidth"`
	Width        int      `json:"width"`
	MaxWidth     int      `json:"maxWidth"`
	MaxRows      int      `json:"maxRows"`
	TableMaxRows int      `json:"tableMaxRows,omitempty"`
	Views        []string `json:"views"`
	Detail       string   `json:"detail,omitempty"`
	Fields       []string `json:"fields,omitempty"`
	Limit        int      `json:"limit,omitempty"`
	Query        *Query   `json:"query,omitempty"`
}

var customID = regexp.MustCompile(`^custom\.[a-z0-9][a-z0-9_-]{0,47}$`)

func (m HomeModule) validCustom(file string) bool {
	if !customID.MatchString(m.ID) || file != m.ID+".json" || m.Version != 1 || m.Query == nil ||
		strings.TrimSpace(m.Label) == "" || len(m.Label) > 120 || strings.ContainsAny(m.Label, "<>\n\r\x00") ||
		!slices.Contains([]string{"music", "headphones", "repeat", "heart", "history", "star", "disc-3", "list-music", "sparkles"}, m.Glyph) ||
		m.MinWidth < 3 || m.MinWidth > m.Width || m.Width > m.MaxWidth || m.MaxWidth > 12 ||
		m.TableMaxRows != 0 || (m.Width > 9 && m.Width < 12) || m.MaxRows < 1 || m.MaxRows > 6 || len(m.Views) < 1 || len(m.Views) > 3 ||
		len(m.Fields) > 0 || m.Limit < 1 || m.Limit > 48 || (m.Detail != "" && m.Detail != "Duration") {
		return false
	}
	for i, v := range m.Views {
		if !slices.Contains([]string{"List", "Carousel", "Artwork"}, v) || slices.Contains(m.Views[:i], v) {
			return false
		}
	}
	q := m.Query
	if (q.Match != "all" && q.Match != "any") || q.Rules == nil || len(q.Rules) > 12 {
		return false
	}
	fields := []string{"title", "artist", "album", "albumArtist", "genre", "composer", "codec", "year", "duration", "rating", "playCount", "lastPlayed", "favorite", "downloaded"}
	if q.Sort != "default" && !slices.Contains(fields, q.Sort) {
		return false
	}
	for _, r := range q.Rules {
		if !slices.Contains(fields, r.Field) || !slices.Contains([]string{"equals", "notEquals", "contains", "notContains", "startsWith", "endsWith", "atLeast", "atMost", "greater", "less", "between", "withinDays", "olderDays"}, r.Operator) {
			return false
		}
	}
	return true
}

func Folder(dir string) string { return filepath.Join(dir, "HomeModules") }

// Seed an inert example once. Never overwrite a user's edited manifest.
func Prepare(dir string) error {
	path := Folder(dir)
	if err := os.MkdirAll(path, 0700); err != nil {
		return err
	}
	const name = "custom.replays.json"
	data, err := files.ReadFile("example/" + name)
	if err != nil {
		return err
	}
	f, err := os.OpenFile(filepath.Join(path, name), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if os.IsExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	_, err = f.Write(data)
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	return err
}

func readCustom(root fs.FS, entry fs.DirEntry) (HomeModule, bool) {
	var m HomeModule
	if !entry.Type().IsRegular() || !strings.HasSuffix(entry.Name(), ".json") {
		return m, false
	}
	info, err := entry.Info()
	if err != nil || !info.Mode().IsRegular() || info.Size() > 16384 {
		return m, false
	}
	file, err := root.Open(entry.Name())
	if err != nil {
		return m, false
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, 16385))
	if err != nil || len(data) > 16384 {
		return m, false
	}
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	if dec.Decode(&m) != nil || dec.Decode(new(any)) != io.EOF || !m.validCustom(entry.Name()) {
		return m, false
	}
	m.Optional = true
	return m, true
}

func Load(dir string) []HomeModule {
	var out []HomeModule
	entries, _ := files.ReadDir("builtin")
	for _, entry := range entries {
		data, _ := files.ReadFile("builtin/" + entry.Name())
		var m HomeModule
		if err := json.Unmarshal(data, &m); err != nil {
			panic(err)
		}
		out = append(out, m)
	}
	// Before the folder is first opened, show the same disabled example that
	// Prepare installs, without writing anything to the profile at startup.
	var source fs.FS
	root, err := os.OpenRoot(Folder(dir))
	switch {
	case os.IsNotExist(err):
		source, _ = fs.Sub(files, "example")
	case err != nil:
		return out
	default:
		defer root.Close()
		source = root.FS()
	}
	custom, _ := fs.ReadDir(source, ".")
	count := 0
	for _, entry := range custom {
		if m, ok := readCustom(source, entry); ok {
			out = append(out, m)
			count++
			if count == 32 {
				break
			}
		}
	}
	return out
}
