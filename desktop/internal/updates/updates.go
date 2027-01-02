package updates

import (
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/egoist/mygo"

	"github.com/synoapps/ds-audio/desktop/internal/buildinfo"
)

const (
	repository        = "synoapps/ds-audio"
	legacyRepository  = "sgabenov/ds-audio"
	releaseRoot       = "https://github.com/" + repository + "/releases/"
	legacyReleaseRoot = "https://github.com/" + legacyRepository + "/releases/"
)

type UpdateInfo struct {
	ManagedBy string `json:"managedBy"`
	Version   string `json:"version"`
	InPlace   bool   `json:"inPlace"`
}

type Manager struct {
	mu        sync.Mutex
	pending   *releaseManifest
	installed bool
}

// The signed envelope binds the platform and version to both downloads.
// MyGo additionally verifies the archive before replacing any files.
type releaseManifest struct {
	Generation    int    `json:"generation"`
	Version       string `json:"version"`
	Target        string `json:"target"`
	URL           string `json:"url"`
	Size          int64  `json:"size"`
	Signature     string `json:"signature"`
	Installer     string `json:"installer"`
	InstallerSize int64  `json:"installerSize"`
	InstallerHash string `json:"installerHash"`
	inPlace       bool
}

func updateTarget() string {
	if runtime.GOOS == "darwin" {
		return "darwin-universal"
	}
	return runtime.GOOS + "-" + runtime.GOARCH
}

func releaseNumbers(version string) ([]int, error) {
	parts := strings.Split(version, ".")
	if len(parts) != 3 {
		return nil, errors.New("invalid release version")
	}
	var result []int
	for _, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 || strconv.Itoa(n) != p {
			return nil, errors.New("invalid release version")
		}
		result = append(result, n)
	}
	return result, nil
}

func verifyRelease(data []byte, key ed25519.PublicKey, target, current string) (*releaseManifest, error) {
	var envelope struct {
		Payload   string
		Signature []byte
	}
	if json.Unmarshal(data, &envelope) != nil || len(key) != ed25519.PublicKeySize || !ed25519.Verify(key, []byte(envelope.Payload), envelope.Signature) {
		return nil, errors.New("invalid release signature")
	}
	var m releaseManifest
	if err := json.Unmarshal([]byte(envelope.Payload), &m); err != nil {
		return nil, err
	}
	next, err := releaseNumbers(m.Version)
	if err != nil {
		return nil, err
	}
	installed, err := releaseNumbers(current)
	if err != nil {
		return nil, err
	}
	// Both URLs must belong to the same trusted repository and release.
	root := releaseRoot
	if strings.HasPrefix(m.URL, legacyReleaseRoot) {
		root = legacyReleaseRoot
	}
	root += "download/" + m.Version + "/"
	if m.Target != target || m.URL != root+"dsaudio-"+m.Version+"-"+target+".tar.gz" || m.Size <= 0 || m.Size > 1<<30 || m.Signature == "" ||
		!strings.HasPrefix(m.Installer, root+"dsaudio") || filepath.Base(m.Installer) != strings.TrimPrefix(m.Installer, root) || m.InstallerSize <= 0 || m.InstallerSize > 1<<30 || len(m.InstallerHash) != 64 {
		return nil, errors.New("invalid update for this platform")
	}
	// Older signed releases predate the version reset and lack this field.
	if m.Generation != 2 || slices.Compare(next, installed) <= 0 {
		return nil, nil
	}
	return &m, nil
}

func updateDownload(ctx context.Context, address string) (io.ReadCloser, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "DS-Audio/"+buildinfo.Version())
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	if res.StatusCode != http.StatusOK {
		res.Body.Close()
		return nil, fmt.Errorf("GitHub: %s", res.Status)
	}
	return res.Body, nil
}

// During the transfer the new endpoint may not exist yet. Retry only a
// failed request, never a failed signature or a malformed manifest.
func repositoryDownload(ctx context.Context, current, legacy string) (io.ReadCloser, error) {
	body, err := updateDownload(ctx, current)
	if err != nil && ctx.Err() == nil {
		return updateDownload(ctx, legacy)
	}
	return body, err
}

// Old builds require the original URLs in signed manifests. Fetch the same
// verified asset directly from SynoApps, preserving the signed metadata.
func releaseDownload(ctx context.Context, address string) (io.ReadCloser, error) {
	if path, ok := strings.CutPrefix(address, legacyReleaseRoot); ok {
		return repositoryDownload(ctx, releaseRoot+path, address)
	}
	return updateDownload(ctx, address)
}

func (u *Manager) CheckForUpdates(updateKey string) (UpdateInfo, error) {
	u.mu.Lock()
	defer u.mu.Unlock()
	if provider := packageManager(); provider != "" {
		u.pending = nil
		return UpdateInfo{ManagedBy: provider}, nil
	}
	if u.installed {
		return UpdateInfo{}, errors.New("restart pending")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	target := updateTarget()
	body, err := releaseDownload(ctx, legacyReleaseRoot+"latest/download/update-"+target+".json")
	if err != nil {
		return UpdateInfo{}, err
	}
	defer body.Close()
	data, err := io.ReadAll(io.LimitReader(body, 64<<10))
	if err != nil {
		return UpdateInfo{}, err
	}
	key, err := base64.StdEncoding.DecodeString(strings.TrimSpace(updateKey))
	if err != nil {
		return UpdateInfo{}, err
	}
	m, err := verifyRelease(data, key, target, buildinfo.Version())
	if err != nil {
		return UpdateInfo{}, err
	}
	u.pending = m
	if m == nil {
		return UpdateInfo{}, nil
	}
	m.inPlace = mygo.Updater.Enabled()
	return UpdateInfo{Version: m.Version, InPlace: m.inPlace}, nil
}

// Supply the exact version shown in Preferences even if latest has changed.
func (m *releaseManifest) Manifest(context.Context, bool) (io.ReadCloser, error) {
	data, err := json.Marshal(m)
	return io.NopCloser(strings.NewReader(string(data))), err
}

func (m *releaseManifest) Open(ctx context.Context, address string) (io.ReadCloser, error) {
	if address != m.URL {
		return nil, errors.New("unexpected update URL")
	}
	return releaseDownload(ctx, address)
}

func (u *Manager) InstallUpdate(version string, notify func(int)) error {
	u.mu.Lock()
	defer u.mu.Unlock()
	m := u.pending
	if packageManager() != "" || u.installed || m == nil || m.Version != version {
		return errors.New("check for updates again")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	last := -1
	progress := func(done, total int64) {
		if total > 0 {
			if percent := int(100 * done / total); percent != last {
				last = percent
				notify(percent)
			}
		}
	}
	if !m.inPlace {
		return m.openInstaller(ctx, progress)
	}
	mygo.Updater.SetSource(m)
	defer mygo.Updater.SetSource(nil)
	update, err := mygo.Updater.Check(ctx)
	if err != nil {
		return err
	}
	if update == nil || update.Version != version {
		return errors.New("update version mismatch")
	}
	if err = update.Install(ctx, progress); err != nil {
		return err
	}
	u.installed = true
	return nil
}

func (u *Manager) RestartAfterUpdate() error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if !u.installed {
		return errors.New("no update installed")
	}
	mygo.App.Relaunch()
	return nil
}

// Package-managed installations (e.g. /opt on Debian) require the OS installer.
func (m *releaseManifest) openInstaller(ctx context.Context, progress func(int64, int64)) error {
	body, err := releaseDownload(ctx, m.Installer)
	if err != nil {
		return err
	}
	defer body.Close()
	dir, err := os.MkdirTemp("", "ds-audio-update-")
	if err != nil {
		return err
	}
	keep := false
	defer func() {
		if !keep {
			os.RemoveAll(dir)
		}
	}()
	path := filepath.Join(dir, filepath.Base(m.Installer))
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0700)
	if err != nil {
		return err
	}
	sum := sha256.New()
	w := io.MultiWriter(f, sum)
	var n int64
	for n < m.InstallerSize && err == nil {
		var count int64
		count, err = io.CopyN(w, body, min(256<<10, m.InstallerSize-n))
		n += count
		progress(n, m.InstallerSize)
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	if fmt.Sprintf("%x", sum.Sum(nil)) != m.InstallerHash {
		return errors.New("invalid installer checksum")
	}
	if err = mygo.Shell.OpenPath(path); err != nil {
		return err
	}
	keep = true
	return nil
}
