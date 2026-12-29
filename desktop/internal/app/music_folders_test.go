package app

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestMusicFolders(t *testing.T) {
	dir, root := t.TempDir(), t.TempDir()
	s := testProfile(t, dir)
	write := func(name string) {
		path := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, make([]byte, 128), 0600); err != nil {
			t.Fatal(err)
		}
	}
	wait := func(count int) {
		t.Helper()
		until := time.Now().Add(5 * time.Second)
		for s.MusicFolderSettings().Running && time.Now().Before(until) {
			time.Sleep(time.Millisecond)
		}
		if cfg := s.MusicFolderSettings(); cfg.Running || cfg.Failed {
			t.Fatal(cfg)
		}
		if n := len(s.CachedLibrary("local")); n != count {
			t.Fatalf("expected %d tracks, got %d", count, n)
		}
	}
	write("one.mp3")
	write("album/two.wav")
	write(".hidden/not-music.mp3")
	write("@eaDir/thumbnail.mp3")
	if err := s.SetMusicIndexing(0, false); err != nil {
		t.Fatal(err)
	}
	if err := s.addMusicFolders([]string{root, root}); err != nil {
		t.Fatal(err)
	}
	wait(1)
	if err := s.SetMusicIndexing(0, true); err != nil {
		t.Fatal(err)
	}
	wait(2)
	if err := s.addMusicFolders([]string{filepath.Join(root, "album")}); err != nil {
		t.Fatal(err)
	}
	wait(2)
	write("three.flac")
	s.ScanMusicFolders()
	wait(3)
	if err := os.RemoveAll(filepath.Join(root, "album")); err != nil {
		t.Fatal(err)
	}
	s.ScanMusicFolders()
	wait(3)
	if cfg := s.MusicFolderSettings(); len(cfg.Folders) != 2 || cfg.Folders[1].Status != "unavailable" {
		t.Fatal(cfg)
	}
	if err := s.RemoveMusicFolder(root); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "one.mp3")); err != nil {
		t.Fatal(err)
	}
	restored := testProfile(t, dir)
	if cfg := restored.MusicFolderSettings(); len(cfg.Folders) != 1 || cfg.Interval != 0 || !cfg.Recursive {
		t.Fatal(cfg)
	}
}
