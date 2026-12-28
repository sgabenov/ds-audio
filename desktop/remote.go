package main

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"crypto/tls"
	"crypto/x509"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"syscall"
	"time"
)

//go:embed resources/remote.html
var remotePage []byte

// A session is explicitly started by the desktop UI. No player service is
// exported over the network, only this fixed list of media commands.
var mediaCommands = []string{"play", "pause", "toggle", "previous", "next", "stop", "mute", "volume-up", "volume-down", "seek-forward", "seek-backward"}

type RemoteInfo struct {
	Addresses   []string `json:"addresses"`
	Running     bool     `json:"running"`
	URL         string   `json:"url"`
	Fingerprint string   `json:"fingerprint"`
	Code        string   `json:"code"`
	Paired      bool     `json:"paired"`
}
type remoteStatus struct {
	Title    string  `json:"title"`
	Artist   string  `json:"artist"`
	Album    string  `json:"album"`
	Playing  bool    `json:"playing"`
	Position float64 `json:"position"`
	Duration float64 `json:"duration"`
}
type remoteControl struct {
	mu      sync.Mutex
	session *remoteSession
	status  remoteStatus
	updated time.Time
	rate    float64
}
type remoteSession struct {
	server                        *http.Server
	url, fingerprint, code, token string
	expires                       time.Time
	failures                      int
}

func (r *remoteControl) update(song Song, playing bool, pos, rate float64) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.status = remoteStatus{song.Title, song.Artist, song.Album, playing, pos, song.Duration}
	r.updated = time.Now()
	r.rate = rate
}

func privateAddresses() []string {
	result := []string{}
	interfaces, _ := net.Interfaces()
	for _, iface := range interfaces {
		if iface.Flags&net.FlagUp == 0 || iface.Flags&net.FlagLoopback != 0 || iface.Flags&net.FlagBroadcast == 0 {
			continue
		}
		addrs, _ := iface.Addrs()
		for _, addr := range addrs {
			ip, _, err := net.ParseCIDR(addr.String())
			if err == nil && ip.To4() != nil && ip.IsPrivate() {
				result = append(result, ip.String())
			}
		}
	}
	return result
}
func (s *Service) RemoteStatus() RemoteInfo {
	info := RemoteInfo{Addresses: privateAddresses()}
	r := &s.remote
	r.mu.Lock()
	defer r.mu.Unlock()
	if a := r.session; a != nil {
		info.Running = true
		info.URL = a.url
		info.Fingerprint = a.fingerprint
		info.Paired = a.token != ""
		if time.Now().Before(a.expires) && a.failures < 5 {
			info.Code = a.code
		}
	}
	return info
}
func remoteCertificate(ip net.IP) (tls.Certificate, string, error) {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return tls.Certificate{}, "", err
	}
	cert := &x509.Certificate{SerialNumber: big.NewInt(1), NotBefore: time.Now().Add(-5 * time.Minute), NotAfter: time.Now().AddDate(0, 1, 0),
		IPAddresses: []net.IP{ip}, KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	der, err := x509.CreateCertificate(rand.Reader, cert, cert, &key.PublicKey, key)
	if err != nil {
		return tls.Certificate{}, "", err
	}
	return tls.Certificate{Certificate: [][]byte{der}, PrivateKey: key}, fmt.Sprintf("%X", sha256.Sum256(der)), nil
}
func (s *Service) StartRemote(address string) error {
	r := &s.remote
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.session != nil {
		return errors.New("Remote control already running")
	}
	a := &remoteSession{}
	a.server = &http.Server{ReadTimeout: 5 * time.Second, WriteTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 8192}
	a.server.Handler = r.handler(a, func(name string) { playbackCommand.Broadcast(name) })
	var network net.Listener
	if address != "" {
		if !slices.Contains(privateAddresses(), address) {
			return errors.New("Select a local network address")
		}
		cert, fingerprint, err := remoteCertificate(net.ParseIP(address))
		if err != nil {
			return err
		}
		number, err := rand.Int(rand.Reader, big.NewInt(100000000))
		if err != nil {
			return err
		}
		network, err = tls.Listen("tcp4", net.JoinHostPort(address, "0"), &tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS13})
		if err != nil {
			return err
		}
		a.url = "https://" + network.Addr().String()
		a.fingerprint = fingerprint
		a.code = fmt.Sprintf("%08d", number)
		a.expires = time.Now().Add(5 * time.Minute)
	}
	local, err := controlSocket(s.dir)
	if err != nil {
		if network != nil {
			network.Close()
		}
		return err
	}
	r.session = a
	go a.server.Serve(local)
	if network != nil {
		go a.server.Serve(network)
	}
	return nil
}
func (s *Service) StopRemote() {
	r := &s.remote
	r.mu.Lock()
	a := r.session
	r.session = nil
	r.mu.Unlock()
	if a != nil {
		a.server.Close()
	}
}
func (r *remoteControl) handler(a *remoteSession, send func(string)) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, q *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
		local := q.Context().Value(http.LocalAddrContextKey).(net.Addr).Network() == "unix"
		if !local {
			if q.TLS == nil || "https://"+q.Host != a.url || (q.Header.Get("Origin") != "" && q.Header.Get("Origin") != a.url) {
				w.WriteHeader(403)
				return
			}
			if q.Method == "GET" && q.URL.Path == "/" {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				w.Write(remotePage)
				return
			}
		}
		w.Header().Set("Content-Type", "application/json")
		if !local && q.URL.Path == "/api/v1/pair" && q.Method == "POST" {
			body, err := io.ReadAll(http.MaxBytesReader(w, q.Body, 16))
			r.mu.Lock()
			if err != nil || r.session != a || a.code == "" || time.Now().After(a.expires) || a.failures >= 5 || subtle.ConstantTimeCompare(body, []byte(a.code)) != 1 {
				a.failures++
				r.mu.Unlock()
				w.WriteHeader(403)
				return
			}
			a.code = ""
			a.token = base64.RawURLEncoding.EncodeToString(randomRemoteToken())
			token := a.token
			r.mu.Unlock()
			json.NewEncoder(w).Encode(map[string]string{"token": token})
			return
		}
		r.mu.Lock()
		ok := r.session == a && (local || a.token != "" && subtle.ConstantTimeCompare([]byte(q.Header.Get("Authorization")), []byte("Bearer "+a.token)) == 1)
		status := r.status
		if status.Playing {
			status.Position += time.Since(r.updated).Seconds() * r.rate
			if status.Duration > 0 {
				status.Position = min(status.Duration, status.Position)
			}
		}
		r.mu.Unlock()
		if !ok {
			w.WriteHeader(401)
			return
		}
		if q.Method == "GET" && q.URL.Path == "/api/v1/status" {
			json.NewEncoder(w).Encode(status)
			return
		}
		name, command := strings.CutPrefix(q.URL.Path, "/api/v1/commands/")
		if q.Method == "POST" && command && slices.Contains(mediaCommands, name) {
			send(name)
			w.WriteHeader(http.StatusAccepted)
			return
		}
		w.WriteHeader(404)
	})
}
func randomRemoteToken() []byte {
	var key [32]byte
	rand.Read(key[:])
	return key[:]
}

// The local CLI uses a private socket rather than placing a token in process arguments.
func controlSocket(dir string) (net.Listener, error) {
	folder := filepath.Join(dir, "runtime")
	if err := os.MkdirAll(folder, 0700); err != nil {
		return nil, err
	}
	if info, err := os.Lstat(folder); err != nil || !info.IsDir() {
		return nil, errors.New("Invalid control directory")
	}
	if err := os.Chmod(folder, 0700); err != nil {
		return nil, err
	}
	path := filepath.Join(folder, "control.sock")
	if info, err := os.Lstat(path); err == nil && info.Mode()&os.ModeSocket != 0 {
		c, err := net.DialTimeout("unix", path, time.Second)
		if err == nil {
			c.Close()
			return nil, errors.New("Remote control already running")
		}
		if !errors.Is(err, syscall.ECONNREFUSED) {
			return nil, err
		}
		if err = os.Remove(path); err != nil {
			return nil, err
		}
	}
	return net.Listen("unix", path)
}

func remoteCLI(args []string) error {
	usage := "usage: remote status|" + strings.Join(mediaCommands, "|")
	if len(args) == 0 || len(args) == 1 && (args[0] == "--help" || args[0] == "-h") {
		fmt.Println(usage)
		return nil
	}
	if len(args) != 1 || args[0] != "status" && !slices.Contains(mediaCommands, args[0]) {
		return errors.New(usage)
	}
	dir := os.Getenv("DSAUDIO_DATA_DIR")
	if dir == "" {
		base, err := desktopConfigDir()
		if err != nil {
			return err
		}
		dir = filepath.Join(base, "DSAudio")
	}
	client := http.Client{Timeout: 4 * time.Second, Transport: &http.Transport{DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "unix", filepath.Join(dir, "runtime", "control.sock"))
	}}}
	method, path := "POST", "commands/"+args[0]
	if args[0] == "status" {
		method, path = "GET", "status"
	}
	req, _ := http.NewRequest(method, "http://localhost/api/v1/"+path, nil)
	res, err := client.Do(req)
	if err != nil {
		return errors.New("Cannot reach DS Audio. Start Remote control in Preferences.")
	}
	defer res.Body.Close()
	if res.StatusCode != 200 && res.StatusCode != 202 {
		return errors.New(res.Status)
	}
	_, err = io.Copy(os.Stdout, io.LimitReader(res.Body, 65536))
	return err
}
