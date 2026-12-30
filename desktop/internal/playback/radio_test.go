package playback

import (
	"strings"
	"testing"
)

func TestCopyICY(t *testing.T) {
	// Include an unchanged title, a cleared title and an incomplete final audio chunk.
	src := strings.NewReader("abc\x01StreamTitle='A';def\x00ghi\x01StreamTitle='';\x00jk")
	var audio strings.Builder
	var titles []string
	copyICY(&audio, src, 3, func(title string) { titles = append(titles, title) })
	if audio.String() != "abcdefghijk" || len(titles) != 2 || titles[0] != "A" || titles[1] != "" {
		t.Fatalf("unexpected audio %q or titles %q", audio.String(), titles)
	}
}
