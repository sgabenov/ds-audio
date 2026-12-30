package homemodules

import (
	"bytes"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestCustomModule(t *testing.T) {
	dir := t.TempDir()
	before := Load(dir)
	if err := Prepare(dir); err != nil {
		t.Fatal(err)
	}
	bundled := Load(dir)
	if !reflect.DeepEqual(before, bundled) {
		t.Fatal("opening the folder must not change the catalog")
	}
	if len(bundled) != 11 || bundled[0].ID != "playing" || bundled[9].ID != "stations" || bundled[10].Enabled || bundled[10].ID != "custom.replays" {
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
		if (len(all) == len(bundled)) != tc.valid {
			t.Fatalf("unexpected registration for %q", tc.to)
		}
		if tc.valid {
			m := all[len(all)-1]
			if !m.Enabled || !m.Optional || m.Query == nil || m.ID != "custom.replays" {
				t.Fatal("unexpected module")
			}
		}
	}
}
