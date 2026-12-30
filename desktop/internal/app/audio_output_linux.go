package app

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unsafe"
)

// Use the distribution's native tools. They keep supplying PCM even where
// WebKitGTK does not implement AudioContext.setSinkId.
func listOutputs(engine string) ([]AudioDevice, error) {
	var list []AudioDevice
	if engine == "alsa" {
		if _, err := exec.LookPath("aplay"); err != nil {
			return nil, errOutput
		}
		files, _ := filepath.Glob("/proc/asound/card[0-9]*/pcm*p/info")
		for _, file := range files {
			raw, err := os.ReadFile(file)
			if err != nil {
				continue
			}
			id, err := os.ReadFile(filepath.Join(filepath.Dir(file), "../id"))
			if err != nil {
				continue
			}
			props := map[string]string{}
			for _, line := range strings.Split(string(raw), "\n") {
				key, v, _ := strings.Cut(line, ":")
				props[key] = strings.TrimSpace(v)
			}
			card := strings.TrimSpace(string(id))
			if _, err := strconv.Atoi(props["device"]); err != nil || card == "" {
				continue
			}
			list = append(list, AudioDevice{ID: "CARD=" + card + ",DEV=" + props["device"], Name: card + " · " + props["name"] + " (" + props["device"] + ")"})
		}
		return list, nil
	}
	if engine != "pipewire" {
		return nil, errOutput
	}
	if _, err := exec.LookPath("pw-cat"); err != nil {
		return nil, errOutput
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	raw, err := exec.CommandContext(ctx, "pw-dump").Output()
	if err != nil {
		return nil, errOutput
	}
	var objects []struct {
		Info struct {
			Props map[string]any `json:"props"`
		} `json:"info"`
	}
	if json.Unmarshal(raw, &objects) != nil {
		return nil, errOutput
	}
	for _, obj := range objects {
		p := obj.Info.Props
		if p["media.class"] != "Audio/Sink" {
			continue
		}
		id, _ := p["node.name"].(string)
		label, _ := p["node.description"].(string)
		if label == "" {
			label = id
		}
		n, _ := strconv.Atoi(fmt.Sprint(p["audio.channels"]))
		if n == 0 {
			n = 2
		}
		if id != "" && n >= 2 && n <= 128 {
			list = append(list, AudioDevice{ID: id, Name: label, Channels: n})
		}
	}
	return list, nil
}

type linuxSink struct {
	cmd            *exec.Cmd
	pipe           *os.File
	channels, pair int
}

func alsaChannels(id string) int {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "aplay", "-N", "-D", "hw:"+id, "--dump-hw-params", "-t", "raw", "/dev/null")
	cmd.Env = append(os.Environ(), "LC_ALL=C")
	// Hardware params are printed before aplay negotiates the file format.
	data, _ := cmd.CombinedOutput()
	for _, line := range strings.Split(string(data), "\n") {
		if !strings.HasPrefix(line, "CHANNELS:") {
			continue
		}
		parts := strings.Fields(line)
		n, err := strconv.Atoi(strings.Trim(parts[len(parts)-1], "[]()"))
		if err == nil && n > 0 && n <= 128 {
			return n
		}
	}
	return 0
}
func openOutput(engine string, d AudioDevice, pair, rate int) (audioSink, int, error) {
	n := d.Channels
	var cmd *exec.Cmd
	if engine == "alsa" {
		n = alsaChannels(d.ID)
		if n == 0 {
			return nil, 0, errOutput
		}
		cmd = exec.Command("aplay", "-q", "-N", "-D", "plughw:"+d.ID, "-t", "raw", "-f", "FLOAT_LE", "-r", strconv.Itoa(rate), "-c", strconv.Itoa(n), "--buffer-time=100000")
	} else {
		cmd = exec.Command("pw-cat", "--playback", "--raw", "--format=f32", "--rate="+strconv.Itoa(rate), "--channels="+strconv.Itoa(n), "--target="+d.ID,
			"--properties="+`{"node.dont-reconnect":true,"node.dont-fallback":true,"stream.dont-remix":true}`, "-")
	}
	if n < pair+2 {
		return nil, n, errPair
	}
	r, w, err := os.Pipe()
	if err != nil {
		return nil, 0, err
	}
	defer r.Close()
	cmd.Stdin = r
	if err = cmd.Start(); err != nil {
		w.Close()
		return nil, 0, errOutput
	}
	return &linuxSink{cmd, w, n, pair}, n, nil
}
func (l *linuxSink) write(samples []float32) error {
	if l.channels > 2 {
		expanded := make([]float32, len(samples)/2*l.channels)
		for i := 0; i < len(samples)/2; i++ {
			copy(expanded[i*l.channels+l.pair:], samples[2*i:2*i+2])
		}
		samples = expanded
	}
	_ = l.pipe.SetWriteDeadline(time.Now().Add(time.Second))
	_, err := l.pipe.Write(unsafe.Slice((*byte)(unsafe.Pointer(&samples[0])), len(samples)*4))
	return err
}
func (l *linuxSink) close() {
	l.pipe.Close()
	_ = l.cmd.Process.Kill()
	_ = l.cmd.Wait()
}
