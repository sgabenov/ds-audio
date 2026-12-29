package providers

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"path/filepath"
	"strings"
	"time"

	"github.com/hirochachacha/go-smb2"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

// WithSMB 打开短生命周期 SMB 会话，确保关闭目录、会话与网络连接。
func (c *Client) WithSMB(fn func(*smb2.Share) error) error {
	host := strings.TrimPrefix(c.profile.Host, "smb://")
	host = strings.TrimSuffix(host, "/")
	if u, err := url.Parse("smb://" + host); err == nil {
		host = u.Hostname()
	}
	port := c.profile.Port
	if port <= 0 {
		port = 445
	}
	conn, err := net.DialTimeout("tcp", net.JoinHostPort(host, fmt.Sprint(port)), 12*time.Second)
	if err != nil {
		return errors.New("cannot connect to SMB server")
	}
	defer conn.Close()
	dialer := smb2.Dialer{Initiator: &smb2.NTLMInitiator{User: c.profile.Username, Password: c.password}}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	session, err := dialer.DialContext(ctx, conn)
	if err != nil {
		return errors.New("SMB authentication failed")
	}
	defer session.Logoff()
	shareName := strings.Split(strings.Trim(c.profile.Folder, "/\\"), "/")[0]
	if shareName == "" {
		return errors.New("SMB share name is required")
	}
	share, err := session.Mount(shareName)
	if err != nil {
		return errors.New("SMB share unavailable")
	}
	defer share.Umount()
	return fn(share)
}

// connectSMB 验证共享目录与认证信息。
func connectSMB(p library.Profile, password string) (*Client, error) {
	c := &Client{profile: p, password: password, http: &http.Client{Timeout: 45 * time.Second}}
	err := c.WithSMB(func(share *smb2.Share) error { _, err := share.Stat("."); return err })
	return c, err
}

// scanSMB 递归索引用户选择的 SMB 共享目录。
func (c *Client) scanSMB(ctx context.Context) ([]library.Song, error) {
	songs := []library.Song{}
	err := c.WithSMB(func(share *smb2.Share) error {
		folder := strings.Trim(c.profile.Folder, "/\\")
		parts := strings.SplitN(folder, "/", 2)
		root := "."
		if len(parts) == 2 {
			root = parts[1]
		}
		pending := []string{root}
		for len(pending) > 0 {
			folder := pending[0]
			pending = pending[1:]
			entries, err := share.WithContext(ctx).ReadDir(folder)
			if err != nil {
				return err
			}
			for _, info := range entries {
				path := filepath.Join(folder, info.Name())
				if info.IsDir() {
					if !strings.HasPrefix(info.Name(), ".") {
						pending = append(pending, path)
					}
					continue
				}
				if library.AudioFile(path) {
					name := info.Name()
					songs = append(songs, library.Song{ID: library.FileID(c.profile.ID, path), ProfileID: c.profile.ID, Title: strings.TrimSuffix(name, filepath.Ext(name)), Album: filepath.Base(filepath.Dir(path)), Path: path, Codec: strings.TrimPrefix(filepath.Ext(name), ".")})
				}
			}
		}
		return nil
	})
	library.SortSongs(songs)
	return songs, err
}
