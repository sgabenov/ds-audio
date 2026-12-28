package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/egoist/mygo"
)

// Only flat packages are accepted. Never extract paths or load native libraries.
const maxPluginSize = 256 << 10
const maxPlugins = 64

var pluginID = regexp.MustCompile(`^[a-z][a-z0-9-]{0,30}(\.[a-z][a-z0-9-]{0,30}){1,4}$`)
var invalidPlugin = errors.New("Invalid plugin package")
var pluginChanged = errors.New("Plugins changed. Refresh the list.")

type PluginPackage struct {
	ID       string `json:"id"`
	Digest   string `json:"digest"`
	Manifest string `json:"manifest"`
	Script   string `json:"script"`
}

func parsePlugin(data []byte) (PluginPackage, error) {
	var p PluginPackage
	if len(data) > maxPluginSize {
		return p, invalidPlugin
	}
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil || len(z.File) > 2 {
		return p, invalidPlugin
	}
	remaining := int64(maxPluginSize)
	for _, f := range z.File {
		if !f.Mode().IsRegular() || (f.Name != "manifest.json" && f.Name != "main.js") || f.UncompressedSize64 > uint64(remaining) {
			return p, invalidPlugin
		}
		r, err := f.Open()
		if err != nil {
			return p, invalidPlugin
		}
		body, err := io.ReadAll(io.LimitReader(r, remaining+1))
		r.Close()
		remaining -= int64(len(body))
		if err != nil || remaining < 0 || !utf8.Valid(body) || len(bytes.TrimSpace(body)) == 0 {
			return p, invalidPlugin
		}
		if f.Name == "manifest.json" {
			if p.Manifest != "" || len(body) > 32768 {
				return p, invalidPlugin
			}
			p.Manifest = string(body)
		} else {
			if p.Script != "" {
				return p, invalidPlugin
			}
			p.Script = string(body)
		}
	}
	var meta struct {
		ID         string `json:"id"`
		APIVersion int    `json:"apiVersion"`
	}
	if json.Unmarshal([]byte(p.Manifest), &meta) != nil || meta.APIVersion != 1 || !pluginID.MatchString(meta.ID) || !filepath.IsLocal(meta.ID+".dsplugin") {
		return p, invalidPlugin
	}
	digest := sha256.Sum256(data)
	p.ID = meta.ID
	p.Digest = hex.EncodeToString(digest[:])
	return p, nil
}

func (s *Service) pluginFolder() string { return filepath.Join(s.dir, "Plugins") }

func (s *Service) OpenPluginFolder() error {
	if err := os.MkdirAll(s.pluginFolder(), 0700); err != nil {
		return err
	}
	return mygo.Shell.OpenPath(s.pluginFolder())
}

func (s *Service) readPlugin(id string) (PluginPackage, error) {
	path := filepath.Join(s.pluginFolder(), id+".dsplugin")
	info, err := os.Lstat(path)
	if err != nil {
		return PluginPackage{}, err
	}
	if !info.Mode().IsRegular() || info.Size() > maxPluginSize {
		return PluginPackage{}, invalidPlugin
	}
	file, err := os.Open(path)
	if err != nil {
		return PluginPackage{}, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxPluginSize+1))
	if err != nil {
		return PluginPackage{}, err
	}
	p, err := parsePlugin(data)
	if err != nil || p.ID != id {
		return PluginPackage{}, invalidPlugin
	}
	return p, nil
}

// PluginsDisabled lets a single launch ignore extensions without deleting grants.
func (s *Service) PluginsDisabled() bool {
	return os.Getenv("DSAUDIO_DISABLE_PLUGINS") == "1"
}

func (s *Service) ListPlugins() ([]PluginPackage, error) {
	if s.PluginsDisabled() {
		return []PluginPackage{}, nil
	}
	entries, err := os.ReadDir(s.pluginFolder())
	if err != nil && !os.IsNotExist(err) {
		return nil, err
	}
	list := []PluginPackage{}
	for _, e := range entries {
		id, ok := strings.CutSuffix(e.Name(), ".dsplugin")
		if !ok || !e.Type().IsRegular() {
			continue
		}
		p := PluginPackage{ID: id}
		if pluginID.MatchString(id) && filepath.IsLocal(e.Name()) {
			if item, err := s.readPlugin(id); err == nil {
				p = item
			}
		}
		list = append(list, p)
		if len(list) == maxPlugins {
			break
		}
	}
	return list, nil
}

// Preview and installation share exactly the same package decoder.
func decodePlugin(encoded string) ([]byte, PluginPackage, error) {
	if len(encoded) > base64.StdEncoding.EncodedLen(maxPluginSize) {
		return nil, PluginPackage{}, invalidPlugin
	}
	data, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return nil, PluginPackage{}, invalidPlugin
	}
	p, err := parsePlugin(data)
	return data, p, err
}

func (s *Service) InspectPlugin(encoded string) (PluginPackage, error) {
	_, p, err := decodePlugin(encoded)
	return p, err
}

func (s *Service) InstallPlugin(encoded, previousDigest string) error {
	if s.PluginsDisabled() {
		return errors.New("Plugins disabled")
	}
	data, p, err := decodePlugin(encoded)
	if err != nil {
		return err
	}
	s.pluginMu.Lock()
	defer s.pluginMu.Unlock()
	existing, err := s.readPlugin(p.ID)
	if errors.Is(err, os.ErrNotExist) && previousDigest == "" {
		list, err := s.ListPlugins()
		if err != nil {
			return err
		}
		if len(list) >= maxPlugins {
			return errors.New("Plugin limit reached")
		}
	} else if err != nil || previousDigest != existing.Digest {
		return pluginChanged
	}
	return writeAtomicFile(filepath.Join(s.pluginFolder(), p.ID+".dsplugin"), data)
}

func (s *Service) RemovePlugin(id, digest string) error {
	if !pluginID.MatchString(id) || !filepath.IsLocal(id+".dsplugin") {
		return invalidPlugin
	}
	s.pluginMu.Lock()
	defer s.pluginMu.Unlock()
	p, err := s.readPlugin(id)
	if err != nil || p.Digest != digest {
		return pluginChanged
	}
	return os.Remove(filepath.Join(s.pluginFolder(), id+".dsplugin"))
}
