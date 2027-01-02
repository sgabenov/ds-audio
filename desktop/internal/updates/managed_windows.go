package updates

import (
	"unsafe"

	"golang.org/x/sys/windows"
)

func packageManager() string {
	// An unpackaged NSIS or portable process has no package identity.
	proc := windows.NewLazySystemDLL("kernel32.dll").NewProc("GetCurrentPackageFullName")
	if proc.Find() == nil {
		var n uint32
		status, _, _ := proc.Call(uintptr(unsafe.Pointer(&n)), 0)
		if status == uintptr(windows.ERROR_INSUFFICIENT_BUFFER) {
			return "Microsoft Store"
		}
	}
	return ""
}
