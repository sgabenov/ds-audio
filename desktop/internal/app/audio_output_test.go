package app

import (
	"encoding/base64"
	"testing"
)

type captureOutput struct {
	samples int
	closed  bool
}

func (c *captureOutput) write(samples []float32) error { c.samples += len(samples); return nil }
func (c *captureOutput) close()                        { c.closed = true }

func TestOutputSwitchRejectsStalePCM(t *testing.T) {
	var s Service
	sink := new(captureOutput)
	s.output.sink = sink
	s.output.token = "new"
	block := base64.StdEncoding.EncodeToString(make([]byte, 2048*8))
	s.CloseAudioOutput("old")
	if err := s.WriteAudioOutput("old", block); err == nil {
		t.Fatal("accepted audio from old device")
	}
	if err := s.WriteAudioOutput("new", "AAAA"); err == nil {
		t.Fatal("accepted incomplete stereo frame")
	}
	if err := s.WriteAudioOutput("new", block); err != nil || sink.samples != 4096 || sink.closed {
		t.Fatal("wrong session or frame count", err)
	}
	s.CloseAudioOutput("new")
	if !sink.closed || s.WriteAudioOutput("new", block) == nil {
		t.Fatal("still playing on closed device")
	}
}
