package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestPhoneSession(t *testing.T) {
	a := &remoteSession{code: "12345678", expires: time.Now().Add(time.Minute)}
	r := remoteControl{session: a}
	sent := make(chan string, 1)
	server := httptest.NewUnstartedServer(r.handler(a, func(name string) { sent <- name }))
	a.url = "https://" + server.Listener.Addr().String()
	server.StartTLS()
	defer server.Close()
	call := func(method, path, data, token string, want int) string {
		req, err := http.NewRequest(method, a.url+path, strings.NewReader(data))
		if err != nil {
			t.Fatal(err)
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		res, err := server.Client().Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		if res.StatusCode != want {
			t.Fatalf("%s: %d", path, res.StatusCode)
		}
		var body map[string]any
		if res.StatusCode == 200 {
			if err = json.NewDecoder(res.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
		}
		if tok, ok := body["token"].(string); ok {
			return tok
		}
		return ""
	}
	call("GET", "/api/v1/status", "", "", 401)
	call("POST", "/api/v1/commands/play", "", "", 401)
	call("POST", "/api/v1/pair", "00000000", "", 403)
	key := call("POST", "/api/v1/pair", "12345678", "", 200)
	call("POST", "/api/v1/pair", "12345678", "", 403)
	call("GET", "/api/v1/status", "", key, 200)
	call("POST", "/api/v1/commands/next", "", key, 202)
	if <-sent != "next" {
		t.Error("wrong command")
	}
	call("POST", "/api/v1/commands/import", "", key, 404)
	r.mu.Lock()
	r.session = nil
	r.mu.Unlock()
	call("GET", "/api/v1/status", "", key, 401)
}
