package providers

import (
	"context"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/url"
	"path/filepath"
	"strings"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
)

// webDAVEntry 保留 WebDAV 资源路径和目录标记。
type webDAVEntry struct {
	Href     string `xml:"href"`
	Propstat []struct {
		Status string `xml:"status"`
		Prop   struct {
			ResourceType struct {
				Collection *struct{} `xml:"collection"`
			} `xml:"resourcetype"`
			DisplayName string `xml:"displayname"`
		} `xml:"prop"`
	} `xml:"propstat"`
}

// webDAVEntries 仅向配置的同源服务器发送 PROPFIND 与凭证。
func (c *Client) webDAVEntries(address string) ([]webDAVEntry, error) {
	return c.webDAVEntriesContext(context.Background(), address)
}

func (c *Client) webDAVEntriesContext(ctx context.Context, address string) ([]webDAVEntry, error) {
	base, _ := url.Parse(c.base)
	u, err := url.Parse(address)
	if err != nil || u.Host != base.Host || u.Scheme != base.Scheme {
		return nil, errors.New("invalid WebDAV path")
	}
	req, err := c.request("PROPFIND", address, strings.NewReader(`<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:displayname/><d:resourcetype/></d:prop></d:propfind>`))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Depth", "1")
	req.Header.Set("Content-Type", "application/xml")
	resp, err := c.http.Do(req.WithContext(ctx))
	if err != nil {
		return nil, errors.New("WebDAV connection failed")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 207 {
		return nil, fmt.Errorf("WebDAV returned HTTP %d", resp.StatusCode)
	}
	var result struct {
		Responses []webDAVEntry `xml:"response"`
	}
	err = xml.NewDecoder(io.LimitReader(resp.Body, 32<<20)).Decode(&result)
	return result.Responses, err
}

// scanWebDAV 广度优先扫描目录，并阻止循环和跨源资源获取。
func (c *Client) scanWebDAV(ctx context.Context) ([]library.Song, error) {
	root, _ := url.Parse(c.base + "/")
	pending := []string{root.String()}
	visited := map[string]bool{}
	songs := []library.Song{}
	for len(pending) > 0 {
		current := pending[0]
		pending = pending[1:]
		if visited[current] {
			continue
		}
		visited[current] = true
		entries, err := c.webDAVEntriesContext(ctx, current)
		if err != nil {
			return nil, err
		}
		for _, entry := range entries {
			ref, err := url.Parse(entry.Href)
			if err != nil {
				continue
			}
			u := root.ResolveReference(ref)
			if u.Host != root.Host || u.Scheme != root.Scheme || !strings.HasPrefix(u.Path, root.Path) {
				continue
			}
			directory := false
			for _, ps := range entry.Propstat {
				if ps.Prop.ResourceType.Collection != nil {
					directory = true
				}
			}
			if directory {
				if !strings.HasSuffix(u.Path, "/") {
					u.Path += "/"
				}
				if !visited[u.String()] {
					pending = append(pending, u.String())
				}
				continue
			}
			if library.AudioFile(u.Path) {
				name := filepath.Base(u.Path)
				songs = append(songs, library.Song{ID: library.FileID(c.profile.ID, u.String()), ProfileID: c.profile.ID, Title: strings.TrimSuffix(name, filepath.Ext(name)), Album: filepath.Base(filepath.Dir(u.Path)), Path: u.String(), Codec: strings.TrimPrefix(filepath.Ext(name), ".")})
			}
		}
	}
	library.SortSongs(songs)
	return songs, nil
}
