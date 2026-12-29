package library

import (
	"encoding/binary"
	"fmt"
	"io"
	"math"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/dhowden/tag"
)

// LocalSong 读取本地音频标签，缺失标签时使用文件名。
func LocalSong(path string) (Song, error) {
	song := Song{ID: FileID("local", path), ProfileID: "local", Title: strings.TrimSuffix(filepath.Base(path), filepath.Ext(path)), Album: filepath.Base(filepath.Dir(path)), Path: path, Codec: strings.TrimPrefix(strings.ToLower(filepath.Ext(path)), ".")}
	f, err := os.Open(path)
	if err != nil {
		return song, err
	}
	defer f.Close()
	metadata, err := tag.ReadFrom(f)
	if err == nil {
		if metadata.Title() != "" {
			song.Title = metadata.Title()
		}
		song.Artist = metadata.Artist()
		song.AlbumArtist = metadata.AlbumArtist()
		song.Year = metadata.Year()
		song.Disc, _ = metadata.Disc()
		if metadata.Album() != "" {
			song.Album = metadata.Album()
		}
		song.Genre = metadata.Genre()
		song.Composer = metadata.Composer()
		song.Comment = metadata.Comment()
		song.Track, _ = metadata.Track()
		for name, value := range metadata.Raw() {
			key := strings.ToLower(strings.ReplaceAll(name, " ", "_"))
			switch key {
			case "bpm", "tbpm", "tmpo", "tempo":
				if bpm, err := strconv.ParseFloat(strings.Trim(fmt.Sprint(value), "[] "), 64); err == nil && bpm > 0 && bpm < 1000 {
					song.BPM = int(math.Round(bpm))
				}
			}
			gain := replayGainValue(value)
			if gain == nil {
				continue
			}
			switch key {
			case "replaygain_track_gain":
				song.TrackGain = gain
			case "replaygain_album_gain":
				song.AlbumGain = gain
			case "replaygain_track_peak":
				song.TrackPeak = *gain
			case "replaygain_album_peak":
				song.AlbumPeak = *gain
			}
		}
	}
	ReadLocalAudioInfo(f, &song)
	if song.Codec == "mp3" && song.Duration <= 0 {
		song.Duration = MP3Duration(f)
	}
	song.Artwork = "music://localhost/artwork/" + url.PathEscape(song.ID)
	return song, nil
}

// replayGainValue 读取已有 ReplayGain 标签，保留零分贝并拒绝无效数值。
func replayGainValue(value any) *float64 {
	text := strings.Trim(fmt.Sprint(value), "[] \t\r\n")
	fields := strings.Fields(text)
	if len(fields) == 0 {
		return nil
	}
	number, err := strconv.ParseFloat(fields[0], 64)
	if err != nil || math.IsNaN(number) || math.IsInf(number, 0) {
		return nil
	}
	return &number
}

// ReadLocalAudioInfo 从 WAV 与 FLAC 文件头读取时长和采样率，不解码整首音频。
func ReadLocalAudioInfo(file *os.File, song *Song) (channels, bits int) {
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return
	}
	header := make([]byte, 12)
	if _, err := io.ReadFull(file, header); err != nil {
		return
	}
	if string(header[:4]) == "fLaC" {
		if _, err := file.Seek(8, io.SeekStart); err != nil {
			return
		}
		info := make([]byte, 34)
		if _, err := io.ReadFull(file, info); err != nil {
			return
		}
		value := binary.BigEndian.Uint64(info[10:18])
		song.SampleRate = int(value >> 44)
		channels = int((value>>41)&7) + 1
		bits = int((value>>36)&31) + 1
		if song.SampleRate > 0 {
			song.Duration = float64(value&((1<<36)-1)) / float64(song.SampleRate)
		}
		if stat, err := file.Stat(); err == nil && song.Duration > 0 {
			song.Bitrate = int(float64(stat.Size()*8) / song.Duration)
		}
		return
	}
	if string(header[:4]) != "RIFF" || string(header[8:]) != "WAVE" {
		return
	}
	byteRate := uint32(0)
	for count := 0; count < 64; count++ {
		chunk := make([]byte, 8)
		if _, err := io.ReadFull(file, chunk); err != nil {
			return
		}
		size := binary.LittleEndian.Uint32(chunk[4:])
		position, err := file.Seek(0, io.SeekCurrent)
		if err != nil {
			return
		}
		if string(chunk[:4]) == "fmt " && size >= 16 {
			format := make([]byte, 16)
			if _, err = io.ReadFull(file, format); err != nil {
				return
			}
			song.SampleRate = int(binary.LittleEndian.Uint32(format[4:8]))
			channels = int(binary.LittleEndian.Uint16(format[2:4]))
			if kind := binary.LittleEndian.Uint16(format[:2]); kind == 1 || kind == 3 {
				bits = int(binary.LittleEndian.Uint16(format[14:16]))
			}
			byteRate = binary.LittleEndian.Uint32(format[8:12])
			song.Bitrate = int(byteRate) * 8
		}
		if string(chunk[:4]) == "data" && byteRate > 0 {
			song.Duration = float64(size) / float64(byteRate)
			return
		}
		if _, err = file.Seek(position+int64(size)+int64(size%2), io.SeekStart); err != nil {
			return
		}
	}
	return
}
