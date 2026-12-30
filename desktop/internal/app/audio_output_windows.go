package app

import (
	"errors"
	"math"
	"runtime"
	"sync/atomic"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// Only enumerate registered drivers of the app's own architecture. Opening a
// driver (and reserving its hardware) happens only on explicit selection.
func listOutputs(engine string) ([]AudioDevice, error) {
	if engine != "asio" {
		return nil, errOutput
	}
	root, err := registry.OpenKey(registry.LOCAL_MACHINE, `SOFTWARE\ASIO`, registry.READ)
	if err != nil {
		if errors.Is(err, registry.ErrNotExist) {
			return []AudioDevice{}, nil
		}
		return nil, err
	}
	defer root.Close()
	names, err := root.ReadSubKeyNames(-1)
	var list []AudioDevice
	for _, name := range names {
		key, e := registry.OpenKey(root, name, registry.READ)
		if e != nil {
			continue
		}
		id, _, _ := key.GetStringValue("CLSID")
		label, _, _ := key.GetStringValue("Description")
		key.Close()
		if _, e = windows.GUIDFromString(id); e != nil {
			continue
		}
		if label == "" {
			label = name
		}
		list = append(list, AudioDevice{ID: id, Name: label})
	}
	return list, err
}

// IASIO inherits IUnknown. Windows long and ASIOBool are 32 bits on both
// supported 64-bit platforms. The driver owns both planar output buffers.
type asioBuffer struct {
	Input, Channel int32
	Data           [2]unsafe.Pointer
}
type asioChannel struct {
	Channel, Input, Active, Group, Format int32
	Name                                  [32]byte
}
type asioDriver struct{ methods *[24]uintptr }

const (
	asioRelease        = 2
	asioInit           = 3
	asioStart          = 7
	asioStop           = 8
	asioGetChannels    = 9
	asioGetBufferSize  = 11
	asioGetSampleRate  = 13
	asioGetChannelInfo = 18
	asioCreateBuffers  = 19
	asioDisposeBuffers = 20
)

//go:uintptrescapes
func (d *asioDriver) call(slot int, args ...uintptr) int32 {
	v, _, _ := syscall.SyscallN(d.methods[slot], append([]uintptr{uintptr(unsafe.Pointer(d))}, args...)...)
	return int32(v)
}

type asioSink struct {
	driver     *asioDriver
	buffers    [2]asioBuffer
	formats    [2]int32
	frames     int
	rate       float64
	inputRate  int
	stop, done chan struct{}
	failed     atomic.Bool
	// Single producer (serialized WebView writes), single realtime consumer.
	ring         [65536 * 2]float32
	read, posted atomic.Uint64
	phase        float64
	primed       bool
}

var currentASIO atomic.Pointer[asioSink]
var callbacks = [4]uintptr{
	syscall.NewCallback(func(index, processNow uintptr) uintptr {
		if a := currentASIO.Load(); a != nil && index < 2 {
			a.render(int(index))
		}
		return 0
	}),
	syscall.NewCallback(func(rate uintptr) uintptr {
		if a := currentASIO.Load(); a != nil {
			a.failed.Store(true)
		}
		return 0
	}),
	syscall.NewCallback(func(selector, value, message, opt uintptr) uintptr {
		switch selector {
		case 1:
			if value == 3 || value == 4 || value == 5 {
				return 1
			}
		case 2:
			return 2
		case 3, 4, 5:
			if a := currentASIO.Load(); a != nil {
				a.failed.Store(true)
			}
			return 1
		}
		return 0
	}),
	0, // no time-info callback; use bufferSwitch
}

func openOutput(_ string, d AudioDevice, pair, rate int) (audioSink, int, error) {
	id, err := windows.GUIDFromString(d.ID)
	if err != nil {
		return nil, 0, errOutput
	}
	a := &asioSink{stop: make(chan struct{}), done: make(chan struct{}), inputRate: rate}
	ready := make(chan int)
	go func() {
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		defer close(a.done)
		defer close(ready)
		if err := windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED); err != nil && err != syscall.Errno(1) {
			return
		}
		defer windows.CoUninitialize()
		create := windows.NewLazySystemDLL("ole32.dll").NewProc("CoCreateInstance")
		hr, _, _ := create.Call(uintptr(unsafe.Pointer(&id)), 0, 1, uintptr(unsafe.Pointer(&id)), uintptr(unsafe.Pointer(&a.driver)))
		if int32(hr) < 0 || a.driver == nil {
			return
		}
		drv := a.driver
		defer drv.call(asioRelease)
		var window uintptr
		if mainWindow != nil {
			window = mainWindow.NativeHandle()
		}
		if drv.call(asioInit, window) == 0 {
			return
		}
		var inputs, n, min, max, size, step int32
		if drv.call(asioGetChannels, uintptr(unsafe.Pointer(&inputs)), uintptr(unsafe.Pointer(&n))) != 0 || n < 2 || n > 128 {
			return
		}
		if pair+2 > int(n) {
			ready <- -int(n)
			return
		}
		if drv.call(asioGetBufferSize, uintptr(unsafe.Pointer(&min)), uintptr(unsafe.Pointer(&max)), uintptr(unsafe.Pointer(&size)), uintptr(unsafe.Pointer(&step))) != 0 || size < 1 || size > 32768 {
			return
		}
		a.frames = int(size)
		if drv.call(asioGetSampleRate, uintptr(unsafe.Pointer(&a.rate))) != 0 || !(a.rate >= 8000 && a.rate <= 384000) {
			return
		}
		for i := range a.buffers {
			info := asioChannel{Channel: int32(pair + i)}
			if drv.call(asioGetChannelInfo, uintptr(unsafe.Pointer(&info))) != 0 {
				return
			}
			switch info.Format {
			case 16, 17, 18, 19, 20, 24, 25, 26, 27:
			default:
				return
			}
			a.formats[i] = info.Format
			a.buffers[i].Channel = info.Channel
		}
		if drv.call(asioCreateBuffers, uintptr(unsafe.Pointer(&a.buffers)), 2, uintptr(size), uintptr(unsafe.Pointer(&callbacks))) != 0 {
			return
		}
		defer drv.call(asioDisposeBuffers)
		for _, b := range a.buffers {
			if b.Data[0] == nil || b.Data[1] == nil {
				return
			}
		}
		currentASIO.Store(a)
		defer currentASIO.Store(nil)
		if drv.call(asioStart) != 0 {
			return
		}
		defer drv.call(asioStop)
		ready <- int(n)
		<-a.stop
	}()
	n := <-ready
	if n <= 0 {
		<-a.done
		if n < 0 {
			return nil, -n, errPair
		}
		return nil, 0, errOutput
	}
	return a, n, nil
}
func (a *asioSink) close() { close(a.stop); <-a.done }
func (a *asioSink) write(samples []float32) error {
	end := a.posted.Load()
	if a.failed.Load() || end+uint64(len(samples)/2)-a.read.Load() >= 65536 {
		return errOutput
	}
	for i := 0; i < len(samples); i += 2 {
		pos := int(end&65535) * 2
		a.ring[pos], a.ring[pos+1] = samples[i], samples[i+1]
		end++
	}
	a.posted.Store(end)
	return nil
}

// Leave the interface clock untouched. Preserve fractional position across
// callbacks when Web Audio and the selected ASIO driver run at different rates.
func (a *asioSink) render(index int) {
	pos, end := a.read.Load(), a.posted.Load()
	step := float64(a.inputRate) / a.rate
	// Prime one extra WebView block after startup or an underrun.
	if !a.primed && end-pos >= 4096 {
		a.primed = true
	}
	if !a.primed {
		end = pos
	}
	for i := 0; i < a.frames; i++ {
		for ch := 0; ch < 2; ch++ {
			var value float32
			if pos < end {
				value = a.ring[int(pos&65535)*2+ch]
				if a.phase != 0 && pos+1 < end {
					value += (a.ring[int((pos+1)&65535)*2+ch] - value) * float32(a.phase)
				}
			}
			asioSample(a.buffers[ch].Data[index], i, a.formats[ch], value)
		}
		if pos < end {
			a.phase += step
			pos += uint64(a.phase)
			a.phase -= math.Floor(a.phase)
			if pos > end {
				pos = end
			}
		}
	}
	if pos == end {
		a.primed = false
	}
	a.read.Store(pos)
}
func asioSample(dst unsafe.Pointer, i int, format int32, v float32) {
	x := math.Max(-1, math.Min(1, float64(v)))
	switch format {
	case 16:
		*(*int16)(unsafe.Add(dst, 2*i)) = int16(x * 32767)
	case 17:
		b := (*[3]byte)(unsafe.Add(dst, 3*i))
		n := int32(x * 8388607)
		*b = [3]byte{byte(n), byte(n >> 8), byte(n >> 16)}
	case 19:
		*(*float32)(unsafe.Add(dst, 4*i)) = float32(x)
	case 20:
		*(*float64)(unsafe.Add(dst, 8*i)) = x
	default:
		bits := 32
		if format >= 24 {
			bits = [4]int{16, 18, 20, 24}[format-24]
		}
		*(*int32)(unsafe.Add(dst, 4*i)) = int32(x * float64((uint64(1)<<(bits-1))-1))
	}
}
