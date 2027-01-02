package app

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"maps"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/dhowden/tag"
	"github.com/egoist/mygo"
	"github.com/hirochachacha/go-smb2"

	"github.com/synoapps/ds-audio/desktop/internal/library"
	"github.com/synoapps/ds-audio/desktop/internal/playback"
	"github.com/synoapps/ds-audio/desktop/internal/providers"
	"github.com/synoapps/ds-audio/desktop/internal/providers/metadata"
	"github.com/synoapps/ds-audio/desktop/internal/storage"
)

// ImportMusic 通过原生文件选择器导入音频目录，并保留原文件位置。
func (s *Service) ImportMusic() (int, error) {
	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{Title: "Import music folder", Directory: true, Multiple: true})
	if err != nil || len(paths) == 0 {
		return 0, err
	}
	return s.importMusicPaths(paths)
}

// ImportMusicFiles 通过原生选择器导入单首或多首音频，不强制选择整个目录。
func (s *Service) ImportMusicFiles() (int, error) {
	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{Title: "Import audio files", Multiple: true, Filters: []mygo.FileFilter{{Name: "Audio", Extensions: []string{"mp3", "m4a", "aac", "flac", "wav", "aiff", "aif", "ogg", "opus", "alac"}}}})
	if err != nil || len(paths) == 0 {
		return 0, err
	}
	return s.importMusicPaths(paths)
}

// importMusicPaths 合并文件与目录导入，保存沙盒访问权限并刷新已有歌曲标签。
func (s *Service) importMusicPaths(paths []string) (int, error) {
	if err := rememberLocalAccess(paths); err != nil {
		return 0, err
	}
	songs := []Song{}
	for _, root := range paths {
		err := filepath.WalkDir(root, func(path string, d fs.DirEntry, walkErr error) error {
			if walkErr != nil {
				return walkErr
			}
			if d.IsDir() {
				if strings.HasPrefix(d.Name(), ".") && path != root {
					return filepath.SkipDir
				}
				return nil
			}
			if library.AudioFile(path) {
				song, err := library.LocalSong(path)
				if err != nil {
					return err
				}
				songs = append(songs, song)
			}
			return nil
		})
		if err != nil {
			return 0, err
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.mergeLocalLocked(songs)
}

// Preserve the import date and any duration learned during playback.
func (s *Service) mergeLocalLocked(songs []Song) (int, error) {
	if len(songs) == 0 {
		return 0, nil
	}
	var count int
	s.state.Imports, count = mergeImports(s.state.Imports, songs)
	if err := s.saveLocked(); err != nil {
		return 0, err
	}
	for _, song := range songs {
		s.songs[song.ID] = song
	}
	return count, nil
}

// cachePath 将缓存限制在应用数据目录内，不接受前端指定路径。
func (s *Service) cachePath(song Song) string {
	sum := sha256.Sum256([]byte(song.ID))
	ext := filepath.Ext(song.Path)
	if !library.AudioFile("file" + ext) {
		ext = ".audio"
	}
	return filepath.Join(s.dir, "Downloads", hex.EncodeToString(sum[:])+ext)
}

// Download saves an offline copy in the selected music folder.
func (s *Service) Download(id string) error {
	return s.download(id, false)
}

func (s *Service) download(id string, stream bool) error {
	s.downloadMu.Lock()
	defer s.downloadMu.Unlock()
	s.mu.Lock()
	song, ok := s.songs[id]
	offline := s.offlineLocked()
	s.mu.Unlock()
	if offline {
		return errors.New("offline mode")
	}
	if !ok {
		return errors.New("song not found")
	}
	if song.ProfileID == "local" || song.ProfileID == "radio" {
		return errors.New("this item cannot be downloaded")
	}
	target := s.downloadPath(song)
	if stream && target == "" {
		target = s.cachePath(song)
	}
	if info, err := os.Stat(target); err == nil && info.Size() > 0 {
		return s.rememberDownload(song)
	}
	var folder string
	var err error
	if stream {
		// Automatic SMB buffering must not populate the user's music folder.
		folder = filepath.Dir(s.cachePath(song))
		err = os.MkdirAll(folder, 0700)
	} else {
		folder, err = s.prepareDownloadFolder()
	}
	if err != nil {
		return err
	}
	temp, err := os.CreateTemp(folder, ".ds-audio-*")
	if err != nil {
		return err
	}
	defer os.Remove(temp.Name())
	var reader io.ReadCloser
	if song.ProfileID == "podcast" {
		client := &http.Client{Timeout: 10 * time.Minute}
		resp, err := client.Get(song.Path)
		if err != nil {
			temp.Close()
			return err
		}
		if resp.StatusCode != 200 {
			resp.Body.Close()
			temp.Close()
			return fmt.Errorf("HTTP %d", resp.StatusCode)
		}
		reader = resp.Body
	} else {
		c, err := s.client(song.ProfileID)
		if err != nil {
			temp.Close()
			return err
		}
		if c.Profile().Provider == "smb" {
			err = c.WithSMB(func(share *smb2.Share) error {
				file, err := share.Open(song.Path)
				if err != nil {
					return err
				}
				defer file.Close()
				_, err = io.Copy(temp, file)
				return err
			})
			if err = errors.Join(err, temp.Close()); err != nil {
				return err
			}
			if info, err := os.Stat(temp.Name()); err != nil || info.Size() == 0 {
				return errors.New("download was empty")
			}
			if stream {
				err = os.Rename(temp.Name(), s.cachePath(song))
			} else {
				err = s.finishDownload(song, temp.Name())
			}
			if err != nil {
				return err
			}
			return s.rememberDownload(song)
		}
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
		defer cancel()
		resp, err := c.OpenMedia(ctx, song, false, "")
		if err != nil {
			temp.Close()
			return errors.New("download connection failed")
		}
		if resp.StatusCode != 200 {
			resp.Body.Close()
			temp.Close()
			return fmt.Errorf("HTTP %d", resp.StatusCode)
		}
		if strings.Contains(resp.Header.Get("Content-Type"), "application/json") || strings.Contains(resp.Header.Get("Content-Type"), "text/html") {
			resp.Body.Close()
			temp.Close()
			return errors.New("server returned an error instead of audio")
		}
		reader = resp.Body
	}
	defer reader.Close()
	written, err := io.Copy(temp, reader)
	closeErr := temp.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	if written == 0 {
		return errors.New("download was empty")
	}
	if err := s.finishDownload(song, temp.Name()); err != nil {
		return err
	}
	s.cacheArtwork(song)
	return s.rememberDownload(song)
}

// cacheArtwork 尽力保存下载曲目的封面，失败不会回滚已完成的音频下载。
func (s *Service) cacheArtwork(song Song) {
	if song.ProfileID == "local" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if a := s.songCovers(song.ProfileID); a != nil {
		if data, _ := a.get(ctx, s, song, nil); len(data) > 0 {
			_ = storage.WriteAtomicFile(s.cachePath(song)+".cover", data)
		}
		return
	}
	var response *http.Response
	var err error
	if song.ProfileID == "podcast" {
		if song.Artwork == "" {
			return
		}
		request, requestErr := http.NewRequestWithContext(ctx, "GET", song.Artwork, nil)
		if requestErr != nil {
			return
		}
		response, err = http.DefaultClient.Do(request)
	} else {
		client, clientErr := s.client(song.ProfileID)
		if clientErr != nil {
			return
		}
		response, err = client.OpenMedia(ctx, song, true, "")
	}
	if err != nil {
		return
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK || !strings.HasPrefix(response.Header.Get("Content-Type"), "image/") {
		return
	}
	data, err := io.ReadAll(io.LimitReader(response.Body, 8<<20+1))
	if err == nil && len(data) > 0 && len(data) <= 8<<20 {
		_ = storage.WriteAtomicFile(s.cachePath(song)+".cover", data)
	}
}

// Downloads 列出已完整缓存的歌曲。
func (s *Service) Downloads() []Song {
	songs, _ := s.downloadInventory()
	library.SortSongs(songs)
	return songs
}

func (s *Service) downloadInventory() ([]Song, map[string]int64) {
	s.mu.Lock()
	cached := append([]Song(nil), s.state.Cached...)
	s.mu.Unlock()
	songs := []Song{}
	sizes := map[string]int64{}
	for _, song := range cached {
		path := s.downloadPath(song)
		if info, err := os.Stat(path); err == nil && info.Mode().IsRegular() && info.Size() > 0 {
			songs = append(songs, song)
			sizes[song.ID] = info.Size()
			if cover, err := os.Stat(s.cachePath(song) + ".cover"); err == nil {
				sizes[song.ID] += cover.Size()
			}
		}
	}
	return songs, sizes
}

// RemoveDownload 仅移除应用自己的缓存，不删除原始文件。
func (s *Service) RemoveDownload(id string) error {
	return s.RemoveDownloads([]string{id})
}

func (s *Service) RemoveDownloads(ids []string) error {
	s.downloadMu.Lock()
	defer s.downloadMu.Unlock()
	s.mu.Lock()
	cached := make(map[string]Song)
	for _, song := range s.state.Cached {
		cached[song.ID] = song
	}
	s.mu.Unlock()
	removed := make(map[string]bool)
	var failure error
	for _, id := range ids {
		song, ok := cached[id]
		if !ok || song.ProfileID == "local" {
			failure = errors.New("download not found")
			continue
		}
		path := s.downloadPath(song)
		if path == "" {
			failure = errors.New("download changed or unavailable")
			continue
		}
		if err := os.Remove(path); err != nil && !os.IsNotExist(err) {
			failure = err
			continue
		}
		_ = os.Remove(s.cachePath(song) + ".cover")
		removed[id] = true
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	cfg := s.downloads
	cfg.Files = maps.Clone(cfg.Files)
	for id := range removed {
		delete(cfg.Files, id)
	}
	if len(removed) > 0 {
		failure = errors.Join(failure, s.saveDownloadsLocked(cfg))
	}
	result := []Song{}
	for _, song := range s.state.Cached {
		if !removed[song.ID] {
			result = append(result, song)
		}
	}
	s.state.Cached = result
	return errors.Join(failure, s.saveLocked())
}

// serveMedia 为系统 WebView 提供已登记条目的媒体与封面，支持 Range 请求。
func (s *Service) serveMedia(w http.ResponseWriter, r *http.Request) {
	parts := strings.SplitN(strings.TrimPrefix(r.URL.Path, "/"), "/", 2)
	if len(parts) != 2 {
		http.NotFound(w, r)
		return
	}
	id, err := url.PathUnescape(parts[1])
	if err != nil {
		http.NotFound(w, r)
		return
	}
	origin := r.Header.Get("Origin")
	allowed := map[string]bool{"mygo://localhost": true, "http://localhost:5173": true, "http://127.0.0.1:5173": true}
	if runtime.GOOS == "windows" {
		allowed["http://mygo.localhost"] = true
	}
	if origin != "" && !allowed[origin] {
		http.Error(w, "origin not allowed", http.StatusForbidden)
		return
	}
	if origin != "" {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Vary", "Origin")
	}
	s.mu.Lock()
	offline := s.offlineLocked()
	s.mu.Unlock()
	if parts[0] == "catalog" {
		params := r.URL.Query()
		q := metadata.Lookup{Kind: "covers", Artist: params.Get("artist"), Album: params.Get("album"), ArtID: id}
		if data, _, err := s.catalog.LookupOnline(q, s.onlinePlan(), false); err == nil {
			serveCover(w, r, data)
		} else {
			http.NotFound(w, r)
		}
		return
	}
	s.mu.Lock()
	song, ok := s.songs[id]
	s.mu.Unlock()
	if !ok {
		http.NotFound(w, r)
		return
	}
	if parts[0] == "artist" {
		q := r.URL.Query()
		if data := s.catalog.ArtistPortrait(song, q.Get("album") == "1", q.Get("mode"), s.onlinePlan()); len(data) > 0 {
			serveCover(w, r, data)
			return
		}
	}
	artwork := parts[0] == "artwork" || parts[0] == "artist"
	missing := func() {
		if artwork && song.Album != "" && s.catalog != nil {
			if data := s.catalog.Existing(metadata.AlbumLookup(song), s.onlinePlan(), false); len(data) > 0 {
				serveCover(w, r, data)
				return
			}
		}
		http.NotFound(w, r)
	}
	if artwork {
		if _, err := os.Stat(s.cachePath(song) + ".cover"); err == nil {
			http.ServeFile(w, r, s.cachePath(song)+".cover")
			return
		}
		if a := s.songCovers(song.ProfileID); a != nil {
			data, err := a.get(r.Context(), s, song, nil)
			if len(data) > 0 {
				serveCover(w, r, data)
			} else if errors.Is(err, metadata.ErrNoCover) {
				missing()
			} else {
				http.Error(w, "cover unavailable", http.StatusBadGateway)
			}
			return
		}
	}
	if song.ProfileID == "local" {
		if artwork {
			f, err := os.Open(song.Path)
			if err != nil {
				missing()
				return
			}
			defer f.Close()
			metadata, err := tag.ReadFrom(f)
			if err != nil || metadata.Picture() == nil {
				missing()
				return
			}
			pic := metadata.Picture()
			w.Header().Set("Content-Type", pic.MIMEType)
			w.Write(pic.Data)
			return
		}
		http.ServeFile(w, r, song.Path)
		return
	}
	if !artwork {
		if path := s.downloadPath(song); path != "" {
			if _, err := os.Stat(path); err == nil {
				http.ServeFile(w, r, path)
				return
			}
		}
	}
	if offline {
		missing()
		return
	}
	var resp *http.Response
	if song.ProfileID == "radio" || song.ProfileID == "podcast" {
		address := song.Path
		if artwork {
			address = song.Artwork
		}
		resp, err = playback.OpenPublic(r.Context(), address, r.Header.Get("Range"))
	} else {
		c, e := s.client(song.ProfileID)
		if e != nil {
			http.Error(w, "server unavailable", 503)
			return
		}
		if c.Profile().Provider == "smb" {
			if artwork {
				missing()
				return
			}
			if err = s.download(id, true); err != nil {
				http.Error(w, "SMB stream unavailable", 502)
				return
			}
			path := s.downloadPath(song)
			if path == "" {
				// A user-selected download drive can be offline while SMB is available.
				path = s.cachePath(song)
			}
			http.ServeFile(w, r, path)
			return
		}
		resp, err = c.OpenMedia(r.Context(), song, artwork, r.Header.Get("Range"))
		if errors.Is(err, providers.ErrNoMedia) {
			missing()
			return
		}
	}
	if err != nil {
		http.Error(w, "media unavailable", 502)
		return
	}
	defer resp.Body.Close()
	if artwork && resp.StatusCode == http.StatusNotFound {
		missing()
		return
	}
	for _, header := range []string{"Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "Cache-Control"} {
		if v := resp.Header.Get(header); v != "" {
			w.Header().Set(header, v)
		}
	}
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, resp.Body)
}

// rememberDownload 保存已下载条目快照，让离线资料跨启动可用。
func (s *Service) rememberDownload(song Song) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, cached := range s.state.Cached {
		if cached.ID == song.ID {
			return nil
		}
	}
	s.state.Cached = append(s.state.Cached, song)
	return s.saveLocked()
}

func mergeImports(imports, songs []Song) ([]Song, int) {
	positions := make(map[string]int, len(imports))
	for i, song := range imports {
		positions[song.ID] = i
	}
	count := 0
	for i, song := range songs {
		if pos, ok := positions[song.ID]; ok {
			previous := imports[pos]
			song.AddedAt = previous.AddedAt
			if song.Duration == 0 && (previous.FileSize == 0 || previous.FileSize == song.FileSize) {
				song.Duration = previous.Duration
			}
			imports[pos] = song
		} else {
			song.AddedAt = time.Now().UnixMilli()
			positions[song.ID] = len(imports)
			imports = append(imports, song)
			count++
		}
		songs[i] = song
	}
	library.SortSongs(imports)
	return imports, count
}
