package library

import (
	"bufio"
	"encoding/binary"
	"io"

	"github.com/tcolgate/mp3"
)

// MP3Duration counts samples, not bytes: embedded pictures and variable bitrates
// make file size a poor indication of playing time.
func MP3Duration(file io.ReadSeeker) float64 {
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return 0
	}
	var tag [10]byte
	if _, err := io.ReadFull(file, tag[:]); err != nil {
		return 0
	}
	var offset int64
	if string(tag[:3]) == "ID3" {
		for _, b := range tag[6:] {
			if b >= 128 {
				return 0
			}
			offset = offset<<7 | int64(b)
		}
		offset += 10
	}
	if _, err := file.Seek(offset, io.SeekStart); err != nil {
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
			// Xing/Info stores the audio frame count in the first frame.
			side, _ := frame.SideInfoLength()
			var header [48]byte
			data := header[:4+side+12]
			if _, err := io.ReadFull(frame.Reader(), data); err == nil {
				info := data[4+side:]
				if (string(info[:4]) == "Xing" || string(info[:4]) == "Info") && info[7]&1 != 0 {
					if count := binary.BigEndian.Uint32(info[8:]); count > 0 {
						return float64(count) * length
					}
				}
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
