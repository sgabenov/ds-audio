package main

import (
	"archive/zip"
	"bytes"
	"encoding/base64"
	"os"
	"path/filepath"
	"testing"
)

func TestPluginLifecycle(t *testing.T) {
	t.Setenv("DSAUDIO_DISABLE_PLUGINS", "")
	s := Service{dir: t.TempDir()}
	pack := func(extra string) string {
		var buf bytes.Buffer
		z := zip.NewWriter(&buf)
		for _, name := range []string{"manifest.json", extra} {
			f, err := z.Create(name)
			if err != nil {
				t.Fatal(err)
			}
			f.Write([]byte(`{"id":"test.tools","apiVersion":1}`))
		}
		z.Close()
		return base64.StdEncoding.EncodeToString(buf.Bytes())
	}
	for _, name := range []string{"manifest.json", "../main.js", "other.js", "/main.js"} {
		if err := s.InstallPlugin(pack(name), ""); err == nil {
			t.Fatal(name)
		}
	}
	data := pack("main.js")
	if err := s.InstallPlugin(data, ""); err != nil {
		t.Fatal(err)
	}
	if err := s.InstallPlugin(data, ""); err == nil {
		t.Fatal("silent overwrite")
	}
	list, err := s.ListPlugins()
	if err != nil || len(list) != 1 || list[0].ID != "test.tools" {
		t.Fatal("package not loaded")
	}
	t.Setenv("DSAUDIO_DISABLE_PLUGINS", "1")
	if disabled, err := s.ListPlugins(); err != nil || len(disabled) != 0 {
		t.Fatal("safe mode loaded plugin")
	}
	t.Setenv("DSAUDIO_DISABLE_PLUGINS", "")
	if err = s.RemovePlugin("test.tools", "wrong"); err == nil {
		t.Fatal("removed changed file")
	}
	if err = s.RemovePlugin("test.tools", list[0].Digest); err != nil {
		t.Fatal(err)
	}
	if _, err = os.Stat(filepath.Join(s.pluginFolder(), "test.tools.dsplugin")); !os.IsNotExist(err) {
		t.Fatal(err)
	}
}
