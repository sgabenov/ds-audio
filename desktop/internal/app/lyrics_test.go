package app

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/sgabenov/ds-audio/desktop/internal/storage"
)

func TestLyricsAttribution(t *testing.T) {
	song := Song{ID: "first", ProfileID: "local", Artist: "Demo Artist", Album: "Demo Album", Title: "Night Sky", Duration: 250}
	peer := song
	peer.ID, peer.Title, peer.Duration = "second", "Blue Lights", 247
	s := Service{dir: t.TempDir(), songs: map[string]Song{song.ID: song, peer.ID: peer}}
	duplicate := "[00:02]Blue Lights\n[00:04]Blue Lights"
	if err := storage.WriteAtomicFile(s.lyricCachePath(peer), []byte(duplicate)); err != nil {
		t.Fatal(err)
	}
	if s.lyricValidator(song)(duplicate) || !s.lyricValidator(peer)(duplicate) {
		t.Fatal("duplicate attributed to wrong track")
	}
	if s.lyricValidator(song)("[ti:Blue Lights]\n[00:03]Test") || !s.lyricValidator(song)("[00:05]A line without the song title") {
		t.Fatal("title validation")
	}
	r := lyricsRecord{Artist: song.Artist, Title: peer.Title, Duration: peer.Duration}
	if r.matches(song) || !r.matches(peer) {
		t.Fatal("nearby durations are not evidence of track identity")
	}
	hit, err := s.onlineLyrics(peer, false)
	if err != nil || hit.Source != "lrclib" || !hit.Cached || hit.Text != duplicate {
		t.Fatal("wrong cache provenance")
	}
	song.Path = filepath.Join(s.dir, "song.flac")
	s.songs[song.ID] = song
	if err := os.WriteFile(filepath.Join(s.dir, "song.lrc"), []byte("Local text"), 0600); err != nil {
		t.Fatal(err)
	}
	local, err := s.Lyrics(song.ID, false)
	if err != nil || local.Source != "lrc" || local.Text != "Local text" {
		t.Fatal("sidecar priority")
	}
	s.state.Lyrics = map[string]string{song.ID: "My text"}
	custom, err := s.Lyrics(song.ID, false)
	if err != nil || custom.Source != "custom" || custom.Text != "My text" {
		t.Fatal("manual edit priority")
	}
}
