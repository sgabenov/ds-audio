package library

import (
	"crypto/sha256"
	"encoding/hex"
	"path/filepath"
	"sort"
	"strings"
)

// SortSongs 按唱片序号和标题排序，保持专辑播放顺序稳定。
func SortSongs(songs []Song) {
	sort.SliceStable(songs, func(i, j int) bool {
		if a, b := strings.ToLower(songs[i].Album), strings.ToLower(songs[j].Album); a != b {
			return a < b
		}
		if songs[i].Disc != songs[j].Disc {
			return songs[i].Disc < songs[j].Disc
		}
		if songs[i].Track != songs[j].Track {
			return songs[i].Track < songs[j].Track
		}
		return strings.ToLower(songs[i].Title) < strings.ToLower(songs[j].Title)
	})
}

// AudioFile 仅索引可播放音频，忽略其他用户文件。
func AudioFile(path string) bool {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".mp3", ".m4a", ".aac", ".flac", ".wav", ".aiff", ".aif", ".ogg", ".opus", ".alac":
		return true
	}
	return false
}

// FileID 为本地与文件服务条目创建稳定的非路径标识符。
func FileID(profile, path string) string {
	sum := sha256.Sum256([]byte(profile + ":" + path))
	return profile + ":" + hex.EncodeToString(sum[:16])
}
