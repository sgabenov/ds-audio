package metadata

import (
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"
)

func TestSourceOrder(t *testing.T) {
	cfg := map[string]string{"first.covers": "Deezer"}
	p := Plan{Settings: cfg}
	check := func(want ...string) {
		t.Helper()
		if got := p.Order("covers"); !slices.Equal(got, want) {
			t.Fatalf("got %v want %v", got, want)
		}
	}
	check("Deezer", "Cover Art Archive")
	p.Fan.Key = "demo"
	cfg["fallback.covers"] = "any"
	check("Deezer", "Cover Art Archive", "fanart.tv")
	cfg["fallback.covers"] = "none"
	check("Deezer")
	cfg["fallback.covers"] = "fanart.tv"
	check("Deezer", "fanart.tv")
	p.Fan = Account{}
	check("Deezer")
	cfg["first.covers"] = "off"
	check()
}

type lastTransport func(*http.Request) (*http.Response, error)

func (f lastTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestLastRequest(t *testing.T) {
	old := onlineHTTP
	defer func() { onlineHTTP = old }()
	account := Account{Key: "demo", Secret: "secret", Session: "session"}
	onlineHTTP = &http.Client{Transport: lastTransport(func(r *http.Request) (*http.Response, error) {
		if r.Method != "POST" || r.URL.RawQuery != "" || r.ParseForm() != nil || r.Form.Get("sk") != "session" || r.Form.Get("api_sig") != account.signature(r.Form) {
			t.Fatal("invalid signed request")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"scrobbles":{"@attr":{"accepted":1}}}`))}, nil
	})}
	if _, err := account.Last("track.scrobble", map[string][]string{"artist": {"Demo Artist"}}); err != nil {
		t.Fatal(err)
	}
}
