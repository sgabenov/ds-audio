package metadata

import "testing"

func TestReleaseTypes(t *testing.T) {
	for _, tc := range []struct{ primary, secondary, title, want string }{
		{"Album", "Live", "Concert", "live"}, {"Album", "Compilation", "Songs", "compilation"},
		{"Album", "Remix", "Selected mixes", "remix"}, {"album", "", "Live at Wembley", "live"},
		{"album", "", "Live Through This", "album"}, {"EP", "", "Session", "ep"},
		{"Album", "Demo", "Early tapes", "archive"}, {"album", "", "The Complete Albums 2004–2008", "compilation"},
		{"album", "", "Paris — Live", "live"}, {"single", "", "To Live Deliciously", "single"},
		{"single", "", "Track", "single"}, {"Broadcast", "", "Interview", ""},
	} {
		if got := releaseKind(tc.primary, []string{tc.secondary}, tc.title); got != tc.want {
			t.Errorf("%s: got %q, want %q", tc.title, got, tc.want)
		}
	}
}

func TestCatalogArtistResolution(t *testing.T) {
	d := Discography{Candidates: []CatalogArtist{{ID: "1", Name: "Same"}, {ID: "2", Name: "Other"}}}
	if d.resolve("same", "") != "1" || d.resolve("Unknown", "") != "" {
		t.Fatal("expected only exact matches")
	}
	d.Candidates = append(d.Candidates, CatalogArtist{ID: "3", Name: "SAME"})
	if d.resolve("Same", "") != "" || len(d.Candidates) != 2 {
		t.Fatal("ambiguous artist must be chosen by the user")
	}
}
