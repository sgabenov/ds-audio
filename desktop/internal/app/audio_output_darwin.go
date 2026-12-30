package app

import (
	"encoding/json"
	"sync"
)

var macAudio struct {
	devices func() string
	open    func(string, int32, int32) int32
	write   func(*float32, int32) int32
	close   func()
}

type coreSink struct{}

var macOutputMu sync.Mutex

func listOutputs(engine string) ([]AudioDevice, error) {
	if engine != "coreaudio" {
		return nil, errOutput
	}
	nativeCloudMu.Lock()
	err := loadNativeBridge()
	nativeCloudMu.Unlock()
	if err != nil || macAudio.devices == nil {
		return nil, errOutput
	}
	macOutputMu.Lock()
	defer macOutputMu.Unlock()
	var list []AudioDevice
	err = json.Unmarshal([]byte(macAudio.devices()), &list)
	return list, err
}
func openOutput(_ string, d AudioDevice, pair, rate int) (audioSink, int, error) {
	if macAudio.open(d.ID, int32(pair), int32(rate)) == 0 {
		return nil, 0, errOutput
	}
	return coreSink{}, d.Channels, nil
}
func (coreSink) write(block []float32) error {
	if macAudio.write(&block[0], int32(len(block)/2)) == 0 {
		return errOutput
	}
	return nil
}
func (coreSink) close() { macAudio.close() }
