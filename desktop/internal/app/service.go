package app

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/egoist/mygo"
	"github.com/zalando/go-keyring"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
	"github.com/sgabenov/ds-audio/desktop/internal/playback"
	"github.com/sgabenov/ds-audio/desktop/internal/plugins"
	"github.com/sgabenov/ds-audio/desktop/internal/providers"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/metadata"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/synology"
	"github.com/sgabenov/ds-audio/desktop/internal/storage"
	"github.com/sgabenov/ds-audio/desktop/internal/updates"
)

// Service 向桌面前端提供类型安全的音乐能力。
type Service struct {
	output        audioSession
	accounts      onlineAccounts
	scan          onlineScan
	refresh       library.Refresh
	localIndex    localIndexer
	remote        remoteControl
	cast          castOutput
	catalog       *metadata.Catalog
	updates       updates.Manager
	sleep         playback.SleepTimer
	radio         playback.Radio
	mu            sync.Mutex
	downloadMu    sync.Mutex
	downloads     downloadConfig
	pendingDir    *DownloadFolder
	plugins       *plugins.Store
	loginLocks    sync.Map // per-profile login serialization for parallel artwork and stream requests
	pendingOTP    map[string]bool
	state         State
	store         *storage.Store
	dir           string
	clients       map[string]*providers.Client
	covers        map[string]*coverCache
	songs         map[string]Song
	lyricsRetryAt time.Time
}

var seekCommand = mygo.NewEvent[float64]("seekCommand")

// newService 恢复磁盘状态，不保存密码到 JSON。
func newService() (*Service, error) {
	restoreLocalAccess()
	base, err := desktopConfigDir()
	if err != nil {
		return nil, err
	}
	dir := filepath.Join(base, "DSAudio")
	if override := os.Getenv("DSAUDIO_DATA_DIR"); override != "" {
		dir = override
	}
	if err = os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	return openProfile(dir)
}

func openProfile(dir string) (*Service, error) {
	s := &Service{dir: dir, clients: map[string]*providers.Client{}, songs: map[string]Song{}}
	var err error
	s.store, s.state, err = storage.Open(dir)
	if err != nil {
		return nil, err
	}
	s.endTemporaryLoginsLocked()
	if err := s.migratePodcastFavorites(); err != nil {
		s.closeStore()
		return nil, err
	}
	s.loadMusicFolders()
	s.loadDownloadConfig()
	s.catalog = metadata.New(dir, s.store.DB())
	s.plugins = plugins.New(dir)
	for _, song := range append(append([]Song{}, s.state.Imports...), append(append([]Song{}, s.state.Cached...), s.state.History...)...) {
		s.songs[song.ID] = song
	}
	for _, song := range append(append([]Song{}, s.state.FavoriteSongs...), s.state.RadioStations...) {
		if song.ProfileID == "radio" || song.ProfileID == "podcast" {
			s.songs[song.ID] = song
		}
	}
	for _, feed := range s.state.RadioFeeds {
		for _, song := range feed.Stations {
			s.songs[song.ID] = song
		}
	}
	for _, list := range s.state.Playlists {
		for _, song := range list.Songs {
			s.songs[song.ID] = song
		}
	}
	return s, nil
}

// newID 创建随机标识符，用于跨客户端导入和本地条目。
func newID() string {
	var data [16]byte
	if _, err := rand.Read(data[:]); err != nil {
		panic(err)
	}
	b := hex.EncodeToString(data[:])
	return b[:8] + "-" + b[8:12] + "-" + b[12:16] + "-" + b[16:20] + "-" + b[20:]
}

// Callers hold the state lock through commit or rollback.
func (s *Service) saveLocked() error {
	s.state.UpdatedAt = time.Now().UnixMilli()
	return s.persistLocked()
}

// Snapshot 返回状态副本，避免前端更新与后台操作发生数据竞争。
func (s *Service) Snapshot() (State, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.state.FavoriteSongs = s.favoriteSongsLocked()
	data, err := json.Marshal(s.state)
	if err != nil {
		return State{}, err
	}
	var state State
	err = json.Unmarshal(data, &state)
	return state, err
}

// Only the preference lives in settings. The password stays in the active client.
const sessionLogin = "sessionLogin."

func (s *Service) endTemporaryLoginsLocked() {
	for _, p := range s.state.Profiles {
		if s.state.Settings[sessionLogin+p.ID] == "true" && !slices.Contains(s.state.SignedOut, p.ID) {
			s.state.SignedOut = append(s.state.SignedOut, p.ID)
		}
	}
}

// SaveProfile authenticates before changing the local credential or device preference.
func (s *Service) SaveProfile(p Profile, password string, otp string, remember bool, savePassword bool) (Profile, error) {
	creating := p.ID == ""
	if creating {
		p.ID = newID()
	}
	if p.Name == "" {
		p.Name = p.Host
	}
	if p.Provider == "" {
		p.Provider = "synologyAudioStation"
	}
	unlock := s.lockLogin(p.ID)
	defer unlock()
	s.mu.Lock()
	temporary := s.state.Settings[sessionLogin+p.ID] == "true"
	s.mu.Unlock()
	if password == "" && !temporary && !creating {
		password = credential(p.ID)
	}
	client, err := providers.Connect(p, password, otp, remember)
	if err != nil {
		return p, err
	}
	p = client.Profile()
	if !savePassword && !temporary && !creating {
		if err = forgetPassword(p.ID); err != nil {
			client.CloseSession()
			return p, fmt.Errorf("remove saved password: %w", err)
		}
	} else if savePassword && password != "" {
		if err = keyring.Set("me.stanito.DSAudio.desktop", p.ID, password); err != nil {
			return p, fmt.Errorf("save credential: %w", err)
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if savePassword {
		delete(s.state.Settings, sessionLogin+p.ID)
	} else {
		s.state.Settings[sessionLogin+p.ID] = "true"
	}
	delete(s.pendingOTP, p.ID)
	s.stopCoversLocked(p.ID)
	s.clients[p.ID] = client
	s.clearSignOutLocked(p.ID)
	found := false
	for i := range s.state.Profiles {
		if s.state.Profiles[i].ID == p.ID {
			s.state.Profiles[i] = p
			found = true
		}
	}
	if !found {
		s.state.Profiles = append(s.state.Profiles, p)
	}
	return p, s.saveLocked()
}

// RemoveProfile 移除配置与钥匙串凭证，保留用户创建的本地歌单。
func (s *Service) RemoveProfile(id string) error {
	unlock := s.lockLogin(id)
	defer unlock()
	s.mu.Lock()
	defer s.mu.Unlock()
	result := []Profile{}
	for _, p := range s.state.Profiles {
		if p.ID != id {
			result = append(result, p)
		}
	}
	s.state.Profiles = result
	delete(s.state.Settings, sessionLogin+id)
	s.clearSignOutLocked(id)
	if err := s.saveLocked(); err != nil {
		return err
	}
	s.stopCoversLocked(id)
	delete(s.clients, id)
	delete(s.pendingOTP, id)
	synology.ForgetDevice(id)
	_ = forgetPassword(id)
	return nil
}

func forgetPassword(id string) error {
	services := []string{"me.stanito.DSAudio.desktop"}
	if runtime.GOOS == "darwin" {
		services = append(services, "me.stanito.DSAudio.mac")
	}
	for _, service := range services {
		if err := keyring.Delete(service, id); err != nil && !errors.Is(err, keyring.ErrNotFound) {
			return err
		}
	}
	return nil
}

func (s *Service) clearSignOutLocked(id string) {
	s.state.SignedOut = slices.DeleteFunc(s.state.SignedOut, func(item string) bool { return item == id })
}

// SignOut disconnects this device only. Keep the saved profile and keychain entry.
// A false result means that the remote session could not be confirmed closed.
func (s *Service) SignOut(id string) (bool, error) {
	unlock := s.lockLogin(id)
	defer unlock()
	s.mu.Lock()
	if id == "" || id == "local" || !slices.ContainsFunc(s.state.Profiles, func(p Profile) bool { return p.ID == id }) {
		s.mu.Unlock()
		return false, errors.New("server not found")
	}
	if slices.Contains(s.state.SignedOut, id) {
		s.mu.Unlock()
		return true, nil
	}
	original := s.state.Settings["source"]
	s.state.SignedOut = append(s.state.SignedOut, id)
	if original == id {
		s.state.Settings["source"] = "local"
	}
	if err := s.saveLocked(); err != nil {
		s.clearSignOutLocked(id)
		s.state.Settings["source"] = original
		s.mu.Unlock()
		return false, err
	}
	c := s.clients[id]
	s.stopCoversLocked(id)
	delete(s.clients, id)
	delete(s.pendingOTP, id)
	synology.ForgetDevice(id)
	s.mu.Unlock()
	return c == nil || c.CloseSession(), nil
}

func (s *Service) lockLogin(id string) func() {
	value, _ := s.loginLocks.LoadOrStore(id, &sync.Mutex{})
	lock := value.(*sync.Mutex)
	lock.Lock()
	return lock.Unlock
}

// client 恢复所选音乐源的会话，避免将凭证交给网页。
func (s *Service) client(id string) (*providers.Client, error) {
	unlock := s.lockLogin(id)
	defer unlock()
	s.mu.Lock()
	if s.offlineLocked() {
		s.mu.Unlock()
		return nil, errors.New("offline mode")
	}
	if s.pendingOTP[id] {
		s.mu.Unlock()
		return nil, synology.ErrOTP
	}
	if slices.Contains(s.state.SignedOut, id) {
		s.mu.Unlock()
		return nil, errors.New("Music source is unavailable. Reconnect it in Settings.")
	}
	client := s.clients[id]
	if client == nil && s.state.Settings[sessionLogin+id] == "true" {
		s.mu.Unlock()
		return nil, errors.New("Music source is unavailable. Reconnect it in Settings.")
	}
	var profile Profile
	for _, p := range s.state.Profiles {
		if p.ID == id {
			profile = p
			break
		}
	}
	s.mu.Unlock()
	if client != nil {
		return client, nil
	}
	if profile.ID == "" {
		return nil, errors.New("server not found")
	}
	password := credential(id)
	client, err := providers.Connect(profile, password, "", false)
	if err != nil {
		if errors.Is(err, synology.ErrOTP) {
			s.mu.Lock()
			if s.pendingOTP == nil {
				s.pendingOTP = make(map[string]bool)
			}
			s.pendingOTP[id] = true
			s.mu.Unlock()
		}
		return nil, err
	}
	s.mu.Lock()
	if s.offlineLocked() || slices.Contains(s.state.SignedOut, id) {
		s.mu.Unlock()
		client.CloseSession()
		return nil, errors.New("Music source is unavailable. Reconnect it in Settings.")
	}
	if existing := s.clients[id]; existing != nil {
		s.mu.Unlock()
		client.CloseSession()
		return existing, nil
	}
	s.clients[id] = client
	s.mu.Unlock()
	return client, nil
}

// CachedLibrary restores the last successful scan for offline browsing.
func (s *Service) CachedLibrary(profileID string) []Song {
	s.mu.Lock()
	defer s.mu.Unlock()
	if profileID == "local" {
		return append([]Song{}, s.state.Imports...)
	}
	songs, _ := s.store.ReadLibrary(profileID, 0)
	if songs == nil {
		songs = []Song{}
	}
	seen := map[string]bool{}
	for _, song := range songs {
		seen[song.ID] = true
		s.songs[song.ID] = song
	}
	for _, song := range append(append([]Song{}, s.state.Cached...), s.state.History...) {
		if song.ProfileID == profileID && !seen[song.ID] {
			songs = append(songs, song)
			seen[song.ID] = true
		}
	}
	return songs
}

// CreatePlaylist 创建本地歌单，名称不能为空。
func (s *Service) CreatePlaylist(name string) (Playlist, error) {
	return s.CreatePlaylistFromDraft(Playlist{Name: name, Songs: []Song{}})
}

// CreatePlaylistFromDraft saves the cover and initial track order in one transaction.
func (s *Service) CreatePlaylistFromDraft(p Playlist) (Playlist, error) {
	p.Name = strings.TrimSpace(p.Name)
	if p.Name == "" || p.Smart != nil {
		return Playlist{}, errors.New("an ordinary playlist needs a name")
	}
	if err := validatePlaylistArtwork(p.Artwork); err != nil {
		return Playlist{}, err
	}
	p.ID = newID()
	s.mu.Lock()
	defer s.mu.Unlock()
	s.state.Playlists = append(s.state.Playlists, p)
	if err := s.saveLocked(); err != nil {
		return Playlist{}, err
	}
	for _, song := range p.Songs {
		s.songs[song.ID] = song
	}
	return p, nil
}

func validatePlaylistArtwork(data string) error {
	if data != "" && (len(data) > 512*1024 || !strings.HasPrefix(data, "data:image/jpeg;base64,")) {
		return errors.New("invalid playlist artwork")
	}
	return nil
}

// SavePlaylist 更新歌单内容并保存播放所需的条目快照。
func (s *Service) SavePlaylist(p Playlist) error {
	if err := validatePlaylistArtwork(p.Artwork); err != nil {
		return err
	}
	if err := validateSmartPlaylist(p.Smart); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.state.Playlists {
		if s.state.Playlists[i].ID == p.ID {
			p.Name = strings.TrimSpace(p.Name)
			if p.Name == "" {
				return errors.New("name is required")
			}
			s.state.Playlists[i] = p
			for _, song := range p.Songs {
				s.songs[song.ID] = song
			}
			return s.saveLocked()
		}
	}
	return errors.New("playlist not found")
}

// DeletePlaylist 删除指定歌单，不删除原始音乐文件。
func (s *Service) DeletePlaylist(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	result := []Playlist{}
	for _, p := range s.state.Playlists {
		if p.ID != id {
			result = append(result, p)
		}
	}
	s.state.Playlists = result
	return s.saveLocked()
}

// ToggleFavorite 切换喜欢状态，返回切换后的收藏状态。
func (s *Service) ToggleFavorite(id string) (bool, error) {
	return s.ToggleFavorites([]string{id})
}

// ToggleFavorites saves a selection in one transaction. Mixed selections only add missing tracks.
func (s *Service) ToggleFavorites(ids []string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(ids) == 0 {
		return false, errors.New("no songs selected")
	}
	saved := make(map[string]bool, len(s.state.Favorites))
	for _, id := range s.state.Favorites {
		saved[id] = true
	}
	var added []string
	for _, id := range ids {
		if saved[id] {
			continue
		}
		if _, ok := s.songs[id]; !ok {
			return false, errors.New("song not found")
		}
		saved[id] = true
		added = append(added, id)
	}
	if len(added) > 0 {
		s.state.Favorites = append(s.state.Favorites, added...)
	} else {
		for _, id := range ids {
			delete(saved, id)
		}
		s.state.Favorites = slices.DeleteFunc(s.state.Favorites, func(id string) bool { return !saved[id] })
	}
	s.state.FavoriteSongs = s.favoriteSongsLocked()
	return len(added) > 0, s.saveLocked()
}

// RecordPlay 更新最近播放记录并避免重复，最多保留五百条。
func (s *Service) RecordPlay(song Song) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	history := []Song{song}
	for _, v := range s.state.History {
		if v.ID != song.ID && len(history) < 500 {
			history = append(history, v)
		}
	}
	s.state.History = history
	s.songs[song.ID] = song
	if song.Duration > 0 {
		for index, item := range s.state.Imports {
			if item.ID == song.ID {
				s.state.Imports[index] = song
				break
			}
		}
	}
	return s.saveLocked()
}

// General settings and cloud snapshots cannot override local sign-in choices.
func preserveLoginSettings(next, previous map[string]string) {
	for k := range next {
		if strings.HasPrefix(k, sessionLogin) && previous[k] == "" {
			delete(next, k)
		}
	}
	for k, v := range previous {
		if strings.HasPrefix(k, sessionLogin) {
			next[k] = v
		}
	}
}

// SaveSettings 保存用户偏好，不因购买状态改变任何设置。
func (s *Service) SaveSettings(settings map[string]string) error {
	s.mu.Lock()
	previous := s.state.Settings
	appearance := settings["appearance"]
	appearanceChanged := previous["appearance"] != appearance
	if settings == nil {
		settings = map[string]string{}
	}
	preserveLoginSettings(settings, previous)
	s.state.Settings = settings
	err := s.saveLocked()
	if err != nil {
		s.state.Settings = previous
	} else if s.offlineLocked() && previous["libraryOffline"] != "true" {
		_, cancel := s.refresh.Start()
		cancel()
		for id := range s.covers {
			s.stopCoversLocked(id)
		}
	}
	s.mu.Unlock()
	if err == nil {
		updateTrayPreferences(settings["language"], settings["closeToTray"] != "false")
		if appearanceChanged {
			applyWindowAppearance(appearance)
		}
	}
	return err
}

// SaveLyrics 保存每首歌的自定义 LRC 或纯文本歌词。
func (s *Service) SaveLyrics(id string, text string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.state.Lyrics[id] = text
	return s.saveLocked()
}

// UpdateNowPlaying 同步系统媒体控制中心和媒体键状态。
func (s *Service) UpdateNowPlaying(song Song, playing bool, position float64, rate float64) {
	s.remote.update(song, playing, position, rate)
	updateTrayPlayback(song, playing)
	if song.ID == "" {
		mygo.NowPlaying.Clear()
		return
	}
	if rate < 0.5 || rate > 2 {
		rate = 1
	}
	state := mygo.PlaybackPaused
	if playing {
		state = mygo.PlaybackPlaying
	}
	mygo.NowPlaying.Set(mygo.NowPlayingInfo{Title: song.Title, Artist: song.Artist, Album: song.Album,
		Duration: time.Duration(song.Duration * float64(time.Second)), Position: time.Duration(position * float64(time.Second)), State: state, Rate: rate,
		Commands: mygo.MediaPlay | mygo.MediaPause | mygo.MediaNext | mygo.MediaPrevious | mygo.MediaSeek})
}

// seekEvent 将系统进度条跳转传给当前播放器。
func (s *Service) seekEvent(position float64) { seekCommand.Broadcast(position) }

// ExportProfiles 导出与手机端兼容且不含密码的服务器配置。
func (s *Service) ExportProfiles() (bool, error) {
	path, err := mygo.Dialog.Save(mygo.SaveDialogOptions{Title: "Export servers", DefaultPath: "DSAudio-Servers.json", Filters: []mygo.FileFilter{{Name: "JSON", Extensions: []string{"json"}}}})
	if err != nil || path == "" {
		return false, err
	}
	s.mu.Lock()
	data, err := json.MarshalIndent(map[string]any{"version": 1, "exportedAt": time.Now().UTC().Format(time.RFC3339), "profiles": s.state.Profiles}, "", "  ")
	s.mu.Unlock()
	if err != nil {
		return false, err
	}
	return true, os.WriteFile(path, data, 0600)
}

// ImportProfiles 合并不含密码的服务器配置，保留现有音乐源。
func (s *Service) ImportProfiles() (int, error) {
	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{Title: "Import servers", Filters: []mygo.FileFilter{{Name: "JSON", Extensions: []string{"json"}}}})
	if err != nil || len(paths) == 0 {
		return 0, err
	}
	data, err := os.ReadFile(paths[0])
	if err != nil {
		return 0, err
	}
	var payload struct {
		Profiles []Profile `json:"profiles"`
		Servers  []Profile `json:"servers"`
	}
	if err = json.Unmarshal(data, &payload); err != nil {
		return 0, err
	}
	profiles := payload.Profiles
	if len(profiles) == 0 {
		profiles = payload.Servers
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	seen := map[string]bool{}
	for _, p := range s.state.Profiles {
		seen[p.ID] = true
	}
	count := 0
	for _, p := range profiles {
		if p.ID == "" {
			p.ID = newID()
		}
		if !seen[p.ID] {
			s.state.Profiles = append(s.state.Profiles, p)
			seen[p.ID] = true
			count++
		}
	}
	return count, s.saveLocked()
}

// Platform 返回真实运行平台，避免用浏览器特征猜测桌面能力。
func (s *Service) Platform() string { return runtime.GOOS }

// credential 优先读取统一凭据服务，并兼容早期 Mac 凭据名称。
func credential(id string) string {
	value, err := keyring.Get("me.stanito.DSAudio.desktop", id)
	if err != nil && runtime.GOOS == "darwin" {
		value, _ = keyring.Get("me.stanito.DSAudio.mac", id)
	}
	return value
}

// CloudSupported 仅在带有 Apple 配置描述文件的 Mac 应用中展示 iCloud 能力。
func (s *Service) CloudSupported() bool {
	if runtime.GOOS != "darwin" {
		return false
	}
	executable, err := os.Executable()
	if err != nil {
		return false
	}
	_, err = os.Stat(filepath.Join(filepath.Dir(executable), "..", "embedded.provisionprofile"))
	return err == nil
}

func (s *Service) closeStore() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.localIndex.closed = true
	s.localIndex.stop()
	if s.store != nil {
		s.store.Close()
	}
}

func (s *Service) persistLocked() error { return s.store.Save(&s.state, nil) }

func (s *Service) offlineLocked() bool { return s.state.Settings["libraryOffline"] == "true" }
