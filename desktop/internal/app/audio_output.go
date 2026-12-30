package app

import (
	"encoding/base64"
	"errors"
	"sync"
	"unsafe"
)

// AudioDevice IDs and selections are local to this machine, never synced to a NAS.
type AudioDevice struct {
	System   bool   `json:"system,omitempty"`
	ID       string `json:"id"`
	Name     string `json:"name"`
	Channels int    `json:"channels"`
}
type audioSink interface {
	write([]float32) error
	close()
}
type audioSession struct {
	sync.Mutex
	sink  audioSink
	token string
}

var errOutput = errors.New("output unavailable")
var errPair = errors.New("output channels unavailable")

func (s *Service) AudioDevices(engine string) ([]AudioDevice, error) {
	return listOutputs(engine)
}

// OpenAudioOutput replaces the previous route. The web player stays disconnected
// from its default destination even if opening the requested endpoint fails.
func (s *Service) OpenAudioOutput(token, engine, id string, pair, rate int) (int, error) {
	a := &s.output
	a.Lock()
	defer a.Unlock()
	if token == "" || id == "" || pair < 0 || pair > 126 || pair%2 != 0 || rate < 8000 || rate > 384000 {
		return 0, errOutput
	}
	a.stop()
	devices, err := listOutputs(engine)
	if err != nil {
		return 0, err
	}
	for _, d := range devices {
		if d.ID != id {
			continue
		}
		if d.Channels > 0 && pair+2 > d.Channels {
			return 0, errPair
		}
		sink, n, err := openOutput(engine, d, pair, rate)
		if err != nil {
			return 0, err
		}
		a.sink = sink
		a.token = token
		return n, nil
	}
	return 0, errOutput
}

// Interleaved stereo Float32, little-endian on every supported desktop target.
// A stale block from a closed session must never reach a newly selected device.
func (s *Service) WriteAudioOutput(token, data string) error {
	if len(data) > 65536 {
		return errOutput
	}
	b, err := base64.StdEncoding.DecodeString(data)
	if err != nil || len(b) == 0 || len(b)%8 != 0 {
		return errOutput
	}
	a := &s.output
	a.Lock()
	defer a.Unlock()
	if a.sink == nil || a.token != token {
		return errOutput
	}
	if err = a.sink.write(unsafe.Slice((*float32)(unsafe.Pointer(&b[0])), len(b)/4)); err != nil {
		a.stop()
	}
	return err
}
func (a *audioSession) stop() {
	if a.sink != nil {
		a.sink.close()
		a.sink = nil
	}
	a.token = ""
}
func (s *Service) CloseAudioOutput(token string) {
	a := &s.output
	a.Lock()
	defer a.Unlock()
	if token == "" || token == a.token {
		a.stop()
	}
}
