package providers

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/synoapps/ds-audio/desktop/internal/buildinfo"
	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/providers/jsonvalue"
	"github.com/synoapps/ds-audio/desktop/internal/providers/synology"
)

// Client 封装音乐源会话；所有凭证仅存在 Go 层。
type Client struct {
	signedOut bool
	needsOTP  bool
	mu        sync.Mutex
	profile   library.Profile
	http      *http.Client
	token     string
	userID    string
	password  string
	base      string
}

// Connect 验证服务器连接，并按音乐源协议建立会话。
func Connect(p library.Profile, password, otp string, remember bool) (*Client, error) {
	if p.Provider == "smb" {
		return connectSMB(p, password)
	}
	if p.IsQuickConnect || p.QuickConnectID != "" {
		base, err := synology.ResolveQuickConnect(p.QuickConnectID)
		if err != nil {
			return nil, err
		}
		u, _ := url.Parse(base)
		p.Host = u.Hostname()
		p.Scheme = u.Scheme
		p.Port, _ = strconv.Atoi(u.Port())
	}
	host := strings.TrimSpace(p.Host)
	if ip := net.ParseIP(host); ip != nil && strings.Contains(host, ":") {
		host = "[" + host + "]"
	}
	if !strings.Contains(host, "://") {
		scheme := p.Scheme
		if scheme == "" {
			scheme = "https"
		}
		host = scheme + "://" + host
	}
	u, err := url.Parse(host)
	if err != nil || u.Hostname() == "" || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil {
		return nil, errors.New("invalid HTTP(S) server address")
	}
	if p.Port > 0 && u.Port() == "" {
		u.Host = net.JoinHostPort(u.Hostname(), strconv.Itoa(p.Port))
	}
	if u.Path != "" && u.Path != "/" {
		p.BasePath = strings.TrimRight(u.Path, "/")
	} else if p.BasePath != "" {
		u.Path = p.BasePath
	}
	p.Scheme = u.Scheme
	p.Host = u.Hostname()
	p.Port, _ = strconv.Atoi(u.Port())
	if p.Port == 0 {
		if p.Scheme == "https" {
			p.Port = 443
		} else {
			p.Port = 80
		}
	}
	if p.Provider == "webDAV" {
		if u.Path != "" && u.Path != "/" {
			p.LibraryID = u.Path
		} else if p.LibraryID != "" {
			u.Path = "/" + strings.Trim(p.LibraryID, "/")
		}
	}

	transport := http.DefaultTransport.(*http.Transport).Clone()
	if p.IgnoreInvalidCertificate {
		transport.TLSClientConfig = &tls.Config{InsecureSkipVerify: true}
	} // 用户明确选择信任自签名证书。
	c := NewClient(p, strings.TrimRight(u.String(), "/"), &http.Client{Timeout: 45 * time.Second, Transport: transport})
	c.password = password
	transport.ResponseHeaderTimeout = 25 * time.Second
	c.http.CheckRedirect = func(req *http.Request, via []*http.Request) error {
		if len(via) > 0 && via[0].URL.Scheme == "https" && req.URL.Scheme == "http" {
			return errors.New("HTTPS downgrade is not allowed")
		}
		if len(via) >= 6 {
			return errors.New("too many redirects")
		}
		if req.URL.Host != via[0].URL.Host || req.URL.Scheme != via[0].URL.Scheme {
			if p.Provider == "synologyAudioStation" && via[0].Method == "POST" {
				return http.ErrUseLastResponse
			}
			req.Header.Del("X-Emby-Token")
			req.Header.Del("X-Plex-Token")
			req.Header.Del("Authorization")
		}
		return nil
	}
	switch p.Provider {
	case "synologyAudioStation":
		sid, err := synology.Login(p, password, otp, remember, func(form url.Values) (map[string]any, error) {
			return c.doJSONRequest("POST", "/webapi/entry.cgi", nil, form)
		}, func(sid string) { c.logout(sid) })
		if err != nil {
			return nil, err
		}
		c.token = sid
	case "jellyfin", "emby":
		data, err := c.JSONRequest("POST", "/Users/AuthenticateByName", nil, map[string]any{"Username": p.Username, "Pw": password})
		if err != nil {
			return nil, err
		}
		c.token = jsonvalue.String(data["AccessToken"])
		c.userID = jsonvalue.String(jsonvalue.Object(data["User"])["Id"])
		if c.token == "" || c.userID == "" {
			return nil, errors.New("server authentication failed")
		}
	case "plex":
		c.token = password
		if _, err := c.JSONRequest("GET", "/identity", nil, nil); err != nil {
			return nil, errors.New("Plex connection failed; use your Plex access token as the password")
		}
	case "webDAV":
		if _, err := c.webDAVEntries(c.base + "/"); err != nil {
			return nil, err
		}
	default:
		return nil, errors.New("unsupported music provider")
	}
	return c, nil
}

// request 为同源请求补齐授权信息，保持跨源公开媒体请求不携带 NAS 凭证。
func (c *Client) request(method, address string, body io.Reader) (*http.Request, error) {
	req, err := http.NewRequest(method, address, body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "DSAudio/"+buildinfo.Version()+" ("+runtime.GOOS+")")
	base, _ := url.Parse(c.base)
	if req.URL.Host == base.Host && req.URL.Scheme == base.Scheme {
		switch c.profile.Provider {
		case "jellyfin", "emby":
			req.Header.Set("X-Emby-Authorization", `MediaBrowser Client="DSAudio", Device="Desktop", DeviceId="ds-audio-desktop", Version="`+buildinfo.Version()+`"`)
			if c.token != "" {
				req.Header.Set("X-Emby-Token", c.token)
			}
		case "plex":
			req.Header.Set("X-Plex-Token", c.token)
			req.Header.Set("X-Plex-Client-Identifier", "me.stanito.DSAudio.desktop")
			req.Header.Set("Accept", "application/json")
		case "webDAV":
			req.SetBasicAuth(c.profile.Username, c.password)
		}
	}
	return req, nil
}

// SessionToken 安全读取会话令牌，避免并发封面请求与重新认证互相覆盖。
func (c *Client) SessionToken() string {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.token
}

// Do not retry an expired SID during logout. Retrying would sign the user back in.
func (c *Client) CloseSession() bool {
	c.mu.Lock()
	c.signedOut = true
	sid := c.token
	if c.profile.Provider == "synologyAudioStation" {
		c.token = ""
	}
	c.mu.Unlock()
	if c.http != nil {
		defer c.http.CloseIdleConnections()
	}
	if c.profile.Provider != "synologyAudioStation" {
		return true
	}
	if sid == "" {
		return true
	}
	return c.logout(sid)
}

func (c *Client) logout(sid string) bool {
	form := url.Values{"api": {"SYNO.API.Auth"}, "method": {"Logout"}, "version": {"6"}, "session": {"AudioStation"}, "_sid": {sid}}
	client := *c.http
	client.Timeout = 5 * time.Second
	logout := &Client{profile: c.profile, base: c.base, http: &client}
	result, err := logout.doJSONRequest("POST", "/webapi/entry.cgi", nil, form)
	code := int(jsonvalue.Number(jsonvalue.Object(result["error"])["code"]))
	return err == nil && (jsonvalue.Bool(result["success"]) || code == 106 || code == 107)
}

// RenewSession 仅刷新仍然过期的 Audio Station 会话，避免并发请求重复登录。
func (c *Client) RenewSession(expired string) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.signedOut {
		return errors.New("Music source is unavailable. Reconnect it in Settings.")
	}
	if c.token != expired {
		return nil
	}
	if c.needsOTP {
		return synology.ErrOTP
	}
	updated, err := Connect(c.profile, c.password, "", false)
	if err != nil {
		c.needsOTP = errors.Is(err, synology.ErrOTP)
		return err
	}
	c.token = updated.token
	return nil
}

// JSONRequest 在 Audio Station 会话过期时透明重试一次，其余错误保留原响应。
func (c *Client) JSONRequest(method, path string, params url.Values, payload any) (map[string]any, error) {
	return c.jsonRequestContext(context.Background(), method, path, params, payload)
}

func (c *Client) jsonRequestContext(ctx context.Context, method, path string, params url.Values, payload any) (map[string]any, error) {
	result, err := c.doJSONContext(ctx, method, path, params, payload)
	code := int(jsonvalue.Number(jsonvalue.Object(result["error"])["code"]))
	if err == nil && c.profile.Provider == "synologyAudioStation" && params.Get("_sid") != "" && (code == 106 || code == 107) {
		if err = c.RenewSession(params.Get("_sid")); err != nil {
			return nil, err
		}
		retry := url.Values{}
		for key, values := range params {
			retry[key] = append([]string{}, values...)
		}
		retry.Set("_sid", c.SessionToken())
		return c.doJSONContext(ctx, method, path, retry, payload)
	}
	return result, err
}

// doJSONRequest 执行有大小限制的 JSON 或表单请求并检查 HTTP 状态。
func (c *Client) doJSONRequest(method, path string, params url.Values, payload any) (map[string]any, error) {
	return c.doJSONContext(context.Background(), method, path, params, payload)
}

func (c *Client) doJSONContext(ctx context.Context, method, path string, params url.Values, payload any) (map[string]any, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	address := c.base + path
	if len(params) > 0 {
		address += "?" + params.Encode()
	}
	var body io.Reader
	contentType := "application/json"
	if form, ok := payload.(url.Values); ok {
		body = strings.NewReader(form.Encode())
		contentType = "application/x-www-form-urlencoded"
	} else if payload != nil {
		data, err := json.Marshal(payload)
		if err != nil {
			return nil, err
		}
		body = bytes.NewReader(data)
	}
	req, err := c.request(method, address, body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", contentType)
	resp, err := c.http.Do(req.WithContext(ctx))
	if err != nil {
		return nil, errors.New("cannot connect to the music server")
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("music server returned HTTP %d", resp.StatusCode)
	}
	var result map[string]any
	err = json.NewDecoder(io.LimitReader(resp.Body, 32<<20)).Decode(&result)
	return result, err
}

// OpenMedia 保留流式传输与 Range，遇到过期的 Audio Station 会话时重新认证一次。
func (c *Client) OpenMedia(ctx context.Context, song library.Song, artwork bool, byteRange string) (*http.Response, error) {
	return c.OpenMediaConditional(ctx, song, artwork, byteRange, "")
}

func (c *Client) OpenMediaConditional(ctx context.Context, song library.Song, artwork bool, byteRange, etag string) (*http.Response, error) {
	client := *c.http
	client.Timeout = 0
	for attempt := 0; attempt < 2; attempt++ {
		token := c.SessionToken()
		address := c.mediaAddress(song, artwork, token)
		if address == "" {
			return nil, ErrNoMedia
		}
		req, err := c.request("GET", address, nil)
		if err != nil {
			return nil, err
		}
		req = req.WithContext(ctx)
		if etag != "" {
			req.Header.Set("If-None-Match", etag)
		}
		if byteRange != "" {
			req.Header.Set("Range", byteRange)
		}
		response, err := client.Do(req)
		if err != nil {
			return nil, errors.New("media connection failed")
		}
		if c.profile.Provider != "synologyAudioStation" || !strings.Contains(response.Header.Get("Content-Type"), "application/json") {
			return response, nil
		}
		var payload map[string]any
		_ = json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(&payload)
		response.Body.Close()
		code := int(jsonvalue.Number(jsonvalue.Object(payload["error"])["code"]))
		if attempt == 0 && (code == 106 || code == 107) {
			if err = c.RenewSession(token); err != nil {
				return nil, err
			}
			continue
		}
		return nil, fmt.Errorf("Audio Station media error %d", code)
	}
	return nil, errors.New("media session expired")
}

var ErrNoMedia = errors.New("media address unavailable")

// mediaAddress 在需要播放时生成带会话授权的服务器地址。
func (c *Client) mediaAddress(song library.Song, artwork bool, token string) string {
	switch c.profile.Provider {
	case "synologyAudioStation":
		if artwork {
			return c.base + "/webapi/AudioStation/cover.cgi?" + url.Values{"api": {"SYNO.AudioStation.Cover"}, "method": {"getsongcover"}, "version": {"3"}, "view": {"default"}, "id": {song.Path}, "_sid": {token}}.Encode()
		}
		return c.base + "/webapi/AudioStation/stream.cgi?" + url.Values{"api": {"SYNO.AudioStation.Stream"}, "method": {"stream"}, "version": {"2"}, "id": {song.Path}, "_sid": {token}}.Encode()
	case "jellyfin", "emby":
		if artwork {
			return c.base + "/Items/" + url.PathEscape(song.Path) + "/Images/Primary?maxWidth=600"
		}
		return c.base + "/Audio/" + url.PathEscape(song.Path) + "/stream?" + url.Values{"static": {"true"}, "UserId": {c.userID}}.Encode()
	case "plex":
		if artwork {
			return c.base + "/library/metadata/" + url.PathEscape(strings.TrimPrefix(song.ID, c.profile.ID+":")) + "/thumb"
		}
		return c.base + song.Path
	case "webDAV":
		if !artwork {
			return song.Path
		}
	}
	return ""
}

func (c *Client) NeedsOTP() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.needsOTP
}

func (c *Client) Profile() library.Profile { return c.profile }
func (c *Client) UserID() string           { return c.userID }
func (c *Client) StationCover(q url.Values) (*http.Response, error) {
	req, err := c.request("GET", c.base+"/webapi/AudioStation/cover.cgi?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	return c.http.Do(req)
}

// NewClient initializes the transport without contacting the source.
func NewClient(p library.Profile, base string, client *http.Client) *Client {
	return &Client{profile: p, base: base, http: client}
}
