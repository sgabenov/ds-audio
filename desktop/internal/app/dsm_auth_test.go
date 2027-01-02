package app

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/zalando/go-keyring"

	"github.com/sgabenov/ds-audio/desktop/internal/providers"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/synology"
)

func TestDSMDeviceLogin(t *testing.T) {
	keyring.MockInit()
	var requests atomic.Int32
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		if r.URL.RawQuery != "" || r.Method != "POST" {
			t.Error("expected credentials in POST body only")
		}
		if r.FormValue("otp_code") == "123456" && r.FormValue("enable_device_token") == "yes" && r.FormValue("device_name") != "" {
			fmt.Fprint(w, `{"success":true,"data":{"sid":"first","did":"test-device"}}`)
		} else if r.FormValue("device_id") == "test-device" && r.FormValue("device_name") != "" && r.FormValue("otp_code") == "" {
			fmt.Fprint(w, `{"success":true,"data":{"sid":"next"}}`)
		} else {
			fmt.Fprint(w, `{"success":false,"error":{"code":403}}`)
		}
	}))
	defer server.Close()
	previous := http.DefaultTransport
	http.DefaultTransport = server.Client().Transport
	defer func() { http.DefaultTransport = previous }()
	p := Profile{ID: "test", Provider: "synologyAudioStation", Host: server.URL, Username: "user"}
	s := &Service{state: State{Profiles: []Profile{p}}, clients: map[string]*providers.Client{}}
	var wg sync.WaitGroup
	for range 10 {
		wg.Go(func() {
			if _, err := s.client(p.ID); !errors.Is(err, synology.ErrOTP) {
				t.Error("expected OTP request", err)
			}
		})
	}
	wg.Wait()
	if requests.Load() != 1 || !s.NeedsOTP(p.ID) {
		t.Fatal("automatic login was not suspended")
	}
	c, err := providers.Connect(p, "test", "123456", true)
	if err != nil {
		t.Fatal(err)
	}
	if err = c.RenewSession("first"); err != nil || c.SessionToken() != "next" {
		t.Fatal("renewal", err)
	}
	if _, err = providers.Connect(c.Profile(), "test", "", false); err != nil {
		t.Fatal("restart", err)
	}
	p.Username = "other"
	if _, err = providers.Connect(p, "test", "", false); !errors.Is(err, synology.ErrOTP) {
		t.Fatal("device reused across users")
	}
	p.Username = "user"
	p.IgnoreInvalidCertificate = true
	if _, err = providers.Connect(p, "test", "", false); !errors.Is(err, synology.ErrOTP) {
		t.Fatal("device sent over unverified TLS")
	}
}

func TestSessionOnlyPassword(t *testing.T) {
	keyring.MockInit()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, `{"success":true,"data":{"sid":"demo"}}`)
	}))
	defer server.Close()
	dir := t.TempDir()
	s, err := openProfile(dir)
	if err != nil {
		t.Fatal(err)
	}
	p, err := s.SaveProfile(Profile{Host: server.URL, Username: "demo"}, "test", "", false, true)
	if err != nil || credential(p.ID) != "test" {
		t.Fatal("remember password", err)
	}
	if _, err = s.SaveProfile(p, "", "", false, false); err != nil {
		t.Fatal(err)
	}
	if credential(p.ID) != "" {
		t.Fatal("password retained in keyring")
	}
	if _, err = s.client(p.ID); err != nil {
		t.Fatal("current session", err)
	}
	if err = s.SaveSettings(map[string]string{"source": p.ID}); err != nil {
		t.Fatal(err)
	}
	s.closeStore()
	restored := testProfile(t, dir)
	if _, err := restored.client(p.ID); err == nil || len(restored.state.SignedOut) != 1 {
		t.Fatal("session-only login restored after restart")
	}
}
