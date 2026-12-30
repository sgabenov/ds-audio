package homemodules

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestCustomModule(t *testing.T) {
	dir := t.TempDir()
	if err := Prepare(dir); err != nil {
		t.Fatal(err)
	}
	bundled := Load(dir)
	if len(bundled) != 9 || bundled[0].ID != "playing" {
		t.Fatal("example must start disabled")
	}
	file := filepath.Join(Folder(dir), "custom.replays.json")
	data, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	enabled := bytes.Replace(data, []byte("false"), []byte("true"), 1)
	for _, tc := range []struct {
		from, to string
		valid    bool
	}{
		{"", "", true}, {`"custom.replays"`, `"playing"`, false}, {`"minWidth": 4`, `"minWidth": 7`, false},
		{`"List"`, `"HTML"`, false}, {`"playCount"`, `"path"`, false}, {`"version": 1`, `"script": "test"`, false},
	} {
		if err := os.WriteFile(file, bytes.Replace(enabled, []byte(tc.from), []byte(tc.to), 1), 0600); err != nil {
			t.Fatal(err)
		}
		if err := Prepare(dir); err != nil {
			t.Fatal(err)
		}
		all := Load(dir)
		if (len(all) == len(bundled)+1) != tc.valid {
			t.Fatalf("unexpected registration for %q", tc.to)
		}
		if tc.valid {
			m := all[len(bundled)]
			if !m.Optional || m.Query == nil || m.ID != "custom.replays" {
				t.Fatal("unexpected module")
			}
		}
	}
}
