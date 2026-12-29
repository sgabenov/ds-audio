package library

import (
	"bufio"
	"encoding/binary"
	"io"

	"github.com/tcolgate/mp3"
)

func skipID3(file io.ReadSeeker) bool {
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return false
	}
	var tag [10]byte
	if _, err := io.ReadFull(file, tag[:]); err != nil {
		return false
	}
	var offset int64
	if string(tag[:3]) == "ID3" {
		for _, b := range tag[6:] {
			if b >= 128 {
				return false
			}
			offset = offset<<7 | int64(b)
		}
		offset += 10
	}
	if _, err := file.Seek(offset, io.SeekStart); err != nil {
		return false
	}
	return true
}

// Xing/Info can include an audio frame count followed by the stream size.
func xingCounts(frame *mp3.Frame) (count, size uint32) {
	side, _ := frame.SideInfoLength()
	var data [64]byte
	if _, err := io.ReadFull(frame.Reader(), data[:4+side+16]); err != nil {
		return 0, 0
	}
	info := data[4+side:]
	if (string(info[:4]) != "Xing" && string(info[:4]) != "Info") || info[7]&1 == 0 {
		return 0, 0
	}
	if info[7]&2 != 0 {
		size = binary.BigEndian.Uint32(info[12:16])
	}
	return binary.BigEndian.Uint32(info[8:12]), size
}

// Inspect only a bounded prefix after any embedded artwork. A Xing header
// describes a variable rate file, so use its byte and frame counts if present.
func MP3Format(file io.ReadSeeker, song *Song) int {
	if !skipID3(file) {
		return 0
	}
	decoder := mp3.NewDecoder(bufio.NewReader(io.LimitReader(file, 65536)))
	var frame mp3.Frame
	var skipped int
	if decoder.Decode(&frame, &skipped) != nil || frame.Header().Layer() != mp3.Layer3 {
		return 0
	}
	header := frame.Header()
	song.SampleRate = int(header.SampleRate())
	song.Bitrate = int(header.BitRate())
	if count, size := xingCounts(&frame); count > 0 && size > 0 {
		song.Bitrate = int(float64(size) * 8 * float64(song.SampleRate) / (float64(count) * float64(frame.Samples())))
	}
	if header.ChannelMode() == mp3.SingleChannel {
		return 1
	}
	return 2
}

// MP3Duration counts samples, not bytes: embedded pictures and variable bitrates
// make file size a poor indication of playing time.
func MP3Duration(file io.ReadSeeker) float64 {
	if !skipID3(file) {
		return 0
	}
	reader := bufio.NewReaderSize(file, 32*1024)
	decoder := mp3.NewDecoder(reader)
	var frame mp3.Frame
	var skipped, frames int
	var seconds float64
	for {
		err := decoder.Decode(&frame, &skipped)
		if err == io.EOF || err == io.ErrUnexpectedEOF {
			break
		}
		if err != nil {
			return 0
		}
		if frame.Header().Layer() != mp3.Layer3 {
			continue
		}
		length := float64(frame.Samples()) / float64(frame.Header().SampleRate())
		if frames == 0 {
			if count, _ := xingCounts(&frame); count > 0 {
				return float64(count) * length
			}
		}
		frames++
		seconds += length
	}
	if frames < 2 {
		return 0
	}
	return seconds
}
